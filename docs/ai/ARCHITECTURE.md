# ARCHITECTURE
Arquitetura técnica do NestJS

## Modulos
Caso criar um novo modulo devemos ter um repository.
Modulos antigos não tem um repository separado, mas esta pendente de refatoração futura.
Então em novos modulos criar
- controller
- module
- service
- repository

Seguir sempre o padrão do Nestjs com testes unitarios e teste e2e


## Testes e2e

Fonte de verdade: [spec de testes e2e](../../openspec/specs/testes-e2e/spec.md). Exemplo canônico: `test/diocese.e2e-spec.ts`.

- **Formato do título** (pt-br): `` `/${principal} (MÉTODO) - <status> | <descrição>` ``, ex.: `` `/diocese (GET) - 401 | nao pode ver diocese se nao tiver autenticado` ``.
- **Cobertura mínima por controller** (quando aplicável): sem autenticação → 401; autenticado sem permissão → 403; recurso não encontrado → 404; payload inválido → 400; leitura → 200; criação → 201; atualização → 200.
- **Verificação de corpo**: para erros conferir `res.body.message`, `res.body.error` (quando aplicável) e `res.body.statusCode`; para sucesso, os campos obrigatórios do corpo.
- **Setup padrão**: `setupTestModule()` de `test/test-setup.ts` (sobe o `AppModule` real com `ValidationPipe` e `PrismaExceptionsFilter`, sem mocks de banco), login `admin@admin.com` / `[REDACTED]` no `beforeAll` para obter o token, constante `principal` com o nome base da rota, `afterAll` com `app.close()`.
- **Dados descartáveis**: `faker` em `pt_BR` (`@faker-js/faker/locale/pt_BR`).
- **Execução**: `npm run test:e2e` (faz seed do banco e roda Vitest com `vitest.config.e2e.ts`).