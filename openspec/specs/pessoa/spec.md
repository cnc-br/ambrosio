# Pessoa Specification

## Purpose

Define o cadastro e a atualização de pessoas pela API, incluindo os contratos de `POST /pessoa` e `PATCH /pessoa/:id` e as regras de autorização por perfil que determinam quem pode criar e atualizar uma pessoa.

## Requirements

### Requirement: Criação de pessoa

O sistema SHALL permitir criar uma pessoa por meio de `POST /pessoa` com um payload válido contendo `nome`, `nacionalidade` e `situacaoReligiosa`, retornando 201 com a pessoa criada e seus dados serializados.

#### Scenario: Criação com payload válido
- **WHEN** um usuário autenticado com permissão de criação envia `POST /pessoa` com `nome`, `nacionalidade` e `situacaoReligiosa` válidos
- **THEN** o sistema responde 201 e o corpo contém a pessoa criada com `id` e os dados de identificação retornados, como `nome` e `cpf`

#### Scenario: Criação com situação religiosa inexistente
- **WHEN** o payload informa uma `situacaoReligiosa` cujo id não existe
- **THEN** o sistema responde 404 com `message` `O registro de 'SituacaoReligiosa' não foi encontrado.` e `statusCode` 404, sem criar a pessoa

#### Scenario: Criação com CPF inválido
- **WHEN** o payload informa um CPF com formato ou dígitos verificadores inválidos
- **THEN** o sistema responde 400 sem consultar a pessoa na API externa nem criar a pessoa

#### Scenario: Criação com CPF já cadastrado
- **WHEN** o payload informa um `cpf` que já pertence a uma pessoa cadastrada
- **THEN** o sistema responde 409 com a mensagem de CPF já registrado, sem criar a pessoa

### Requirement: Autorização do cadastro de pessoa

O sistema SHALL autorizar a criação de pessoa para os perfis `ADMIN` e `SECRETARIA_CNC`, inclusive quando o `SECRETARIA_CNC` não possui vínculo com nenhuma paróquia. Os demais perfis SHALL ser bloqueados.

#### Scenario: SECRETARIA_CNC cria pessoa
- **WHEN** um usuário `SECRETARIA_CNC` autenticado envia `POST /pessoa` com payload válido
- **THEN** o sistema responde 201 e a pessoa é criada

#### Scenario: SECRETARIA_CNC sem paróquia cria pessoa
- **WHEN** um usuário `SECRETARIA_CNC` sem vínculos em `usuarioParoquia` envia `POST /pessoa` com payload válido
- **THEN** o sistema responde 201 e a pessoa é criada, pois a permissão de cadastro não é restrita por paróquia

#### Scenario: ADMIN cria pessoa
- **WHEN** um usuário `ADMIN` autenticado envia `POST /pessoa` com payload válido
- **THEN** o sistema responde 201 e a pessoa é criada

### Requirement: Rejeição do cadastro sem autenticação

O sistema SHALL exigir autenticação para processar `POST /pessoa` e SHALL rejeitar a requisição sem token com 401.

#### Scenario: Requisição sem token
- **WHEN** `POST /pessoa` é chamado sem o cabeçalho `Authorization`
- **THEN** o sistema responde 401 com `message` `Invalid or missing token`, `error` `Unauthorized` e `statusCode` 401

### Requirement: Rejeição do cadastro por perfil sem permissão

O sistema SHALL rejeitar com 403 a tentativa de criar pessoa por um usuário autenticado cujo perfil não possui permissão de criação sobre `pessoa`.

#### Scenario: Perfil sem permissão de criação
- **WHEN** um usuário autenticado sem permissão de criação envia `POST /pessoa` com payload válido
- **THEN** o sistema responde 403 com `message` `Você não tem permissão para create pessoa`, `error` `Forbidden` e `statusCode` 403, sem criar a pessoa

### Requirement: Atualização de pessoa

