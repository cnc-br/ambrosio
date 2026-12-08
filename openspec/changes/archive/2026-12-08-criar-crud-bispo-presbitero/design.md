# Design

## Context

Ver `proposal.md` para a motivação. Estado atual relevante:

- `bispo` e `presbitero` já existem no schema (`20261208011806_create_table_bispo_e_presbitero`) e a migration `20261208175234_alter_table_bispo_presbitero_null` já tornou os campos obrigatórios em opcionais e adicionou `nomeConhecido`.
- A lib `neocatecumenal` `2.6.17` expõe `Bispo` (com `diocese?`), `Presbitero`, `TituloEclesialBispoEnum`, `FuncaoParoquialPresbiteroEnum` e `TipoTelefoneEnum`; exceto `nome`, todos os campos das interfaces são opcionais.
- O `PessoaModule` concentra os sub-recursos de pessoa; não há módulo Nest separado para `casal`, `contato` ou `visitante`.
- `pessoa` e `pessoaVisitante` continuam intactos neste change. `GET /pessoa` não é alterado.
- O `ValidationPipe` global não usa `transform` nem `forbidNonWhitelisted`; os services montam o `data` campo a campo.

## Goals / Non-Goals

**Goals:**

- Entregar os CRUDs `/bispo` e `/presbitero` com exclusão física, validação, autorização, auditoria e contrato baseado na lib.
- Preparar o schema para os changes seguintes: `dioceseId` em `bispo`, `paroquiaId` em `presbitero` e `@@unique([pessoaId])`.
- Manter o change aditivo: nenhuma alteração em `pessoa`, `pessoa-visitante` ou listagem.

**Non-Goals:**

- Alterar `GET /pessoa`.
- Projetar registros no `POST /pessoa`.
- Remover `pessoaVisitante`.
- Preencher automaticamente diocese/paróquia do clero pela comunidade ou pela pessoa.
- Expor `pessoaId`/`pessoa`.

## Decisions

### 1. Schema e migration

- Adicionar em `bispo`:
  - `dioceseId Int?`;
  - `diocese diocese? @relation("BispoDiocese", fields: [dioceseId], references: [id], onDelete: SetNull)`;
  - `@@index([dioceseId])`;
  - `@@unique([pessoaId])`.
- Adicionar em `presbitero`:
  - `paroquiaId Int?` (paróquia onde o presbítero trabalha/celebra);
  - `paroquia paroquia? @relation("PresbiteroParoquia", fields: [paroquiaId], references: [id], onDelete: SetNull)`;
  - `@@index([paroquiaId])`;
  - `@@unique([pessoaId])`.
- Adicionar as back-relations em `diocese` (`bispos bispo[] @relation("BispoDiocese")`) e em `paroquia` (`presbiteros presbitero[] @relation("PresbiteroParoquia")`).
- O bispo SHALL NOT ter `paroquiaId`: a paróquia da comunidade é derivada do vínculo da pessoa com a comunidade (`pessoaId` → `comunidadePessoa` → `comunidade.paroquiaId`).
- Manter `tituloEclesial`, `tipoTelefone` e `funcaoParoquial` como `String` no banco; a validação usa os enums da lib na borda. Evita acoplar o banco à lib e uma migration de enum agora.
- Migration única `add_diocese_bispo_paroquia_presbitero_e_unique_pessoa`: colunas, FKs, índices e uniques. `NULL` em `pessoaId` não colide no PostgreSQL, então vários registros manuais sem vínculo continuam permitidos.
- `Bispo.pessoa`/`Presbitero.pessoa` continuam com `onDelete: SetNull`; não há remoção de pessoa neste change.

### 2. Estrutura

- `src/pessoa/bispo/` — `bispo.controller.ts`, `bispo.service.ts`, `bispo.serializer.ts`, `dto/create-bispo.dto.ts`, `dto/update-bispo.dto.ts` e testes.
- `src/pessoa/presbitero/` — mesma estrutura.
- `src/pessoa/repositories/bispo.repository.ts` e `presbitero.repository.ts`.
- Registro no `PessoaModule`, sem módulo Nest separado. Alternativa de módulos de topo foi rejeitada para manter o agregado e permitir que o `PessoaService` reutilize os repositories nos changes seguintes sem dependência circular.

### 3. Rotas e DTOs

`@Controller('bispo')` e `@Controller('presbitero')`, com `@UseGuards(AuthGuard, RoleGuard)`:

| Rota | Ação CASL | Status | Regra |
| --- | --- | --- | --- |
| `POST` | `create` | 201 | `SECRETARIA_CNC`/`ADMIN` |
| `GET /:id` | `read` | 200 | autenticado, exceto `NAO_IDENTIFICADO` |
| `PATCH /:id` | `update` | 200 | `SECRETARIA_CNC`/`ADMIN` |
| `DELETE /:id` | `delete` | 204 | `SECRETARIA_CNC`/`ADMIN` |

