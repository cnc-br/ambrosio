# etapas Specification

## Purpose

Define o contrato de consulta, cadastro e edição das etapas do Caminho Neocatecumenal, incluindo o enum compartilhado `ParteEtapaEnum`, a obrigatoriedade dos campos e a restrição de escrita ao papel `ADMIN`.

## Requirements

### Requirement: Enum compartilhado ParteEtapaEnum

O sistema SHALL representar a classificação da etapa exclusivamente pelo enum `ParteEtapaEnum`, exportado pela lib `neocatecumenal`, com exatamente três valores: `PRE_CATECUMENATO`, `CATECUMENATO` e `ELEICAO`.

#### Scenario: Valores disponíveis para consumidores

- **WHEN** um sistema consumidor precisa obter os valores possíveis de `parteEtapa`
- **THEN** ele obtém exatamente `PRE_CATECUMENATO`, `CATECUMENATO` e `ELEICAO` a partir da lib `neocatecumenal`, sem chamar um endpoint da API

#### Scenario: Valor fora do enum

- **WHEN** uma requisição de cadastro ou edição informa `parteEtapa` diferente de `PRE_CATECUMENATO`, `CATECUMENATO` ou `ELEICAO`
- **THEN** a API responde `400 Bad Request` indicando que o valor de `parteEtapa` é inválido

### Requirement: Consulta pública de etapas

O sistema SHALL expor `GET /etapas` e `GET /etapas/:id` sem exigir autenticação, retornando as etapas cadastradas no envelope padrão da API.

#### Scenario: Lista de etapas sem autenticação

- **WHEN** `GET /etapas` é chamado sem token
- **THEN** a API responde `200 OK` com `data` contendo as etapas cadastradas

#### Scenario: Etapa por id sem autenticação

- **WHEN** `GET /etapas/:id` é chamado sem token com um id existente
- **THEN** a API responde `200 OK` com a etapa correspondente, contendo `id`, `descricao` e `parteEtapa`

#### Scenario: Etapa inexistente

- **WHEN** `GET /etapas/:id` é chamado com um id que não existe
- **THEN** a API responde `404 Not Found` e nenhum registro é criado

#### Scenario: Id não numérico

- **WHEN** `GET /etapas/:id` é chamado com um id não numérico
- **THEN** a API responde `406 Not Acceptable`

### Requirement: Cadastro de etapa por administrador

O sistema SHALL permitir que um usuário autenticado com o papel `ADMIN` cadastre uma etapa informando `descricao` e `parteEtapa` obrigatórios.

#### Scenario: Cadastro realizado com sucesso

- **WHEN** um usuário autenticado com o papel `ADMIN` envia `POST /etapas` com `descricao` não vazia e `parteEtapa` válido
- **THEN** a etapa é criada e a API responde `201 Created` com `id`, `descricao` e `parteEtapa`

#### Scenario: Descrição ausente ou vazia

- **WHEN** um administrador envia `POST /etapas` sem `descricao` ou com `descricao` vazia
- **THEN** a API responde `400 Bad Request` e nenhuma etapa é criada

#### Scenario: ParteEtapa ausente

- **WHEN** um administrador envia `POST /etapas` sem `parteEtapa`
- **THEN** a API responde `400 Bad Request` e nenhuma etapa é criada

#### Scenario: Descrição acima do limite

- **WHEN** um administrador envia `POST /etapas` com `descricao` maior que 50 caracteres
- **THEN** a API responde `400 Bad Request` e nenhuma etapa é criada

#### Scenario: Requisição sem autenticação

- **WHEN** `POST /etapas` chega sem token válido
- **THEN** a API responde `401 Unauthorized` e nenhuma etapa é criada

#### Scenario: Usuário autenticado sem papel de administrador

- **WHEN** um usuário autenticado sem o papel `ADMIN` envia `POST /etapas`
- **THEN** a API responde `403 Forbidden` e nenhuma etapa é criada

### Requirement: Edição de etapa por administrador

O sistema SHALL permitir que um usuário autenticado com o papel `ADMIN` edite uma etapa existente, exigindo `parteEtapa` e aceitando `descricao` opcional.

#### Scenario: Edição de parteEtapa e descricao

- **WHEN** um administrador envia `PATCH /etapas/:id` com `parteEtapa` válido e `descricao` não vazia
- **THEN** a etapa é atualizada e a API responde `200 OK` com os valores atualizados

#### Scenario: Edição somente de parteEtapa

- **WHEN** um administrador envia `PATCH /etapas/:id` apenas com `parteEtapa` válido
- **THEN** a etapa tem `parteEtapa` atualizado, mantém a `descricao` atual e a API responde `200 OK`

#### Scenario: ParteEtapa ausente na edição

- **WHEN** um administrador envia `PATCH /etapas/:id` sem `parteEtapa`
- **THEN** a API responde `400 Bad Request` e a etapa não é alterada

#### Scenario: Descrição vazia na edição

- **WHEN** um administrador envia `PATCH /etapas/:id` com `descricao` vazia
- **THEN** a API responde `400 Bad Request` e a etapa não é alterada

#### Scenario: Etapa inexistente na edição

- **WHEN** um administrador envia `PATCH /etapas/:id` com um id que não existe
- **THEN** a API responde `404 Not Found`

#### Scenario: Requisição sem autenticação

- **WHEN** `PATCH /etapas/:id` chega sem token válido
- **THEN** a API responde `401 Unauthorized` e a etapa não é alterada

#### Scenario: Usuário autenticado sem papel de administrador

- **WHEN** um usuário autenticado sem o papel `ADMIN` envia `PATCH /etapas/:id`
- **THEN** a API responde `403 Forbidden` e a etapa não é alterada

### Requirement: Exclusão de etapa não exposta

O sistema SHALL NOT expor rota de exclusão de etapa neste change.

#### Scenario: Tentativa de exclusão

- **WHEN** qualquer requisição envia `DELETE /etapas/:id`
- **THEN** a API responde `404 Not Found` e a etapa permanece cadastrada

### Requirement: Auditoria de autoria na escrita

O sistema SHALL gravar a autoria da criação e da edição a partir do usuário autenticado, sem aceitar os campos de autoria no payload e sem expô-los na resposta.

#### Scenario: Autoria no cadastro

- **WHEN** um administrador cadastra uma etapa
- **THEN** `cadastradoPorId` e `atualizadoPorId` são gravados com o id do usuário autenticado

#### Scenario: Autoria na edição

- **WHEN** um administrador edita uma etapa
- **THEN** `atualizadoPorId` é gravado com o id do usuário autenticado e `cadastradoPorId` é preservado

#### Scenario: Autoria não exposta

- **WHEN** qualquer resposta de `/etapas` é retornada
- **THEN** `cadastradoPorId` e `atualizadoPorId` não aparecem no corpo da resposta
