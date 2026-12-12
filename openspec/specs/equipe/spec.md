# Equipe Specification

## Purpose

Define quem pode criar, editar e excluir equipes, quais pessoas podem compor uma equipe conforme o escopo territorial do usuário e o comportamento de exclusão de equipe.

## Requirements

### Requirement: Gestão de equipes restrita a SECRETARIA_CNC e ADMIN

O sistema SHALL permitir criar equipes apenas aos perfis `SECRETARIA_CNC` e `ADMIN`; os demais perfis SHALL receber 403. Editar e excluir SHALL exigir que todas as paróquias atuais da equipe estejam nas regiões do usuário, exceto para `ADMIN`, que SHALL ser irrestrito; equipe fora do escopo SHALL receber 403 e equipe inexistente SHALL receber 404. `DELETE /equipe/:id` SHALL remover a equipe e todos os seus vínculos em `equipePessoa` e `equipeParoquia`.

#### Scenario: SECRETARIA_CNC cria equipe

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `POST /equipe`
- **THEN** o sistema responde 201 e a equipe é criada

#### Scenario: SECRETARIA_CNC edita equipe

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `PATCH /equipe/:id` para uma equipe cujas paróquias pertencem às suas regiões
- **THEN** o sistema responde 200 e a equipe é atualizada

#### Scenario: SECRETARIA_CNC exclui equipe

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `DELETE /equipe/:id` para uma equipe cujas paróquias pertencem às suas regiões
- **THEN** o sistema responde 200, a equipe é removida e seus vínculos em `equipePessoa` e `equipeParoquia` são removidos

#### Scenario: SECRETARIA_CNC tenta editar equipe de outra região

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `PATCH /equipe/:id` para uma equipe com paróquias fora das suas regiões
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem alterar a equipe nem seus vínculos

#### Scenario: SECRETARIA_CNC tenta excluir equipe de outra região

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `DELETE /equipe/:id` para uma equipe com paróquias fora das suas regiões
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem remover a equipe

#### Scenario: ADMIN gerencia equipes sem restrição

- **WHEN** um usuário `ADMIN` autenticado cria, edita ou exclui uma equipe
- **THEN** o sistema processa a operação sem restrição de papel nem de região

#### Scenario: SECRETARIA_PAROQUIA tenta criar equipe

- **WHEN** um usuário `SECRETARIA_PAROQUIA` autenticado envia `POST /equipe`
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem criar a equipe

#### Scenario: SECRETARIA_PAROQUIA tenta editar equipe

- **WHEN** um usuário `SECRETARIA_PAROQUIA` autenticado envia `PATCH /equipe/:id`
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem alterar a equipe

#### Scenario: SECRETARIA_PAROQUIA tenta excluir equipe

- **WHEN** um usuário `SECRETARIA_PAROQUIA` autenticado envia `DELETE /equipe/:id`
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem remover a equipe

#### Scenario: Equipe inexistente na edição

- **WHEN** um usuário com permissão de edição de equipe envia `PATCH /equipe/:id` para uma equipe inexistente
- **THEN** o sistema responde 404, sem gravar vínculos

#### Scenario: Equipe inexistente na exclusão

- **WHEN** um usuário com permissão de exclusão de equipe envia `DELETE /equipe/:id` para uma equipe inexistente
- **THEN** o sistema responde 404

### Requirement: Escopo das pessoas que compõem a equipe

O sistema SHALL validar, antes de gravar qualquer vínculo, que todas as pessoas informadas em `POST /equipe` e `PATCH /equipe` estão dentro do escopo de atualização do usuário — região para `SECRETARIA_CNC` — ou sem vínculo ativo. Pessoa fora do escopo SHALL receber 403 sem gravar nenhum vínculo; pessoa inexistente SHALL receber 404 sem gravar nenhum vínculo; `ADMIN` SHALL manter a operação irrestrita.

#### Scenario: SECRETARIA_CNC cria equipe com pessoas da própria região

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /equipe` com pessoas com vínculo ativo em comunidade de paróquia da região R
- **THEN** o sistema responde 201 e os vínculos da equipe são gravados

#### Scenario: SECRETARIA_CNC cria equipe com pessoa de outra região

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /equipe` com uma pessoa cujo vínculo ativo está em paróquia de outra região
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem gravar nenhum vínculo da equipe

#### Scenario: Pessoa inexistente na criação de equipe

- **WHEN** um usuário com permissão de criação de equipe envia `POST /equipe` com uma pessoa inexistente
- **THEN** o sistema responde 404, sem gravar nenhum vínculo da equipe

