# Spec Delta

## ADDED Requirements

### Requirement: Pessoas visitantes na listagem de pessoas

O sistema SHALL incluir as pessoas visitantes ativas na resposta de `GET /pessoa`, junto das pessoas locais. Cada item da listagem SHALL conter `origem` com valor `PESSOA` ou `PESSOA_VISITANTE`.

#### Scenario: Lista contém pessoas e visitantes

- **WHEN** um usuário com permissão de leitura chama `GET /pessoa` e existem pessoas locais e pessoas visitantes ativas
- **THEN** a resposta contém itens com `origem` `PESSOA` e itens com `origem` `PESSOA_VISITANTE`

#### Scenario: Item de pessoa preserva o formato atual

- **WHEN** `GET /pessoa` retorna uma pessoa local
- **THEN** o item mantém os campos atuais da pessoa e inclui `origem` igual a `PESSOA`

#### Scenario: Item de visitante tem os campos da pessoa de fora

- **WHEN** `GET /pessoa` retorna uma pessoa visitante
- **THEN** o item contém `id`, `nome`, `descricao`, `tipo`, o objeto completo `diocese` ou `paroquia` e `origem` igual a `PESSOA_VISITANTE`

#### Scenario: Visitante inativo não aparece

- **WHEN** uma pessoa visitante possui `ativo` igual a `false`
- **THEN** ela não é retornada por `GET /pessoa`

### Requirement: Paginação e filtros da listagem unificada

O sistema SHALL aplicar `page` e `limit` sobre o conjunto unificado de pessoas e pessoas visitantes, ordenado por `createdAt` decrescente. Os filtros `cpf` e `externalId` SHALL continuar restritos a `pessoa` e SHALL NOT retornar pessoas visitantes.

#### Scenario: Paginação considera as duas origens

- **WHEN** um usuário chama `GET /pessoa?page=1&limit=1` e depois `GET /pessoa?page=2&limit=1`
- **THEN** cada resposta contém no máximo um item e os itens das duas páginas são distintos

#### Scenario: Ordem por cadastro mais recente

- **WHEN** existe uma pessoa local cadastrada antes de uma pessoa visitante
- **THEN** `GET /pessoa?page=1&limit=1` retorna a pessoa visitante e `GET /pessoa?page=2&limit=1` retorna a pessoa local

#### Scenario: Filtro por CPF não retorna visitantes

- **WHEN** um usuário chama `GET /pessoa?cpf=<cpf>` e existem pessoas visitantes ativas
- **THEN** a resposta considera apenas registros de `pessoa` e não inclui itens com `origem` `PESSOA_VISITANTE`

#### Scenario: Filtro por externalId não retorna visitantes

- **WHEN** um usuário chama `GET /pessoa?externalId=<externalId>` e existem pessoas visitantes ativas
- **THEN** a resposta considera apenas registros de `pessoa` e não inclui itens com `origem` `PESSOA_VISITANTE`
