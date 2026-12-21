# Spec Delta

## MODIFIED Requirements

### Requirement: Gestão de equipes restrita a SECRETARIA_CNC e ADMIN

O sistema SHALL restringir a criação de equipes a `SECRETARIA_CNC` e `ADMIN`; os demais perfis SHALL receber 403. Editar e excluir SHALL exigir que todas as paróquias atuais da equipe estejam nas regiões do usuário; `ADMIN` é irrestrito, e equipe fora do escopo ou inexistente SHALL receber 403 ou 404, respectivamente. `DELETE /equipe/:id` SHALL remover a equipe e seus vínculos, salvo quando houver comunidade vinculada, que SHALL ser bloqueado com `409 Conflict`.

#### Scenario: SECRETARIA_CNC cria equipe

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `POST /equipe`
- **THEN** o sistema responde 201 e a equipe é criada

#### Scenario: SECRETARIA_CNC edita equipe

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `PATCH /equipe/:id` para uma equipe cujas paróquias pertencem às suas regiões
- **THEN** o sistema responde 200 e a equipe é atualizada

#### Scenario: SECRETARIA_CNC exclui equipe

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `DELETE /equipe/:id` para uma equipe cujas paróquias pertencem às suas regiões e que não está vinculada a nenhuma comunidade
- **THEN** o sistema responde 200, a equipe é removida e seus vínculos em `equipePessoa` e `equipeParoquia` são removidos

#### Scenario: Equipe vinculada a comunidade não pode ser excluída

- **WHEN** um usuário com permissão de exclusão envia `DELETE /equipe/:id` para uma equipe que é a equipe atual (`comunidade.equipeId`) de ao menos uma comunidade
- **THEN** o sistema responde 409 com `error` `Conflict` e `statusCode` 409, sem remover a equipe nem seus vínculos em `equipePessoa` e `equipeParoquia`

#### Scenario: Equipe deixa de estar vinculada e pode ser excluída

- **WHEN** a comunidade que referenciava a equipe é atualizada com outro `equipeId` ou `equipeId: null` e então um usuário com permissão envia `DELETE /equipe/:id`
- **THEN** o sistema responde 200 e remove a equipe e seus vínculos

#### Scenario: SECRETARIA_CNC tenta editar equipe de outra região

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `PATCH /equipe/:id` para uma equipe com paróquias fora das suas regiões
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem alterar a equipe nem seus vínculos

#### Scenario: SECRETARIA_CNC tenta excluir equipe de outra região

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `DELETE /equipe/:id` para uma equipe com paróquias fora das suas regiões
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem remover a equipe

#### Scenario: ADMIN gerencia equipes sem restrição

- **WHEN** um usuário `ADMIN` autenticado cria, edita ou exclui uma equipe
- **THEN** o sistema processa a operação sem restrição de papel nem de região, mantendo o bloqueio de exclusão quando houver comunidade vinculada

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
