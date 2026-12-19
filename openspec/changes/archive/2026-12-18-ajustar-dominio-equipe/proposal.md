# Proposal

## Why

O cadastro de equipe hoje recebe uma `descricao` livre (até 80 caracteres), não identifica a pessoa responsável e não distingue equipes de uma mesma comunidade. Isso impede que a equipe seja reconhecida de forma única na comunidade e deixa a descrição sujeita a digitação inconsistente. A descrição passa a ser derivada de dados do domínio (paróquia, comunidade, número da equipe e nome do responsável) e o responsável passa a ser obrigatório em novos cadastros e edições.

## What Changes

- **Novo campo `numeroEquipeNaComunidade`** — inteiro positivo, `NOT NULL DEFAULT 1` em `equipe`; identifica a equipe dentro da comunidade. `POST` aplica o default quando o campo é omitido, e `PATCH` aceita o campo opcional (não aceita zero/negativo).
- **Novo campo `responsavelId`** — FK opcional para `pessoa` (`onDelete: SetNull`), com índice. Nullable apenas para equipes legadas já existentes; novos cadastros e toda edição exigem o responsável.
- **`descricao` passa a ter 200 caracteres** — `VarChar(200)` no banco, sem backfill: equipes legadas mantêm o texto atual até serem editadas.
- **BREAKING — `descricao` sai do payload** — `POST /equipe` e `PATCH /equipe` deixam de aceitar `descricao` no corpo; se enviada, é ignorada. O servidor monta `"{paróquia} - Com. {número da comunidade} - Equipe {numeroEquipeNaComunidade} - (Responsável: {nome do responsável})"`.
- **Responsável obrigatório na gravação** — `POST /equipe` exige `responsavelId`; `PATCH /equipe/:id` também exige (inclusive para regularizar equipes legadas). O responsável precisa existir (404), estar no escopo de atualização do usuário (403), constar em `pessoas` (400) e ter vínculo ativo com comunidade (400).
- **Descrição derivada da comunidade ativa do responsável** — a paróquia e o número da comunidade usados na descrição vêm do vínculo ativo (`dataSaida` nula) do responsável, independentemente das paróquias atendidas pela equipe. Sem comunidade ativa, a gravação responde 400.
- **Limite de 200 caracteres** — se a descrição gerada exceder 200 caracteres, a gravação responde 400 sem gravar equipe nem vínculos.
- **Respostas ampliadas** — `GET /equipe`, `GET /equipe/:id`, `POST /equipe` e `PATCH /equipe` passam a expor `numeroEquipeNaComunidade` e `responsavelId`, além da `descricao` gerada, sem expor `cadastradoPorId`/`atualizadoPorId`.

## Capabilities

### New Capabilities

- _Nenhuma._

### Modified Capabilities

- `equipe`: cadastro e edição passam a exigir o responsável, a receber o número da equipe na comunidade e a gerar a descrição automaticamente; as respostas expõem os novos campos.

## Domínio consultado

- `docs/ai/PROJECT_CONTEXT.md`
- `docs/ai/ARCHITECTURE.md`
- `docs/ai/BUSINESS_RULES.md` (EQ-001, EQ-002, EQ-003, EQ-004)
- `docs/ai/DOMAIN_GLOSSARY.md`
- `docs/ai/GLOSSARY/COMUNIDADE.md`
- `docs/ai/DOMAIN_MODEL.md`
- `docs/ai/PERMISSIONS.md`
- `docs/ai/DECISIONS.md` (D-008, D-009)
- `docs/ai/DATA_INTEGRITY.md` (DI-001, DI-013)
- `docs/ai/WORKFLOW.md`
- `openspec/specs/equipe/spec.md`

## Impact

- `prisma/schema.prisma` + migration versionada — `equipe.numeroEquipeNaComunidade` (`Int @default(1)`), `equipe.responsavelId` (`Int?`), relação nomeada com `pessoa` (`onDelete: SetNull`), índice de `responsavelId` e `descricao` para `@db.VarChar(200)`; relação inversa em `pessoa`.
- `src/equipe/dto/create-equipe.dto.ts` e `update-equipe.dto.ts` — remoção de `descricao`, inclusão de `numeroEquipeNaComunidade` e `responsavelId`.
- `src/equipe/equipe.service.ts` — validação do responsável (existência, escopo e vínculo em `pessoas`), leitura da comunidade ativa e composição da descrição; erro 400 quando a descrição exceder 200 caracteres.
- `src/equipe/equipe.repository.ts` — include do responsável, persistência dos novos campos e seleção da comunidade/paróquia do responsável na mesma transação.
- `src/equipe/equipe.serializer.ts` — exposição de `numeroEquipeNaComunidade` e `responsavelId`.
- `src/equipe/equipe.module.ts` — dependências já disponíveis (`PessoaService`); avaliar consulta de comunidade ativa via repositório próprio.
- `node_modules/neocatecumenal` / `package.json` — o tipo `Equipe` precisa incluir os novos campos (atualização da lib).
- Testes unitários (`equipe.service.spec.ts`, `equipe.repository.spec.ts`, `equipe.serializer.spec.ts`) e e2e (`test/equipe.e2e-spec.ts`, `test/secretaria-cnc-regiao.e2e-spec.ts`).
- `docs/ai/BUSINESS_RULES.md` (EQ-001/EQ-003/EQ-004), `docs/ai/PERMISSIONS.md`, `docs/ai/DOMAIN_MODEL.md`, `docs/ai/DOMAIN_GLOSSARY.md`, `docs/ai/DECISIONS.md` (nova decisão), `docs/ai/DATA_INTEGRITY.md` (DI-001/DI-013) e `openspec/specs/equipe/spec.md` após sincronização.
