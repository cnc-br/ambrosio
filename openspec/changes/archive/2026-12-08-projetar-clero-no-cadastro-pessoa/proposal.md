# Proposal

## Why

Quando uma pessoa é cadastrada com situação religiosa de bispo ou presbítero, o registro correspondente em `bispo`/`presbitero` precisa existir para concentrar os dados eclesiásticos específicos. Hoje o `POST /pessoa` cria apenas `pessoa`; esta parte adiciona a projeção automática sem preencher diocese/paróquia: o vínculo com a comunidade é representado pelo `pessoaId`, e a paróquia da comunidade é derivada desse vínculo.

## What Changes

- Alterar `POST /pessoa` para criar também um registro em `bispo` ou `presbitero` conforme a `situacaoReligiosa` efetiva:
  - `Bispo`, `Papa` ou `Cardeal` → `bispo`;
  - `Presbítero` ou `Diácono` → `presbitero`;
  - demais (incluindo `Arcebispo`) → nenhum registro.
- Copiar `nome` (do cadastro externo) e `pessoaId`; os demais campos ficam nulos. A autoria é gravada a partir do usuário autenticado.
- A sincronização ocorre **somente no `POST /pessoa`**; `PATCH /pessoa` não cria, atualiza nem remove registros de clero.
- Garantir idempotência por `pessoaId` (consulta prévia e tratamento de `P2002`), usando a unique criada no change 1.
- Se a projeção falhar, desfazer a pessoa local; se o vínculo com a comunidade falhar depois, remover também a projeção antes de excluir a pessoa.
- Atualizar `DATA_INTEGRITY.md` com DI-012 e `DECISIONS.md` com a decisão D-007.
- Adicionar testes unitários e e2e do cadastro automático.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `pessoa`: `POST /pessoa` passa a criar automaticamente o registro de bispo ou presbítero correspondente à situação religiosa.

## Impact

- `src/pessoa/pessoa.service.ts` — projeção, compensações e injeção dos repositories de clero.
- `src/pessoa/pessoa.service.spec.ts` — testes de criação, mapeamento, idempotência e compensação.
- `src/pessoa/clero/situacao-religiosa-clero.ts` — função de mapeamento.
- `test/pessoa/pessoa-create.e2e-spec.ts` — casos de criação com situação de bispo/presbítero.
- `docs/ai/DATA_INTEGRITY.md` — DI-012.
- `docs/ai/DECISIONS.md` — D-007.
- Depende do change `criar-crud-bispo-presbitero` (tabelas, repositories e unique `pessoaId`).
- Sem alteração de schema, DTO de pessoa, rotas de clero ou listagem.

### Fora deste escopo

- Preencher diocese/paróquia automaticamente pela pessoa ou pela comunidade. A paróquia da comunidade é derivada do vínculo `pessoaId` → comunidade, não gravada no clero.
- Sincronizar `PATCH /pessoa`.
- Remover `pessoaVisitante`.
- Alterar a resposta de `POST /pessoa` para incluir o registro de clero.

## Domínio consultado

- `docs/ai/PROJECT_CONTEXT.md`
- `docs/ai/ARCHITECTURE.md`
- `docs/ai/BUSINESS_RULES.md`
- `docs/ai/DOMAIN_GLOSSARY.md`
- `docs/ai/DOMAIN_MODEL.md`
- `docs/ai/PERMISSIONS.md`
- `docs/ai/DECISIONS.md`
- `docs/ai/DATA_INTEGRITY.md`
- `docs/ai/WORKFLOW.md`
- `openspec/specs/pessoa/spec.md`
- `openspec/specs/testes-e2e/spec.md`