# Spec Delta

## MODIFIED Requirements

### Requirement: Indicadores agregados do dashboard

O sistema SHALL expor `GET /dashboard` retornando, em uma única resposta, os indicadores `pessoas`, `paroquias`, `dioceses`, `comunidades`, `membros`, `equipes`, `carismas` e `usuarios`. Cada indicador SHALL ser um número inteiro não negativo ou um objeto com os campos definidos nos requisitos seguintes.

#### Scenario: Leitura bem-sucedida do dashboard

- **WHEN** um usuário identificado autenticado chama `GET /dashboard`
- **THEN** o sistema responde 200 com `data` contendo exatamente os grupos `pessoas`, `paroquias`, `dioceses`, `comunidades`, `membros`, `equipes`, `carismas` e `usuarios`

#### Scenario: Base vazia

- **WHEN** não existe nenhum registro de negócio no banco
- **THEN** o sistema responde 200 com todos os indicadores iguais a zero, sem campos nulos e sem erro

## ADDED Requirements

### Requirement: Contagem total de membros das comunidades

O indicador `membros` SHALL ser a soma de `comunidade.quantidadeMembros` de todas as comunidades cadastradas, independentemente de paróquia, diocese, região ou perfil do usuário. O valor SHALL ser um inteiro não negativo e SHALL ser `0` quando não houver comunidades.

#### Scenario: Soma dos membros declarados

- **WHEN** a base contém comunidades com `quantidadeMembros` 40, 25 e 35
- **THEN** a resposta contém `membros` 105

#### Scenario: Membros não derivados dos vínculos de pessoa

- **WHEN** uma comunidade declara `quantidadeMembros` 40 e possui apenas 5 vínculos em `comunidadePessoa`
- **THEN** a resposta contém `membros` 40, e não 5

#### Scenario: Base sem comunidades

- **WHEN** não existe nenhuma comunidade cadastrada
- **THEN** a resposta contém `membros` 0, sem campo nulo e sem erro

#### Scenario: Membros são globais e independem do perfil

- **WHEN** um usuário `SECRETARIA_PAROQUIA` vinculado a uma única paróquia e um usuário `ADMIN` chamam `GET /dashboard` sobre a mesma base
- **THEN** ambos recebem o mesmo valor de `membros`
