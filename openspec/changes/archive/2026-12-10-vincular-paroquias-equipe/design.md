# Design

## Context

- `EquipeService` acessa o Prisma diretamente e faz `create`/`update` da equipe em uma chamada e a sincronização de `equipePessoa` em chamadas seguintes, sem transação. Não existe repositório no módulo.
- O CASL já projeta o escopo territorial em `accessibleBy(ability, 'read').paroquia`: para `SECRETARIA_CNC` é `paroquia.setor.regiao.usuarioRegioes`, para `SECRETARIA_PAROQUIA` é `usuarioParoquias` e para `ADMIN` não há condição. O caminho região → paróquia passa por `setor`; a diocese **não** compõe o escopo (ver `docs/ai/PERMISSIONS.md`).
- `PessoaService.validarPessoaDentroDoEscopoDeAtualizacao` já usa `accessibleBy` + `findFirst` and `findUniqueOrThrow` para distinguir 403 de 404. A validação de paróquias seguirá o mesmo desenho.
- `PAROQUIA_BASICA_SELECT` já existe para respostas que listam paróquias vinculadas sem carregar `comunidades`, e `users.service.ts` o usa para expor `paroquias`.
- Toda tabela nova exige os quatro campos de auditoria e `onDelete` explícito (AGENTS.md §2.4, `DATA_INTEGRITY.md` §8). Operações multi-tabela devem ser transacionais (`DATA_INTEGRITY.md` §6).

## Goals / Non-Goals

**Goals:**

- Persistir o vínculo equipe ↔ paróquias com unicidade, auditoria e ciclo de vida coerente.
- Garantir que o conjunto de paróquias enviado seja válido e esteja no escopo regional de quem cadastra, antes de qualquer escrita.
- Manter a resposta da equipe consistente com o restante da API (`paroquias` no formato de `/paroquia` e do `GET /user`).
- Separar acesso a dados (repositório), validações de escopo e orquestração (service) sem alterar as regras vigentes de pessoas.

**Non-Goals:**

- Não filtrar a leitura de equipes por região; o escopo novo incide sobre gestão (criar/editar/excluir), não sobre `GET /equipe`.
- Não alterar a matriz de papéis do CASL nem permitir que `SECRETARIA_PAROQUIA` gerencie equipes.
- Não alterar a regra de escopo das pessoas (EQ-003) nem o `GET /carismas/equipe`.
- Não criar endpoint para listar as paróquias de uma equipe; `GET /paroquia` continua sendo a fonte.
- Não atualizar o pacote externo `neocatecumenal` nesta change.

## Decisions

### 1. Tabela de associação explícita `equipeParoquia`

Modelo explícito (e não many-to-many implícito do Prisma) porque a tabela precisa de auditoria e de `onDelete` explícito.

- `id`, `equipeId`, `paroquiaId`, `observacao?`, auditoria completa (`cadastradoPorId`, `atualizadoPorId`, relations `user`, `createdAt`, `updatedAt`) e índices de auditoria.
- `@@unique([equipeId, paroquiaId])`, `@@index([equipeId])` e `@@index([paroquiaId])` para as buscas por equipe e por paróquia.
- `onDelete: Cascade` em `equipe` e em `paroquia`: excluir a equipe remove os vínculos (como `equipePessoa`); excluir uma paróquia sem comunidades remove o vínculo, sem bloquear a exclusão. A regra DI-011 (bloquear paróquia com comunidades) permanece intacta e é avaliada antes.
- Relações nomeadas no `equipe`/`paroquia`: `equipeParoquias` e `equipes` (com os respectivos nomes de relação de auditoria), seguindo o padrão de `equipePessoa`.

Alternativa descartada: campo array/JSON de ids em `equipe` — perde integridade referencial, unicidade e auditoria por vínculo.

### 2. Escopo regional via `accessibleBy`

A validação de cada paróquia usa `accessibleBy(this.abilityService.ability, 'read').paroquia`:

1. `findFirst({ where: { AND: [{ id }, escopo] } })` → no escopo.
2. Se não encontrar, `findUnique({ where: { id } })`; existindo → `ForbiddenException` (403); não existindo → `NotFoundException` (404).

Vantagens: reutiliza a projeção única do CASL, já testada, e mantém `ADMIN` irrestrito sem ramo de código. Alternativa descartada: duplicar a query `setor.regiao.usuarioRegioes` no service, que criaria uma segunda fonte de verdade para o escopo. `SECRETARIA_PAROQUIA` chega a essa validação apenas se passar pelo CASL de gestão de equipe, o que não ocorre (403 antes).

O `PATCH`/`DELETE` valida também as paróquias **atuais** da equipe com o mesmo escopo: equipe inexistente → 404; ao menos uma paróquia atual fora das regiões → 403. Equipes legadas sem vínculo (criadas antes da migration) passam na verificação por vacuidade e são regularizadas na primeira edição; não há backfill.

### 3. Ordem das validações e atomicidade

Fluxo de `create`/`update`:

1. `validate*Ability('equipe')`.
2. Validar existência + escopo regional de todas as paróquias do payload (falha antes de qualquer escrita).
3. Validar existência + escopo de atualização das pessoas (regra EQ-003 vigente).
4. Em uma única `$transaction`: gravar a equipe, sincronizar `equipePessoa` e sincronizar `equipeParoquia`.

