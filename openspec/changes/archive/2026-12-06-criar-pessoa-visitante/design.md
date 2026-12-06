# Design

## Context

- O model `pessoa` guarda apenas `externalId` e vínculos locais; nome, CPF e demais dados vêm da API São Pedro. Por isso ele não serve para pessoas que não têm CPF nem registro externo.
- `GET /pessoa` já mescla a tabela local com os dados externos, mas pagina apenas a tabela local. O `PaginationInterceptor` global envelopa arrays no formato `{ data, ... }`, e o `AuditoriaInterceptor` global remove `cadastradoPorId`/`atualizadoPorId` de qualquer resposta.
- As permissões usam CASL (`PermissionResource` + `rolePermissionsMap`). `ADMIN` recebe `manage all`; `NAO_IDENTIFICADO` não recebe `read` de `pessoa`; catequistas recebem `read pessoa` via `grantReadPessoaDiocese`; secretarias recebem a base de `permissoesSecretaria`, e `SECRETARIA_CNC` recebe capacidades extras em `secretariaPorRegiao`.
- O projeto usa migrations Prisma versionadas e exige os campos de auditoria em todo model novo (`AGENTS.md`).

## Goals / Non-Goals

**Goals:**

- Persistir pessoas visitantes em tabela própria, independente de `pessoa` e da API São Pedro.
- Manter o detalhe em `/pessoa-visitante/:id`, com CRUD restrito a `SECRETARIA_CNC`/`ADMIN` e leitura ampla.
- Entregar `GET /pessoa` com paginação correta sobre as duas origens e discriminador `origem`.
- Aplicar exclusão lógica e auditoria sem alterar os contratos existentes de `pessoa` além do campo aditivo `origem`.

**Non-Goals:**

- CPF, `externalId` ou integração São Pedro para visitantes.
- Vínculos com comunidade, equipe, casal, endereço ou carisma.
- Restauração de registro excluído ou rota de listagem dedicada.
- Alterar a ordenação ou os filtros das rotas existentes de `pessoa` além do necessário para o merge.

## Decisions

### 1. Model `pessoaVisitante` e enum `tipoPessoaVisitante`

```prisma
enum tipoPessoaVisitante {
  PADRE
  BISPO
}

model pessoaVisitante {
  id              Int                 @id @default(autoincrement())
  nome            String              @db.VarChar(150)
  descricao       String              @db.VarChar(255)
  tipo            tipoPessoaVisitante
  ativo           Boolean             @default(true)
  dioceseId       Int?
  paroquiaId      Int?
  diocese         diocese?            @relation("PessoaVisitanteDiocese", fields: [dioceseId], references: [id], onDelete: SetNull)
  paroquia        paroquia?           @relation("PessoaVisitanteParoquia", fields: [paroquiaId], references: [id], onDelete: SetNull)
  cadastradoPorId String?
  atualizadoPorId String?
  cadastradoPor   user?               @relation("PessoaVisitanteCadastradoPor", fields: [cadastradoPorId], references: [id], onDelete: SetNull)
  atualizadoPor   user?               @relation("PessoaVisitanteAtualizadoPor", fields: [atualizadoPorId], references: [id], onDelete: SetNull)
  createdAt       DateTime            @default(now())
  updatedAt       DateTime            @default(now()) @updatedAt

  @@index([ativo])
  @@index([tipo])
  @@index([dioceseId])
  @@index([paroquiaId])
  @@index([cadastradoPorId])
  @@index([atualizadoPorId])
}
```

- O enum foi nomeado `tipoPessoaVisitante` para acompanhar o model `pessoaVisitante` escolhido. Fica no banco (e não como texto livre), então um novo tipo exige `ALTER TYPE`/migration — comportamento confirmado com o usuário.
- `nome` e `descricao` são obrigatórios, sem unicidade: homônimos são esperados. `ativo` nasce `true` e sustenta a exclusão lógica.
- `dioceseId` e `paroquiaId` são colunas nullable, com FKs `onDelete: SetNull` e back-relations em `diocese`/`paroquia`. A obrigatoriedade é por tipo e validada na aplicação: `BISPO` exige diocese e proíbe paróquia; `PADRE` exige paróquia e proíbe diocese.
- Adicionar ao model `user` as back-relations `pessoasVisitantesCadastradas` e `pessoasVisitantesAtualizadas`, no mesmo padrão dos demais models.
- Migration: `npx prisma migrate dev --name create_table_pessoa_visitante`, que cria o enum, a tabela e as FKs para `user`.

### 2. Submódulo em `src/pessoa/visitante/`

Estrutura dentro do módulo de pessoas, seguindo o padrão de `casal` e `contato`:

