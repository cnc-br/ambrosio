# Equipe Specification

## Purpose

Define quem pode criar, editar e excluir equipes, quais pessoas podem compor uma equipe conforme o escopo territorial do usuário e o comportamento de exclusão de equipe.

## Requirements

### Requirement: Gestão de equipes restrita a SECRETARIA_CNC e ADMIN

O sistema SHALL restringir a criação de equipes a `SECRETARIA_CNC` e `ADMIN`; os demais perfis SHALL receber 403. Editar e excluir SHALL exigir que todas as paróquias atuais da equipe estejam nas regiões do usuário; `ADMIN` é irrestrito, e equipe fora do escopo ou inexistente SHALL receber 403 ou 404, respectivamente. `DELETE /equipe/:id` SHALL remover a equipe e seus vínculos, salvo quando houver comunidade vinculada, que SHALL ser bloqueado com `409 Conflict`.

#### Scenario: SECRETARIA_CNC cria equipe

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `POST /equipe`
- **THEN** o sistema responde 201 e a equipe é criada

#### Scenario: SECRETARIA_CNC edita equipe

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `PATCH /equipe/:id` para uma equipe cujas paróquias pertencem às suas regiões
- **THEN** o sistema responde 200 e a equipe é atualizada

#### Scenario: SECRETARIA_CNC exclui equipe

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `DELETE /equipe/:id` para uma equipe cujas paróquias pertencem às suas regiões e que não está vinculada a nenhuma comunidade
- **THEN** o sistema responde 200, a equipe é removida e seus vínculos em `equipePessoa` e `equipeParoquia` são removidos

#### Scenario: Equipe vinculada a comunidade não pode ser excluída

- **WHEN** um usuário com permissão de exclusão envia `DELETE /equipe/:id` para uma equipe que é a equipe atual (`comunidade.equipeId`) de ao menos uma comunidade
- **THEN** o sistema responde 409 com `error` `Conflict` e `statusCode` 409, sem remover a equipe nem seus vínculos em `equipePessoa` e `equipeParoquia`

#### Scenario: Equipe deixa de estar vinculada e pode ser excluída

- **WHEN** a comunidade que referenciava a equipe é atualizada com outro `equipeId` ou `equipeId: null` e então um usuário com permissão envia `DELETE /equipe/:id`
- **THEN** o sistema responde 200 e remove a equipe e seus vínculos

#### Scenario: SECRETARIA_CNC tenta editar equipe de outra região

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `PATCH /equipe/:id` para uma equipe com paróquias fora das suas regiões
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem alterar a equipe nem seus vínculos

#### Scenario: SECRETARIA_CNC tenta excluir equipe de outra região

- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `DELETE /equipe/:id` para uma equipe com paróquias fora das suas regiões
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem remover a equipe

#### Scenario: ADMIN gerencia equipes sem restrição

- **WHEN** um usuário `ADMIN` autenticado cria, edita ou exclui uma equipe
- **THEN** o sistema processa a operação sem restrição de papel nem de região, mantendo o bloqueio de exclusão quando houver comunidade vinculada

#### Scenario: SECRETARIA_PAROQUIA tenta criar equipe

- **WHEN** um usuário `SECRETARIA_PAROQUIA` autenticado envia `POST /equipe`
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem criar a equipe

#### Scenario: SECRETARIA_PAROQUIA tenta editar equipe

- **WHEN** um usuário `SECRETARIA_PAROQUIA` autenticado envia `PATCH /equipe/:id`
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem alterar a equipe

#### Scenario: SECRETARIA_PAROQUIA tenta excluir equipe

- **WHEN** um usuário `SECRETARIA_PAROQUIA` autenticado envia `DELETE /equipe/:id`
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem remover a equipe

#### Scenario: Equipe inexistente na edição

- **WHEN** um usuário com permissão de edição de equipe envia `PATCH /equipe/:id` para uma equipe inexistente
- **THEN** o sistema responde 404, sem gravar vínculos

#### Scenario: Equipe inexistente na exclusão

- **WHEN** um usuário com permissão de exclusão de equipe envia `DELETE /equipe/:id` para uma equipe inexistente
- **THEN** o sistema responde 404

### Requirement: Escopo das pessoas que compõem a equipe

O sistema SHALL validar, antes de gravar qualquer vínculo, que todas as pessoas informadas em `POST /equipe` e `PATCH /equipe` estão dentro do escopo de atualização do usuário — região para `SECRETARIA_CNC` — ou sem vínculo ativo. Pessoa fora do escopo SHALL receber 403 sem gravar nenhum vínculo; pessoa inexistente SHALL receber 404 sem gravar nenhum vínculo; `ADMIN` SHALL manter a operação irrestrita.

