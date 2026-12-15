# Spec Delta

## MODIFIED Requirements

### Requirement: Criação de casal no escopo de paróquia

O sistema SHALL permitir que `SECRETARIA_PAROQUIA` crie um casal por `POST /pessoa/casal` apenas quando as duas pessoas estiverem no escopo das suas paróquias, e que `SECRETARIA_CNC` faça o mesmo no escopo das paróquias das suas regiões. `ADMIN` SHALL manter a criação irrestrita. Pessoa sem vínculo ativo SHALL ser considerada no escopo.

#### Scenario: SECRETARIA_CNC cria casal com as duas pessoas no escopo
- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /pessoa/casal` com pessoas de vínculo ativo em comunidades de paróquias da região R
- **THEN** o sistema responde 201 e o casal é criado

#### Scenario: SECRETARIA_CNC cria casal com uma pessoa sem vínculo ativo
- **WHEN** um usuário `SECRETARIA_CNC` envia `POST /pessoa/casal` com uma das pessoas sem vínculo ativo com comunidade
- **THEN** o sistema responde 201 e o casal é criado

#### Scenario: SECRETARIA_CNC cria casal com uma pessoa fora do escopo
- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /pessoa/casal` com uma pessoa de vínculo ativo em paróquia de outra região
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem criar o casal

#### Scenario: SECRETARIA_CNC cria casal com as duas pessoas fora do escopo
- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /pessoa/casal` com as duas pessoas de vínculo ativo em paróquias de outra região
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem criar o casal

#### Scenario: ADMIN cria casal
- **WHEN** um usuário `ADMIN` autenticado envia `POST /pessoa/casal` com duas pessoas existentes
- **THEN** o sistema responde 201 e o casal é criado, sem restrição de escopo

#### Scenario: Pessoa inexistente no casal
- **WHEN** um usuário com permissão envia `POST /pessoa/casal` com um `pessoaId` ou `conjugeId` inexistente
- **THEN** o sistema responde 404 com `message` `O registro de 'Pessoa' não foi encontrado.` e `statusCode` 404, sem criar o casal

#### Scenario: Perfil sem permissão de criação de casal
- **WHEN** um usuário autenticado sem permissão de criação de pessoa envia `POST /pessoa/casal`
- **THEN** o sistema responde 403 com `message` `Você não tem permissão para create pessoa`, `error` `Forbidden` e `statusCode` 403, sem criar o casal

#### Scenario: SECRETARIA_PAROQUIA cria casal com as duas pessoas no escopo
- **WHEN** um usuário `SECRETARIA_PAROQUIA` vinculado à paróquia X envia `POST /pessoa/casal` com pessoas de vínculo ativo em comunidades da paróquia X
- **THEN** o sistema responde 201 e o casal é criado

### Requirement: Leitura de cônjuges no escopo de paróquia

O sistema SHALL permitir que `SECRETARIA_PAROQUIA` liste cônjuges por `GET /pessoa/conjuge` apenas para pessoas nas suas paróquias, e que `SECRETARIA_CNC` liste os cônjuges das paróquias das suas regiões. `ADMIN` SHALL listar todos os cônjuges disponíveis. `NAO_IDENTIFICADO` SHALL ser rejeitado com 403.

#### Scenario: SECRETARIA_CNC lista cônjuges da própria paróquia
- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R chama `GET /pessoa/conjuge?sexo=M`
- **THEN** a resposta contém apenas pessoas casadas sem cônjuge cujo vínculo ativo está em paróquia de um setor da região R

#### Scenario: SECRETARIA_CNC sem paróquias lista cônjuges
- **WHEN** um usuário `SECRETARIA_CNC` sem vínculos em `usuarioRegiao` chama `GET /pessoa/conjuge?sexo=M`
- **THEN** a resposta é 200 com lista vazia

#### Scenario: ADMIN lista todos os cônjuges
- **WHEN** um usuário `ADMIN` chama `GET /pessoa/conjuge?sexo=M`
- **THEN** a resposta contém cônjuges disponíveis de todas as paróquias, sem restrição

#### Scenario: Perfil sem permissão de leitura de cônjuges
- **WHEN** um usuário sem permissão de leitura de pessoa chama `GET /pessoa/conjuge?sexo=M`
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403

#### Scenario: SECRETARIA_PAROQUIA lista cônjuges da própria paróquia
- **WHEN** um usuário `SECRETARIA_PAROQUIA` vinculado à paróquia X chama `GET /pessoa/conjuge?sexo=M`
- **THEN** a resposta contém apenas pessoas casadas sem cônjuge cujo vínculo ativo está na paróquia X