- `visitante/pessoa-visitante.controller.ts` — rotas e Swagger.
- `visitante/pessoa-visitante.service.ts` — regras, autorização via `BaseService` e auditoria.
- `repositories/pessoa-visitante.repository.ts` — acesso Prisma, junto dos demais repositories de pessoa.
- `visitante/dto/create-pessoa-visitante.dto.ts` e `visitante/dto/update-pessoa-visitante.dto.ts`.
- `visitante/pessoa-visitante.serializer.ts` — resposta sem campos de auditoria.

O `PessoaModule` registra `PessoaVisitanteController`, `PessoaVisitanteService` e `PessoaVisitanteRepository` diretamente em `controllers`/`providers`, sem módulo Nest separado. O `PessoaService` injeta o repository para ler os visitantes na listagem. Alternativa considerada: módulo próprio em `src/pessoa-visitante/`; descartada para manter o agregado junto de `pessoa` e seguir o padrão dos sub-recursos existentes.

### 3. Rotas, DTOs e exclusão lógica

`@Controller('pessoa-visitante')` com `@UseGuards(AuthGuard, RoleGuard)`:

| Rota | Ação CASL | Status | Regra |
| --- | --- | --- | --- |
| `POST /pessoa-visitante` | `create` | 201 | `SECRETARIA_CNC`/`ADMIN` |
| `GET /pessoa-visitante/:id` | `read` | 200 | autenticado, exceto `NAO_IDENTIFICADO` |
| `PATCH /pessoa-visitante/:id` | `update` | 200 | `SECRETARIA_CNC`/`ADMIN` |
| `DELETE /pessoa-visitante/:id` | `delete` | 204 | `SECRETARIA_CNC`/`ADMIN` |

- `CreatePessoaVisitanteDto`: `nome` (`@IsString`, `@IsNotEmpty`, `@MaxLength(150)`), `descricao` (`@IsString`, `@IsNotEmpty`, `@MaxLength(255)`), `tipo` (`@IsEnum` do enum gerado no Prisma) e `dioceseId`/`paroquiaId` opcionais (`@IsInt`) que aceitam `null` para limpeza na edição. `UpdatePessoaVisitanteDto` usa `PartialType`, como os demais DTOs de atualização.
- O service valida a coerência com o tipo efetivo: `BISPO` exige `dioceseId` e rejeita `paroquiaId`; `PADRE` exige `paroquiaId` e rejeita `dioceseId`. Na edição, os campos omitidos herdam o valor atual, então trocar o tipo exige enviar a localização nova e `null` no campo do tipo anterior. Os ids informados são verificados com `findUniqueOrThrow` (404 padrão para diocese/paróquia inexistente).
- `ativo` e os campos de auditoria não entram em nenhum DTO. Na atualização o service monta o `data` campo a campo (`nome`, `descricao`, `tipo`, `atualizadoPorId`), em vez de espalhar o DTO, para que um payload forjado não grave `ativo`/autoria.
- `nome` e `descricao` são normalizados com `trim`; strings só com espaços são rejeitadas pela validação de `@IsNotEmpty` após o trim, ou por validação explícita no service se necessário.
- Consulta e atualização usam `findFirstOrThrow({ where: { id, ativo: true } })`, de modo que registro inexistente **ou inativo** resulte em 404 (`P2025` → mensagem padrão).
- `DELETE` é idempotente: busca o registro; se não existir, 404; se já estiver inativo, responde 204 sem regravar; se estiver ativo, faz `update({ ativo: false, atualizadoPorId })`. Não há delete físico nem restauração.
- `@HttpCode(HttpStatus.NO_CONTENT)` no `DELETE`, e `ParseIntPipe` no `:id` para rejeitar id não numérico com 400.
- Autoria: `cadastradoPorId = atualizadoPorId = @CurrentUser('id')` na criação e `atualizadoPorId = @CurrentUser('id')` na edição, sempre do contexto autenticado.

### 4. Listagem unificada em `GET /pessoa`

- `PessoaService.findAll` passa a consultar as duas fontes em paralelo e a montar a página global.
- Como a lista é ordenada por `createdAt desc` (com desempate determinístico por `origem` e `id`), cada fonte é consultada com `take = skip + limit` e `skip = 0`. Qualquer item do topo global `skip + limit` está, obrigatoriamente, no topo `skip + limit` da própria fonte; o merge ordena e fatia `[skip, skip + limit]`, preservando a página correta.
- `PessoaRepository.findManyParaListagem` passa a ordenar por `createdAt desc` (hoje ordena por `id desc`); para registros antigos, `createdAt` acompanha a ordem de inserção, então o efeito prático é o mesmo.
- `PessoaVisitanteRepository.findManyAtivos({ take })` busca `where: { ativo: true }`, `orderBy: { createdAt: 'desc' }`.
- O merge é feito antes do enriquecimento com a API São Pedro: o conjunto final é dividido em itens de `pessoa` (enriquecidos como hoje) e itens de `pessoaVisitante` (serializados localmente).
- Alternativa considerada: `UNION`/view no banco para paginar diretamente. Rejeitada nesta mudança pelo custo de migration e de mapeamento; o volume de visitantes é baixo e o endpoint já carrega todas as pessoas externas hoje. Se o volume crescer, a view passa a ser a evolução natural.
- Filtros `cpf` e `externalId` continuam no caminho atual (`findOneByCpf`/`findByExternalId`), que resolve apenas `pessoa`; visitantes só entram na listagem sem filtro.

