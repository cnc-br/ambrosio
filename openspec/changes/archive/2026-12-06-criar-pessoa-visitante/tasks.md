# Tasks

## 1. Persistência

- [x] 1.1 Adicionar o enum `tipoPessoaVisitante` (`PADRE`, `BISPO`), o model `pessoaVisitante` com auditoria e as back-relations em `user`; verificar com `npx prisma validate` e `npx prisma format`
- [x] 1.2 Criar a migration `create_table_pessoa_visitante` com `npx prisma migrate dev --name create_table_pessoa_visitante` e regenerar o client; verificar com `npx prisma migrate status` e confirmar que o client gerado expõe `pessoaVisitante` e `tipoPessoaVisitante`
- [x] 1.3 Incluir `pessoaVisitante` no `MODEL_NAME_MAP` como `Pessoa Visitante`; verificar com um teste do `PrismaExceptionsFilter` que o `P2025` gera `O registro de 'Pessoa Visitante' não foi encontrado.`

## 2. Contrato de entrada e serialização

- [x] 2.1 Criar `CreatePessoaVisitanteDto` (`nome` até 150, `descricao` até 255, `tipo` do enum) e `UpdatePessoaVisitanteDto` com `PartialType`, sem `ativo` nem campos de auditoria; verificar com testes de validação cobrindo payload válido, campos ausentes, `tipo` inválido e limites de tamanho
- [x] 2.2 Criar `PessoaVisitanteRepository` e `serializePessoaVisitanteResponse` retornando `id`, `nome`, `descricao`, `tipo`, `ativo` e `origem`; verificar com testes unitários do serializer, incluindo ausência de `cadastradoPorId`/`atualizadoPorId`

## 3. CRUD de pessoa visitante

- [x] 3.1 Implementar `PessoaVisitanteService` com `validateCreateAbility`/`validateReadAbility`/`validateUpdateAbility`/`validateDeleteAbility`, autoria vinda de `userId`, atualização campo a campo e exclusão lógica idempotente; verificar com testes unitários de criação, consulta (ativo, inativo e inexistente), atualização (parcial, 404 e campos forjados) e delete (204, repetido e 404)
- [x] 3.2 Criar `PessoaVisitanteController` com `POST`, `GET :id`, `PATCH :id`, `DELETE :id` (204), `ParseIntPipe`, Swagger e `@CurrentUser('id')` nas escritas; verificar que `npm run build` compila o módulo
- [x] 3.3 Registrar `PessoaVisitanteController`, `PessoaVisitanteService` e `PessoaVisitanteRepository` diretamente no `PessoaModule` (em `src/pessoa/visitante/`), sem módulo Nest separado; verificar que a aplicação sobe e que as rotas `/pessoa-visitante` estão registradas

## 4. Autorização CASL

- [x] 4.1 Adicionar `pessoaVisitante` ao `PermissionResource` e conceder `read` em `grantReadPessoaDiocese` e `permissoesSecretaria`, e `create`/`update`/`delete` em `secretariaPorRegiao`; verificar com testes do `CaslAbilityService` para `SECRETARIA_CNC`, `SECRETARIA_PAROQUIA`, catequistas, `ADMIN` e `NAO_IDENTIFICADO`

## 5. Listagem unificada de `GET /pessoa`

- [x] 5.1 Ajustar `PessoaRepository.findManyParaListagem` para ordenar por `createdAt desc` e criar `PessoaVisitanteRepository.findManyAtivos({ take })`; verificar com testes unitários do repository cobrindo filtro `ativo` e ordenação
- [x] 5.2 Alterar `PessoaService.findAll` para buscar as duas fontes com `take = skip + limit`, ordenar por `createdAt desc` com desempate por `origem`/`id` e fatiar a página global; verificar com testes unitários cobrindo lista mista, item de visitante, visitante inativo omitido, paginação entre origens e filtros `cpf`/`externalId` restritos a `pessoa`
- [x] 5.3 Adicionar `origem: 'PESSOA'` ao `serializePessoaResponse` sem remover campos atuais; verificar com testes unitários do serializer e ajustar os testes existentes que comparam o formato da listagem

## 6. Testes e2e

- [x] 6.1 Criar a suíte e2e de `/pessoa-visitante` cobrindo 401, 403 (`NAO_IDENTIFICADO` e `SECRETARIA_PAROQUIA`), 400, 404, 201, 200, 204 e ausência de campos de auditoria; verificar com `npm run test:e2e`
- [x] 6.2 Adicionar casos e2e de `GET /pessoa` com pessoas e visitantes misturados, `origem` correta, paginação unificada, visitante inativo ausente e filtros `cpf`/`externalId` sem visitantes; verificar com `npm run test:e2e`

## 7. Verificação de integração

- [x] 7.1 Rodar `npm run lint`, `npm run test` e `npm run test:e2e`; verificar que lint, testes unitários e e2e passam sem regressões

## 8. Localização da pessoa visitante

- [x] 8.1 Adicionar `dioceseId` e `paroquiaId` nullable ao model `pessoaVisitante` com FKs e back-relations em `diocese`/`paroquia`; verificar com `npx prisma validate` e migration `add_localizacao_pessoa_visitante` aplicada
- [x] 8.2 Estender DTO, service e repository para aceitar/validar a localização por tipo (BISPO → diocese, PADRE → paróquia), rejeitar combinações inválidas com 400 e ids inexistentes com 404; verificar com testes unitários de criação e edição
- [x] 8.3 Incluir o objeto completo `diocese`/`paroquia` no serializer/detalhe/listagem e `origem` apenas na listagem; verificar com testes unitários e e2e dos contratos de resposta
- [x] 8.4 Rodar `npm run lint`, `npm run test` e a suíte e2e completa; verificar que tudo passa sem regressões

## Workflow follow-up

- Arquivar a mudança após a revisão e aprovação do time.
- Verificar o resultado arquivado em `openspec/specs/pessoa-visitante/spec.md` e na spec atualizada de `pessoa`.
- Usar `import type { PessoaVisitante } from 'neocatecumenal'` (lib `>= 2.6.11`) como contrato de resposta — concluído.
