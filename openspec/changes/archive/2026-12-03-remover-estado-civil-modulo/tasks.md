# Tasks

## 1. Mapa `ESTADO_CIVIL_MAP` type-safe (destrava o build)

- [x] 1.1 Escrever teste unitário do `ESTADO_CIVIL_MAP` exigindo as chaves `S|C|V` e os valores do enum `SOLTEIRO|CASADO|VIUVO` (teste falha enquanto o mapa referencia valores inexistentes e chaves `D/N`); verificar que o teste falha antes da correção
- [x] 1.2 Reescrever `ESTADO_CIVIL_MAP` em `src/commons/enums/enums.ts` restrito a `S`/`C`/`V` tipado contra `EstadoCivilEnum`, sem `DIVORCIADO`/`NAO_INFORMADO`; verificar `npx tsc --noEmit` sem `TS2339` e o teste do item 1.1 passando

## 2. Validação e serialização do domínio de 3 valores

- [x] 2.1 Adicionar cobertura de `CreatePessoaDto` aceitando `SOLTEIRO`, `CASADO` e `VIUVO` e rejeitando com 400 `DIVORCIADO`, `NAO_INFORMADO` e valor qualquer fora do enum (ex.: `SEPARADO`); verificar `npm run test`
- [x] 2.2 Confirmar que a serialização de pessoa mapeia os códigos externos `S`/`C`/`V` para `SOLTEIRO`/`CASADO`/`VIUVO` e serializa `D`/`N` como `undefined` (ajustar testes de serializer); verificar `npm run test`

## 3. Remoção do módulo e do contrato de API

- [x] 3.1 Remover `src/configuracoes/estado-civil/` (controller, service, module) e os imports de `EstadoCivilModule` em `src/app.module.ts`, `src/configuracoes/configuracoes.module.ts` e `src/pessoa/pessoa.module.ts`; verificar `npx tsc --noEmit`
- [x] 3.2 Remover o subject `estadoCivil` do CASL (import/tipo `PermissionResource` e regras `can('read', 'estadoCivil')` em `permissoesSecretaria` e `grantReadPessoaDiocese` em `src/casl/casl-ability/casl-ability.service.ts`); verificar `npx tsc --noEmit` e `npm run test`
- [x] 3.3 Remover a entrada `estadocivil: 'Estado Civil'` de `MODEL_NAME_MAP` em `src/commons/constants/constants.ts`; verificar `npx tsc --noEmit`
- [x] 3.4 Remover `test/configuracoes/estado-civil.e2e-spec.ts` e os mocks órfãos de `EstadoCivilService` em `src/pessoa/pessoa.controller.spec.ts` e `src/users/users.controller.spec.ts`; verificar `npm run test` e `npm run test:e2e` verdes

## 4. Remoção da tabela no banco e seed

- [x] 4.1 Remover o model `estadoCivil` e as relações `estadosCivisCadastrados`/`estadosCivisAtualizados` no model `user` de `prisma/schema.prisma`; gerar migration (`npx prisma migrate dev --name remove_estado_civil`) e verificar que o SQL gerado contém `DROP TABLE "estadoCivil"` e a remoção dos índices/FKs de auditoria
- [x] 4.2 Remover a função `estadoCivil()` e sua chamada em `prisma/seed.ts` e os inserts da tabela em `prisma/data/all-datas.sql`; verificar que o seed não referencia mais a tabela (grep por `estadoCivil` em `prisma/`)
- [x] 4.3 Rodar suite completa (`npx tsc --noEmit`, `npm run test`, `npm run test:e2e`) e confirmar que nenhum teste referencia a tabela ou o módulo removidos

## 5. Integração, docs e validação OpenSpec

- [x] 5.1 Confirmar em e2e que `POST /pessoa` aceita os 3 valores do enum e rejeita `DIVORCIADO`/`NAO_INFORMADO` com 400; verificar `npm run test:e2e`
- [x] 5.2 Atualizar documentação afetada (`AGENTS.md` se citar a tabela e glossário se necessário) apontando representação exclusiva por enum de 3 valores; verificar que nenhum doc cita `estado-civil`/`estadoCivil` como recurso da API
- [x] 5.3 Rodar `openspec validate --change remover-estado-civil-modulo` e `openspec status --change remover-estado-civil-modulo`; verificar validação sem erros e artefatos `done`

## Workflow follow-up

- Coordenar com o consumidor frontend a migração do dropdown `GET /estado-civil` para lista estática derivada de `EstadoCivilEnum` (breaking change; lista passa a ter 3 valores).
- Após a revisão e aprovação do projeto, arquivar a mudança e verificar o resultado arquivado (sync das specs).