As validações são somente leitura; mantê-las fora da transação evita transações longas e preserva as mensagens 403/404 atuais. A escrita multi-tabela fica atômica — hoje `create` pode deixar equipe sem vínculos se o sync falhar.

### 4. Sincronização por diferença no `PATCH`

`paroquias` representa o conjunto completo. Na transação: `deleteMany` dos vínculos cujo `paroquiaId` não está no payload e `createMany` (ou upsert) apenas dos novos, gravando `cadastradoPorId`/`atualizadoPorId` apenas nos criados. Vínculos mantidos preservam `createdAt` e autoria original. Alternativa descartada: `deleteMany` total + recriação — apagaria histórico de autoria dos vínculos inalterados.

### 5. DTOs e validação de entrada

- `CreateEquipeDto.paroquias: number[]` com `@ArrayNotEmpty()`, `@ArrayUnique()`, `@IsInt({ each: true })` e `@IsPositive({ each: true })`.
- `UpdateEquipeDto` deriva de `PartialType(OmitType(CreateEquipeDto, ['paroquias']))` e redeclara `paroquias` obrigatório com as mesmas regras, pois `PartialType` tornaria o campo opcional.
- Campo ausente, `[]`, id inválido ou repetido → 400 pelo `ValidationPipe`, sem tocar no banco.

### 6. Repositório do módulo

Criar `src/equipe/equipe.repository.ts` (padrão `src/pessoa/repositories`) e registrá-lo no `EquipeModule`. Ele concentra o Prisma:

- `findManyParaListagem()`, `findDetalhadoPorId(id)` / `findUniqueOrThrow(id)`, `create(data)`, `update(id, data)`, `deletePorId(id)`.
- `findEquipeComParoquias(id)` para a checagem de escopo da equipe.
- `criarComVinculos(...)` e `atualizarComVinculos(...)` executando `$transaction` e a sincronização de pessoas e paróquias.
- Includes/selects compartilhados (`EQUIPE_DETALHE_INCLUDE` com `tipoEquipe`, `equipePessoas.pessoa`, `equipeParoquias.paroquia` via `PAROQUIA_BASICA_SELECT`).

O service mantém CASL, validações de escopo e serialização; o repositório não conhece regras de negócio. Alternativa descartada: manter Prisma no service — contraria `ARCHITECTURE.md` e a intenção explícita desta change.

### 7. Formato da resposta

`paroquias` é serializado a partir de `equipeParoquias.map(({ paroquia }) => paroquia)` usando `PAROQUIA_BASICA_SELECT`, mesmo formato de `GET /user`. `GET /equipe` passa a incluir os vínculos na consulta (hoje o `select` da listagem nem carrega pessoas — a serialização cai no fallback vazio; a listagem passa a carregar `tipoEquipe` e `paroquias`).

O tipo `Equipe` do pacote `neocatecumenal` (a partir de `2.6.18`) já expõe `paroquias`, então o serializer usa o tipo diretamente, sem extensão local.

### 8. Documentação de domínio

Atualizar `BUSINESS_RULES.md` (nova regra EQ-004, vínculo equipe ↔ paróquias), `PERMISSIONS.md` (escopo de gestão por região), `DECISIONS.md` (D-009, vínculo equipe ↔ paróquias) e `DATA_INTEGRITY.md` (nova tabela em unicidade, FKs e checklist).

## Risks / Trade-offs

- **Breaking change no contrato** (campo `paroquias` obrigatório) → coordenar deploy com o frontend; a API responde 400 até o cliente enviar o campo. Registrado como **BREAKING** na proposal.
- **Equipes legadas sem paróquias** → não há backfill; ficam sem `paroquias` até a primeira edição e são editáveis por qualquer `SECRETARIA_CNC` (verificação vacuamente satisfeita). Aceitável para o volume atual; se houver muitos registros, um script de saneamento pode ser feito depois.
- **Custo da resposta com paróquias na listagem** → `PAROQUIA_BASICA_SELECT` evita carregar `comunidades`; o payload cresce com diocese/endereço/setor, aceitável para o número de equipes e paróquias do sistema.
- **Regra "todas as paróquias atuais no escopo" pode bloquear edição legítima** de equipe que atende regiões A e B por um CNC apenas de A → é o comportamento desejado (equipe multi-região exige `ADMIN` ou um usuário com ambas as regiões).
- **Cascade na exclusão de paróquia** remove silenciosamente o vínculo com equipes → a paróquia só pode ser excluída se não tiver comunidades (DI-011), e a equipe permanece; o vínculo é recuperável pela edição.

## Migration Plan

1. Migration aditiva: cria `equipeParoquia` com FKs, unique e índices; nenhuma coluna existente muda e não há backfill.
2. Deploy da API com DTO e service novos; a tabela nova já existe.
3. Rollback: reverter a aplicação para a versão anterior (o campo extra é ignorado) e, se necessário, dropar a tabela — nenhum dado existente depende dela.
4. Coordenação com o frontend para passar a enviar `paroquias` no `POST`/`PATCH`.

## Open Questions

- Nenhuma pendente que altere spec, abordagem ou tasks.
