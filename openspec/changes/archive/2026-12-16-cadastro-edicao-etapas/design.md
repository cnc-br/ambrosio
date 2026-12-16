# Design

## Context

Ver `proposal.md` — Why. O módulo de etapas já existe em `src/configuracoes/etapas` (`EtapasController` + `EtapasService`), registrado diretamente em `ConfiguracoesModule` (sem `EtapasModule` próprio) e sem `repository`. O model Prisma `etapa` já contém `descricao String @db.VarChar(50)`, `parteEtapa parteEtapaEnum @default(PRE_CATECUMENATO)` e os campos de auditoria (`cadastradoPorId`/`atualizadoPorId`). O enum Prisma `parteEtapaEnum` tem `PRE_CATECUMENATO`, `CATECUMENATO` e `ELEICAO`.

A lib `neocatecumenal` publicada na versão `2.6.23` já exporta `ParteEtapaEnum` (em `src/Commons/Enums/ParteEtapaEnum.ts`, valores idênticos ao enum Prisma), enquanto o `ambrosio` está com `2.6.19` no `package-lock.json` (o `package.json` usa `^2.6.19`, que resolveria a 2.6.23 apenas em instalação limpa). O padrão de escrita administrativa já existe em `AvisosController`: `@UseGuards(AuthGuard, RoleGuard)` + `@RequiredRoles(UserRoleEnum.ADMIN)` + `@CurrentUser('id')`, com `AuditoriaInterceptor` global removendo os campos de autoria das respostas.

## Goals / Non-Goals

**Goals:**
- Expor `POST /etapas` e `PATCH /etapas/:id` restritos a `ADMIN`.
- Consumir `ParteEtapaEnum` da lib `neocatecumenal` 2.6.23 como tipo único do enum.
- Validar payloads com DTOs (`class-validator`) e manter autoria via usuário autenticado.

**Non-Goals:**
- Criar `DELETE /etapas/:id`.
- Alterar ou publicar a lib `neocatecumenal` (a `2.6.23` já resolve o enum).
- Alterar schema Prisma, migrations ou unicidade de `descricao`.
- Refatorar `etapas` para um módulo com repository (módulo legado existente).
- Alterar `GET /etapas` e `GET /etapas/:id`.

## Decisions

### 1. Atualizar a dependência `neocatecumenal` para `2.6.23`

- **Decisão:** atualizar `package.json` para `^2.6.23` (ou `2.6.23`) e regenerar `package-lock.json` com `npm install neocatecumenal@2.6.23`, conferindo que `node_modules/neocatecumenal` passa de `2.6.19` para `2.6.23`. Consumir `import { ParteEtapaEnum } from 'neocatecumenal'`.
- **Motivo:** a versão `2.6.23` já publicada no npm exporta `ParteEtapaEnum` com os três valores do enum Prisma, sem necessidade de alterar/publicar a lib. Atualizar o lock garante que instalações existentes passem a ver o enum.
- **Alternativas descartadas:** criar/publicar nova versão da lib (já existe na 2.6.23), enum local em `src/commons/enums` (duplica contrato da lib) e uso direto do enum gerado do Prisma no DTO (acopla a API ao schema).

### 2. DTOs de criação e edição

- **Decisão:** criar `dto/create-etapa.dto.ts` e `dto/update-etapa.dto.ts`:
  - `CreateEtapaDto`: `descricao` (`@IsString`, `@IsNotEmpty`, `@MaxLength(50)`) e `parteEtapa` (`@IsEnum(ParteEtapaEnum)`) — ambos obrigatórios.
  - `UpdateEtapaDto`: `parteEtapa` obrigatório (`@IsEnum(ParteEtapaEnum)`); `descricao` opcional, mas quando presente não pode ser `null` nem vazia (`@ValidateIf((_o, v) => v !== undefined)`, `@IsString`, `@IsNotEmpty`, `@MaxLength(50)`), seguindo o padrão de `UpdateAvisoDto`.
- **Motivo:** atende à regra de obrigatoriedade de `parteEtapa` na criação e edição e evita `null` em coluna não anulável (que viraria 500 no Prisma). Campos de autoria não entram nos DTOs.
- **Alternativa descartada:** `PUT` com substituição completa — `PATCH` já é o padrão de edição do projeto.

### 3. Permissão e autenticação apenas na escrita

- **Decisão:** anotar `POST` e `PATCH` com `@UseGuards(AuthGuard, RoleGuard)` e `@RequiredRoles(UserRoleEnum.ADMIN)`; `GET` permanece sem guards.
- **Motivo:** replicar exatamente o padrão de `AvisosController` e a regra "somente admins alteram e criam". `NAO_IDENTIFICADO` ou secretarias recebem 403 via `RoleGuard`.

### 4. Service usando `PrismaService`

- **Decisão:** manter `EtapasService` com `PrismaService`:
  - `create(dto, userId)`: `prisma.etapa.create({ data: { descricao, parteEtapa, cadastradoPorId: userId, atualizadoPorId: userId } })`.
  - `update(id, dto, userId)`: `prisma.etapa.update({ where: { id }, data: { parteEtapa, ...(descricao definida), atualizadoPorId: userId } })`.
  - `findAll`/`findOne` inalterados.
- **Motivo:** o módulo é legado (sem repository) e a mudança é aditiva; `findUniqueOrThrow`/`update` lançam `P2025`, convertido em 404 pelo `PrismaExceptionsFilter`.
- **Detalhe:** `parseInt` do id via `ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE })` (406) no `@Param('id')`, seguindo `AvisosController`.

### 5. Sem mudança de schema

- **Decisão:** não criar migration nem unique em `descricao`.
- **Motivo:** o schema atual já suporta as rotas; a unicidade não foi solicitada e criaria um `400` por duplicidade não especificado.

### 6. Registro do change no domínio

- **Decisão:** adicionar entrada em `docs/ai/DECISIONS.md` registrando que `ParteEtapaEnum` é consumido da lib `neocatecumenal` (a partir da `2.6.23`) e que cadastro/edição de etapa são exclusivos de `ADMIN`.
- **Motivo:** `docs/ai/` é a fonte de verdade do domínio e decisões de localização de enum já são registradas lá (ex.: estado civil).

## Risks / Trade-offs

- **[Lock na 2.6.19]** `package.json` com `^2.6.19` pode mascarar que o ambiente instalado ainda usa a versão sem o enum. → Mitigação: atualizar explicitamente o lock para `2.6.23` (`npm install neocatecumenal@2.6.23`) e verificar `node_modules/neocatecumenal/package.json`.
- **[Divergência de valores]** Alteração futura no enum Prisma sem atualizar a lib quebraria a digitação. → Mitigação: spec fixa os três valores e testes unitários/e2e validam rejeição de valor fora do enum.
- **[Status HTTP de id inválido]** Manter 406 (padrão do projeto) em vez de 400 para id não numérico. → Mitigação: cenário e teste e2e explícitos.

## Migration Plan

1. Atualizar `neocatecumenal` para `2.6.23` no `ambrosio` e instalar (`package.json` + `package-lock.json`).
2. Implementar DTOs, controller e service; rodar testes unitários e e2e.
3. Rollback: reverter o commit do `ambrosio` (a lib `2.6.23` é compatível e só adiciona o export de `ParteEtapaEnum`).
