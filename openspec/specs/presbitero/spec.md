# presbitero Specification

## Purpose

Permite manter o cadastro eclesiástico de presbíteros em `/presbitero`, separado do cadastro de `pessoa`, incluindo função paroquial, contato, vínculo opcional com paróquia, autoria e regras de acesso.

## Requirements

### Requirement: Cadastro de presbítero

O sistema SHALL permitir criar um presbítero por `POST /presbitero` com `nome` obrigatório e os demais campos opcionais, retornando 201 com o registro criado. O cadastro SHALL NOT exigir CPF, `externalId` nem consultar a API São Pedro e SHALL NOT aceitar `pessoaId` no payload.

#### Scenario: Cadastro com payload válido

- **WHEN** um usuário com permissão de escrita envia `POST /presbitero` com `nome` válido
- **THEN** o sistema responde 201 com o presbítero criado, contendo `id` e `nome`

#### Scenario: Cadastro sem CPF

- **WHEN** o payload de `POST /presbitero` não contém `cpf` nem `externalId`
- **THEN** o sistema responde 201 e persiste o presbítero normalmente

#### Scenario: Nome repetido é permitido

- **WHEN** dois presbíteros são cadastrados com o mesmo `nome`
- **THEN** o sistema responde 201 em ambos os cadastros e mantém os dois registros distintos

### Requirement: Validação dos campos do presbítero

O sistema SHALL rejeitar com 400 o cadastro ou a atualização com `nome` vazio ou acima de 100 caracteres, `nomeConhecido` acima de 100, `funcaoParoquial` ou `tipoTelefone` fora dos enums da lib, `dataNascimento` inválida, `email` inválido, `numeroTelefone` acima de 20 ou `observacao` acima de 250 caracteres.

#### Scenario: Nome ausente

- **WHEN** o payload não informa `nome`
- **THEN** o sistema responde 400 sem persistir o presbítero

#### Scenario: Enum inválido

- **WHEN** o payload informa `funcaoParoquial` ou `tipoTelefone` com valor fora dos enums da lib
- **THEN** o sistema responde 400 sem persistir o presbítero

#### Scenario: Data inválida

- **WHEN** o payload informa `dataNascimento` que não é uma data válida
- **THEN** o sistema responde 400 sem persistir o presbítero

#### Scenario: E-mail inválido

- **WHEN** o payload informa `email` com formato inválido
- **THEN** o sistema responde 400 sem persistir o presbítero

#### Scenario: Campo acima do limite

- **WHEN** o payload informa `nome`, `nomeConhecido`, `numeroTelefone` ou `observacao` acima do limite da coluna
- **THEN** o sistema responde 400 sem persistir o presbítero

### Requirement: Paróquia de trabalho do presbítero

O sistema SHALL aceitar `paroquiaId` opcional no cadastro e na atualização do presbítero. Esse vínculo representa a paróquia onde o presbítero trabalha/celebra e SHALL poder ser diferente da paróquia da comunidade em que ele caminha. Quando informado, o id SHALL existir e a resposta SHALL retornar o objeto `paroquia` completo, sem `paroquiaId`.

#### Scenario: Cadastro com paróquia

- **WHEN** um presbítero é criado com um `paroquiaId` existente
- **THEN** o sistema responde 201 com o objeto `paroquia` completo

#### Scenario: Paróquia inexistente

- **WHEN** o payload informa um `paroquiaId` que não existe
- **THEN** o sistema responde 404 sem persistir o presbítero

#### Scenario: Remoção do vínculo na atualização

- **WHEN** um presbítero com paróquia recebe `PATCH` com `paroquiaId` nulo
- **THEN** o sistema responde 200 e a resposta deixa de conter o objeto `paroquia`

### Requirement: Consulta de presbítero

O sistema SHALL retornar os dados de um presbítero em `GET /presbitero/:id` com status 200. Quando o id não existir, o sistema SHALL responder 404.

#### Scenario: Consulta de registro existente

- **WHEN** um usuário com permissão de leitura chama `GET /presbitero/:id` para um presbítero existente
- **THEN** o sistema responde 200 com os dados do presbítero

#### Scenario: Consulta de registro inexistente

- **WHEN** um usuário com permissão de leitura chama `GET /presbitero/:id` com um id que não existe
- **THEN** o sistema responde 404 com `statusCode` 404

### Requirement: Atualização de presbítero

O sistema SHALL permitir atualizar parcialmente os campos editáveis de um presbítero por `PATCH /presbitero/:id`, retornando 200. O sistema SHALL responder 404 para id inexistente e SHALL NOT gravar `pessoaId`, `cadastradoPorId` nem `atualizadoPorId` enviados no payload.

#### Scenario: Atualização bem-sucedida

- **WHEN** um usuário com permissão de escrita envia `PATCH /presbitero/:id` com campos válidos
- **THEN** o sistema responde 200 com os dados atualizados

#### Scenario: Atualização parcial

- **WHEN** o payload de `PATCH /presbitero/:id` informa apenas `observacao`
- **THEN** o sistema responde 200 alterando somente `observacao` e preservando os demais campos

#### Scenario: Atualização de registro inexistente

- **WHEN** um usuário com permissão de escrita envia `PATCH /presbitero/:id` para um id inexistente
- **THEN** o sistema responde 404 sem alterar nenhum registro

#### Scenario: Payload tenta alterar vínculo ou autoria

