# Proposal

## Why

A regra PE-002 exige que bispos e presbíteros sem CPF apareçam na listagem de pessoas. Depois do CRUD de `/bispo` e `/presbitero`, os registros existem, mas `GET /pessoa` ainda só mescla `pessoa` e `pessoaVisitante`. Esta parte adiciona o clero à listagem sem remover a rota/tabela antiga, mantendo o change pequeno e sem quebrar clientes de `PESSOA_VISITANTE` antes da hora.

## What Changes

- Alterar `GET /pessoa` para mesclar `pessoa`, `bispo`, `presbitero` e, temporariamente, `pessoaVisitante`.
- Adicionar os valores `BISPO` e `PRESBITERO` ao discriminador `origem`. Os valores `PESSOA` e `PESSOA_VISITANTE` continuam existindo até o change de remoção.
- Incluir no item de bispo os campos da interface da lib e a `diocese` quando preenchida; no item de presbítero, os campos da lib e a `paroquia` de trabalho quando preenchida.
- **Não repetir** bispos/presbíteros com `pessoaId` preenchido: a pessoa correspondente já aparece como `PESSOA`. Sem essa deduplicação, o mesmo indivíduo apareceria duas vezes depois da projeção automática.
- Aplicar `page`/`limit` sobre as quatro origens, ordenando por `createdAt` decrescente e desempatando por `origem`/`id`.
- Manter os filtros `cpf` e `externalId` restritos a `pessoa`, sem retornar bispos, presbíteros ou visitantes.
- Atualizar `PE-002` em `docs/ai/BUSINESS_RULES.md` para documentar as novas origens e a deduplicação.
- Adicionar/ajustar testes unitários e e2e da listagem.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `pessoa`: `GET /pessoa` passa a incluir bispos e presbíteros com as origens `BISPO`/`PRESBITERO`, mantendo temporariamente a origem `PESSOA_VISITANTE`; a paginação e os filtros passam a considerar as novas origens.

## Impact

- `src/pessoa/pessoa.service.ts` — `findAll` busca as novas fontes e monta a página global.
- `src/pessoa/pessoa.service.spec.ts` — testes da listagem mista e da deduplicação.
- `test/pessoa/pessoa-listagem.e2e-spec.ts` — casos com `origem` `BISPO`/`PRESBITERO`, deduplicação e filtros.
- `docs/ai/BUSINESS_RULES.md` — PE-002.
- Sem alteração de schema, migration, DTO, CASL ou rotas.

### Fora deste escopo

- Remover `pessoaVisitante` e a origem `PESSOA_VISITANTE`.
- Projetar registros no `POST /pessoa`.
- Preencher diocese/paróquia automaticamente pela comunidade.
- Alterar o detalhe `GET /pessoa/:id`.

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
- `openspec/specs/pessoa-visitante/spec.md`
- `openspec/specs/testes-e2e/spec.md`