#### Scenario: ADMIN cria equipe com pessoas de qualquer região

- **WHEN** um usuário `ADMIN` autenticado envia `POST /equipe` com pessoas de quaisquer regiões
- **THEN** o sistema responde 201, sem restrição de escopo de pessoa

### Requirement: Paróquias atendidas pela equipe são obrigatórias

`POST /equipe` e `PATCH /equipe` SHALL exigir o campo `paroquias` com ao menos uma paróquia, aceitando múltiplas paróquias por equipe. Payload sem o campo, com array vazio, com identificador não positivo ou com paróquia repetida SHALL responder 400 sem gravar a equipe nem vínculos.

#### Scenario: Criação com várias paróquias

- **WHEN** um usuário com permissão envia `POST /equipe` com `paroquias` contendo duas ou mais paróquias válidas
- **THEN** o sistema responde 201 e grava um vínculo para cada paróquia informada

#### Scenario: Criação sem o campo paroquias

- **WHEN** um usuário com permissão envia `POST /equipe` sem o campo `paroquias`
- **THEN** o sistema responde 400, sem criar a equipe

#### Scenario: Criação com array de paróquias vazio

- **WHEN** um usuário com permissão envia `POST /equipe` com `paroquias: []`
- **THEN** o sistema responde 400, sem criar a equipe

#### Scenario: Criação com paróquia repetida

- **WHEN** um usuário com permissão envia `POST /equipe` repetindo a mesma paróquia em `paroquias`
- **THEN** o sistema responde 400, sem criar a equipe

#### Scenario: Edição substitui o conjunto de paróquias

- **WHEN** um usuário com permissão envia `PATCH /equipe/:id` com `paroquias` diferente do conjunto atual
- **THEN** o sistema responde 200, remove os vínculos das paróquias ausentes e cria os vínculos das paróquias novas

#### Scenario: Edição com o campo paroquias ausente

- **WHEN** um usuário com permissão envia `PATCH /equipe/:id` sem o campo `paroquias`
- **THEN** o sistema responde 400, sem alterar a equipe nem seus vínculos

### Requirement: Escopo regional das paróquias da equipe

O sistema SHALL validar, antes de qualquer escrita, que cada paróquia informada em `POST /equipe` e `PATCH /equipe` existe e pertence a um setor de região vinculada ao usuário autenticado, distinguindo 404 (inexistente) de 403 (fora das regiões). `ADMIN` SHALL ser irrestrito quanto à região, mantida a validação de existência.

#### Scenario: SECRETARIA_CNC cria equipe com paróquias da própria região

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /equipe` com paróquias cujos setores pertencem à região R
- **THEN** o sistema responde 201 e grava os vínculos com as paróquias

#### Scenario: SECRETARIA_CNC cria equipe com paróquia de outra região

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /equipe` com uma paróquia de outra região
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem criar a equipe nem gravar vínculos

#### Scenario: Paróquia inexistente na criação de equipe

- **WHEN** um usuário com permissão envia `POST /equipe` com uma paróquia inexistente
- **THEN** o sistema responde 404, sem criar a equipe nem gravar vínculos

#### Scenario: SECRETARIA_CNC edita equipe com paróquia de outra região

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `PATCH /equipe/:id` com uma paróquia que não pertence às suas regiões
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem alterar a equipe nem gravar vínculos

#### Scenario: ADMIN cria equipe com paróquias de qualquer região

- **WHEN** um usuário `ADMIN` autenticado envia `POST /equipe` com paróquias de quaisquer regiões
- **THEN** o sistema responde 201, sem restrição de região

### Requirement: Respostas da equipe expõem as paróquias atendidas

As respostas de `POST /equipe`, `PATCH /equipe`, `GET /equipe` e `GET /equipe/:id` SHALL incluir o campo `paroquias` com as paróquias vinculadas, sem expor `cadastradoPorId` nem `atualizadoPorId`.

#### Scenario: Leitura da equipe retorna as paróquias

- **WHEN** um usuário com permissão consulta `GET /equipe/:id` de uma equipe com paróquias vinculadas
- **THEN** o sistema responde 200 com `paroquias` contendo as paróquias atendidas

#### Scenario: Listagem retorna as paróquias de cada equipe

- **WHEN** um usuário com permissão consulta `GET /equipe`
- **THEN** o sistema responde 200 e cada equipe da lista traz o campo `paroquias`

#### Scenario: Criação e edição retornam as paróquias

- **WHEN** um usuário com permissão cria ou edita uma equipe
- **THEN** a resposta 201 ou 200 inclui `paroquias` com o conjunto persistido