O sistema SHALL permitir atualizar uma pessoa existente por meio de `PATCH /pessoa/:id` com um payload parcial, retornando 200 com os dados da pessoa atualizada. Quando o id não existir, o sistema SHALL responder 404 sem atualizar nada.

#### Scenario: Atualização bem-sucedida
- **WHEN** um usuário autenticado com permissão de atualização envia `PATCH /pessoa/:id` para uma pessoa existente com um payload válido
- **THEN** o sistema responde 200 e o corpo contém a pessoa atualizada com o `id` informado

#### Scenario: Atualização de pessoa inexistente
- **WHEN** um usuário com permissão de atualização envia `PATCH /pessoa/999999` com um payload válido
- **THEN** o sistema responde 404 com `message` `O registro de 'Pessoa' não foi encontrado.` e `statusCode` 404

### Requirement: Autorização da atualização de pessoa

O sistema SHALL autorizar a atualização de pessoa para `ADMIN` em qualquer pessoa. Para `SECRETARIA_PAROQUIA`, a atualização SHALL ser permitida quando a pessoa não tiver vínculo ativo com comunidade ou quando ao menos um vínculo ativo estiver em uma paróquia vinculada ao usuário. Para `SECRETARIA_CNC`, SHALL valer a mesma regra considerando as paróquias dos setores das regiões do usuário. Os demais perfis SHALL ser rejeitados com 403.

#### Scenario: SECRETARIA_CNC atualiza pessoa
- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `PATCH /pessoa/:id` para uma pessoa com vínculo ativo em uma comunidade de paróquia cujo setor pertence a R
- **THEN** o sistema responde 200 e a pessoa é atualizada

#### Scenario: SECRETARIA_CNC atualiza pessoa sem vínculo com comunidade
- **WHEN** um usuário `SECRETARIA_CNC` envia `PATCH /pessoa/:id` para uma pessoa sem nenhum vínculo ativo com comunidade
- **THEN** o sistema responde 200 e a pessoa é atualizada

#### Scenario: SECRETARIA_CNC atualiza pessoa com vínculo apenas encerrado
- **WHEN** um usuário `SECRETARIA_CNC` envia `PATCH /pessoa/:id` para uma pessoa cujo único vínculo com comunidade tem `dataSaida` preenchida
- **THEN** o sistema responde 200 e a pessoa é atualizada

#### Scenario: SECRETARIA_CNC atualiza pessoa com vínculo ativo em outra paróquia
- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `PATCH /pessoa/:id` para uma pessoa cujo vínculo ativo está em uma paróquia de outra região
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem atualizar a pessoa

#### Scenario: SECRETARIA_CNC atualiza pessoa com vínculos ativos em paróquias próprias e de terceiros
- **WHEN** um usuário `SECRETARIA_CNC` envia `PATCH /pessoa/:id` para uma pessoa com vínculos ativos em uma paróquia da sua região e em uma paróquia de outra região
- **THEN** o sistema responde 200 e a pessoa é atualizada

#### Scenario: ADMIN atualiza pessoa
- **WHEN** um usuário `ADMIN` autenticado envia `PATCH /pessoa/:id` para uma pessoa existente com payload válido
- **THEN** o sistema responde 200 e a pessoa é atualizada, sem restrição de escopo

#### Scenario: Perfil sem permissão de atualização
- **WHEN** um usuário autenticado sem permissão de atualização envia `PATCH /pessoa/:id` com payload válido
- **THEN** o sistema responde 403 com `message` `Você não tem permissão para update pessoa`, `error` `Forbidden` e `statusCode` 403, sem atualizar a pessoa

#### Scenario: SECRETARIA_PAROQUIA atualiza pessoa da própria paróquia
- **WHEN** um usuário `SECRETARIA_PAROQUIA` vinculado à paróquia X envia `PATCH /pessoa/:id` para uma pessoa com vínculo ativo em uma comunidade da paróquia X
- **THEN** o sistema responde 200 e a pessoa é atualizada

