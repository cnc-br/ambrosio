# Proposal

## Why

Quando um catecumenato precisa mudar de comunidade — faltas constantes, casamento com alguém de outra comunidade — a pessoa precisaria sair de uma comunidade e ser cadastrada em outra, sem uma operação única. Hoje só existem `POST /comunidade/:id/pessoa/:pessoaId` (adicionar) e `DELETE /comunidade/:id/pessoa/:pessoaId` (remover), o que obriga duas chamadas, deixa a pessoa sem comunidade no intervalo e não trata o casal, que no Caminho nunca se separa (`pessoaCasal`). Além disso, a mesma operação precisa cobrir o cadastro feito na comunidade errada (ex.: era a comunidade 4, cadastraram na 1), que **não** deve virar histórico porque o vínculo nunca deveria ter existido.

## What Changes

- **Nova rota `PATCH /comunidade/:idDestino/pessoa/:pessoaId`** — move a pessoa para a comunidade de destino em uma única operação: trata o vínculo ativo de origem e cria/reativa o vínculo na comunidade de destino.
- **Motivo da movimentação** — corpo opcional `{ motivo?: "TRANSFERENCIA" | "CORRECAO_CADASTRO" }`, com `TRANSFERENCIA` como padrão.
  - `TRANSFERENCIA` (mudança real de comunidade): **encerra** o vínculo de origem com `dataSaida`, **preservando o histórico** da comunidade de origem.
  - `CORRECAO_CADASTRO` (a pessoa foi cadastrada na comunidade errada): **remove** o vínculo de origem, sem gerar histórico, e cria/reativa o vínculo no destino.
- **Casal sempre junto** — quando a pessoa movida possui cônjuge em `pessoaCasal` com vínculo ativo, o cônjuge é movido junto para o mesmo destino na mesma transação, nos dois motivos, sem exigir edição individual de cada pessoa. O cônjuge só é movido quando já possui vínculo ativo; quem não tem vínculo ativo permanece como está.
- **Atomicidade** — encerramento/remoção do vínculo de origem e criação/reativação no destino, para a pessoa e para o cônjuge, ocorrem em uma única transação; se qualquer etapa falhar, nenhum vínculo é alterado.
- **Escopo de atualização** — a operação exige permissão de atualização de comunidade e valida o escopo de atualização do usuário para a comunidade de destino, para a pessoa e para o cônjuge (paróquias do `SECRETARIA_PAROQUIA` ou paróquias das regiões do `SECRETARIA_CNC`; `ADMIN` irrestrito). Comunidade ou pessoa inexistente responde 404; fora do escopo responde 403.
- **Destino é qualquer comunidade no escopo** — a comunidade de destino pode estar em outra paróquia; não há restrição de mesma paróquia.
- **Sem campo `observacao` de cadastro errado** — o erro é tratado pelo `motivo` da operação, sem texto livre no vínculo (o `observacao` existente permanece reservado ao uso atual).
- **Documentação de domínio** — `docs/ai/BUSINESS_RULES.md`, `docs/ai/DOMAIN_MODEL.md`, `docs/ai/DATA_INTEGRITY.md`, `docs/ai/PERMISSIONS.md`, `docs/ai/DECISIONS.md` e `docs/ai/GLOSSARY/COMUNIDADE.md` registram a movimentação, o motivo, a regra de casal junto e a operação atômica.

## Capabilities

### New Capabilities

- _Nenhuma._

### Modified Capabilities

- `comunidade`: passa a existir a movimentação de uma pessoa (e do cônjuge vinculado) entre comunidades em uma única operação, com motivo `TRANSFERENCIA` (encerra a origem preservando histórico) ou `CORRECAO_CADASTRO` (remove a origem sem histórico) e vínculo de destino criado/reativado de forma atômica.
- `escopo-acesso-paroquia`: a movimentação passa a validar o escopo de atualização do usuário sobre a comunidade de destino, sobre a pessoa e sobre o cônjuge antes de qualquer escrita, distinguindo 404 de 403.

## Domínio consultado

- `docs/ai/PROJECT_CONTEXT.md`
- `docs/ai/ARCHITECTURE.md`
- `docs/ai/BUSINESS_RULES.md`
- `docs/ai/DOMAIN_GLOSSARY.md`
- `docs/ai/GLOSSARY/COMUNIDADE.md`
- `docs/ai/DOMAIN_MODEL.md`
- `docs/ai/PERMISSIONS.md`
- `docs/ai/DECISIONS.md`
- `docs/ai/DATA_INTEGRITY.md` (DI-001, DI-002, DI-003)
- `docs/ai/WORKFLOW.md`
- `openspec/specs/comunidade/spec.md`
- `openspec/specs/escopo-acesso-paroquia/spec.md`
- `openspec/specs/pessoa/spec.md`

## Impact

- `src/comunidade/comunidade.controller.ts` — nova rota `PATCH /comunidade/:idDestino/pessoa/:pessoaId` com `AuthGuard`, `RoleGuard`, `@CurrentUser('id')`, `ParseIntPipe` (406 em id não numérico) e anotações Swagger.
- `src/comunidade/comunidade.service.ts` — novo método de movimentação reutilizando `validarComunidadeDentroDoEscopoDeAtualizacao`, `validarPessoaDentroDoEscopoDeAtualizacao` e a nova `validarCasal`/busca de cônjuge; aplica o `motivo` (encerrar com `dataSaida` ou remover) e executa a operação em `$transaction`.
- `src/comunidade/dto/mover-pessoa.dto.ts` (novo) — `motivo` opcional com `@IsEnum`, restrito a `TRANSFERENCIA` e `CORRECAO_CADASTRO`; valor inválido responde 400.
- `src/comunidade/comunidade.module.ts` — sem novos providers (usa `PrismaService` e serviços já injetados); ajustar apenas se a movimentação for extraída para um serviço/repositório dedicado.
- Sem alteração de schema Prisma ou migration: `comunidadePessoa` e `pessoaCasal` já existem com unique, FK, `dataSaida` e auditoria.
- Testes unitários (`src/comunidade/comunidade.service.spec.ts`, `src/comunidade/comunidade.controller.spec.ts`) e e2e (`test/comunidade/*.e2e-spec.ts`) cobrindo 200, 400 (motivo inválido), 403, 404, 406, o histórico na transferência, a remoção sem histórico na correção e a regra de casal.
- `docs/ai/BUSINESS_RULES.md`, `docs/ai/DOMAIN_MODEL.md`, `docs/ai/DATA_INTEGRITY.md`, `docs/ai/PERMISSIONS.md`, `docs/ai/DECISIONS.md`, `docs/ai/GLOSSARY/COMUNIDADE.md`.
