# Spec Delta

## ADDED Requirements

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