### 5. Formato de resposta da listagem

- `serializePessoaResponse` passa a incluir `origem: 'PESSOA'`, mantendo todos os campos atuais.
- `serializePessoaVisitanteResponse` retorna o contrato `PessoaVisitante` da lib (`id`, `nome`, `descricao`, `tipo`, `ativo`) e inclui `diocese` ou `paroquia` completos conforme o tipo, reutilizando `serializeDiocese` e `serializeParoquia`. Não retorna `dioceseId`, `paroquiaId` nem `origem`.
- A listagem `GET /pessoa` adiciona `origem: 'PESSOA_VISITANTE'` ao item serializado; o detalhe/criação/edição retornam o contrato puro, sem `origem`.
- O discriminador resolve a colisão de `id` entre as duas tabelas e permite ao cliente escolher `GET /pessoa-visitante/:id` quando `origem = PESSOA_VISITANTE`.
- O serializer/service usam o contrato público `PessoaVisitante` exportado por `neocatecumenal` (a partir da `2.6.11`).

### 6. Permissões CASL

- Adicionar `pessoaVisitante` ao `PermissionResource` (via `Subjects<{ pessoaVisitante: pessoaVisitante }>`) e importar o tipo gerado.
- `grantReadPessoaDiocese` (catequistas) e `permissoesSecretaria` (ambas as secretarias) ganham `can('read', 'pessoaVisitante')`. `NAO_IDENTIFICADO` continua sem a permissão e recebe 403 pelo default deny.
- `secretariaPorRegiao` ganha `create`, `update` e `delete` de `pessoaVisitante` sem `conditions`, pois o registro não tem paróquia/região. Isso vale para qualquer `SECRETARIA_CNC`, inclusive sem vínculo regional.
- `ADMIN` não precisa de mudança (`manage all`).
- Mensagens de 403 seguem o `BaseService`: `Você não tem permissão para <ação> pessoaVisitante`.

### 7. Erro 404 e constantes

Incluir `pessoaVisitante` no `MODEL_NAME_MAP` de `src/commons/constants/constants.ts` como `Pessoa Visitante`, para que o `PrismaExceptionsFilter` produza `O registro de 'Pessoa Visitante' não foi encontrado.` nos casos de `P2025`.

## Risks / Trade-offs

- **Paginação com over-fetch** → Quanto maior a página, mais linhas cada fonte carrega (`skip + limit`). Mitigação: volume de visitantes baixo e `limit` padrão de 50; evolução para view/`UNION` se necessário.
- **Mudança de ordenação de `GET /pessoa`** → Sai de `id desc` para `createdAt desc`. Mitigação: para registros existentes as ordens coincidem na prática; a spec passa a documentar `createdAt desc` como contrato.
- **Colisão de `id` entre as tabelas** → O cliente não pode usar apenas o número. Mitigação: `origem` obrigatório em todo item da listagem; testes cobrem o formato.
- **Dependência da API São Pedro na listagem** → Se a API externa falhar, a listagem inteira continua falhando como hoje; visitantes não serão exibidos nesse cenário. Fora do escopo criar fallback.
- **Exclusão lógica sem restauração** → Registros inativos permanecem no banco e só podem ser reativados manualmente. Mitigação: decisão confirmada com o usuário; DELETE repetido responde 204.
- **Novo tipo exige migration** → Adicionar `PAPA`, por exemplo, requer alteração do enum e deploy. Mitigação: decisão confirmada; evita texto livre e valores inválidos.

## Migration Plan

1. Alterar `prisma/schema.prisma` com o enum, o model, as back-relations em `user` e as relações de localização em `diocese`/`paroquia`.
2. Rodar `npx prisma migrate dev --name create_table_pessoa_visitante` e, depois, `npx prisma migrate dev --name add_localizacao_pessoa_visitante`; regenerar o client (`generated/`).
3. Implementar módulo, rotas, CASL e merge da listagem; rodar `npm run test` e `npm run test:e2e`.
4. Deploy: a migration é aditiva (novo enum + nova tabela + FKs), sem backfill nem alteração em tabelas existentes.
5. Rollback: reverter o código e, se necessário, dropar a tabela e o enum; nenhum dado de `pessoa` é tocado.

## Open Questions

Nenhuma — nome da tabela/rota, modelagem do tipo, escopo de leitura, formato da listagem, exclusão lógica e acesso do `ADMIN` foram confirmados com o usuário durante o planejamento.
