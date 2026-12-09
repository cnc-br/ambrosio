# Tasks

## 1. Dependência

- [x] 1.1 Atualizar `neocatecumenal` para `^2.6.17` no `package.json` e instalar; verificar com `node -e "console.log(require('./node_modules/neocatecumenal/package.json').version)"` que a versão é `2.6.17` e que `Bispo` (com `diocese`), `Presbitero` e `TipoTelefoneEnum` são exportados

## 2. Schema e migration

- [x] 2.1 Adicionar `dioceseId Int?` em `bispo` e `paroquiaId Int?` em `presbitero`, com as relações `diocese`/`paroquia` em `onDelete: SetNull`, índices e `@@unique([pessoaId])`; adicionar as back-relations em `diocese`/`paroquia`; verificar com `npx prisma validate` e `npx prisma format` (D-F02)
- [x] 2.2 Criar a migration `add_diocese_bispo_paroquia_presbitero_e_unique_pessoa` com `npx prisma migrate dev --name add_diocese_bispo_paroquia_presbitero_e_unique_pessoa`; verificar com `npx prisma migrate status` que colunas, FKs e índices únicos existem (D-F02)
- [x] 2.3 Regenerar o client Prisma e confirmar que `bispo` expõe `dioceseId`/`diocese` e `presbitero` expõe `paroquiaId`/`paroquia`; verificar com `npm run build`

## 3. CRUD de bispo

- [x] 3.1 Criar `CreateBispoDto` e `UpdateBispoDto` em `src/pessoa/bispo/dto/` com os campos do model, `@IsEnum(TituloEclesialBispoEnum)`/`@IsEnum(TipoTelefoneEnum)`, `@IsDateString`, `@IsEmail`, `dioceseId?` e os limites das colunas; verificar com testes de validação cobrindo payload válido, `nome` ausente, enums inválidos, data inválida, e-mail inválido e campos acima do limite
- [x] 3.2 Criar `BispoRepository` em `src/pessoa/repositories/bispo.repository.ts` com `create`, `findByIdOrThrow`, `update`, `delete`, `findByPessoaId`, `findManySemPessoa({ take })` e `findDioceseOrThrow`; verificar com testes unitários do repository cobrindo `pessoaId: null` na listagem, busca por vínculo e diocese inexistente
- [x] 3.3 Criar `serializeBispoResponse` retornando `Bispo` (que já inclui `diocese?`), omitindo campos nulos e sem expor `pessoaId`, `pessoa`, `paroquia` e auditoria; verificar com testes unitários do serializer, incluindo registro incompleto, diocese preenchida e enum inválido
- [x] 3.4 Implementar `BispoService` com `validateCreateAbility`/`validateReadAbility`/`validateUpdateAbility`/`validateDeleteAbility`, `trim` do nome, validação de `dioceseId`, autoria vinda de `userId`, atualização campo a campo e exclusão física (404 para id inexistente); verificar com testes unitários de criação, consulta, atualização, exclusão repetida, exclusão inexistente, diocese inexistente e payload forjado
- [x] 3.5 Criar `BispoController` em `/bispo` com `POST`, `GET :id`, `PATCH :id`, `DELETE :id` (204), `ParseIntPipe` com `errorHttpStatusCode: NOT_ACCEPTABLE`, Swagger e `@CurrentUser('id')` nas escritas; verificar com testes de controller e `npm run build`
- [x] 3.6 Criar a suíte e2e `test/bispo.e2e-spec.ts` cobrindo 401, 403 (`NAO_IDENTIFICADO` e `SECRETARIA_PAROQUIA`), 400, 404, 201, 200, 204, diocese e ausência de auditoria; verificar com `npm run test:e2e`

## 4. CRUD de presbítero