#### Scenario: SECRETARIA_PAROQUIA atualiza pessoa de outra paróquia
- **WHEN** um usuário `SECRETARIA_PAROQUIA` vinculado à paróquia X envia `PATCH /pessoa/:id` para uma pessoa cujo vínculo ativo está em uma paróquia Y
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem atualizar a pessoa

### Requirement: Rejeição da atualização sem autenticação

O sistema SHALL exigir autenticação para processar `PATCH /pessoa/:id` e SHALL rejeitar a requisição sem token com 401.

#### Scenario: Requisição de atualização sem token
- **WHEN** `PATCH /pessoa/:id` é chamado sem o cabeçalho `Authorization`
- **THEN** o sistema responde 401 com `message` `Invalid or missing token`, `error` `Unauthorized` e `statusCode` 401

### Requirement: Cadastro de pessoa vinculada a uma comunidade

O sistema SHALL aceitar, em `POST /pessoa`, o query param opcional `comunidadeId` (inteiro). Quando informado, o sistema SHALL validar **antes de qualquer criação** que a comunidade existe e está dentro do escopo de atualização do usuário — paróquias vinculadas em `usuarioParoquia` para o `SECRETARIA_PAROQUIA` ou paróquias das regiões do `SECRETARIA_CNC` — e somente em caso de sucesso SHALL criar a pessoa e o vínculo dela com a comunidade.

#### Scenario: Vínculo com comunidade dentro do escopo

- **WHEN** um usuário com permissão de cadastro de pessoa envia `POST /pessoa?comunidadeId=N` para uma comunidade cuja paróquia está no escopo do usuário
- **THEN** o sistema responde `201` com a pessoa criada
- **AND** o vínculo entre a pessoa criada e a comunidade de id `N` DEVE ser criado

#### Scenario: Comunidade inexistente

- **WHEN** um usuário envia `POST /pessoa?comunidadeId=N` com uma comunidade que não existe
- **THEN** o sistema responde `404` com `statusCode` 404
- **AND** nenhuma pessoa DEVE ser criada (nem na API externa, nem localmente)

#### Scenario: Comunidade fora do escopo do usuário

- **WHEN** um usuário com permissão de cadastro de pessoa envia `POST /pessoa?comunidadeId=N` para uma comunidade cuja paróquia está fora do escopo do usuário
- **THEN** o sistema responde `403` com `error` `Forbidden` e `statusCode` 403
- **AND** nenhuma pessoa DEVE ser criada
- **AND** nenhum vínculo DEVE ser criado

#### Scenario: Cadastro sem comunidadeId

- **WHEN** um usuário envia `POST /pessoa` sem o query param `comunidadeId`
- **THEN** o sistema responde `201` com a pessoa criada, sem criar vínculo com comunidade
- **AND** o comportamento é idêntico ao cadastro atual

#### Scenario: comunidadeId não numérico

- **WHEN** um usuário envia `POST /pessoa?comunidadeId=abc`
- **THEN** o sistema responde `406` com `statusCode` 406
- **AND** nenhuma pessoa DEVE ser criada

### Requirement: Integridade do vínculo após a criação da pessoa

Quando o `comunidadeId` é validado com sucesso e a pessoa é criada, se a criação do vínculo com a comunidade falhar o sistema DEVE desfazer o cadastro local da pessoa recém-criada e repassar o erro, NÃO DEIXANDO pessoa cadastrada sem o vínculo solicitado.

#### Scenario: Falha na criação do vínculo após a pessoa criada

- **WHEN** a pessoa é criada com sucesso, mas a criação do vínculo `comunidadePessoa` falha
- **THEN** o cadastro local da pessoa recém-criada DEVE ser removido
- **AND** o erro DEVE ser propagado ao chamador
- **AND** nenhum vínculo parcial DEVE permanecer

#### Scenario: Vínculo criado com sucesso após a pessoa

- **WHEN** após a criação da pessoa o vínculo `comunidadePessoa` é criado com sucesso
- **THEN** a pessoa DEVE permanecer cadastrada
- **AND** o vínculo DEVE existir entre a pessoa e a comunidade informada

