# Spec Delta

## MODIFIED Requirements

### Requirement: Paginação e filtros da listagem unificada

O sistema SHALL aplicar `page` e `limit` sobre o conjunto unificado de pessoas, bispos e presbíteros, ordenado por `createdAt` decrescente. Os filtros `cpf` e `externalId` SHALL continuar restritos a `pessoa` e SHALL NOT retornar bispos nem presbíteros.

#### Scenario: Paginação considera as duas origens

- **WHEN** um usuário chama `GET /pessoa?page=1&limit=1` e depois `GET /pessoa?page=2&limit=1`
- **THEN** cada resposta contém no máximo um item e os itens das duas páginas são distintos, considerando pessoas, bispos e presbíteros

#### Scenario: Ordem por cadastro mais recente

- **WHEN** existe uma pessoa local cadastrada antes de um bispo
- **THEN** `GET /pessoa?page=1&limit=1` retorna o bispo e `GET /pessoa?page=2&limit=1` retorna a pessoa

#### Scenario: Filtro por CPF não retorna visitantes

- **WHEN** um usuário chama `GET /pessoa?cpf=<cpf>`
- **THEN** a resposta considera apenas registros de `pessoa` e não inclui itens com `origem` `BISPO` ou `PRESBITERO`

#### Scenario: Filtro por externalId não retorna visitantes

- **WHEN** um usuário chama `GET /pessoa?externalId=<externalId>`
- **THEN** a resposta considera apenas registros de `pessoa` e não inclui itens com `origem` `BISPO` ou `PRESBITERO`

## REMOVED Requirements

### Requirement: Pessoas visitantes na listagem de pessoas

**Reason**: `pessoaVisitante` é removida; a listagem passa a usar apenas as origens `PESSOA`, `BISPO` e `PRESBITERO`.

**Migration**: consumidores devem tratar `origem` `BISPO`/`PRESBITERO` e consultar o detalhe em `GET /bispo/:id` ou `GET /presbitero/:id`. Registros vinculados a uma pessoa já aparecem como `PESSOA`.