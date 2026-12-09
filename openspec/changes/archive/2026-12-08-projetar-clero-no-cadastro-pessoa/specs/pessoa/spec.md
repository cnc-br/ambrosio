# Spec Delta

## ADDED Requirements

### Requirement: Cadastro automático de bispo ou presbítero a partir de pessoa

O sistema SHALL, ao criar uma pessoa por `POST /pessoa`, criar também um registro em `bispo` ou `presbitero` conforme a `situacaoReligiosa` efetiva: `Bispo`, `Papa` ou `Cardeal` geram `bispo`; `Presbítero` ou `Diácono` geram `presbitero`. O registro SHALL receber o `nome` da pessoa e o `pessoaId`; os demais campos SHALL ficar nulos. A sincronização SHALL ocorrer apenas na criação e SHALL NOT duplicar um registro já existente para o mesmo `pessoaId`.

#### Scenario: Pessoa com situação de bispo

- **WHEN** uma pessoa é criada por `POST /pessoa` com `situacaoReligiosa` `Bispo`, `Papa` ou `Cardeal`
- **THEN** o sistema cria também um registro em `bispo` com o `nome` da pessoa e `pessoaId` preenchido

#### Scenario: Pessoa com situação de presbítero

- **WHEN** uma pessoa é criada por `POST /pessoa` com `situacaoReligiosa` `Presbítero` ou `Diácono`
- **THEN** o sistema cria também um registro em `presbitero` com o `nome` da pessoa e `pessoaId` preenchido

#### Scenario: Pessoa com outra situação religiosa

- **WHEN** uma pessoa é criada por `POST /pessoa` com `situacaoReligiosa` diferente das situações mapeadas
- **THEN** o sistema não cria registro em `bispo` nem em `presbitero`

#### Scenario: Projeção não preenche localização eclesiástica

- **WHEN** uma pessoa com situação de bispo ou presbítero é criada por `POST /pessoa?comunidadeId=N`
- **THEN** o `bispo` é criado com `dioceseId` nulo e o `presbitero` com `paroquiaId` nulo; a paróquia da comunidade é derivada do vínculo da pessoa com a comunidade e a paróquia de trabalho do presbítero pode ser preenchida depois

#### Scenario: Arcebispo não é mapeado

- **WHEN** uma pessoa é criada por `POST /pessoa` com `situacaoReligiosa` `Arcebispo`
- **THEN** o sistema não cria registro em `bispo` nem em `presbitero`, conforme o mapeamento aprovado nesta change

#### Scenario: Sincronização não duplica registro

- **WHEN** já existe um registro em `bispo` ou `presbitero` com o `pessoaId` da pessoa sendo criada
- **THEN** o sistema não cria um segundo registro para o mesmo `pessoaId`

#### Scenario: Patch não sincroniza

- **WHEN** a `situacaoReligiosa` de uma pessoa existente é alterada por `PATCH /pessoa/:id` para uma situação mapeada
- **THEN** o sistema não cria nem altera registros em `bispo` ou `presbitero`

#### Scenario: Falha na projeção não deixa pessoa órfã

- **WHEN** a criação do registro em `bispo` ou `presbitero` falha durante o `POST /pessoa`
- **THEN** o sistema responde com erro e não mantém a pessoa local sem o registro eclesiástico correspondente

#### Scenario: Falha no vínculo com comunidade não deixa projeção órfã

- **WHEN** o `POST /pessoa` cria a pessoa e a projeção de clero, mas o vínculo com a comunidade falha
- **THEN** o sistema desfaz a pessoa e a projeção, sem deixar registro de bispo ou presbítero com `pessoaId` nulo