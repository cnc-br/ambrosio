# Design

## Context

Ver `proposal.md - Why`. Estado atual relevante:

- `ParoquiaService.remove(id)` valida permissão (`validateDeleteAbility`), valida o escopo por região (`validarParoquiaNoEscopoDoUsuario`) e, em `$transaction`, executa `paroquia.delete` + `endereco.delete` (`src/paroquia/paroquia.service.ts`).
- `comunidade.paroquia` está com `onDelete: Cascade` (migration `20261022221847_delete_paroquia_cascade_comunidades`), então o `paroquia.delete` apaga as comunidades e seus dependentes.
- `PrismaExceptionsFilter` traduz `P2003` (`FOREIGN_KEY_CONSTRAINT`) para **404** (`ID informado não encontrado.`), o que não serve para o bloqueio por comunidades.
- A spec `paroquia` atual documenta a cascata; a delta deste change a substitui pelo bloqueio.
- A API já usa `409 Conflict` para conflito de estado (ex.: CPF já cadastrado em `PessoaService`).

## Goals / Non-Goals

**Goals:**

- Bloquear `DELETE /paroquia/:id` quando houver comunidade vinculada, com mensagem de negócio clara e status `409`.
- Garantir o bloqueio também no banco (`onDelete: Restrict`), cobrindo corrida entre checagem e exclusão.
- Manter a exclusão funcionando para paróquia sem comunidades, inclusive a remoção do endereço em transação.
- Preservar os comportamentos de 401, 403 e 404 já existentes.

**Non-Goals:**

- Fluxo de transferência/remoção de comunidades para permitir excluir a paróquia depois.
- Soft delete de paróquia.
- Corrigir o `+id` do controller (`@Param('id')` sem `ParseIntPipe`) — problema pré-existente, fora do escopo.
- Alterar o mapeamento global de `P2003` no filtro (usado por outros casos de "id não encontrado").

## Decisions

### 1. Bloqueio explícito no service, com `409 Conflict`

Antes da transação de exclusão, contar as comunidades da paróquia e lançar `ConflictException` se houver ao menos uma:

```ts
const comunidades = await this.prisma.comunidade.count({ where: { paroquiaId: id } });
if (comunidades > 0) {
  throw new ConflictException(
    'Não é possível excluir a paróquia: existem comunidades vinculadas.',
  );
}
```

**Ordem das validações** (importante para o status correto):
1. `validateDeleteAbility('paroquia')` → 403 sem permissão.
2. `validarParoquiaNoEscopoDoUsuario(id)` → 403 fora do escopo / 404 inexistente.
3. Contagem de comunidades → 409 com comunidades.
4. Transação de exclusão.

**Por quê 409:** a requisição é válida, mas conflita com o estado atual (existem comunidades). É o mesmo padrão já usado para conflito de CPF. `400` misturaria com erro de payload; `422` não é usado no projeto.

**Alternativa considerada:** deixar apenas a FK `Restrict` estourar e tratar o `P2003`. Rejeitada como mecanismo principal: o filtro mapeia `P2003` para 404, a mensagem não seria de negócio e o erro dependeria de detalhe do banco.

### 2. `onDelete: Restrict` na FK como defesa em profundidade

Trocar `comunidade.paroquia` de `Cascade` para `Restrict` no schema e gerar migration.

**Por quê:** fecha a janela de corrida (TOCTOU) entre a contagem e o `delete` — se uma comunidade for criada nesse intervalo, o banco bloqueia. Também protege qualquer outra via de exclusão futura.

**Tratamento da corrida:** envolver o `delete` da paróquia em `try/catch` e, se o erro for `P2003`, relançar `ConflictException` com a mesma mensagem de negócio (evita o 404 enganoso do filtro).

**Alternativa considerada:** manter `Cascade` e confiar só na checagem da aplicação. Rejeitada: não protege contra corrida nem contra exclusões fora do service.

### 3. Migration reversível

- `npx prisma migrate dev --name restringir_exclusao_paroquia_com_comunidade`.
- SQL esperado: `DROP CONSTRAINT` + `ADD CONSTRAINT ... ON DELETE RESTRICT`.
- Rollback: reaplicar `ON DELETE CASCADE` (não desejado em produção) ou simplesmente reverter a migration antes do deploy. A mudança não altera dados existentes, apenas o comportamento da FK.

### 4. Testes

- **Unitário** (`paroquia.service.spec.ts`): com comunidades → `ConflictException` e `paroquia.delete` não chamado; sem comunidades → exclusão em transação.
- **e2e** (`test/paroquia.e2e-spec.ts`):
  - `DELETE` de paróquia com comunidade → 409, e `GET /paroquia/:id` + `GET /comunidade/:id` continuam 200.
  - `DELETE` de paróquia sem comunidade → 200 e `GET /endereco/:id` do endereço → 404.
  - Manter os casos existentes de 401, 403 e 404.

## Risks / Trade-offs

- **Corrida entre contagem e exclusão** → FK `Restrict` + catch de `P2003` convertendo para 409.
- **Mensagem/status novo quebra cliente que esperava 200** → mudança é intencional e **BREAKING**; documentar no release. O cliente deve tratar 409.
- **Migration em banco compartilhado** → mudança não destrutiva de dados; aplicar com `migrate:deploy` antes de subir a versão que depende do `Restrict`.
- **Paróquias legadas sem comunidades** → continuam excluíveis; nenhum bloqueio indevido.

## Migration Plan

1. Alterar o schema (`onDelete: Restrict`) e gerar a migration.
2. `npx prisma generate`.
3. Deploy: `npm run migrate:deploy` antes de subir a API.
4. Rollback: reverter a migration (volta a `CASCADE`) — apenas se necessário e ciente do risco de perda de dados.
