# Tasks

## 1. Modelo e migration (`CO-003`, `EQ-003`, `DI-015`)

- [x] 1.1 Em `prisma/schema.prisma`, adicionar `comunidade.equipeId Int?`, a relação `equipe equipe? @relation("ComunidadeEquipe", fields: [equipeId], references: [id], onDelete: Restrict)`, `@@index([equipeId])` e a relação inversa `equipe.comunidades comunidade[] @relation("ComunidadeEquipe")`; validar com `npx prisma validate`.
- [x] 1.2 Gerar a migration versionada com `npx prisma migrate dev --name adicionar_equipe_comunidade` e conferir no SQL a coluna nullable, a FK `ON DELETE RESTRICT` e o índice; rodar `npm run generate` e `npx tsc --noEmit`.
- [x] 1.3 Atualizar `docs/ai/DOMAIN_MODEL.md` (Comunidade com `equipeId`/relação com Equipe e exclusão de Equipe bloqueada quando vinculada) e `docs/ai/DATA_INTEGRITY.md` (novo `DI-015`, `comunidade.equipe` em `Restrict` e correção da linha de `comunidadeEtapa.equipe` para `SetNull`); verificar por `grep` que os documentos citam `comunidade.equipeId` e o comportamento `Restrict`.
- [x] 1.4 Confirmar/atualizar a dependência `neocatecumenal` para uma versão com `Comunidade.equipeQueLevaComunidade: Equipe` (2.6.24 ou superior), ajustando o lock se necessário; verificar em `node_modules/neocatecumenal/dist/Caminho/Comunidade.d.ts` que o atributo existe e usar o tipo da lib sem extensão própria para o campo.

## 2. Domínio e documentação (`CO-003`, `EQ-003`, `DI-015`)

- [x] 2.1 Registrar em `docs/ai/BUSINESS_RULES.md` o novo `CO-003` (equipe atual em `comunidade.equipeId` opcional, exposta na API como `equipeQueLevaComunidade`, `comunidadeEtapa.equipeId` como histórico opcional e regra geral de que a equipe não é formada por pessoas da comunidade), e atualizar `docs/ai/DOMAIN_GLOSSARY.md` e `docs/ai/GLOSSARY/COMUNIDADE.md` distinguindo catequistas eleitos pela comunidade de "equipe que leva a comunidade"; verificar que o glossário cita os dois significados, o vínculo atual/histórico e o atributo `equipeQueLevaComunidade`.
- [x] 2.2 Atualizar `docs/ai/BUSINESS_RULES.md` (`EQ-003`: bloqueio de exclusão de equipe vinculada a comunidade com 409), `docs/ai/PERMISSIONS.md` (definição de `equipeId` segue a permissão e o escopo de atualização da comunidade; `DELETE /equipe/:id` responde 409 quando há comunidade vinculada) e adicionar `D-013` em `docs/ai/DECISIONS.md` com a separação dos conceitos, o campo em `comunidade`, o `onDelete: Restrict` e o 409 na exclusão de equipe vinculada; verificar por `grep` que os documentos citam `equipeId`, `CO-003` e `409`.

## 3. DTOs, validação e persistência (`CO-003`, `DI-015`)

- [x] 3.1 Escrever unitários em `src/comunidade/comunidade.service.spec.ts` e casos e2e em `test/comunidade.e2e-spec.ts` para `equipeId`: criação com/sem equipe, edição com inteiro, `null`, omissão, equipe inexistente (404), valor inválido (400) e comunidade fora do escopo (403); rodar e confirmar que falham (red).
- [x] 3.2 Adicionar `equipeId?: number | null` em `CreateComunidadeDto` com `@IsOptional()`, `@IsInt()` e `@IsPositive()`, garantindo herança em `UpdateComunidadeDto` (`equipeId` válido, `null`, zero/negativo e não inteiro); verificar os 400 de validação com `npm run test:e2e -- comunidade`.
- [x] 3.3 Em `ComunidadeService.create`, validar a existência da equipe após o escopo da paróquia e gravar `equipeId ?? null`; em `update`, validar após `validarComunidadeDentroDoEscopoDeAtualizacao` distinguindo omissão (preserva), `null` (limpa) e inteiro (grava), usando `findUniqueOrThrow` para equipe inexistente → 404; verificar unitários e `npm run test:e2e -- comunidade`.

## 4. Serialização e respostas (`CO-003`)

