# Spec Delta

## ADDED Requirements

### Requirement: Listagem de equipes com filtros opcionais

`GET /equipe` SHALL aceitar os query params opcionais `paroquiaId` e `tipoEquipeId`, ambos inteiros positivos. `paroquiaId` SHALL retornar apenas equipes com vínculo em `equipeParoquia` para a paróquia informada; `tipoEquipeId` SHALL retornar apenas equipes do tipo informado. Quando ambos forem enviados, os critérios SHALL ser aplicados em conjunto. Sem filtros, a listagem SHALL manter o comportamento atual. A presença dos filtros não SHALL alterar as permissões de leitura da rota.

#### Scenario: Filtro por paróquia

- **WHEN** um usuário com permissão de leitura consulta `GET /equipe?paroquiaId=10`
- **THEN** o sistema responde 200 apenas com as equipes que atendem a paróquia 10, mantendo o formato atual da resposta

#### Scenario: Filtro por tipo de equipe

- **WHEN** um usuário com permissão de leitura consulta `GET /equipe?tipoEquipeId=3`
- **THEN** o sistema responde 200 apenas com as equipes do tipo 3

#### Scenario: Filtros combinados

- **WHEN** um usuário com permissão de leitura consulta `GET /equipe?paroquiaId=10&tipoEquipeId=3`
- **THEN** o sistema responde 200 apenas com as equipes que atendem a paróquia 10 e são do tipo 3

#### Scenario: Listagem sem filtros

- **WHEN** um usuário com permissão de leitura consulta `GET /equipe` sem query params
- **THEN** o sistema responde 200 com todas as equipes legíveis, como antes da mudança

#### Scenario: Filtro sem correspondência

- **WHEN** um usuário com permissão de leitura informa `paroquiaId` ou `tipoEquipeId` válido que não corresponde a nenhuma equipe
- **THEN** o sistema responde 200 com lista vazia

#### Scenario: Filtro com valor inválido

- **WHEN** um usuário com permissão de leitura informa `paroquiaId` ou `tipoEquipeId` não numérico, zero ou negativo
- **THEN** o sistema responde 400 sem executar a listagem

#### Scenario: Filtro não amplia o acesso

- **WHEN** um usuário sem permissão de leitura de equipe consulta `GET /equipe` com `paroquiaId` ou `tipoEquipeId`
- **THEN** o sistema responde 403, independentemente dos filtros informados