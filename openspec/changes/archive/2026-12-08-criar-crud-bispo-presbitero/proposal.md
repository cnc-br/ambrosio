# Proposal

## Why

As tabelas `bispo` e `presbitero` já existem no schema e a lib `neocatecumenal` `2.6.17` expõe as interfaces `Bispo`/`Presbitero` e os enums `TituloEclesialBispoEnum`, `FuncaoParoquialPresbiteroEnum` e `TipoTelefoneEnum`. Ainda assim, não há API para manter esses cadastros: a única rota existente é `pessoa-visitante`, que é temporária e não cobre os campos específicos. Esta primeira parte entrega os CRUDs sem alterar `GET /pessoa`, sem projeção automática e sem remover a tabela antiga, para manter o change pequeno e reversível.

## What Changes

- Criar o CRUD de bispo em `/bispo`:
  - `POST` (201), `GET /:id` (200), `PATCH /:id` (200) e `DELETE /:id` (204, exclusão **física**).
  - `GET /:id` e `DELETE /:id` respondem 404 quando o id não existe.
- Criar o CRUD de presbítero em `/presbitero` com o mesmo contrato.
- Criar `CreateBispoDto`/`UpdateBispoDto` e `CreatePresbiteroDto`/`UpdatePresbiteroDto` a partir das colunas das tabelas, usando os enums da lib para `tituloEclesial`, `funcaoParoquial` e `tipoTelefone`.
- Adicionar `dioceseId` opcional em `bispo` (o bispo pertence a uma diocese, não a uma paróquia) e `paroquiaId` opcional em `presbitero` (paróquia onde o presbítero trabalha/celebra, que pode ser diferente da paróquia da comunidade). Ambos com FK `onDelete: SetNull` e back-relations em `diocese`/`paroquia`. Os DTOs aceitam os ids opcionais (validados como existentes) e a resposta inclui `diocese`/`paroquia` quando preenchidos.
- Adicionar `@@unique([pessoaId])` em `bispo` e `presbitero` para permitir a projeção idempotente que virá em change posterior. `pessoaId` não é aceito nos DTOs.
- Serializar as respostas com as interfaces `Bispo` e `Presbitero` da lib, omitindo campos opcionais nulos e sem expor `pessoaId`, `pessoa` nem campos de auditoria. A interface `Bispo` já inclui `diocese?`.
- Subir a dependência `neocatecumenal` para `^2.6.17`.
- Adicionar os subjects `bispo` e `presbitero` ao CASL, as entradas no `MODEL_NAME_MAP` e os providers no `PessoaModule`.
- Atualizar `DOMAIN_MODEL.md`, `DOMAIN_GLOSSARY.md` e `PERMISSIONS.md`.
- Atualizar os testes unitários e criar as suítes e2e de `/bispo` e `/presbitero`.

## Capabilities

### New Capabilities

- `bispo`: cadastro, consulta, atualização e exclusão física de bispos em `/bispo`, incluindo validação, enums da lib, vínculo opcional com diocese, autorização CASL e auditoria.
- `presbitero`: cadastro, consulta, atualização e exclusão física de presbíteros em `/presbitero`, incluindo validação, enums da lib, vínculo opcional com a paróquia de trabalho, autorização CASL e auditoria.

### Modified Capabilities

Nenhuma. Este change é aditivo e não altera o comportamento de `pessoa`, `pessoa-visitante` nem da listagem.

## Impact

- `prisma/schema.prisma` e `prisma/migrations/` — `dioceseId` em `bispo`, `paroquiaId` em `presbitero`, back-relations em `diocese`/`paroquia` e `@@unique([pessoaId])`.
- `package.json`/`package-lock.json` — `neocatecumenal` `^2.6.17`.
- `src/pessoa/bispo/` e `src/pessoa/presbitero/` — controllers, services, DTOs, serializers e testes.
- `src/pessoa/repositories/bispo.repository.ts` e `presbitero.repository.ts`.
- `src/pessoa/pessoa.module.ts` — novos controllers/providers.
- `src/casl/casl-ability/casl-ability.service.ts` — subjects `bispo`/`presbitero`.
- `src/commons/constants/constants.ts` — `bispo`/`presbitero` no `MODEL_NAME_MAP`.
- `test/bispo.e2e-spec.ts` e `test/presbitero.e2e-spec.ts`.
- `docs/ai/DOMAIN_MODEL.md`, `docs/ai/DOMAIN_GLOSSARY.md` e `docs/ai/PERMISSIONS.md`.

### Fora deste escopo

- Alterar `GET /pessoa`.
- Criar registros automaticamente no `POST /pessoa`.
- Remover `pessoaVisitante`.
- Preencher automaticamente diocese/paróquia do clero a partir da comunidade ou da pessoa.
- Ligar o bispo a uma paróquia: o vínculo do bispo é com a diocese; a paróquia da comunidade é derivada do vínculo da pessoa com a comunidade.
- Expor `pessoaId` ou o objeto `pessoa`.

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