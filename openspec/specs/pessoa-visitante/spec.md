# pessoa-visitante Specification

## Purpose

Permite cadastrar, consultar, atualizar e excluir logicamente pessoas de fora do Caminho Neocatecumenal — como padres e bispos — que não possuem CPF nem vínculo com a API São Pedro.

## Requirements

### Requirement: Cadastro de pessoa visitante

O sistema SHALL permitir criar uma pessoa visitante por meio de `POST /pessoa-visitante` com `nome`, `descricao` e `tipo`, retornando 201 com o registro criado. O cadastro SHALL NOT exigir CPF nem `externalId` e SHALL NOT consultar a API São Pedro.

#### Scenario: Cadastro com payload válido

- **WHEN** um usuário com permissão de escrita envia `POST /pessoa-visitante` com `nome`, `descricao` e `tipo` válidos
- **THEN** o sistema responde 201 com o registro criado, contendo `id`, `nome`, `descricao`, `tipo` e `ativo` igual a `true`

#### Scenario: Cadastro sem CPF

- **WHEN** o payload de `POST /pessoa-visitante` não contém `cpf` nem `externalId`
- **THEN** o sistema responde 201 e persiste a pessoa visitante normalmente

#### Scenario: Nome repetido é permitido

- **WHEN** duas pessoas visitantes são cadastradas com o mesmo `nome` e o mesmo `tipo`
- **THEN** o sistema responde 201 em ambos os cadastros e mantém os dois registros distintos

### Requirement: Validação dos campos da pessoa visitante

O sistema SHALL rejeitar com 400 o cadastro ou a atualização com `nome` vazio ou acima de 150 caracteres, `descricao` vazia ou acima de 255 caracteres, ou `tipo` fora dos valores permitidos.

#### Scenario: Nome ausente

- **WHEN** o payload não informa `nome`
- **THEN** o sistema responde 400 sem persistir a pessoa visitante

#### Scenario: Descrição ausente

- **WHEN** o payload não informa `descricao`
- **THEN** o sistema responde 400 sem persistir a pessoa visitante

#### Scenario: Tipo inválido

- **WHEN** o payload informa `tipo` com valor diferente de `PADRE` ou `BISPO`
- **THEN** o sistema responde 400 sem persistir a pessoa visitante

#### Scenario: Campo acima do limite

- **WHEN** o payload informa `nome` com mais de 150 caracteres ou `descricao` com mais de 255 caracteres
- **THEN** o sistema responde 400 sem persistir a pessoa visitante

### Requirement: Tipo de pessoa visitante

O sistema SHALL classificar cada pessoa visitante com `tipo` restrito a `PADRE` ou `BISPO`. O conjunto de tipos SHALL ser um enum persistido no banco; incluir um novo tipo SHALL exigir alteração do enum e migration, sem permitir texto livre.

#### Scenario: Tipo padre

- **WHEN** uma pessoa visitante é criada com `tipo` `PADRE`
- **THEN** o sistema responde 201 e o registro retornado tem `tipo` `PADRE`

#### Scenario: Tipo bispo

- **WHEN** uma pessoa visitante é criada com `tipo` `BISPO`
- **THEN** o sistema responde 201 e o registro retornado tem `tipo` `BISPO`

### Requirement: Localização da pessoa visitante

O sistema SHALL aceitar `dioceseId` e `paroquiaId` no cadastro e na atualização. Para `tipo` `BISPO`, `dioceseId` SHALL ser obrigatório e `paroquiaId` SHALL ser nulo; para `tipo` `PADRE`, `paroquiaId` SHALL ser obrigatório e `dioceseId` SHALL ser nulo. Os ids informados SHALL existir e as respostas SHALL retornar o `diocese`/`paroquia` completo, sem `dioceseId`, `paroquiaId` nem `origem`.

#### Scenario: PADRE com paróquia