### Requirement: Registro da autoria no cadastro de pessoa

O sistema SHALL registrar, ao criar uma pessoa por `POST /pessoa`, o id do usuário autenticado que executou o cadastro em `cadastradoPorId` e em `atualizadoPorId`. A autoria SHALL ser obtida do contexto autenticado da requisição, nunca do payload, e SHALL ser armazenada como `NULL` apenas quando não houver usuário identificado no registro legado.

#### Scenario: Cadastro registra o usuário autenticado
- **WHEN** um usuário autenticado com permissão envia `POST /pessoa` com um payload válido
- **THEN** a pessoa criada é persistida com `cadastradoPorId` e `atualizadoPorId` iguais ao id do usuário autenticado

#### Scenario: Autoria não pode ser forjada pelo payload
- **WHEN** o payload de `POST /pessoa` contém `cadastradoPorId` ou `atualizadoPorId` com outro valor
- **THEN** o sistema ignora os valores do payload e persiste o id do usuário autenticado

### Requirement: Registro da autoria na atualização de pessoa

O sistema SHALL registrar, após uma atualização bem-sucedida por `PATCH /pessoa/:id`, o id do usuário autenticado em `atualizadoPorId`. Uma atualização que falhe por pessoa inexistente, falta de permissão ou erro na API externa SHALL NOT alterar a autoria.

#### Scenario: Atualização registra o usuário autenticado
- **WHEN** um usuário autenticado com permissão envia `PATCH /pessoa/:id` para uma pessoa existente com um payload válido
- **THEN** a pessoa atualizada passa a ter `atualizadoPorId` igual ao id do usuário autenticado

#### Scenario: Atualização malsucedida preserva a autoria anterior
- **WHEN** um `PATCH /pessoa/:id` falha por pessoa inexistente, falta de permissão ou erro na atualização externa
- **THEN** `atualizadoPorId` permanece com o valor anterior

### Requirement: Campos de auditoria não expostos nas respostas

O sistema SHALL NOT expor `cadastradoPorId` nem `atualizadoPorId` nos payloads de resposta dos endpoints de pessoa, mantendo o contrato de resposta atual.

#### Scenario: Criação não expõe auditoria
- **WHEN** `POST /pessoa` cria uma pessoa com sucesso
- **THEN** o corpo da resposta não contém `cadastradoPorId` nem `atualizadoPorId`

#### Scenario: Consulta e atualização não expõem auditoria
- **WHEN** uma pessoa é consultada por `GET /pessoa/:id` ou atualizada por `PATCH /pessoa/:id`
- **THEN** o corpo da resposta não contém `cadastradoPorId` nem `atualizadoPorId`

### Requirement: Leitura de todas as pessoas por SECRETARIA_CNC

O sistema SHALL permitir que um usuário `SECRETARIA_CNC` leia todas as pessoas, tanto na listagem quanto no detalhe, sem filtro por paróquia. A leitura de `pessoa` pelos demais perfis permanece regida pelas permissões atuais.

#### Scenario: SECRETARIA_CNC lista todas as pessoas
- **WHEN** um usuário `SECRETARIA_CNC` autenticado chama `GET /pessoa`
- **THEN** a resposta contém pessoas de todas as paróquias, sem restrição por paróquia

#### Scenario: SECRETARIA_CNC detalha uma pessoa de outra paróquia
- **WHEN** um usuário `SECRETARIA_CNC` autenticado chama `GET /pessoa/:id` para uma pessoa de uma paróquia não vinculada a ele
- **THEN** o sistema responde 200 com os dados da pessoa

### Requirement: Criação de casal no escopo de paróquia

O sistema SHALL permitir que `SECRETARIA_PAROQUIA` crie um casal por `POST /pessoa/casal` apenas quando as duas pessoas estiverem no escopo das suas paróquias, e que `SECRETARIA_CNC` faça o mesmo no escopo das paróquias das suas regiões. `ADMIN` SHALL manter a criação irrestrita. Pessoa sem vínculo ativo SHALL ser considerada no escopo.