- `ParseIntPipe` com `errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE` no `:id` (id não numérico → 406), conforme `docs/ai/WORKFLOW.md` §3.
- `CreateBispoDto`: `nome` (`@IsString`, `@IsNotEmpty`, `@MaxLength(100)`), `tituloEclesial?` (`@IsEnum(TituloEclesialBispoEnum)`), `dataNascimento?` (`@IsDateString()`), `funcaoNaDiocese?` (`@MaxLength(100)`), `numeroTelefone?` (`@MaxLength(20)`), `tipoTelefone?` (`@IsEnum(TipoTelefoneEnum)`), `email?` (`@IsEmail()`, `@MaxLength(100)`), `observacao?` (`@MaxLength(250)`), `dioceseId?` (`@IsInt()`). `paroquiaId` SHALL NOT ser aceito.
- `CreatePresbiteroDto`: `nome` e `nomeConhecido?` (`@MaxLength(100)`), `funcaoParoquial?` (`@IsEnum(FuncaoParoquialPresbiteroEnum)`), os mesmos campos de contato/data e `paroquiaId?` (paróquia de trabalho).
- `UpdateBispoDto`/`UpdatePresbiteroDto` usam `PartialType`.
- Nenhum DTO aceita `pessoaId`, auditoria, `createdAt` ou `updatedAt`.
- `DELETE` é físico: busca por id (404 se não existir), remove e responde 204. Segundo `DELETE` → 404.
- `nome` é normalizado com `trim`; strings opcionais vazias viram `null`.
- `dioceseId` (bispo) e `paroquiaId` (presbítero) são validados com `findUniqueOrThrow` (404 se não existirem) antes da escrita. `null` limpa o vínculo no `PATCH`.

### 4. Serialização

- `serializeBispoResponse` retorna `Bispo`, que já tem `diocese?`; `serializePresbiteroResponse` retorna `Presbitero`, que já tem `paroquia?` (paróquia de trabalho).
- Apenas `id` e `nome` são sempre incluídos; os demais campos entram quando não nulos. `pessoaId`, `pessoa`, auditoria e timestamps não são copiados.
- O `AuditoriaInterceptor` global remove auditoria por defesa em profundidade.
- Valores de enum vindos do banco são convertidos para o enum da lib somente quando pertencem ao conjunto; valores inesperados são omitidos.
- A resposta de bispo usa a interface `Bispo` da lib e inclui `diocese` quando o vínculo existe. A resposta de presbítero usa a interface `Presbitero` e inclui `paroquia` quando o vínculo de trabalho existe.
- Reutilizar `DIOCESE_SELECT`/`serializeDiocese` para o bispo e `PAROQUIA_SELECT`/`serializeParoquia` para o presbítero.

### 5. CASL, constantes e 404

- Adicionar `bispo` e `presbitero` a `PermissionResource` e importar os tipos gerados.
- `grantReadPessoaDiocese` e `permissoesSecretaria` ganham `read`; `secretariaPorRegiao` ganha `create`/`update`/`delete`; `NAO_IDENTIFICADO` recebe `cannot` explícito.
- `MODEL_NAME_MAP`: adicionar `bispo: 'Bispo'` e `presbitero: 'Presbítero'` (chaves minúsculas, sem acento, conforme o filtro de Prisma).
- Não remover `pessoavisitante` nem o subject `pessoaVisitante`; isso fica para o change de remoção.

### 6. Documentação

- `DOMAIN_MODEL.md`: adicionar Bispo (vínculo opcional com pessoa e diocese; sem paróquia direta) e Presbítero (vínculo opcional com pessoa e paróquia de trabalho). Documentar que a paróquia da comunidade vem do vínculo da pessoa com a comunidade e pode diferir da paróquia de trabalho do presbítero.
- `DOMAIN_GLOSSARY.md`: definir Bispo e Presbítero.
- `PERMISSIONS.md`: registrar leitura ampla e escrita restrita a `SECRETARIA_CNC`/`ADMIN`.
- Não atualizar D-F02/DI-006/PE-002 neste change; essas decisões fecham no change de remoção/projeção.

## Risks / Trade-offs

- **Enums como `String` no banco** → validação na borda; SQL direto pode gravar valor inválido e o serializer omite valores fora do enum.
- **`@@unique([pessoaId])` por tabela** → permite o mesmo `pessoaId` em `bispo` e `presbitero`; o fluxo automático futuro criará apenas um por situação e a rota manual não aceita `pessoaId`.
- **Vínculo de localização** → o bispo pode ficar sem diocese e o presbítero sem paróquia de trabalho; o vínculo com a paróquia da comunidade é derivado do vínculo da pessoa com a comunidade, não gravado no clero.
- **Bump da lib** → `2.6.17` torna campos opcionais, exporta `Presbitero` diretamente e inclui `diocese?` em `Bispo`; risco baixo, mas rodar build/testes completos.

## Migration Plan

1. Subir `neocatecumenal` para `^2.6.17` e instalar.
2. Alterar o schema (`dioceseId` em `bispo`, `paroquiaId` em `presbitero`, relations, uniques) e rodar `npx prisma migrate dev --name add_diocese_bispo_paroquia_presbitero_e_unique_pessoa`; regenerar o client.
3. Implementar DTOs, repositories, serializers, services, controllers, CASL e constantes; rodar testes unitários.
4. Criar e rodar as suítes e2e de `/bispo` e `/presbitero`.
5. Deploy: migration aditiva (colunas nullable, FKs e índices), sem backfill e sem alteração em `pessoa`/`pessoaVisitante`.
6. Rollback: reverter o código e dropar as colunas/índices em migration própria; nenhum dado de `pessoa` é tocado.

## Open Questions

Nenhuma.