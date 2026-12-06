# Proposal

## Why

Padres e bispos que não fazem parte do Caminho Neocatecumenal precisam ser registrados para aparecer na listagem de pessoas, mas não querem informar CPF e não se encaixam no cadastro atual de `pessoa`, que depende de `externalId` e dos dados da API São Pedro. Hoje não existe local para armazená-los, então essas pessoas ficam de fora do sistema.

## What Changes

- Cria o model Prisma `pessoaVisitante`, separado de `pessoa`, com `nome`, `descricao` (onde essa pessoa está/atua), `tipo` (`PADRE` ou `BISPO`), `ativo` e os campos de auditoria obrigatórios. Não há `cpf`, `externalId` nem vínculo com a API São Pedro.
- Modela o tipo como enum Prisma `tipoPessoaVisitante` (`PADRE`, `BISPO`); novas opções exigem migration, sem alterar dados existentes.
- Adiciona `dioceseId` e `paroquiaId` opcionais na tabela, com obrigatoriedade por tipo: `BISPO` exige diocese e não tem paróquia; `PADRE` exige paróquia e não tem diocese. As respostas incluem o objeto completo `diocese` ou `paroquia`, conforme o tipo.
- Expõe o CRUD em `/pessoa-visitante`:
  - `POST /pessoa-visitante` (criação)
  - `GET /pessoa-visitante/:id` (detalhe)
  - `PATCH /pessoa-visitante/:id` (atualização parcial)
  - `DELETE /pessoa-visitante/:id` (exclusão lógica, `ativo = false`)
- Restringe criação, atualização e exclusão a `SECRETARIA_CNC`; `ADMIN` mantém acesso total como superusuário.
- Permite leitura para todos os papéis autenticados, exceto `NAO_IDENTIFICADO`, alinhada à leitura atual de `pessoa`.
- Altera `GET /pessoa` para incluir as pessoas visitantes ativas junto das pessoas locais, em paginação unificada, adicionando o discriminador `origem` (`PESSOA` ou `PESSOA_VISITANTE`) a cada item. O detalhe de uma pessoa visitante continua em rota própria (`GET /pessoa-visitante/:id`), nunca em `GET /pessoa/:id`.
- Registra a autoria de criação (`cadastradoPorId` + `atualizadoPorId`) e de edição (`atualizadoPorId`) a partir do usuário autenticado, sem aceitar esses campos no payload e sem expô-los nas respostas.
- Adiciona testes unitários e e2e seguindo o padrão já exigido pela capability `testes-e2e`.

## Capabilities

### New Capabilities

- `pessoa-visitante`: cadastro, consulta, atualização e exclusão lógica de pessoas de fora (padres e bispos) sem CPF, incluindo o enum de tipo, as regras de autorização e o registro de auditoria.

### Modified Capabilities

- `pessoa`: a listagem `GET /pessoa` passa a retornar também pessoas visitantes ativas, com discriminador de origem e paginação unificada; o detalhe `GET /pessoa/:id` permanece exclusivo do model `pessoa`.

## Impact

- `prisma/schema.prisma` — novo model `pessoaVisitante`, novo enum `tipoPessoaVisitante`, relações com `diocese`/`paroquia` e migrations correspondentes.
- `src/pessoa/visitante/` — submódulo dentro de `pessoa` com controller, service, repositório, DTOs, serializer e testes unitários.
- `src/pessoa/pessoa.controller.ts`, `src/pessoa/pessoa.service.ts` e serializer — listagem `GET /pessoa` passa a mesclar pessoas e visitantes.
- `src/casl/casl-ability/casl-ability.service.ts` — novo subject `pessoaVisitante`: `read` para os papéis que já leem `pessoa` (exceto `NAO_IDENTIFICADO`) e `create`/`update`/`delete` para `SECRETARIA_CNC` (`ADMIN` já cobre via `manage all`).
- `src/commons/constants/constants.ts` — inclusão de `pessoaVisitante` no `MODEL_NAME_MAP` para a mensagem de 404.
- `test/` — nova suíte e2e de `/pessoa-visitante` e ajuste da suíte de `/pessoa` para o novo formato da listagem.
- Sem integração com a API São Pedro, sem CPF, sem vínculos com comunidade/equipe e sem endpoint de restauração.

### Fora deste escopo

- Cadastro de pessoas visitantes com CPF ou `externalId`.
- Vínculo de pessoas visitantes com comunidade, equipe, casal ou endereço.
- Rota de listagem dedicada `GET /pessoa-visitante`; a leitura coletiva acontece em `GET /pessoa`.
- Restauração de registro excluído logicamente.
- Alterações de front-end.