#### Scenario: SECRETARIA_CNC cria casal com as duas pessoas no escopo
- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /pessoa/casal` com pessoas de vínculo ativo em comunidades de paróquias da região R
- **THEN** o sistema responde 201 e o casal é criado

#### Scenario: SECRETARIA_CNC cria casal com uma pessoa sem vínculo ativo
- **WHEN** um usuário `SECRETARIA_CNC` envia `POST /pessoa/casal` com uma das pessoas sem vínculo ativo com comunidade
- **THEN** o sistema responde 201 e o casal é criado

#### Scenario: SECRETARIA_CNC cria casal com uma pessoa fora do escopo
- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /pessoa/casal` com uma pessoa de vínculo ativo em paróquia de outra região
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem criar o casal

#### Scenario: SECRETARIA_CNC cria casal com as duas pessoas fora do escopo
- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R envia `POST /pessoa/casal` com as duas pessoas de vínculo ativo em paróquias de outra região
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403, sem criar o casal

#### Scenario: ADMIN cria casal
- **WHEN** um usuário `ADMIN` autenticado envia `POST /pessoa/casal` com duas pessoas existentes
- **THEN** o sistema responde 201 e o casal é criado, sem restrição de escopo

#### Scenario: Pessoa inexistente no casal
- **WHEN** um usuário com permissão envia `POST /pessoa/casal` com um `pessoaId` ou `conjugueId` inexistente
- **THEN** o sistema responde 404 com `message` `O registro de 'Pessoa' não foi encontrado.` e `statusCode` 404, sem criar o casal

#### Scenario: Perfil sem permissão de criação de casal
- **WHEN** um usuário autenticado sem permissão de criação de pessoa envia `POST /pessoa/casal`
- **THEN** o sistema responde 403 com `message` `Você não tem permissão para create pessoa`, `error` `Forbidden` e `statusCode` 403, sem criar o casal

#### Scenario: SECRETARIA_PAROQUIA cria casal com as duas pessoas no escopo
- **WHEN** um usuário `SECRETARIA_PAROQUIA` vinculado à paróquia X envia `POST /pessoa/casal` com pessoas de vínculo ativo em comunidades da paróquia X
- **THEN** o sistema responde 201 e o casal é criado

### Requirement: Leitura de cônjuges no escopo de paróquia

O sistema SHALL permitir que `SECRETARIA_PAROQUIA` liste cônjuges por `GET /pessoa/conjugue` apenas para pessoas nas suas paróquias, e que `SECRETARIA_CNC` liste os cônjuges das paróquias das suas regiões. `ADMIN` SHALL listar todos os cônjuges disponíveis. `NAO_IDENTIFICADO` SHALL ser rejeitado com 403.

#### Scenario: SECRETARIA_CNC lista cônjuges da própria paróquia
- **WHEN** um usuário `SECRETARIA_CNC` vinculado à região R chama `GET /pessoa/conjugue?sexo=M`
- **THEN** a resposta contém apenas pessoas casadas sem cônjuge cujo vínculo ativo está em paróquia de um setor da região R

#### Scenario: SECRETARIA_CNC sem paróquias lista cônjuges
- **WHEN** um usuário `SECRETARIA_CNC` sem vínculos em `usuarioRegiao` chama `GET /pessoa/conjugue?sexo=M`
- **THEN** a resposta é 200 com lista vazia

#### Scenario: ADMIN lista todos os cônjuges
- **WHEN** um usuário `ADMIN` chama `GET /pessoa/conjugue?sexo=M`
- **THEN** a resposta contém cônjuges disponíveis de todas as paróquias, sem restrição

#### Scenario: Perfil sem permissão de leitura de cônjuges
- **WHEN** um usuário sem permissão de leitura de pessoa chama `GET /pessoa/conjugue?sexo=M`
- **THEN** o sistema responde 403 com `error` `Forbidden` e `statusCode` 403

