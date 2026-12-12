# Proposal

## Why

Hoje uma equipe de catequistas é cadastrada sem informar quais paróquias ela atende, o que impede saber qual equipe catequiza cada comunidade e permite que o `SECRETARIA_CNC` monte equipes sem relação com as paróquias da sua região. A equipe passa a ter vínculo explícito com as paróquias atendidas, validado contra o escopo regional de quem cadastra.

## What Changes

- **Novo vínculo `equipeParoquia`** — tabela de associação entre `equipe` e `paroquia`, com unique `(equipeId, paroquiaId)`, campos de auditoria e `onDelete: Cascade` em ambos os lados. Uma equipe pode atender várias paróquias; uma paróquia pode ser atendida por várias equipes.
- **BREAKING — payload obrigatório** — `POST /equipe` e `PATCH /equipe` passam a exigir `paroquias: number[]` com ao menos uma paróquia. Corpo sem o campo ou com array vazio responde 400.
- **Validação de escopo regional** — cada paróquia do payload precisa existir (404) e pertencer a um setor de região vinculada ao usuário (403). A validação ocorre antes de qualquer escrita; `ADMIN` é irrestrito. O caminho de escopo é `paroquia.setor.regiao.usuarioRegioes` (mesma projeção já usada pelo CASL); a diocese não define o escopo territorial.
- **Escopo na edição/exclusão** — `PATCH /equipe/:id` e `DELETE /equipe/:id` passam a exigir que as paróquias atuais da equipe estejam nas regiões do usuário (403 caso contrário) e equipe inexistente responde 404. `ADMIN` continua irrestrito.
- **Substituição do conjunto na edição** — `PATCH` trata `paroquias` como a lista completa: remove vínculos das paróquias ausentes e cria os novos, em transação com a atualização da equipe e dos vínculos de pessoas.
- **Respostas com paróquias** — `GET /equipe`, `GET /equipe/:id`, `POST /equipe` e `PATCH /equipe` passam a retornar `paroquias` ao lado de `pessoas`.
- **`EquipeRepository`** — criação da classe de repositório do módulo de equipe (padrão de `src/pessoa/repositories`) e refatoração do `EquipeService` para consumi-la, separando validações de escopo, orquestração e acesso a dados.
- **Documentação de domínio** — `docs/ai/BUSINESS_RULES.md`, `docs/ai/PERMISSIONS.md`, `docs/ai/DECISIONS.md`, `docs/ai/DATA_INTEGRITY.md`, `docs/ai/DOMAIN_GLOSSARY.md` e `docs/ai/DOMAIN_MODEL.md` registram o vínculo com paróquias, a validação regional e a nova tabela.

## Capabilities

### New Capabilities

- _Nenhuma._

### Modified Capabilities

- `equipe`: o cadastro/edição passa a exigir as paróquias atendidas, com validação de escopo regional na gravação, leitura e exclusão, e as respostas passam a expor `paroquias`.

## Domínio consultado

- `docs/ai/PROJECT_CONTEXT.md`
- `docs/ai/ARCHITECTURE.md`
- `docs/ai/BUSINESS_RULES.md`
- `docs/ai/DOMAIN_GLOSSARY.md`
- `docs/ai/GLOSSARY/COMUNIDADE.md`
- `docs/ai/DOMAIN_MODEL.md`
- `docs/ai/PERMISSIONS.md`
- `docs/ai/DECISIONS.md`
- `docs/ai/DATA_INTEGRITY.md`
- `docs/ai/WORKFLOW.md`
- `openspec/specs/equipe/spec.md`

## Impact

- `prisma/schema.prisma` + migration versionada — novo model `equipeParoquia`, relações `equipe.paroquias` e `paroquia.equipes`, unique e índices.
- `src/equipe/dto/create-equipe.dto.ts` e `update-equipe.dto.ts` — `paroquias: number[]` obrigatório e não vazio, ids positivos e sem duplicidade.
- `src/equipe/equipe.service.ts` — validação de paróquias e de escopo da equipe, sincronização do conjunto de paróquias e refatoração em funções com responsabilidade única.
- `src/equipe/equipe.repository.ts` (novo) — consultas e transações de `equipe`, `equipePessoa` e `equipeParoquia`.
- `src/equipe/equipe.module.ts` e `src/equipe/equipe.serializer.ts` — provisão do repositório e exposição de `paroquias` (projeção `PAROQUIA_BASICA_SELECT`).
- Reutilização de `accessibleBy(ability, 'read').paroquia` para o escopo regional — sem mudança na matriz de permissões do CASL.
- Testes unitários (`equipe.service.spec.ts`, `equipe.repository.spec.ts`) e e2e (`test/equipe.e2e-spec.ts`, `test/secretaria-cnc-regiao.e2e-spec.ts`).
- `docs/ai/BUSINESS_RULES.md`, `docs/ai/PERMISSIONS.md`, `docs/ai/DECISIONS.md`, `docs/ai/DATA_INTEGRITY.md`.
- `neocatecumenal` atualizado para `^2.6.18`, cujo tipo `Equipe` já inclui `paroquias`; o serializer usa o tipo do pacote diretamente.
