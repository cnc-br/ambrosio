# Tasks

## 1. Dependência `neocatecumenal` 2.6.23

- [x] 1.1 Atualizar `neocatecumenal` no `package.json` para `^2.6.23` e instalar (`npm install neocatecumenal@^2.6.23`), regenerando o `package-lock.json`; verificar com `node -p "require('./node_modules/neocatecumenal/package.json').version"` que a versão instalada é `2.6.23` e que `import { ParteEtapaEnum } from 'neocatecumenal'` compila (`npm run build` ou `tsc --noEmit`) (DI-009).
- [x] 1.2 Corrigir a tipagem de `EtapaComunidadeService.findAll`/`findOne` após o upgrade da lib (`etapa.parteEtapa` do Prisma é o enum gerado, não o `ParteEtapaEnum` da lib), serializando `parteEtapa` para `ParteEtapaEnum`; verificar com `npm run build` e com teste unitário em `etapa-comunidade.service.spec.ts` que `findAll` retorna `parteEtapa` como `ParteEtapaEnum` (DI-009).

## 2. DTOs de etapa (TDD)

- [x] 2.1 Criar `src/configuracoes/etapas/dto/create-etapa.dto.ts` (`descricao` string não vazia até 50 caracteres + `parteEtapa` `@IsEnum(ParteEtapaEnum)` obrigatórios) e testes em `create-etapa.dto.spec.ts` cobrindo payload válido, ausência/vazio de `descricao`, ausência/inválido de `parteEtapa` e tamanho acima de 50; verificar que os testes falham antes e passam após a implementação.
- [x] 2.2 Criar `src/configuracoes/etapas/dto/update-etapa.dto.ts` (`parteEtapa` obrigatório + `descricao` opcional, rejeitando `null`/vazio quando presente) e testes em `update-etapa.dto.spec.ts` cobrindo os cenários; verificar que os testes passam antes de seguir para o service.

## 3. Service de etapas (TDD)

- [x] 3.1 Adicionar em `src/configuracoes/etapas/etapas.service.ts` os métodos `create(dto, userId)` e `update(id, dto, userId)` com gravação de `cadastradoPorId`/`atualizadoPorId` a partir do usuário autenticado (AGENTS §2.4 / auditoria-usuario) e sem repassar `descricao` indefinida no update; criar `etapas.service.spec.ts` cobrindo criação, edição de ambos os campos, edição só de `parteEtapa`, autoria e chamada ao Prisma; verificar que `npm run test -- etapas.service.spec.ts` passa.
- [x] 3.2 Validar que `update` em id inexistente propaga o erro do Prisma para o filtro global (404) sem criar registro; verificar com teste unitário no `etapas.service.spec.ts` que `prisma.etapa.update` é chamado com o `where: { id }` correto e o erro propagado.

## 4. Controller de etapas (TDD)

- [x] 4.1 Adicionar `POST /etapas` e `PATCH /etapas/:id` em `src/configuracoes/etapas/etapas.controller.ts` com `@UseGuards(AuthGuard, RoleGuard)`, `@RequiredRoles(UserRoleEnum.ADMIN)`, `@CurrentUser('id')`, `ParseIntPipe` com 406 no `id` e anotações Swagger; manter `GET` público e sem rota `DELETE` (DI-009).
- [x] 4.2 Criar `etapas.controller.spec.ts` verificando que `create` e `update` exigem `ADMIN` (metadados de `@RequiredRoles`) e que `findAll`/`findOne` seguem públicos; verificar que `npm run test -- etapas.controller.spec.ts` passa.

## 5. Testes e2e

- [x] 5.1 Criar `test/configuracoes/etapas.e2e-spec.ts` no formato `/<principal> (MÉTODO) - <status> | <descrição>` cobrindo `GET /etapas` e `GET /etapas/:id` (200, 404, 406), `POST /etapas` (201, 400 por campos ausentes/inválidos, 401, 403) e `PATCH /etapas/:id` (200 com descrição, 200 só com `parteEtapa`, 400 sem `parteEtapa`/descrição vazia, 401, 403, 404, 406), usando `setupTestModule()` e login `admin@admin.com` no `beforeAll`.
- [x] 5.2 Verificar no e2e que respostas de `/etapas` não expõem `cadastradoPorId`/`atualizadoPorId` e que `DELETE /etapas/:id` responde 404; executar `npm run test:e2e` e confirmar a suíte verde.

## 6. Documentação de domínio

- [x] 6.1 Adicionar decisão em `docs/ai/DECISIONS.md` registrando que `ParteEtapaEnum` é consumido da lib `neocatecumenal` a partir da `2.6.23` e que cadastro/edição de etapa são exclusivos de `ADMIN`; verificar revisando a seção de decisões e conferindo coerência com `docs/ai/PERMISSIONS.md`.

## 7. Verificação final

- [x] 7.1 Executar `npm run lint`, `npm run test` e `npm run test:e2e` e confirmar todos verdes.
- [x] 7.2 Executar `npx openspec validate` e confirmar o change sem erros.

## Workflow follow-up

- Revisar e aprovar a proposta antes de iniciar a implementação.
- Sincronizar a spec principal (`openspec-sync-specs`) e arquivar o change (`openspec-archive-change`) após o merge.
