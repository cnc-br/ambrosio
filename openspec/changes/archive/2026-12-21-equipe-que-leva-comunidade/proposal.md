# Proposal

## Why

No Caminho Neocatecumenal, "catequistas" tem dois significados distintos: os catequistas eleitos pela própria comunidade (carisma vinculado, a partir do 2º Escrutínio) e a **equipe de catequistas que evangeliza e leva a comunidade**, formada normalmente por pessoas de fora dela. Hoje o sistema não registra a equipe atual da comunidade em `comunidade`; o único vínculo de equipe com a comunidade está em `comunidadeEtapa.equipeId`, que precisa passar a significar apenas o histórico da equipe que conduziu cada etapa. Sem separar os dois conceitos, não é possível saber qual equipe leva a comunidade hoje nem distinguir essa informação do histórico de etapas.

## What Changes

- **Novo campo `comunidade.equipeId`** — inteiro opcional (`Int?`), FK para `equipe` com `onDelete: Restrict`, índice e relação inversa em `equipe`. Representa a **equipe que leva a comunidade** (equipe atual), e pode ser nulo quando a comunidade não tiver equipe definida.
- **`DELETE /equipe/:id` bloqueado quando a equipe está vinculada a uma comunidade** — se existir comunidade com `equipeId` apontando para a equipe, a exclusão responde `409 Conflict` sem remover a equipe nem seus vínculos; a regra é garantida também no banco pela FK `onDelete: Restrict`. A equipe só pode ser excluída após a comunidade ser editada para outro `equipeId` ou `null`.
- **`POST /comunidade` e `PATCH /comunidade/:id` aceitam `equipeId`** — inteiro positivo opcional; no `PATCH`, `null` limpa a equipe atual e a omissão preserva o valor existente. Equipe inexistente → 404. A gravação segue a permissão de atualização de comunidade e o escopo por paróquia/região já existentes.
- **Respostas de comunidade expõem `equipeQueLevaComunidade`** — `POST /comunidade`, `PATCH /comunidade/:id`, `GET /comunidade` e `GET /comunidade/:id` passam a retornar `equipeQueLevaComunidade` conforme o contrato `Comunidade` da nova versão da lib `neocatecumenal`: um objeto `Equipe` serializado (mesmo contrato de `/equipe`) quando há equipe definida, ou `null` quando ausente, sem alterar o restante do contrato.
- **`comunidadeEtapa.equipeId` permanece opcional, com semântica histórica** — continua aceito em `POST`/`PATCH /comunidade/:comunidadeId/etapa`, mas passa a ser documentado como histórico da equipe de catequistas que fez aquela etapa nova na comunidade; não define nem altera a equipe atual de `comunidade`.
- **Domínio atualizado em `docs/ai/`** — glossário, modelo de domínio, regras de negócio, permissões, integridade de dados e decisões passam a distinguir catequistas eleitos pela comunidade de equipe que leva a comunidade, registrar a regra geral de que a equipe não é formada por pessoas da própria comunidade e documentar `comunidade.equipeId` e o caráter histórico de `comunidadeEtapa.equipeId`.
- **Não há validação automática de sobreposição de membros nesta change** — a regra geral de domínio (equipe não composta por pessoas daquela comunidade) fica registrada em `docs/ai/`; bloqueio automático entre `equipePessoa` e `comunidadePessoa` fica fora do escopo.

## Capabilities

### New Capabilities

- _Nenhuma._

### Modified Capabilities

- `comunidade`: a comunidade passa a possuir `equipeId` opcional (equipe atual que a leva), editável nas rotas de comunidade e exposto na resposta como `equipeQueLevaComunidade` (objeto `Equipe` ou `null`); o `equipeId` de `comunidadeEtapa` passa a ter caráter histórico e não define a equipe atual.
- `equipe`: a exclusão de equipe passa a ser bloqueada com `409 Conflict` quando houver comunidade vinculada por `comunidade.equipeId`, preservando a equipe e seus vínculos.

## Impact

- `prisma/schema.prisma` + migration versionada — `comunidade.equipeId Int?`, relação `equipe` (`onDelete: Restrict`), `@@index([equipeId])` e relação inversa `equipe.comunidades`.
- `src/comunidade/dto/create-comunidade.dto.ts` e `update-comunidade.dto.ts` — `equipeId` opcional (inteiro positivo; `null` aceito para limpar).
- `src/comunidade/comunidade.service.ts` — validação de existência da equipe e persistência/limpeza de `equipeId` em `create`/`update`; inclusão de `equipe` com suas relações (`EQUIPE_DETALHE_INCLUDE`) em `findAll`/`findOne`; sem derivar a equipe atual de `comunidadeEtapa`.
- `src/comunidade/comunidade.serialize.ts` — exposição de `equipeQueLevaComunidade` como objeto `Equipe` serializado (reutilizando `serializeEquipeResponse`) ou `null`, com tipo local compatível com `Comunidade` da lib `neocatecumenal`.
- `neocatecumenal` (nova versão) — usar o atributo `Comunidade.equipeQueLevaComunidade: Equipe` já disponível na lib; confirmar/atualizar a dependência no `package.json`/lock para uma versão que o contenha.
- `src/comunidade/etapa/` — comentários/Swagger deixando explícito que `equipeId` é histórico e opcional, sem mudança de persistência.
- `src/equipe/equipe.service.ts` e `src/equipe/equipe.repository.ts` — verificação de comunidades vinculadas antes da exclusão e conversão de violação de FK (`P2003`) em `409 Conflict`.
- Testes unitários (`comunidade.service.spec.ts`, `comunidade.serialize.spec.ts`, `etapa-comunidade.service.spec.ts`, `equipe.service.spec.ts`, `equipe.repository.spec.ts`) e e2e (`test/comunidade.e2e-spec.ts`, `test/equipe.e2e-spec.ts`) para persistência, limpeza, 404, 400, semântica histórica, objeto `equipeQueLevaComunidade` e bloqueio de exclusão.
- `docs/ai/BUSINESS_RULES.md` (novos `CO-003` e restrição em `EQ-003`), `docs/ai/DOMAIN_GLOSSARY.md`, `docs/ai/GLOSSARY/COMUNIDADE.md`, `docs/ai/DOMAIN_MODEL.md`, `docs/ai/PERMISSIONS.md`, `docs/ai/DATA_INTEGRITY.md` (novo `DI-015`), `docs/ai/DECISIONS.md` (novo `D-013`) e `openspec/specs/comunidade/spec.md` e `openspec/specs/equipe/spec.md` após sincronização.

## Domínio consultado

- `docs/ai/PROJECT_CONTEXT.md`
- `docs/ai/ARCHITECTURE.md`
- `docs/ai/BUSINESS_RULES.md` (CO-001, CO-002, EQ-001, EQ-003, EQ-004)
- `docs/ai/DOMAIN_GLOSSARY.md` (Comunidade, Etapa, Carisma, Equipe)
- `docs/ai/GLOSSARY/COMUNIDADE.md`
- `docs/ai/DOMAIN_MODEL.md` (Comunidade, Movimentação entre comunidades, Equipe)
- `docs/ai/PERMISSIONS.md` (Comunidade, Equipe)
- `docs/ai/DECISIONS.md` (D-004, D-008, D-009, D-012)
- `docs/ai/DATA_INTEGRITY.md` (DI-001, DI-009, DI-013)
- `docs/ai/WORKFLOW.md`
- `openspec/specs/comunidade/spec.md`
- `openspec/specs/equipe/spec.md`
- `openspec/specs/testes-e2e/spec.md`
