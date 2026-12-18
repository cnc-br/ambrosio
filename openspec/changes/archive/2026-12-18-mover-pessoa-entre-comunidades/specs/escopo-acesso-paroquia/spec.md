# Spec Delta

## ADDED Requirements

### Requirement: Escopo de atualização na movimentação de pessoa entre comunidades

Ao mover uma pessoa para outra comunidade por `PATCH /comunidade/:idDestino/pessoa/:pessoaId`, o sistema SHALL validar, **antes** de qualquer escrita, que a comunidade de destino, a pessoa e o cônjuge movido estão dentro do escopo de atualização do usuário. Comunidade ou pessoa inexistente SHALL responder 404; recurso fora do escopo SHALL responder 403. `ADMIN` SHALL ser irrestrito.

#### Scenario: Movimentação dentro do escopo

- **WHEN** um usuário de secretaria move uma pessoa cuja comunidade de destino e cujo vínculo atual estão nas paróquias do seu escopo
- **THEN** o sistema responde 200 e a movimentação é processada

#### Scenario: Comunidade de destino fora do escopo

- **WHEN** um usuário `SECRETARIA_PAROQUIA` move uma pessoa para uma comunidade de paróquia não vinculada a ele
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403
- **AND** nenhum vínculo é alterado

#### Scenario: Pessoa fora do escopo

- **WHEN** um usuário de secretaria move uma pessoa cujo vínculo ativo está em uma comunidade fora do seu escopo
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403
- **AND** nenhum vínculo é alterado

#### Scenario: Cônjuge fora do escopo

- **WHEN** um usuário de secretaria move uma pessoa cujo cônjuge vinculado está fora do escopo do usuário
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403
- **AND** nenhum vínculo da pessoa nem do cônjuge é alterado

#### Scenario: SECRETARIA_CNC move para comunidade de outra região

- **WHEN** um usuário `SECRETARIA_CNC` move uma pessoa para uma comunidade cuja paróquia pertence a um setor fora das suas regiões
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403
- **AND** nenhum vínculo é alterado

#### Scenario: Comunidade de destino inexistente

- **WHEN** um usuário com permissão move uma pessoa para uma comunidade inexistente
- **THEN** o sistema responde 404 com `statusCode` 404
- **AND** nenhum vínculo é alterado

#### Scenario: Pessoa inexistente

- **WHEN** um usuário com permissão move uma pessoa inexistente
- **THEN** o sistema responde 404 com `message` `O registro de 'Pessoa' não foi encontrado.` e `statusCode` 404
- **AND** nenhum vínculo é alterado

#### Scenario: ADMIN movimenta sem restrição de escopo

- **WHEN** um usuário `ADMIN` autenticado move uma pessoa para qualquer comunidade existente
- **THEN** o sistema processa a movimentação sem restrição de paróquia ou região

#### Scenario: Perfil sem permissão de atualização de comunidade

- **WHEN** um usuário autenticado sem permissão de atualização de comunidade envia `PATCH /comunidade/:idDestino/pessoa/:pessoaId`
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403
- **AND** nenhum vínculo é alterado
