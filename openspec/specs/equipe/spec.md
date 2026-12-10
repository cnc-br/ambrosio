# Equipe Specification

## Purpose

Define quem pode criar, editar e excluir equipes, quais pessoas podem compor uma equipe conforme o escopo territorial do usuário e o comportamento de exclusão de equipe.

## Requirements

### Requirement: Gestão de equipes restrita a SECRETARIA_CNC e ADMIN

O sistema SHALL permitir criar, editar e excluir equipes apenas aos perfis `SECRETARIA_CNC` e `ADMIN`; os demais perfis SHALL receber 403. `DELETE /equipe/:id` SHALL remover a equipe e todos os seus vínculos em `equipePessoa`.

#### Scenario: SECRETARIA_CNC cria equipe

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `POST /equipe`
- **THEN** o sistema responde 201 e a equipe é criada

#### Scenario: SECRETARIA_CNC edita equipe

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `PATCH /equipe/:id` para uma equipe existente
- **THEN** o sistema responde 200 e a equipe é atualizada

#### Scenario: SECRETARIA_CNC exclui equipe

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `DELETE /equipe/:id` para uma equipe existente
- **THEN** o sistema responde 200, a equipe é removida e seus vínculos em `equipePessoa` são removidos

#### Scenario: ADMIN gerencia equipes sem restrição

- **WHEN** um usuário `ADMIN` autenticado cria, edita ou exclui uma equipe
- **THEN** o sistema processa a operação sem restrição de papel

#### Scenario: SECRETARIA_PAROQUIA tenta criar equipe

- **WHEN** um usuário `SECRETARIA_PAROQUIA` autenticado envia `POST /equipe`
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem criar a equipe

#### Scenario: SECRETARIA_PAROQUIA tenta editar equipe

- **WHEN** um usuário `SECRETARIA_PAROQUIA` autenticado envia `PATCH /equipe/:id`
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem alterar a equipe

#### Scenario: SECRETARIA_PAROQUIA tenta excluir equipe

- **WHEN** um usuário `SECRETARIA_PAROQUIA` autenticado envia `DELETE /equipe/:id`
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem remover a equipe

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