- [x] 4.1 Ajustar `src/comunidade/comunidade.serialize.spec.ts` para exigir `equipeQueLevaComunidade` como objeto `Equipe` serializado (mesmo contrato de `serializeEquipeResponse`, com `tipoEquipe`, `pessoas`, `paroquias`, `createdAt` e `updatedAt`) quando `equipe` estiver presente e `null` quando ausente; rodar e confirmar que falham (red).
- [x] 4.2 Em `src/comunidade/comunidade.service.ts`, incluir `equipe` com `EQUIPE_DETALHE_INCLUDE` em `findAll`/`findOne`, fazer `update` retornar `this.findOne(id)` e ajustar os retornos para `ComunidadeResponse`; em `src/comunidade/comunidade.serialize.ts`, implementar `ComunidadeResponse = Omit<Comunidade, 'equipeQueLevaComunidade'> & { equipeQueLevaComunidade: EquipeResponse | null }` e retornar `equipeQueLevaComunidade` usando `serializeEquipeResponse`; verificar `npm run test -- comunidade.serialize` e `npm run test -- comunidade.service`.
- [x] 4.3 Ampliar `test/comunidade.e2e-spec.ts` para conferir `equipeQueLevaComunidade` em `POST /comunidade`, `PATCH /comunidade/:id`, `GET /comunidade` e `GET /comunidade/:id`, incluindo objeto com o id da equipe, `null` quando ausente, troca e limpeza via `PATCH`, sem expor `cadastradoPorId`/`atualizadoPorId`; verificar `npm run test:e2e -- comunidade`.

## 5. Semântica histórica de `comunidadeEtapa` (`CO-003`, `DI-009`)

- [x] 5.1 Documentar nos DTOs/comentários de `src/comunidade/etapa/` que `equipeId` é histórico e opcional, e adicionar testes em `src/comunidade/etapa/etapa-comunidade.service.spec.ts` e `test/comunidade.e2e-spec.ts` confirmando que criar/editar/remover etapa com ou sem `equipeId` não altera `comunidade.equipeId`; verificar `npm run test -- etapa-comunidade.service` e `npm run test:e2e -- comunidade`.
- [x] 5.2 Registrar em `docs/ai/DATA_INTEGRITY.md` (`DI-009` ou `DI-015`) que `comunidadeEtapa.equipeId` é histórico opcional e não define a equipe atual de `comunidade`; verificar por `grep` que o documento cita `comunidadeEtapa.equipeId` e `comunidade.equipeId`.

## 6. Bloqueio de exclusão de equipe vinculada (`EQ-003`, `DI-015`)

- [x] 6.1 Escrever unitários em `src/equipe/equipe.service.spec.ts` e `src/equipe/equipe.repository.spec.ts`, e e2e em `test/equipe.e2e-spec.ts`, para: `DELETE /equipe/:id` com comunidade vinculada → 409 sem remover equipe nem vínculos; violação de FK (`P2003`) convertida em `ConflictException` (409); exclusão permitida quando não há comunidade vinculada; após `PATCH /comunidade/:id` com `equipeId: null`, a exclusão retorna 200; rodar e confirmar que falham (red).
- [x] 6.2 Adicionar em `src/equipe/equipe.repository.ts` a consulta de comunidade vinculada (`prisma.comunidade.count({ where: { equipeId } }) > 0`) e em `src/equipe/equipe.service.ts`, após `validarEquipeNoEscopo(id)` e antes de `removeComVinculos`, lançar `ConflictException` (409) quando houver comunidade vinculada; capturar `P2003` (`FOREIGN_KEY_CONSTRAINT`) no `try` de `remove` e converter para o mesmo `ConflictException`, preservando 403/404 de permissão, escopo e inexistência; verificar unitários e `npm run test:e2e -- equipe`.
- [x] 6.3 Cobrir em `test/comunidade.e2e-spec.ts` que uma comunidade vinculada permanece com `equipeId` intacto após tentativa de exclusão da equipe bloqueada com 409 (`EQ-003`); verificar `npm run test:e2e -- comunidade` e `npm run test -- equipe.service` / `npm run test -- equipe.repository`.

## 7. Integração e validação final

- [x] 7.1 Rodar `npm run lint` e `npm run test` e corrigir regressões.
- [x] 7.2 Rodar `npm run test:e2e` e corrigir regressões, incluindo os fluxos de comunidade, equipe e dashboard.
- [x] 7.3 Rodar `npx openspec validate equipe-que-leva-comunidade` e revisar `proposal.md`, `specs/comunidade/spec.md`, `specs/equipe/spec.md`, `design.md` e `tasks.md` contra o comportamento implementado.

## Workflow follow-up

- Sincronizar as specs principais `openspec/specs/comunidade/spec.md` e `openspec/specs/equipe/spec.md` com os deltas após aprovação/implementação.
- Arquivar a change após revisão humana e CI verde; verificar o resultado arquivado.