- **WHEN** o payload de `PATCH /presbitero/:id` contém `pessoaId`, `cadastradoPorId` ou `atualizadoPorId`
- **THEN** o sistema ignora esses campos e não os grava a partir do payload

### Requirement: Exclusão física de presbítero

O sistema SHALL excluir fisicamente um presbítero por `DELETE /presbitero/:id`, retornando 204. O registro SHALL ser removido do banco. Para id inexistente, o sistema SHALL responder 404.

#### Scenario: Exclusão bem-sucedida

- **WHEN** um usuário com permissão de exclusão envia `DELETE /presbitero/:id` para um registro existente
- **THEN** o sistema responde 204 e o registro deixa de existir

#### Scenario: Exclusão repetida

- **WHEN** um usuário com permissão de exclusão envia `DELETE /presbitero/:id` para um registro já removido
- **THEN** o sistema responde 404

#### Scenario: Exclusão de registro inexistente

- **WHEN** um usuário com permissão de exclusão envia `DELETE /presbitero/:id` com um id que não existe
- **THEN** o sistema responde 404 sem criar nem alterar registros

### Requirement: Autorização de escrita de presbítero

O sistema SHALL autorizar `POST`, `PATCH` e `DELETE` de presbítero para `SECRETARIA_CNC` e `ADMIN`. Os demais papéis autenticados SHALL receber 403 e requisições sem token SHALL receber 401.

#### Scenario: SECRETARIA_CNC cadastra, atualiza e exclui

- **WHEN** um usuário `SECRETARIA_CNC` envia `POST`, `PATCH` ou `DELETE` de presbítero
- **THEN** o sistema executa a operação com sucesso

#### Scenario: ADMIN mantém acesso total

- **WHEN** um usuário `ADMIN` envia `POST`, `PATCH` ou `DELETE` de presbítero
- **THEN** o sistema executa a operação com sucesso

#### Scenario: SECRETARIA_PAROQUIA sem permissão de escrita

- **WHEN** um usuário `SECRETARIA_PAROQUIA` envia `POST`, `PATCH` ou `DELETE` de presbítero
- **THEN** o sistema responde 403 sem executar a operação

#### Scenario: Escrita sem autenticação

- **WHEN** `POST`, `PATCH` ou `DELETE` de presbítero é chamado sem o cabeçalho `Authorization`
- **THEN** o sistema responde 401 com `statusCode` 401

### Requirement: Leitura de presbítero

O sistema SHALL permitir que qualquer usuário autenticado com papel diferente de `NAO_IDENTIFICADO` leia um presbítero por `GET /presbitero/:id`. `NAO_IDENTIFICADO` SHALL receber 403 e requisição sem token SHALL receber 401.

#### Scenario: Leitura por papel com acesso

- **WHEN** um usuário autenticado com papel `SECRETARIA_PAROQUIA`, `CATEQUISTA_PAROQUIA` ou `SECRETARIA_CNC` chama `GET /presbitero/:id`
- **THEN** o sistema responde 200 com os dados do presbítero

#### Scenario: Leitura por NAO_IDENTIFICADO

- **WHEN** um usuário autenticado com papel `NAO_IDENTIFICADO` chama `GET /presbitero/:id`
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403

#### Scenario: Leitura sem autenticação

- **WHEN** `GET /presbitero/:id` é chamado sem o cabeçalho `Authorization`
- **THEN** o sistema responde 401 com `statusCode` 401

### Requirement: Registro da autoria de presbítero

O sistema SHALL registrar a autoria a partir do usuário autenticado: ao criar, `cadastradoPorId` e `atualizadoPorId` recebem o id do usuário; ao atualizar, apenas `atualizadoPorId` é alterado. Valores enviados no payload SHALL ser ignorados.

#### Scenario: Cadastro registra o usuário autenticado

- **WHEN** um usuário autenticado com permissão envia `POST /presbitero` com payload válido
- **THEN** o registro é persistido com `cadastradoPorId` e `atualizadoPorId` iguais ao id do usuário autenticado

#### Scenario: Atualização registra o usuário autenticado

- **WHEN** um usuário autenticado com permissão envia `PATCH /presbitero/:id` com payload válido
- **THEN** o registro passa a ter `atualizadoPorId` igual ao id do usuário autenticado

#### Scenario: Autoria não pode ser forjada pelo payload

- **WHEN** o payload contém `cadastradoPorId` ou `atualizadoPorId` com outro valor
- **THEN** o sistema ignora os valores do payload e persiste a autoria do contexto autenticado

### Requirement: Contrato de resposta de presbítero

O sistema SHALL responder no formato da interface `Presbitero` da lib `neocatecumenal`, contendo `id` e `nome` e, quando preenchidos, os campos opcionais do presbítero, incluindo `paroquia`. Campos opcionais nulos SHALL ser omitidos. A resposta SHALL NOT conter `pessoaId`, `cadastradoPorId`, `atualizadoPorId` nem `origem`.

#### Scenario: Resposta omite campos nulos

- **WHEN** um presbítero é consultado sem `nomeConhecido`, `funcaoParoquial`, `observacao` ou `paroquia` preenchidos
- **THEN** a resposta contém `id` e `nome` e não contém essas chaves

#### Scenario: Resposta não expõe vínculo nem auditoria

- **WHEN** um presbítero é consultado
- **THEN** a resposta não contém `pessoaId`, `cadastradoPorId` nem `atualizadoPorId`