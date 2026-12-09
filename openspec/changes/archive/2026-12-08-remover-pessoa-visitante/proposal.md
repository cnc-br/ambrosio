# Proposal

## Why

Com os CRUDs de `/bispo` e `/presbitero`, a listagem de clero em `GET /pessoa` e a projeção automática no `POST /pessoa`, a rota e a tabela `pessoaVisitante` ficaram redundantes. Manter as duas modelagens duplica conceitos, conserva campos que não existem mais no domínio e confunde clientes com a origem `PESSOA_VISITANTE`. Esta parte remove a estrutura antiga por completo.

## What Changes

- **BREAKING** Remover a rota `pessoa-visitante` (`POST`, `GET /:id`, `PATCH /:id`, `DELETE /:id`), controller, service, repository, DTOs, serializer, testes unitários e e2e.
- **BREAKING** Remover `model pessoaVisitante` e `enum tipoPessoaVisitante` por migration versionada, **sem backfill**.
- Remover `pessoaVisitante` do `PessoaService.findAll`, mantendo as origens `PESSOA`, `BISPO` e `PRESBITERO`.
- Remover o subject `pessoaVisitante` do CASL e as regras de leitura/escrita correspondentes.
- Remover `pessoavisitante` do `MODEL_NAME_MAP`, mantendo `bispo`/`presbitero`.
- Remover as back-relations de `pessoaVisitante` em `diocese`, `paroquia` e `user`.
- Atualizar a documentação de domínio:
  - `DECISIONS.md`: D-F02 passa a implementada; D-007 permanece como decisão vigente.
  - `DATA_INTEGRITY.md`: remover as FKs de `pessoaVisitante` e DI-006; manter DI-012.
  - `BUSINESS_RULES.md`: PE-002 sem `PESSOA_VISITANTE`.
  - `DOMAIN_MODEL.md`/`DOMAIN_GLOSSARY.md`: remover referências à pessoa visitante, se houver.
- Atualizar os testes da listagem e remover a suíte e2e de `/pessoa-visitante`.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `pessoa`: `GET /pessoa` deixa de retornar `PESSOA_VISITANTE`; a paginação e os filtros passam a considerar apenas `PESSOA`, `BISPO` e `PRESBITERO`.
- `pessoa-visitante`: capability removida integralmente (rota, tabela, enum, CASL, requisitos e testes).

## Impact

- `prisma/schema.prisma` e `prisma/migrations/` — remoção de `pessoaVisitante`/`tipoPessoaVisitante`.
- `src/pessoa/visitante/` e `src/pessoa/repositories/pessoa-visitante.repository.ts` — removidos.
- `src/pessoa/pessoa.module.ts` — remoção dos providers/controllers antigos.
- `src/pessoa/pessoa.service.ts` — remoção da fonte de visitantes.
- `src/casl/casl-ability/casl-ability.service.ts` — remoção de `pessoaVisitante`.
- `src/commons/constants/constants.ts` — remoção de `pessoavisitante`.
- `test/pessoa/pessoa-visitante.e2e-spec.ts` — removido.
- `test/pessoa/pessoa-listagem.e2e-spec.ts` — sem visitantes.
- `docs/ai/DECISIONS.md`, `docs/ai/DATA_INTEGRITY.md`, `docs/ai/BUSINESS_RULES.md`, `docs/ai/DOMAIN_MODEL.md`, `docs/ai/DOMAIN_GLOSSARY.md`.
- Depende dos changes `criar-crud-bispo-presbitero`, `listar-clero-em-pessoas` e `projetar-clero-no-cadastro-pessoa` aplicados.

### Fora deste escopo

- Alterar as rotas de bispo/presbítero.
- Alterar a projeção automática.
- Backfill de dados de `pessoaVisitante`.
- Restauração de registros removidos.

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