#### Scenario: SECRETARIA_PAROQUIA lista cônjuges da própria paróquia
- **WHEN** um usuário `SECRETARIA_PAROQUIA` vinculado à paróquia X chama `GET /pessoa/conjugue?sexo=M`
- **THEN** a resposta contém apenas pessoas casadas sem cônjuge cujo vínculo ativo está na paróquia X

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

### Requirement: Pessoas visitantes na listagem de pessoas

O sistema SHALL incluir as pessoas visitantes ativas na resposta de `GET /pessoa`, junto das pessoas locais. Cada item da listagem SHALL conter `origem` com valor `PESSOA`, `BISPO`, `PRESBITERO` ou `PESSOA_VISITANTE`.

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

### Requirement: Cadastro automático de bispo ou presbítero a partir de pessoa

O sistema SHALL, ao criar uma pessoa por `POST /pessoa`, criar também um registro em `bispo` ou `presbitero` conforme a `situacaoReligiosa` efetiva: `Bispo`, `Papa` ou `Cardeal` geram `bispo`; `Presbítero` ou `Diácono` geram `presbitero`. O registro SHALL receber o `nome` da pessoa e o `pessoaId`; os demais campos SHALL ficar nulos. A sincronização SHALL ocorrer apenas na criação e SHALL NOT duplicar um registro já existente para o mesmo `pessoaId`.

#### Scenario: Pessoa com situação de bispo

- **WHEN** uma pessoa é criada por `POST /pessoa` com `situacaoReligiosa` `Bispo`, `Papa` ou `Cardeal`
- **THEN** o sistema cria também um registro em `bispo` com o `nome` da pessoa e `pessoaId` preenchido

#### Scenario: Pessoa com situação de presbítero

- **WHEN** uma pessoa é criada por `POST /pessoa` com `situacaoReligiosa` `Presbítero` ou `Diácono`
- **THEN** o sistema cria também um registro em `presbitero` com o `nome` da pessoa e `pessoaId` preenchido

#### Scenario: Pessoa com outra situação religiosa

- **WHEN** uma pessoa é criada por `POST /pessoa` com `situacaoReligiosa` diferente das situações mapeadas
- **THEN** o sistema não cria registro em `bispo` nem em `presbitero`

#### Scenario: Projeção não preenche localização eclesiástica

- **WHEN** uma pessoa com situação de bispo ou presbítero é criada por `POST /pessoa?comunidadeId=N`
- **THEN** o `bispo` é criado com `dioceseId` nulo e o `presbitero` com `paroquiaId` nulo; a paróquia da comunidade é derivada do vínculo da pessoa com a comunidade e a paróquia de trabalho do presbítero pode ser preenchida depois

#### Scenario: Arcebispo não é mapeado

- **WHEN** uma pessoa é criada por `POST /pessoa` com `situacaoReligiosa` `Arcebispo`
- **THEN** o sistema não cria registro em `bispo` nem em `presbitero`, conforme o mapeamento aprovado nesta change

#### Scenario: Sincronização não duplica registro

- **WHEN** já existe um registro em `bispo` ou `presbitero` com o `pessoaId` da pessoa sendo criada
- **THEN** o sistema não cria um segundo registro para o mesmo `pessoaId`

#### Scenario: Patch não sincroniza

- **WHEN** a `situacaoReligiosa` de uma pessoa existente é alterada por `PATCH /pessoa/:id` para uma situação mapeada
- **THEN** o sistema não cria nem altera registros em `bispo` ou `presbitero`

#### Scenario: Falha na projeção não deixa pessoa órfã

- **WHEN** a criação do registro em `bispo` ou `presbitero` falha durante o `POST /pessoa`
- **THEN** o sistema responde com erro e não mantém a pessoa local sem o registro eclesiástico correspondente

#### Scenario: Falha no vínculo com comunidade não deixa projeção órfã

- **WHEN** o `POST /pessoa` cria a pessoa e a projeção de clero, mas o vínculo com a comunidade falha
- **THEN** o sistema desfaz a pessoa e a projeção, sem deixar registro de bispo ou presbítero com `pessoaId` nulo