- **WHEN** uma pessoa visitante é criada com `tipo` `PADRE` e um `paroquiaId` existente
- **THEN** o sistema responde 201 com o objeto `paroquia` completo e sem o objeto `diocese`

#### Scenario: BISPO com diocese

- **WHEN** uma pessoa visitante é criada com `tipo` `BISPO` e um `dioceseId` existente
- **THEN** o sistema responde 201 com o objeto `diocese` completo e sem o objeto `paroquia`

#### Scenario: PADRE sem paróquia

- **WHEN** o payload informa `tipo` `PADRE` sem `paroquiaId`
- **THEN** o sistema responde 400 sem persistir a pessoa visitante

#### Scenario: BISPO sem diocese

- **WHEN** o payload informa `tipo` `BISPO` sem `dioceseId`
- **THEN** o sistema responde 400 sem persistir a pessoa visitante

#### Scenario: PADRE com diocese

- **WHEN** o payload informa `tipo` `PADRE` com `dioceseId`
- **THEN** o sistema responde 400 sem persistir a pessoa visitante

#### Scenario: BISPO com paróquia

- **WHEN** o payload informa `tipo` `BISPO` com `paroquiaId`
- **THEN** o sistema responde 400 sem persistir a pessoa visitante

#### Scenario: Paróquia inexistente

- **WHEN** o payload informa um `paroquiaId` que não existe
- **THEN** o sistema responde 404 com a mensagem de paróquia não encontrada

#### Scenario: Diocese inexistente

- **WHEN** o payload informa um `dioceseId` que não existe
- **THEN** o sistema responde 404 com a mensagem de diocese não encontrada

#### Scenario: Atualização da localização

- **WHEN** um PADRE existente recebe `PATCH` com outro `paroquiaId` válido
- **THEN** o sistema responde 200 com o novo objeto `paroquia` completo e sem o objeto `diocese`

#### Scenario: Troca de PADRE para BISPO

- **WHEN** um PADRE existente recebe `PATCH` com `tipo` `BISPO`, um `dioceseId` válido e `paroquiaId` nulo
- **THEN** o sistema responde 200 com o objeto `diocese` completo e sem o objeto `paroquia`

### Requirement: Consulta de pessoa visitante

O sistema SHALL retornar os dados de uma pessoa visitante ativa em `GET /pessoa-visitante/:id`, com status 200. Quando o id não existir ou o registro estiver inativo, o sistema SHALL responder 404.

#### Scenario: Consulta de registro ativo

- **WHEN** um usuário com permissão de leitura chama `GET /pessoa-visitante/:id` para uma pessoa visitante ativa
- **THEN** o sistema responde 200 com `id`, `nome`, `descricao`, `tipo`, `ativo` e, conforme o tipo, o objeto completo `diocese` ou `paroquia`

#### Scenario: Consulta de registro inexistente

- **WHEN** um usuário com permissão de leitura chama `GET /pessoa-visitante/:id` com um id que não existe
- **THEN** o sistema responde 404 com `statusCode` 404

#### Scenario: Consulta de registro inativo

- **WHEN** um usuário com permissão de leitura chama `GET /pessoa-visitante/:id` para um registro excluído logicamente
- **THEN** o sistema responde 404 com `statusCode` 404

### Requirement: Atualização de pessoa visitante

O sistema SHALL permitir atualizar parcialmente `nome`, `descricao`, `tipo`, `dioceseId` e `paroquiaId` de uma pessoa visitante ativa por `PATCH /pessoa-visitante/:id`, retornando 200. O sistema SHALL responder 404 para id inexistente ou inativo e SHALL NOT gravar `ativo` nem campos de auditoria enviados no payload.

#### Scenario: Atualização bem-sucedida

- **WHEN** um usuário com permissão de escrita envia `PATCH /pessoa-visitante/:id` com `nome`, `descricao` ou `tipo` válidos
- **THEN** o sistema responde 200 com os dados atualizados

#### Scenario: Atualização parcial

