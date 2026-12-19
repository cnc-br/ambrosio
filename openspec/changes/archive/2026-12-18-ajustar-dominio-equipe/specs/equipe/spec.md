# Spec Delta

## MODIFIED Requirements

### Requirement: Respostas da equipe expõem as paróquias atendidas

As respostas de `POST /equipe`, `PATCH /equipe`, `GET /equipe` e `GET /equipe/:id` SHALL incluir o campo `paroquias` com as paróquias vinculadas, sem expor `cadastradoPorId` nem `atualizadoPorId`. As respostas SHALL incluir também `descricao` gerada pelo sistema, `numeroEquipeNaComunidade` e `responsavelId`.

#### Scenario: Leitura da equipe retorna as paróquias

- **WHEN** um usuário com permissão consulta `GET /equipe/:id` de uma equipe com paróquias vinculadas
- **THEN** o sistema responde 200 com `paroquias` contendo as paróquias atendidas

#### Scenario: Listagem retorna as paróquias de cada equipe

- **WHEN** um usuário com permissão consulta `GET /equipe`
- **THEN** o sistema responde 200 e cada equipe da lista traz o campo `paroquias`

#### Scenario: Criação e edição retornam as paróquias

- **WHEN** um usuário com permissão cria ou edita uma equipe
- **THEN** a resposta 201 ou 200 inclui `paroquias` com o conjunto persistido

#### Scenario: Leitura expõe os novos campos da equipe

- **WHEN** um usuário com permissão consulta `GET /equipe` ou `GET /equipe/:id`
- **THEN** cada equipe retorna `descricao`, `numeroEquipeNaComunidade` e `responsavelId`, sem `cadastradoPorId` nem `atualizadoPorId`

## ADDED Requirements

### Requirement: Número da equipe na comunidade

`equipe` SHALL possuir o campo `numeroEquipeNaComunidade`, inteiro positivo com valor padrão 1. `POST /equipe` SHALL aplicar o valor 1 quando o campo for omitido; `PATCH /equipe/:id` SHALL aceitar a alteração do campo de forma opcional. Valor zero, negativo ou não inteiro SHALL responder 400 sem gravar a equipe nem seus vínculos. Não SHALL ser imposta unicidade de `numeroEquipeNaComunidade` por comunidade.

#### Scenario: Criação sem informar o número da equipe

- **WHEN** um usuário com permissão envia `POST /equipe` sem `numeroEquipeNaComunidade`
- **THEN** o sistema responde 201 e persiste `numeroEquipeNaComunidade` igual a 1

#### Scenario: Criação com número da equipe informado

- **WHEN** um usuário com permissão envia `POST /equipe` com `numeroEquipeNaComunidade: 3`
- **THEN** o sistema responde 201 e persiste `numeroEquipeNaComunidade` igual a 3

#### Scenario: Número da equipe inválido

- **WHEN** um usuário com permissão envia `POST /equipe` ou `PATCH /equipe/:id` com `numeroEquipeNaComunidade` igual a zero, negativo ou não inteiro
- **THEN** o sistema responde 400 sem criar ou alterar a equipe

#### Scenario: Edição altera o número da equipe

- **WHEN** um usuário com permissão envia `PATCH /equipe/:id` com `numeroEquipeNaComunidade` diferente do atual
- **THEN** o sistema responde 200 e persiste o novo número na equipe

### Requirement: Responsável da equipe obrigatório

`POST /equipe` e `PATCH /equipe/:id` SHALL exigir `responsavelId`. Payload sem o campo SHALL responder 400 sem criar ou alterar a equipe nem seus vínculos. Equipes legadas com `responsavelId` nulo SHALL regularizar o responsável na primeira edição.

#### Scenario: Criação com responsável válido

- **WHEN** um usuário com permissão envia `POST /equipe` com `responsavelId` de pessoa ativa em comunidade, dentro do escopo do usuário e presente em `pessoas`
- **THEN** o sistema responde 201 e persiste o `responsavelId`

#### Scenario: Criação sem responsável

- **WHEN** um usuário com permissão envia `POST /equipe` sem `responsavelId`
- **THEN** o sistema responde 400 sem criar a equipe nem gravar vínculos

#### Scenario: Edição de equipe legada exige responsável

- **WHEN** um usuário com permissão envia `PATCH /equipe/:id` para uma equipe com `responsavelId` nulo sem informar `responsavelId`
- **THEN** o sistema responde 400 sem alterar a equipe nem seus vínculos

#### Scenario: Edição com novo responsável

- **WHEN** um usuário com permissão envia `PATCH /equipe/:id` com `responsavelId` válido e presente em `pessoas`
- **THEN** o sistema responde 200 e persiste o novo responsável

