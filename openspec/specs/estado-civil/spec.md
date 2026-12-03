# estado-civil Specification

## Purpose

Define a representação de estado civil de uma pessoa como um conjunto fechado controlado exclusivamente pelo enum `EstadoCivilEnum` da lib `neocatecumenal` (três valores), sem tabela própria nem endpoints dedicados de consulta.

## Requirements

### Requirement: Inexistência de endpoints dedicados a estado civil

O sistema SHALL representar estado civil apenas como atributo de pessoa e SHALL não expor endpoints de leitura como `GET /estado-civil` ou `GET /estado-civil/:id`, pois não existe fonte de dados própria para esse domínio além do enum.

#### Scenario: Consulta à lista de estados civis

- **WHEN** um usuário autenticado envia `GET /estado-civil`
- **THEN** o sistema responde 404, pois o endpoint não existe

#### Scenario: Consulta a estado civil por id

- **WHEN** um usuário autenticado envia `GET /estado-civil/1`
- **THEN** o sistema responde 404, pois o endpoint não existe

### Requirement: Cobertura dos valores de estado civil no enum

O sistema SHALL tratar estado civil como um conjunto fechado de três valores — `SOLTEIRO`, `CASADO` e `VIUVO` — definidos por `EstadoCivilEnum`, sem banco de dados, cadastro ou manutenção de valores na API. Valores fora desse conjunto (por exemplo `DIVORCIADO` e `NAO_INFORMADO`) NÃO fazem parte do domínio.

#### Scenario: Valores de estado civil disponíveis na API

- **WHEN** um sistema consumidor precisa obter os valores possíveis de estado civil
- **THEN** ele obtém exatamente os três valores do `EstadoCivilEnum` (`SOLTEIRO`, `CASADO`, `VIUVO`), por exemplo a partir da própria lib `neocatecumenal`, sem chamar um endpoint da API

### Requirement: Validação do estado civil na criação e na atualização de pessoa

O sistema SHALL aceitar em `POST /pessoa` e `PATCH /pessoa/:id` apenas os valores de `estadoCivil` pertencentes a `EstadoCivilEnum` (`SOLTEIRO`, `CASADO`, `VIUVO`) e SHALL rejeitar com 400 valores fora do enum, incluindo `DIVORCIADO` e `NAO_INFORMADO`.

#### Scenario: Criação com valor válido do enum

- **WHEN** um usuário autenticado envia `POST /pessoa` com `estadoCivil: 'SOLTEIRO'`
- **THEN** o sistema responde 201 (após a validação passar) e cria a pessoa com o estado civil informado

#### Scenario: Rejeição de DIVORCIADO

- **WHEN** um usuário autenticado envia `POST /pessoa` com `estadoCivil: 'DIVORCIADO'`
- **THEN** o sistema responde 400 indicando que o valor de `estadoCivil` é inválido, sem criar a pessoa

#### Scenario: Rejeição de valor fora do enum

- **WHEN** um usuário autenticado envia `POST /pessoa` com `estadoCivil: 'SEPARADO'`
- **THEN** o sistema responde 400 indicando que o valor de `estadoCivil` é inválido

### Requirement: Serialização do estado civil a partir de códigos externos

O sistema SHALL serializar o `estadoCivil` de pessoa partindo dos códigos de uma letra fornecidos pela API externa sao-pedro — `S`, `C` e `V` — mapeando cada código para o valor correspondente de `EstadoCivilEnum` (`SOLTEIRO`, `CASADO`, `VIUVO`), e SHALL manter o mapeamento consistente com o enum. Códigos externos sem correspondência no enum, como `D` e `N`, SHALL serializar como `undefined`.

#### Scenario: Código externo SOLTEIRO

- **WHEN** a resposta externa da pessoa contém `estadoCivil: 'S'`
- **THEN** o estado civil serializado na resposta da API é `SOLTEIRO`

#### Scenario: Código externo CASADO

- **WHEN** a resposta externa da pessoa contém `estadoCivil: 'C'`
- **THEN** o estado civil serializado na resposta da API é `CASADO`

#### Scenario: Código externo VIUVO

- **WHEN** a resposta externa da pessoa contém `estadoCivil: 'V'`
- **THEN** o estado civil serializado na resposta da API é `VIUVO`

#### Scenario: Código externo sem correspondência

- **WHEN** a resposta externa da pessoa contém `estadoCivil: 'D'` (divorciado) ou `'N'` (não informado)
- **THEN** o estado civil serializado na resposta da API é `undefined`