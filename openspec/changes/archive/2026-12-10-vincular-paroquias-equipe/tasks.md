# Tasks

## 1. Modelo e migration `equipeParoquia`

- [x] 1.1 Criar o model `equipeParoquia` em `prisma/schema.prisma` com `equipeId`, `paroquiaId`, auditoria completa (`cadastradoPorId`/`atualizadoPorId` + relations `user` nomeadas), `createdAt`/`updatedAt`, `@@unique([equipeId, paroquiaId])`, índices de auditoria e `onDelete: Cascade` nas FKs de `equipe` e `paroquia`, conforme `AGENTS.md` §2.4 e `DATA_INTEGRITY.md` §8; verificar com `npx prisma validate`.
- [x] 1.2 Adicionar as relações inversas `equipe.equipeParoquias` e `paroquia.equipes`; verificar que o schema continua validando (`npx prisma validate`) e que nenhum model existente perde campos.
- [x] 1.3 Gerar a migration versionada com `npx prisma migrate dev --name create_table_equipe_paroquia` e conferir no SQL criado a unique `(equipeId, paroquiaId)`, as FKs `Cascade` e os índices.
- [x] 1.4 Rodar `npm run generate` e verificar que `prisma.equipeParoquia` está tipado no client gerado (`npx tsc --noEmit`).

## 2. DTOs e validação do payload (EQ-004)

- [x] 2.1 Escrever em `test/equipe.e2e-spec.ts` os casos que devem falhar sem o campo/valores inválidos: `POST /equipe` sem `paroquias`, com `paroquias: []`, com id não positivo e com paróquia repetida — todos 400; rodar e confirmar que falham (red).
- [x] 2.2 Adicionar `paroquias: number[]` obrigatório em `CreateEquipeDto` com `@ArrayNotEmpty`, `@ArrayUnique`, `@IsInt({ each: true })` e `@IsPositive({ each: true })`; verificar que os casos 400 de 2.1 passam.
- [x] 2.3 Ajustar `UpdateEquipeDto` para manter `paroquias` obrigatório (derivar de `PartialType(OmitType(CreateEquipeDto, ['paroquias']))` e redeclarar o campo) e cobrir no e2e o `PATCH` sem `paroquias` → 400; verificar com `npm run test:e2e -- equipe`.

## 3. `EquipeRepository` e escrita transacional

- [x] 3.1 Escrever `src/equipe/equipe.repository.spec.ts` cobrindo a delegação ao Prisma (listagem/detalhe com `PAROQUIA_BASICA_SELECT`, `create`, `update`, `deletePorId`) e a transação de criação/atualização com sincronização de `equipePessoa` e `equipeParoquia`; rodar e confirmar falha (red).
- [x] 3.2 Criar `src/equipe/equipe.repository.ts` com os includes/selects compartilhados (`tipoEquipe`, `equipePessoas.pessoa`, `equipeParoquias.paroquia`), métodos de leitura/escrita e `criarComVinculos`/`atualizarComVinculos` usando `$transaction`; verificar que o spec de 3.1 passa e que `npm run test -- equipe.repository` fica verde.
- [x] 3.3 Registrar `EquipeRepository` em `EquipeModule` e refatorar `EquipeService` para consumi-lo (sem mudança de comportamento ainda); verificar `npm run test -- equipe` e o e2e de `test/equipe.e2e-spec.ts` existente.
- [x] 3.4 Implementar a sincronização por diferença no `PATCH` (remover vínculos ausentes, criar apenas os novos com autoria) e cobrir com unitário no repositório/service; verificar que vínculos mantidos preservam autoria (`cadastradoPorId` original) e `createdAt`.

## 4. Escopo regional e gestão da equipe (EQ-003/EQ-004)

- [x] 4.1 Escrever unitários em `src/equipe/equipe.service.spec.ts` para `validarParoquiasNoEscopo`: paróquia inexistente → 404, paróquia fora das regiões → 403, paróquias da região → ok, `ADMIN` → ok; rodar e confirmar falha (red).
- [x] 4.2 Implementar a validação usando `accessibleBy(this.abilityService.ability, 'read').paroquia` + `findFirst`/`findUnique`, chamada antes de qualquer escrita no `create`/`update`; verificar os unitários de 4.1.
- [x] 4.3 Escrever unitários para o escopo da equipe existente no `update`/`delete`: equipe inexistente → 404, equipe com paróquia atual fora das regiões → 403, equipe sem vínculos (legada) → permitida; implementar a checagem antes da escrita e verificar `npm run test -- equipe.service`.
- [x] 4.4 Escrever casos e2e em `test/secretaria-cnc-regiao.e2e-spec.ts`: `POST /equipe` com paróquia da própria região → 201, com paróquia de outra região → 403 sem equipe criada, com paróquia inexistente → 404; `PATCH /equipe/:id` de equipe de outra região → 403 e `PATCH` com paróquia de outra região → 403 sem alterar vínculos; `DELETE /equipe/:id` de equipe de outra região → 403; verificar com `npm run test:e2e -- secretaria-cnc-regiao`.
- [x] 4.5 Garantir que a equipe só é criada/alterada quando todas as validações (paróquias e pessoas) passam, executando a escrita em uma única transação; verificar com unitário de falha parcial (pessoa fora do escopo não deixa equipe nem vínculo gravado).

## 5. Respostas com `paroquias`

- [x] 5.1 Escrever/ajustar `src/equipe/equipe.serializer.spec.ts` para exigir `paroquias` no objeto serializado; implementar no serializer usando o tipo `Equipe` do `neocatecumenal` (que já inclui `paroquias` na versão `2.6.18`) e verificar `npm run test -- equipe.serializer`.
- [x] 5.2 Atualizar as consultas de listagem, detalhe, criação e edição para carregar `equipeParoquias.paroquia` com `PAROQUIA_BASICA_SELECT`; verificar que `GET /equipe` e `GET /equipe/:id` retornam `paroquias` e não expõem `cadastradoPorId`/`atualizadoPorId`.
- [x] 5.3 Ampliar `test/equipe.e2e-spec.ts`: `POST`/`PATCH`/`GET`/`GET :id` retornam `paroquias` persistidas; `DELETE /equipe/:id` remove os vínculos em `equipeParoquia`; ajustar o `afterAll` para limpar `equipeParoquia` antes de remover equipes de teste; verificar com `npm run test:e2e -- equipe`.

## 6. Documentação de domínio e validação final

- [x] 6.1 Revisar `docs/ai/BUSINESS_RULES.md` (EQ-004), `docs/ai/PERMISSIONS.md`, `docs/ai/DOMAIN_GLOSSARY.md` e `docs/ai/DOMAIN_MODEL.md` contra o comportamento implementado; remover a marcação de "proposta/implementação pendente" e verificar a coerência com a spec `equipe`.
- [x] 6.2 Revisar `docs/ai/DECISIONS.md` (D-009) e `docs/ai/DATA_INTEGRITY.md` (tabela `equipeParoquia`, DI-013 e §6) contra o schema/migration aplicados; remover a marcação de previsto e conferir que FKs, `Cascade` e unique descritos batem com o SQL da migration.
- [x] 6.3 Rodar `npm run lint`, `npm run test`, `npm run test:e2e` e `npx openspec validate vincular-paroquias-equipe`; corrigir o que falhar.

## Workflow follow-up

- Arquivar a change após revisão humana e CI verde.
