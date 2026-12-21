# Spec Delta

## ADDED Requirements

### Requirement: Equipe atual da comunidade

`comunidade` SHALL possuir o campo opcional `equipeId` (inteiro, nulo quando não definido), que referencia `equipe` e representa a **equipe de catequistas que leva a comunidade**. Esse campo SHALL ser a única fonte da equipe atual da comunidade e SHALL NOT ser derivado de `comunidadeEtapa`.

#### Scenario: Comunidade sem equipe definida

- **WHEN** uma comunidade é criada ou consultada sem `equipeId`
- **THEN** o campo `equipeId` é nulo

#### Scenario: Comunidade com equipe definida

- **WHEN** uma comunidade é criada ou atualizada com um `equipeId` válido
- **THEN** o campo `equipeId` persiste o identificador da equipe informada

### Requirement: Configuração de equipeId na criação e edição da comunidade

`POST /comunidade` e `PATCH /comunidade/:id` SHALL aceitar `equipeId` opcional como inteiro positivo ou `null`. Na criação, a omissão grava `null`; no `PATCH`, `null` limpa a equipe atual e a omissão preserva o valor existente. Valor inválido SHALL responder 400; equipe inexistente SHALL responder 404, sem alterar a comunidade.

#### Scenario: Criação com equipeId válido

- **WHEN** um usuário com permissão de cadastro envia `POST /comunidade` com `equipeId` de equipe existente
- **THEN** o sistema responde 201 e persiste a comunidade com o `equipeId` informado

#### Scenario: Criação sem equipeId

- **WHEN** um usuário com permissão de cadastro envia `POST /comunidade` sem `equipeId`
- **THEN** o sistema responde 201 e persiste a comunidade com `equipeId` nulo

#### Scenario: Edição define ou troca a equipe atual

- **WHEN** um usuário com permissão envia `PATCH /comunidade/:id` com `equipeId` de uma equipe existente
- **THEN** o sistema responde 200 e persiste o novo `equipeId` na comunidade

#### Scenario: Edição limpa a equipe atual

- **WHEN** um usuário com permissão envia `PATCH /comunidade/:id` com `equipeId: null`
- **THEN** o sistema responde 200 e persiste `equipeId` nulo na comunidade

#### Scenario: Edição sem equipeId preserva o valor atual

- **WHEN** um usuário com permissão envia `PATCH /comunidade/:id` sem o campo `equipeId`
- **THEN** o sistema responde 200 e mantém o `equipeId` persistido anteriormente

#### Scenario: Equipe inexistente

- **WHEN** um usuário com permissão envia `POST /comunidade` ou `PATCH /comunidade/:id` com `equipeId` de equipe inexistente
- **THEN** o sistema responde 404 sem gravar a alteração

#### Scenario: EquipeId inválido

- **WHEN** um usuário envia `POST /comunidade` ou `PATCH /comunidade/:id` com `equipeId` não inteiro, zero ou negativo
- **THEN** o sistema responde 400 sem gravar a alteração

#### Scenario: Escopo de atualização da comunidade

- **WHEN** um usuário tenta atualizar `equipeId` em comunidade fora do seu escopo de atualização
- **THEN** o sistema responde 403 sem alterar a comunidade

### Requirement: Respostas de comunidade expõem equipeQueLevaComunidade

`POST /comunidade`, `PATCH /comunidade/:id`, `GET /comunidade` e `GET /comunidade/:id` SHALL incluir `equipeQueLevaComunidade` em cada comunidade retornada, conforme o contrato `Comunidade` da lib `neocatecumenal`: objeto `Equipe` serializado quando houver equipe definida, ou `null` quando ausente. O objeto SHALL refletir a equipe atual persistida em `comunidade.equipeId`.

#### Scenario: Leitura individual expõe equipeQueLevaComunidade

- **WHEN** um usuário com permissão consulta `GET /comunidade/:id` de uma comunidade com `equipeId` preenchido
- **THEN** a resposta inclui `equipeQueLevaComunidade` com o objeto `Equipe` serializado (mesmo contrato de `/equipe`, incluindo `id`, `descricao`, `tipoEquipe`, `pessoas`, `paroquias`, `observacao`, `createdAt` e `updatedAt`) correspondente à equipe persistida

#### Scenario: Leitura individual sem equipe definida

- **WHEN** um usuário com permissão consulta `GET /comunidade/:id` de uma comunidade com `equipeId` nulo
- **THEN** a resposta inclui `equipeQueLevaComunidade` com valor `null`

#### Scenario: Listagem expõe equipeQueLevaComunidade

- **WHEN** um usuário com permissão consulta `GET /comunidade`
- **THEN** cada comunidade da lista inclui `equipeQueLevaComunidade` com o objeto `Equipe` serializado ou `null`, conforme a equipe atual persistida

#### Scenario: Criação e edição retornam equipeQueLevaComunidade

- **WHEN** um usuário cria ou atualiza uma comunidade com `equipeId`
- **THEN** a resposta 201 ou 200 inclui `equipeQueLevaComunidade` com o objeto `Equipe` correspondente à equipe informada

#### Scenario: Limpeza da equipe retorna equipeQueLevaComunidade nulo

- **WHEN** um usuário atualiza a comunidade com `equipeId: null`
- **THEN** a resposta 200 inclui `equipeQueLevaComunidade` com valor `null`

### Requirement: Equipe da etapa é registro histórico opcional

`comunidadeEtapa.equipeId` SHALL permanecer opcional e representar apenas o histórico da equipe de catequistas que conduziu aquela etapa nova na comunidade. O cadastro, a edição ou a remoção de `comunidadeEtapa` SHALL NOT alterar `comunidade.equipeId`.

#### Scenario: Etapa sem equipe informada

- **WHEN** um usuário registra ou edita uma etapa da comunidade sem `equipeId`
- **THEN** o sistema aceita a operação e mantém `comunidadeEtapa.equipeId` nulo, sem alterar `comunidade.equipeId`

#### Scenario: Etapa com equipe diferente da equipe atual

- **WHEN** um usuário registra uma etapa informando um `equipeId` diferente de `comunidade.equipeId`
- **THEN** o sistema persiste o `equipeId` na `comunidadeEtapa` como histórico e mantém inalterado o `comunidade.equipeId`

#### Scenario: Etapa sem equipe com comunidade que possui equipe atual

- **WHEN** um usuário registra uma etapa sem `equipeId` em comunidade que possui `comunidade.equipeId` preenchido
- **THEN** o sistema mantém `comunidade.equipeId` preenchido e persiste `comunidadeEtapa.equipeId` nulo