- **WHEN** o payload de `PATCH /pessoa-visitante/:id` informa apenas `descricao`
- **THEN** o sistema responde 200 alterando somente `descricao` e preservando `nome`, `tipo` e `ativo`

#### Scenario: Atualização de registro inexistente ou inativo

- **WHEN** um usuário com permissão de escrita envia `PATCH /pessoa-visitante/:id` para um id inexistente ou para um registro inativo
- **THEN** o sistema responde 404 sem alterar nenhum registro

#### Scenario: Payload tenta alterar ativo ou autoria

- **WHEN** o payload de `PATCH /pessoa-visitante/:id` contém `ativo`, `cadastradoPorId` ou `atualizadoPorId`
- **THEN** o sistema ignora esses campos e não os grava a partir do payload

### Requirement: Exclusão lógica de pessoa visitante

O sistema SHALL excluir logicamente uma pessoa visitante por `DELETE /pessoa-visitante/:id`, gravando `ativo = false` e retornando 204. O registro SHALL NOT ser removido fisicamente e SHALL deixar de aparecer em `GET /pessoa` e em `GET /pessoa-visitante/:id`. Para id inexistente, SHALL responder 404.

#### Scenario: Exclusão bem-sucedida

- **WHEN** um usuário com permissão de exclusão envia `DELETE /pessoa-visitante/:id` para um registro ativo
- **THEN** o sistema responde 204 e o registro permanece no banco com `ativo` igual a `false`

#### Scenario: Exclusão repetida

- **WHEN** um usuário com permissão de exclusão envia `DELETE /pessoa-visitante/:id` para um registro já inativo
- **THEN** o sistema responde 204 sem alterar os demais dados do registro

#### Scenario: Exclusão de registro inexistente

- **WHEN** um usuário com permissão de exclusão envia `DELETE /pessoa-visitante/:id` com um id que não existe
- **THEN** o sistema responde 404 sem criar nem alterar registros

### Requirement: Autorização de escrita de pessoa visitante

O sistema SHALL autorizar `POST`, `PATCH` e `DELETE` de pessoa visitante para `SECRETARIA_CNC`, sem restrição por paróquia ou região, e para `ADMIN`. Os demais papéis autenticados SHALL receber 403 e requisições sem token SHALL receber 401.

#### Scenario: SECRETARIA_CNC cadastra sem vínculo regional

- **WHEN** um usuário `SECRETARIA_CNC` sem vínculo com região envia `POST /pessoa-visitante` com payload válido
- **THEN** o sistema responde 201 e cria a pessoa visitante

#### Scenario: SECRETARIA_CNC atualiza e exclui

- **WHEN** um usuário `SECRETARIA_CNC` envia `PATCH` ou `DELETE` para uma pessoa visitante existente
- **THEN** o sistema executa a operação com sucesso

#### Scenario: ADMIN mantém acesso total

- **WHEN** um usuário `ADMIN` envia `POST`, `PATCH` ou `DELETE` de pessoa visitante
- **THEN** o sistema executa a operação com sucesso

#### Scenario: SECRETARIA_PAROQUIA sem permissão de escrita

- **WHEN** um usuário `SECRETARIA_PAROQUIA` envia `POST`, `PATCH` ou `DELETE` de pessoa visitante
- **THEN** o sistema responde 403 sem executar a operação

#### Scenario: Escrita sem autenticação

- **WHEN** `POST`, `PATCH` ou `DELETE` de pessoa visitante é chamado sem o cabeçalho `Authorization`
- **THEN** o sistema responde 401 com `statusCode` 401

### Requirement: Leitura de pessoa visitante

O sistema SHALL permitir que qualquer usuário autenticado com papel diferente de `NAO_IDENTIFICADO` leia uma pessoa visitante por `GET /pessoa-visitante/:id`. `NAO_IDENTIFICADO` SHALL receber 403 e requisição sem token SHALL receber 401.

#### Scenario: Leitura por papel com acesso

