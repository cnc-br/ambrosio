# Design

## Context

See `proposal.md` — Why. The system already has um padrão consolidado de escopo territorial: `escopo-acesso-paroquia` (`docs/ai` + `openspec/specs/escopo-acesso-paroquia/spec.md`), materializado em CASL por `paroquiaDoUsuario`/`paroquiaDaRegiao` + `pessoaNoEscopoDeParoquia`, e reutilizado em `CasalService.findAllBySexoEstadoCivilCasado` (`src/pessoa/casal/casal.service.ts`) e `PessoaService.validarPessoaDentroDoEscopoDeAtualizacao`. `GET /carismas/equipe` é a única listagem de pessoas sem esse filtro; as operações de escrita de equipe não validam o escopo das pessoas do payload; `DELETE /equipe` é um stub.

## Goals / Non-Goals

**Goals:**
- Reutilizar o padrão de escopo existente (CASL + `pessoaNoEscopoDeParoquia`) sem criar uma segunda forma de calcular escopo.
- Filtrar a listagem de pessoas para equipe e validar a gravação **sem** mudança de schema.
- Completar a gestão de equipe (criar/editar/excluir) para `SECRETARIA_CNC` e `ADMIN`.

**Non-Goals:**
- Não criar tabela/coluna de território em `equipe` (o escopo territorial é derivado das pessoas/paróquias, não da equipe).
- Não alterar o desenho de `person scope` para pessoas sem vínculo ativo (mantém a semântica de `escopo-acesso-paroquia`: pessoa sem vínculo ativo é considerada no escopo).

## Decisions

### D1 — Filtro de escopo na listagem replicando o padrão do casal

Em `findAllPessoaComCarismaParaEquipe`, computar o escopo de pessoa como `CasalService` faz:

```ts
const { ability } = this.abilityService;
const escopoPessoa: Prisma.pessoaWhereInput = ability.can('manage', 'all')
  ? {}
  : (pessoaNoEscopoDeParoquia(
      accessibleBy(ability, 'read').paroquia,
    ) as Prisma.pessoaWhereInput);
```

e aplicar no `where` do `prisma.pessoaCarisma.findMany` como `pessoa: { is: escopoPessoa }`. Para `SECRETARIA_CNC` o `accessibleBy(read).paroquia` já projeta `paroquiaDaRegiao` (paróquias dos setores das regiões do `usuarioRegiao`); para `SECRETARIA_PAROQUIA`, `paroquiaDoUsuario`; para `ADMIN`, `{}` (irrestrito). Assim a mesma condição cobre os três perfis sem `if` por papel.

- **Alternativa considerada**: filtrar em memória após o `findMany`. Descartada: puxaria do banco pessoas fora do escopo e faria N chamadas externas sem necessidade.
- **Alternativa considerada**: condição por papel (`role === ...`). Descartada: duplica a projeção que o CASL já centraliza.

### D2 — Validação de escopo na gravação usando o serviço público de pessoa

Em `EquipeService.create` e `EquipeService.update`, validar **todas** as pessoas do payload chamando `PessoaService.validarPessoaDentroDoEscopoDeAtualizacao(id)` para cada uma, **antes** de criar/atualizar a linha da equipe e de rodar `syncEquipePessoas`. O método já distingue 404 (inexistente) de 403 (fora do escopo) e usa o escopo de `update` da pessoa — região para `SECRETARIA_CNC`, paróquia para `SECRETARIA_PAROQUIA`, irrestrito para `ADMIN` — o mesmo critério de `addCarismaToPessoa`, casal e contato.

- **Racional**: previne gravação parcial (o `syncEquipePessoas` atual é um loop de `upsert` sem transação; se a 3ª pessoa falhar, a 1ª já foi gravada).
- **Alternativa considerada**: validar dentro de `syncEquipePessoas` com transação `$transaction`. Descartada por simplicidade — a pré-validação em lote antes da escrita mantém o fluxo atual de gravação intacto e satisfaz "sem gravar nenhum vínculo".

### D3 — `DELETE /equipe` real + concessão de `delete equipe` ao CNC

Implementar `EquipeService.remove(id)` com `this.prisma.equipe.delete({ where: { id } })`, mantendo `validateDeleteAbility('equipe')`. Os vínculos em `equipePessoa` são removidos por `onDelete: Cascade` (`DATA_INTEGRITY.md` §3); ainda assim, seguir o padrão de `carisma.remove` e fazer `deleteMany` explícito de `equipePessoa` antes (claro e imune à mudança de política de FK). No CASL, adicionar `{ action: 'delete', subject: 'equipe' }` no bloco exclusivo do `SECRETARIA_CNC` em `secretariaPorRegiao` (junto ao `create`/`update` já existentes). A equipe não tem território próprio, então a exclusão não recebe condição de escopo.

- **Alternativa considerada**: manter `delete` apenas para `ADMIN`. Descartada por decisão do usuário: `SECRETARIA_CNC` também exclui equipes.

### D4 — Restrições de papel mantidas via CASL (sem novos `@RequiredRoles`)

`POST /equipe` e `PATCH /equipe` já são bloqueados para `SECRETARIA_PAROQUIA` (CASL só concede `create`/`update equipe` ao CNC/ADMIN) e continuam assim. O papel do `DELETE` é resolvido com o CASL (D3).

## Risks / Trade-offs

- [`findAllPessoaComCarismaParaEquipe` faz 1 chamada externa (São Pedro) por pessoa (`findOne`)] → a mudança **reduz** o volume para perfis de secretaria (menos pessoas fora do escopo); o N+1 já existente fica fora do escopo desta change.
- [Pessoa sem vínculo ativo continua aparecendo (paróquia desconhecida)] → é a semântica vigente de `escopo-acesso-paroquia` (não é possível afirmar que está fora do escopo); mudar isso exigiria decisão própria.
- [Aplicar condição `pessoa: { is: escopo }` muda o formato da query do `findMany`] → o teste unitário existente usa `expect.objectContaining` sobre `where` e precisa ser atualizado para refletir o filtro; coberto nas tasks.

## Migration Plan

Sem mudança de schema: `npx openspec validate`, `npm run test`, `npm run test:e2e`, lint. Rollback: reverter a concessão `delete equipe` no CASL e os filtros de escopo; nenhuma migração de dados envolvida.

## Open Questions

Nenhuma — o escopo é uma aplicação direta da regra vigente `escopo-acesso-paroquia`, já documentada e testada no sistema.