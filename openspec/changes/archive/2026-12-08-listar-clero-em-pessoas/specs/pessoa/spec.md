# Spec Delta

## ADDED Requirements

### Requirement: Bispos e presbíteros na listagem de pessoas

O sistema SHALL incluir bispos e presbíteros na resposta de `GET /pessoa`, junto das pessoas locais. Itens de clero SHALL conter `origem` com valor `BISPO` ou `PRESBITERO`. Bispos e presbíteros com `pessoaId` preenchido SHALL NOT ser repetidos, pois a pessoa correspondente já aparece com `origem` `PESSOA`.

#### Scenario: Lista contém bispos e presbíteros

- **WHEN** um usuário com permissão de leitura chama `GET /pessoa` e existem pessoas, bispos e presbíteros cadastrados
- **THEN** a resposta contém itens com `origem` `PESSOA`, `BISPO` e `PRESBITERO`

#### Scenario: Item de bispo tem os campos do bispo

- **WHEN** `GET /pessoa` retorna um bispo sem vínculo com pessoa
- **THEN** o item contém `id`, `nome`, os campos opcionais preenchidos do bispo, a `diocese` quando houver e `origem` igual a `BISPO`

#### Scenario: Item de presbítero tem os campos do presbítero

- **WHEN** `GET /pessoa` retorna um presbítero sem vínculo com pessoa
- **THEN** o item contém `id`, `nome`, os campos opcionais preenchidos do presbítero, a `paroquia` de trabalho quando houver e `origem` igual a `PRESBITERO`

#### Scenario: Registro vinculado não é duplicado

- **WHEN** existe um bispo ou presbítero com `pessoaId` preenchido
- **THEN** `GET /pessoa` retorna apenas o item da pessoa, com `origem` `PESSOA`, e não repete o mesmo indivíduo como `BISPO` ou `PRESBITERO`

## MODIFIED Requirements

### Requirement: Paginação e filtros da listagem unificada

O sistema SHALL aplicar `page` e `limit` sobre o conjunto unificado de pessoas, bispos, presbíteros e pessoas visitantes, ordenado por `createdAt` decrescente. Os filtros `cpf` e `externalId` SHALL continuar restritos a `pessoa` e SHALL NOT retornar bispos, presbíteros nem pessoas visitantes.

#### Scenario: Paginação considera as duas origens

- **WHEN** um usuário chama `GET /pessoa?page=1&limit=1` e depois `GET /pessoa?page=2&limit=1`
- **THEN** cada resposta contém no máximo um item e os itens das duas páginas são distintos, considerando pessoas, bispos, presbíteros e pessoas visitantes

#### Scenario: Ordem por cadastro mais recente

- **WHEN** existe uma pessoa local cadastrada antes de um bispo
- **THEN** `GET /pessoa?page=1&limit=1` retorna o bispo e `GET /pessoa?page=2&limit=1` retorna a pessoa

#### Scenario: Filtro por CPF não retorna visitantes

- **WHEN** um usuário chama `GET /pessoa?cpf=<cpf>`
- **THEN** a resposta considera apenas registros de `pessoa` e não inclui itens com `origem` `BISPO`, `PRESBITERO` ou `PESSOA_VISITANTE`

#### Scenario: Filtro por externalId não retorna visitantes

- **WHEN** um usuário chama `GET /pessoa?externalId=<externalId>`
- **THEN** a resposta considera apenas registros de `pessoa` e não inclui itens com `origem` `BISPO`, `PRESBITERO` ou `PESSOA_VISITANTE`