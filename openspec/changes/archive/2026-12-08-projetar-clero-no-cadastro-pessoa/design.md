# Design

## Context

Ver `proposal.md` para a motivação. Estado atual relevante:

- `PessoaService.create` valida a situação religiosa, valida a comunidade (quando `comunidadeId` é informado), cria/obtém a pessoa externa, cria a pessoa local e, por fim, vincula à comunidade.
- `criarPessoaCompleta` recebe o objeto externo (`external.nome`) e a `situacaoReligiosa` local (que tem `descricao`).
- A compensação de `vincularPessoaNaComunidade` já remove a pessoa local se o vínculo com a comunidade falhar.
- O change 1 criou `BispoRepository`, `PresbiteroRepository` e a unique `(pessoaId)`.
- `situacaoReligiosa` ainda é tabela com `descricao`; o seed usa `Bispo`, `Presbítero`, `Papa`, `Cardeal`, `Diácono` e `Arcebispo`.

## Goals / Non-Goals

**Goals:**

- Criar o registro de clero na mesma operação do `POST /pessoa`.
- Manter a pessoa e a projeção consistentes em caso de falha.
- Isolar o mapeamento textual para a futura troca de `situacaoReligiosa` por enum.

**Non-Goals:**

- Preencher diocese/paróquia automaticamente pela pessoa ou pela comunidade. A paróquia da comunidade é derivada do vínculo `pessoaId` → comunidade, não gravada no clero.
- Sincronizar `PATCH /pessoa`.
- Alterar a resposta de `POST /pessoa`.
- Remover `pessoaVisitante`.

## Decisions

### 1. Mapeamento de situação religiosa

- Criar `src/pessoa/clero/situacao-religiosa-clero.ts` com `resolverTabelaClero(descricao: string): 'bispo' | 'presbitero' | null`.
- Normalizar com `normalize('NFD')`, remoção de diacríticos e `toLowerCase()`.
- Mapeamento: `bispo`, `papa`, `cardeal` → `bispo`; `presbitero`, `diacono` → `presbitero`; demais, incluindo `arcebispo`, → `null`.
- O mapeamento fica isolado porque a próxima task do usuário troca `situacaoReligiosa` por enum da lib; a função será o único ponto a ajustar.

### 2. Projeção no `PessoaService.create`

- Injetar `BispoRepository` e `PresbiteroRepository` no `PessoaService` (mesmo módulo, sem dependência circular).
- Após criar a pessoa local e antes de vincular à comunidade, chamar `projetarClero(pessoa, external.nome, situacaoReligiosa, userId)`:
  1. resolver a tabela pela `descricao`;
  2. se não houver tabela, retornar;
  3. consultar `findByPessoaId(pessoa.id)`; se existir, retornar;
  4. criar com `nome: external.nome`, `pessoaId: pessoa.id`, `cadastradoPorId: userId`, `atualizadoPorId: userId`; os demais campos ficam `null`.
- A projeção não altera o retorno de `POST /pessoa`, que continua sendo o `Pessoa` serializado.
- `pessoaId` não é aceito no DTO de criação de pessoa; o vínculo é interno.

### 3. Idempotência

- A consulta prévia por `pessoaId` evita duplicidade no caminho normal.
- Em corrida, a unique `(pessoaId)` da tabela de clero dispara `P2002`; o service trata esse erro específico como “já existe” e segue. A criação da pessoa em si já é protegida por `externalId`/CPF.
- A projeção só ocorre no `POST`; `PATCH /pessoa` não chama o método.

### 4. Compensação e atomicidade

- Se a projeção falhar, `PessoaService` remove a pessoa local (`pessoaRepository.deletePorId`) e repropaga o erro. Nesse ponto ainda não há vínculo com comunidade nem projeção persistida (a falha ocorre na criação do clero), então a compensação é segura.
- Se a projeção for concluída e o vínculo com a comunidade falhar, a compensação existente de `vincularPessoaNaComunidade` passa a remover primeiro a projeção de clero por `pessoaId` e depois a pessoa. Evita registro de clero órfão com `pessoaId` nulo.
- Alternativa considerada: `$transaction` abrangendo pessoa + clero. Rejeitada porque os repositories não expõem client transacional e a compensação é o padrão existente; a operação envolve chamada externa (São Pedro) que não pode entrar na transação.

### 5. Testes

- Unitários da função de mapeamento para todas as descrições, com e sem acento/caixa, incluindo `Arcebispo` → `null`.
- Unitários do `PessoaService.create` com `Bispo`, `Papa`, `Cardeal`, `Presbítero`, `Diácono`, `Leigo`, falha de projeção, falha de comunidade, duplicidade (`findByPessoaId` e `P2002`) e `PATCH` sem projeção.
- E2E de `POST /pessoa` com situação de bispo/presbítero, conferindo `pessoaId` e nome copiado na tabela correspondente.

## Risks / Trade-offs

- **Mapeamento textual** → temporário até o enum fixo da lib; isolado e coberto por testes.
- **`Arcebispo` fora do mapeamento** → decisão explícita do usuário; documentada na spec e pode ser reavaliada em change futuro.
- **Projeção secundária** → falha desfaz a pessoa; se a compensação também falhar, o erro original é propagado e o log registra a inconsistência.
- **`P2002` tratado como sucesso** → só é ignorado quando a violação é da unique `(pessoaId)`; outras violações continuam propagadas.
- **Registro incompleto** → campos específicos ficam nulos e podem ser completados via `/bispo`/`/presbitero`; a resposta de `POST /pessoa` não os expõe.

## Migration Plan

1. Depende do change `criar-crud-bispo-presbitero` aplicado (repositories e unique `pessoaId`).
2. Implementar a função de mapeamento e a projeção; rodar testes unitários.
3. Adicionar os casos e2e; rodar `npm run test:e2e`.
4. Deploy: mudança de código, sem migration.
5. Rollback: reverter o código; os registros de clero já criados permanecem e podem ser removidos manualmente se necessário.

## Open Questions

Nenhuma. O mapeamento de `Arcebispo` fica explicitamente fora por decisão do usuário.