- **WHEN** um usuário autenticado com papel `SECRETARIA_PAROQUIA`, `CATEQUISTA_PAROQUIA` ou `SECRETARIA_CNC` chama `GET /pessoa-visitante/:id`
- **THEN** o sistema responde 200 com os dados da pessoa visitante

#### Scenario: Leitura por NAO_IDENTIFICADO

- **WHEN** um usuário autenticado com papel `NAO_IDENTIFICADO` chama `GET /pessoa-visitante/:id`
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403

#### Scenario: Leitura sem autenticação

- **WHEN** `GET /pessoa-visitante/:id` é chamado sem o cabeçalho `Authorization`
- **THEN** o sistema responde 401 com `statusCode` 401

### Requirement: Registro da autoria no cadastro de pessoa visitante

O sistema SHALL registrar, ao criar uma pessoa visitante, o id do usuário autenticado em `cadastradoPorId` e em `atualizadoPorId`, obtido do contexto da requisição e nunca do payload.

#### Scenario: Cadastro registra o usuário autenticado

- **WHEN** um usuário autenticado com permissão envia `POST /pessoa-visitante` com payload válido
- **THEN** o registro é persistido com `cadastradoPorId` e `atualizadoPorId` iguais ao id do usuário autenticado

#### Scenario: Autoria não pode ser forjada pelo payload

- **WHEN** o payload de `POST /pessoa-visitante` contém `cadastradoPorId` ou `atualizadoPorId` com outro valor
- **THEN** o sistema ignora os valores do payload e persiste o id do usuário autenticado

### Requirement: Registro da autoria na atualização de pessoa visitante

O sistema SHALL registrar, após uma atualização bem-sucedida por `PATCH /pessoa-visitante/:id`, o id do usuário autenticado em `atualizadoPorId`. Uma atualização que falhe SHALL NOT alterar a autoria.

#### Scenario: Atualização registra o usuário autenticado

- **WHEN** um usuário autenticado com permissão envia `PATCH /pessoa-visitante/:id` com payload válido
- **THEN** o registro passa a ter `atualizadoPorId` igual ao id do usuário autenticado

#### Scenario: Atualização malsucedida preserva a autoria anterior

- **WHEN** um `PATCH /pessoa-visitante/:id` falha por registro inexistente, inativo ou falta de permissão
- **THEN** `atualizadoPorId` permanece com o valor anterior

### Requirement: Campos de auditoria não expostos nas respostas

O sistema SHALL NOT expor `cadastradoPorId` nem `atualizadoPorId` nas respostas de criação, consulta, atualização ou exclusão de pessoa visitante.

#### Scenario: Criação não expõe auditoria

- **WHEN** `POST /pessoa-visitante` cria uma pessoa visitante com sucesso
- **THEN** o corpo da resposta não contém `cadastradoPorId` nem `atualizadoPorId`

#### Scenario: Consulta e atualização não expõem auditoria

- **WHEN** uma pessoa visitante é consultada por `GET /pessoa-visitante/:id` ou atualizada por `PATCH /pessoa-visitante/:id`
- **THEN** o corpo da resposta não contém `cadastradoPorId` nem `atualizadoPorId`

### Requirement: Independência em relação ao cadastro de pessoa

O sistema SHALL persistir pessoas visitantes apenas em `pessoaVisitante`, sem criar registro correspondente em `pessoa` e sem exigir `externalId`. A criação, atualização ou exclusão de uma pessoa visitante SHALL NOT afetar registros de `pessoa`.

#### Scenario: Cadastro não cria pessoa local

- **WHEN** uma pessoa visitante é criada por `POST /pessoa-visitante`
- **THEN** nenhum registro correspondente é criado em `pessoa`

#### Scenario: Exclusão não afeta pessoas locais

- **WHEN** uma pessoa visitante é excluída logicamente
- **THEN** nenhum registro de `pessoa` é alterado ou removido