#### Scenario: SECRETARIA_CNC cria equipe com pessoas da própria região

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /equipe` com pessoas com vínculo ativo em comunidade de paróquia da região R
- **THEN** o sistema responde 201 e os vínculos da equipe são gravados

#### Scenario: SECRETARIA_CNC cria equipe com pessoa de outra região

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /equipe` com uma pessoa cujo vínculo ativo está em paróquia de outra região
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem gravar nenhum vínculo da equipe

#### Scenario: Pessoa inexistente na criação de equipe

- **WHEN** um usuário com permissão de criação de equipe envia `POST /equipe` com uma pessoa inexistente
- **THEN** o sistema responde 404, sem gravar nenhum vínculo da equipe

#### Scenario: ADMIN cria equipe com pessoas de qualquer região

- **WHEN** um usuário `ADMIN` autenticado envia `POST /equipe` com pessoas de quaisquer regiões
- **THEN** o sistema responde 201, sem restrição de escopo de pessoa

### Requirement: Paróquias atendidas pela equipe são obrigatórias

`POST /equipe` e `PATCH /equipe` SHALL exigir o campo `paroquias` com ao menos uma paróquia, aceitando múltiplas paróquias por equipe. Payload sem o campo, com array vazio, com identificador não positivo ou com paróquia repetida SHALL responder 400 sem gravar a equipe nem vínculos.

#### Scenario: Criação com várias paróquias

- **WHEN** um usuário com permissão envia `POST /equipe` com `paroquias` contendo duas ou mais paróquias válidas
- **THEN** o sistema responde 201 e grava um vínculo para cada paróquia informada

#### Scenario: Criação sem o campo paroquias

- **WHEN** um usuário com permissão envia `POST /equipe` sem o campo `paroquias`
- **THEN** o sistema responde 400, sem criar a equipe

#### Scenario: Criação com array de paróquias vazio

- **WHEN** um usuário com permissão envia `POST /equipe` com `paroquias: []`
- **THEN** o sistema responde 400, sem criar a equipe

#### Scenario: Criação com paróquia repetida

- **WHEN** um usuário com permissão envia `POST /equipe` repetindo a mesma paróquia em `paroquias`
- **THEN** o sistema responde 400, sem criar a equipe

#### Scenario: Edição substitui o conjunto de paróquias

- **WHEN** um usuário com permissão envia `PATCH /equipe/:id` com `paroquias` diferente do conjunto atual
- **THEN** o sistema responde 200, remove os vínculos das paróquias ausentes e cria os vínculos das paróquias novas

#### Scenario: Edição com o campo paroquias ausente

- **WHEN** um usuário com permissão envia `PATCH /equipe/:id` sem o campo `paroquias`
- **THEN** o sistema responde 400, sem alterar a equipe nem seus vínculos

### Requirement: Escopo regional das paróquias da equipe

O sistema SHALL validar, antes de qualquer escrita, que cada paróquia informada em `POST /equipe` e `PATCH /equipe` existe e pertence a um setor de região vinculada ao usuário autenticado, distinguindo 404 (inexistente) de 403 (fora das regiões). `ADMIN` SHALL ser irrestrito quanto à região, mantida a validação de existência.

#### Scenario: SECRETARIA_CNC cria equipe com paróquias da própria região

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /equipe` com paróquias cujos setores pertencem à região R
- **THEN** o sistema responde 201 e grava os vínculos com as paróquias

#### Scenario: SECRETARIA_CNC cria equipe com paróquia de outra região

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /equipe` com uma paróquia de outra região
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem criar a equipe nem gravar vínculos

#### Scenario: Paróquia inexistente na criação de equipe

- **WHEN** um usuário com permissão envia `POST /equipe` com uma paróquia inexistente
- **THEN** o sistema responde 404, sem criar a equipe nem gravar vínculos

#### Scenario: SECRETARIA_CNC edita equipe com paróquia de outra região

- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `PATCH /equipe/:id` com uma paróquia que não pertence às suas regiões
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem alterar a equipe nem gravar vínculos

#### Scenario: ADMIN cria equipe com paróquias de qualquer região

- **WHEN** um usuário `ADMIN` autenticado envia `POST /equipe` com paróquias de quaisquer regiões
- **THEN** o sistema responde 201, sem restrição de região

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
