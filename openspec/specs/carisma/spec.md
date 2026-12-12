# Carisma Specification

## Purpose

Define o escopo de paróquia para adicionar e remover carismas de uma pessoa, garantindo que cada `SECRETARIA_CNC` altere apenas pessoas sob sua responsabilidade.

## Requirements

### Requirement: Escopo de paróquia na atualização de carismas de pessoa

O sistema SHALL permitir que `SECRETARIA_PAROQUIA` adicione ou remova carismas por `POST /carismas/pessoa/:pessoaId` apenas para pessoas com vínculo ativo em uma das suas paróquias, e que `SECRETARIA_CNC` faça o mesmo para pessoas em paróquias das suas regiões. `ADMIN` SHALL manter a operação irrestrita. Pessoa sem vínculo ativo SHALL ser considerada no escopo.

#### Scenario: SECRETARIA_CNC adiciona carismas a pessoa da própria paróquia

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /carismas/pessoa/:pessoaId` para uma pessoa com vínculo ativo em comunidade de paróquia cujo setor pertence a R
- **THEN** o sistema responde 201 e os carismas são adicionados

#### Scenario: SECRETARIA_CNC remove carismas de pessoa da própria paróquia

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /carismas/pessoa/:pessoaId` com uma lista de `carismaIds` que exclui carismas já vinculados à pessoa, e a pessoa tem vínculo ativo em comunidade de paróquia da região R
- **THEN** o sistema responde 201 e os carismas ausentes da lista são removidos

#### Scenario: SECRETARIA_CNC adiciona carismas a pessoa sem vínculo ativo

- **WHEN** um usuário `SECRETARIA_CNC` envia `POST /carismas/pessoa/:pessoaId` para uma pessoa sem nenhum vínculo ativo com comunidade
- **THEN** o sistema responde 201 e os carismas são adicionados

#### Scenario: SECRETARIA_CNC adiciona carismas a pessoa fora do escopo

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /carismas/pessoa/:pessoaId` para uma pessoa cujo vínculo ativo está em paróquia de outra região
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem adicionar carismas

#### Scenario: SECRETARIA_CNC remove carismas de pessoa fora do escopo

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /carismas/pessoa/:pessoaId` para uma pessoa cujo vínculo ativo está em paróquia de outra região, com uma lista de `carismaIds` que exclui carismas já vinculados
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem remover carismas

#### Scenario: ADMIN adiciona e remove carismas

- **WHEN** um usuário `ADMIN` autenticado envia `POST /carismas/pessoa/:pessoaId` para uma pessoa existente
- **THEN** o sistema responde 201 e os carismas são atualizados, sem restrição de escopo

#### Scenario: Pessoa inexistente na atualização de carismas

- **WHEN** um usuário com permissão envia `POST /carismas/pessoa/:pessoaId` com um id de pessoa inexistente
- **THEN** o sistema responde 404 com `message` `O registro de 'Pessoa' não foi encontrado.` e `statusCode` 404, sem alterar carismas

#### Scenario: Perfil sem permissão de atualização de pessoa

- **WHEN** um usuário autenticado sem permissão de atualização de pessoa envia `POST /carismas/pessoa/:pessoaId`
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem alterar carismas

#### Scenario: SECRETARIA_PAROQUIA adiciona carismas a pessoa da própria paróquia

- **WHEN** um usuário `SECRETARIA_PAROQUIA` vinculado à paróquia X envia `POST /carismas/pessoa/:pessoaId` para uma pessoa com vínculo ativo em comunidade da paróquia X
- **THEN** o sistema responde 201 e os carismas são adicionados

#### Scenario: SECRETARIA_PAROQUIA adiciona carismas a pessoa de outra paróquia

- **WHEN** um usuário `SECRETARIA_PAROQUIA` vinculado à paróquia X envia `POST /carismas/pessoa/:pessoaId` para uma pessoa cujo vínculo ativo está na paróquia Y
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem adicionar carismas

### Requirement: Escopo na listagem de pessoas com carisma para equipe

O sistema SHALL filtrar as pessoas retornadas por `GET /carismas/equipe` pelo escopo do usuário: `SECRETARIA_PAROQUIA` SHALL receber apenas pessoas com vínculo ativo em comunidade de uma das suas paróquias ou sem vínculo ativo; `SECRETARIA_CNC` SHALL receber apenas pessoas com vínculo ativo em comunidade de paróquia cujo setor pertence a uma das suas regiões ou sem vínculo ativo; `ADMIN` SHALL receber todas as pessoas. Pessoa sem vínculo ativo SHALL ser considerada no escopo.

#### Scenario: SECRETARIA_CNC lista pessoas com carisma para equipe da própria região

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R chama `GET /carismas/equipe`
- **THEN** a resposta contém apenas pessoas com carisma de equipe cujo vínculo ativo está em comunidade de paróquia cujo setor pertence a R, além de pessoas sem vínculo ativo

#### Scenario: SECRETARIA_CNC não recebe pessoas de outras regiões ou setores

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R chama `GET /carismas/equipe` e existem pessoas com carisma de equipe com vínculo ativo em paróquias de setores de outras regiões
- **THEN** a resposta não contém essas pessoas

#### Scenario: SECRETARIA_CNC sem regiões vinculadas

- **WHEN** um usuário `SECRETARIA_CNC` sem regiões vinculadas em `usuarioRegiao` chama `GET /carismas/equipe`
- **THEN** a resposta contém apenas pessoas com carisma de equipe sem vínculo ativo

#### Scenario: SECRETARIA_PAROQUIA lista pessoas com carisma para equipe das próprias paróquias

- **WHEN** um usuário `SECRETARIA_PAROQUIA` vinculado à paróquia X chama `GET /carismas/equipe`
- **THEN** a resposta contém apenas pessoas com carisma de equipe com vínculo ativo em comunidade da paróquia X, além de pessoas sem vínculo ativo

#### Scenario: SECRETARIA_PAROQUIA não recebe pessoas de outras paróquias

- **WHEN** um usuário `SECRETARIA_PAROQUIA` vinculado à paróquia X chama `GET /carismas/equipe` e existem pessoas com carisma de equipe com vínculo ativo em comunidades da paróquia Y
- **THEN** a resposta não contém essas pessoas

#### Scenario: ADMIN recebe todas as pessoas com carisma para equipe

- **WHEN** um usuário `ADMIN` autenticado chama `GET /carismas/equipe`
- **THEN** a resposta contém todas as pessoas com carisma de equipe, sem restrição de escopo