### Requirement: Responsável precisa ser membro da equipe

O `responsavelId` SHALL referenciar uma pessoa presente na lista `pessoas` da equipe. Responsável fora de `pessoas` SHALL responder 400 sem gravar a equipe nem seus vínculos.

#### Scenario: Responsável não pertence à equipe

- **WHEN** um usuário com permissão envia `POST /equipe` com `responsavelId` que não está em `pessoas`
- **THEN** o sistema responde 400 sem criar a equipe nem gravar vínculos

### Requirement: Existência e escopo do responsável

A pessoa responsável SHALL existir e estar dentro do escopo de atualização do usuário. Responsável inexistente SHALL responder 404; responsável fora do escopo SHALL responder 403, sem gravar a equipe nem seus vínculos.

#### Scenario: Responsável inexistente

- **WHEN** um usuário com permissão envia `POST /equipe` com `responsavelId` de pessoa inexistente
- **THEN** o sistema responde 404 sem criar a equipe nem gravar vínculos

#### Scenario: Responsável fora do escopo do usuário

- **WHEN** um usuário `SECRETARIA_CNC` envia `POST /equipe` com `responsavelId` de pessoa vinculada a comunidade fora das suas regiões
- **THEN** o sistema responde 403 sem criar a equipe nem gravar vínculos

### Requirement: Responsável precisa ter comunidade ativa

A pessoa responsável SHALL possuir vínculo ativo com comunidade (`dataSaida` nula). Sem comunidade ativa, `POST /equipe` e `PATCH /equipe/:id` SHALL responder 400 sem gravar a equipe nem seus vínculos.

#### Scenario: Responsável sem comunidade ativa

- **WHEN** um usuário com permissão envia `POST /equipe` com `responsavelId` de pessoa sem vínculo ativo com comunidade
- **THEN** o sistema responde 400 sem criar a equipe nem gravar vínculos

### Requirement: Descrição da equipe é gerada pelo sistema

`POST /equipe` e `PATCH /equipe/:id` SHALL ignorar `descricao` enviada no payload. O sistema SHALL gerar e persistir `"{paróquia} - Com. {numeroDaComunidade} - Equipe {numeroEquipeNaComunidade} - (Responsável: {nome do responsável})"`, usando a paróquia e o número da comunidade do vínculo ativo do responsável, independentemente das paróquias atendidas pela equipe.

#### Scenario: Criação gera a descrição a partir do responsável

- **WHEN** um usuário com permissão envia `POST /equipe` para a paróquia "Sé Catedral Nossa Senhora da Conceição", com responsável da comunidade 1, `numeroEquipeNaComunidade: 1` e nome "Ismael Alves Rodrigues"
- **THEN** o sistema persiste e responde `descricao` igual a "Sé Catedral Nossa Senhora da Conceição - Com. 1 - Equipe 1 - (Responsável: Ismael Alves Rodrigues)"

#### Scenario: Descrição enviada no payload é ignorada

- **WHEN** um usuário com permissão envia `POST /equipe` ou `PATCH /equipe/:id` com uma `descricao` diferente da gerada
- **THEN** o sistema responde 201 ou 200 e persiste a descrição gerada, ignorando o valor enviado

#### Scenario: Paróquia da descrição difere das paróquias atendidas

- **WHEN** um usuário com permissão cria uma equipe cujo responsável pertence a comunidade de paróquia diferente das informadas em `paroquias`
- **THEN** o sistema responde 201 e a descrição usa a paróquia da comunidade do responsável

### Requirement: Edição recalcula a descrição da equipe

`PATCH /equipe/:id` SHALL recalcular a descrição a cada edição, inclusive quando o payload alterar apenas `tipoEquipeId`, `observacao`, `pessoas` ou `paroquias`, usando o responsável e o número da equipe persistidos ou atualizados.

#### Scenario: Edição recalcula a descrição

- **WHEN** um usuário com permissão envia `PATCH /equipe/:id` alterando `numeroEquipeNaComunidade` ou `responsavelId`
- **THEN** o sistema responde 200 e persiste a descrição recalculada com os novos valores

### Requirement: Descrição da equipe limitada a 200 caracteres

A descrição gerada SHALL ter no máximo 200 caracteres. Se a concatenação exceder o limite, a gravação SHALL responder 400 sem criar ou alterar a equipe nem seus vínculos.

#### Scenario: Descrição acima de 200 caracteres

- **WHEN** a descrição gerada a partir da paróquia, comunidade, número da equipe e nome do responsável excede 200 caracteres
- **THEN** o sistema responde 400 sem criar ou alterar a equipe nem seus vínculos