- [x] 4.1 Criar `CreatePresbiteroDto` e `UpdatePresbiteroDto` em `src/pessoa/presbitero/dto/` com os campos do model, `@IsEnum(FuncaoParoquialPresbiteroEnum)`/`@IsEnum(TipoTelefoneEnum)`, `@IsDateString`, `@IsEmail`, `paroquiaId?` (paróquia de trabalho) e os limites das colunas; verificar com testes de validação cobrindo payload válido, `nome` ausente, enums inválidos, data inválida, e-mail inválido e campos acima do limite
- [x] 4.2 Criar `PresbiteroRepository` em `src/pessoa/repositories/presbitero.repository.ts` com `create`, `findByIdOrThrow`, `update`, `delete`, `findByPessoaId`, `findManySemPessoa({ take })` e `findParoquiaOrThrow`; verificar com testes unitários do repository cobrindo `pessoaId: null` na listagem, busca por vínculo e paróquia inexistente
- [x] 4.3 Criar `serializePresbiteroResponse` retornando o contrato `Presbitero` da lib, omitindo campos nulos e sem expor `pessoaId`, `pessoa` e auditoria; verificar com testes unitários do serializer, incluindo registro incompleto, paróquia preenchida e enum inválido
- [x] 4.4 Implementar `PresbiteroService` com `validateCreateAbility`/`validateReadAbility`/`validateUpdateAbility`/`validateDeleteAbility`, `trim` do nome, validação de `paroquiaId`, autoria vinda de `userId`, atualização campo a campo e exclusão física (404 para id inexistente); verificar com testes unitários de criação, consulta, atualização, exclusão repetida, exclusão inexistente, paróquia inexistente e payload forjado
- [x] 4.5 Criar `PresbiteroController` em `/presbitero` com `POST`, `GET :id`, `PATCH :id`, `DELETE :id` (204), `ParseIntPipe` com `errorHttpStatusCode: NOT_ACCEPTABLE`, Swagger e `@CurrentUser('id')` nas escritas; verificar com testes de controller e `npm run build`
- [x] 4.6 Criar a suíte e2e `test/presbitero.e2e-spec.ts` cobrindo 401, 403 (`NAO_IDENTIFICADO` e `SECRETARIA_PAROQUIA`), 400, 404, 201, 200, 204, paróquia de trabalho e ausência de auditoria; verificar com `npm run test:e2e`

## 5. Integração no módulo, CASL e constantes

- [x] 5.1 Registrar `BispoController`, `BispoService`, `BispoRepository`, `PresbiteroController`, `PresbiteroService` e `PresbiteroRepository` no `PessoaModule`; verificar que a aplicação sobe e que `/bispo` e `/presbitero` estão registrados
- [x] 5.2 Adicionar `bispo`/`presbitero` ao `PermissionResource`, conceder `read` em `grantReadPessoaDiocese`/`permissoesSecretaria` e `create`/`update`/`delete` em `secretariaPorRegiao`, com `cannot` explícito para `NAO_IDENTIFICADO`; verificar com testes do `CaslAbilityService` para `ADMIN`, `SECRETARIA_CNC`, `SECRETARIA_PAROQUIA` e `NAO_IDENTIFICADO`
- [x] 5.3 Adicionar `bispo: 'Bispo'` e `presbitero: 'Presbítero'` ao `MODEL_NAME_MAP`; verificar com teste do `PrismaExceptionsFilter` para `P2025` de ambos

## 6. Documentação de domínio

- [x] 6.1 Atualizar `docs/ai/DOMAIN_MODEL.md` com Bispo (vínculo opcional com pessoa e diocese; sem paróquia direta) e Presbítero (vínculo opcional com pessoa e paróquia de trabalho), documentando que a paróquia da comunidade vem do vínculo da pessoa com a comunidade e pode diferir da paróquia de trabalho; verificar que os termos batem com as specs
- [x] 6.2 Atualizar `docs/ai/DOMAIN_GLOSSARY.md` com as definições de Bispo (diocese) e Presbítero (paróquia de trabalho), incluindo a distinção entre a paróquia da comunidade e a paróquia onde o presbítero trabalha; verificar que não há contradição com `DOMAIN_MODEL.md`
- [x] 6.3 Atualizar `docs/ai/PERMISSIONS.md` com leitura de bispo/presbítero e escrita restrita a `SECRETARIA_CNC`/`ADMIN`; verificar consistência com as regras CASL implementadas

## 7. Verificação de integração

- [x] 7.1 Rodar `npm run lint`, `npm run test` e `npm run test:e2e`; verificar que lint, testes unitários e e2e passam sem regressões
- [x] 7.2 Rodar `openspec validate "criar-crud-bispo-presbitero"` e `npm run build`; verificar que o change é válido e o build de produção compila

## Workflow follow-up

- Arquivar o change após revisão e aprovação humana.
- Verificar a spec arquivada de `bispo` e `presbitero`.