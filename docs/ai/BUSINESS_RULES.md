# BUSINESS RULES
Regras de negócio que nunca podem ser violadas

## Pessoas 
### PE-001 - Relacionamento entre pessoas
**Descrição:** Casais sempre precisam ser "retornados" juntos.
**Regra:** Nunca deve juntar casais do mesmo sexo (Masculino com Maculino e Feminino com Feminino)
**Restrições:**
- Não duplicar relacionamentos
- Não presumir que duas pessoas são casadas


### PE-002 - Pessoas sem CPF ou pessoas externas
**Descrição:** São pessoas não estao inseridas em nenhuma comunidade. Geralmente são bispos e padres que não fazem parte do Caminho Neocatecumenal
**Regra:** Precisa aparecer na listagem de pessoas normalmente.
**Restrições:**
- `GET /pessoa` unifica pessoas, bispos e presbíteros, cada item com `origem` igual a `PESSOA`, `BISPO` ou `PRESBITERO`.
- Bispos e presbíteros vinculados a uma pessoa (`pessoaId` preenchido) não são repetidos na listagem: o indivíduo aparece apenas como `PESSOA`.
- A paróquia exibida para um bispo é derivada do vínculo da pessoa com a comunidade, não do cadastro de bispo. A paróquia exibida para um presbítero é a paróquia de trabalho do cadastro dele e pode ser diferente da paróquia da comunidade onde caminha.
- Os filtros `cpf` e `externalId` continuam restritos a `pessoa` e não retornam bispos nem presbíteros.

### PE-003 - Cônjuge acompanha a movimentação de comunidade
**Descrição:** Casais não se separam. Quando uma pessoa é movida de comunidade, o cônjuge vinculado caminha junto, sem exigir a edição individual de cada pessoa.
**Regra:** Se a pessoa possui cônjuge em `pessoaCasal` e o cônjuge tem vínculo ativo com comunidade, o cônjuge DEVE ser movido para a mesma comunidade de destino da pessoa, na mesma operação e no mesmo `motivo` (`TRANSFERENCIA` ou `CORRECAO_CADASTRO`).
**Restrições:**
- Cônjuge sem vínculo ativo NÃO é vinculado ao destino.
- Se o cônjuge estiver fora do escopo de atualização do usuário, a movimentação DEVE ser rejeitada com 403 e nenhum vínculo DEVE ser alterado.
- A regra vale para todo casal de `pessoaCasal`, independentemente de o carisma ser `casalAndaJunto`.
- Regra de negócio relacionada: `PE-001` e `CO-002`.

## Comunidade
### CO-001 - Juntar ou unir uma comunidade com a outra
**Descrição:** Quando a comunidade fica pequena pois seus membros vão saindo é preciso juntar uma comunidade com a outra.
**Regra:** Manter a sequencia numerica. Usuario quer juntar a comunidade 1 e 2.
Exemplo: 
- Comunidade 1
- Comunidade 2 
- Comunidade 3 
- Comunidade 4 
Concluindo: a comunidade 3 automaticamente precisa virar comunidade 2 e comunidade 4 vira comunidade 3 e assim por diante.

### CO-002 - Movimentação de pessoa entre comunidades
**Descrição:** Catequistas solicitam que uma pessoa passe a caminhar em outra comunidade, por diversos motivos: faltas constantes, casamento com alguém de outra comunidade, entre outros. Há também o caso de a pessoa ter sido cadastrada na comunidade errada (ex.: era a comunidade 4, cadastraram na 1). O sistema DEVE tratar os dois casos em uma única operação, sem exigir removê-la de uma comunidade e cadastrá-la em outra separadamente.
**Regra:** `PATCH /comunidade/:idDestino/pessoa/:pessoaId` cria ou reativa o vínculo na comunidade de destino (`comunidadePessoa`) e trata o vínculo ativo de origem conforme o `motivo` informado:
- `TRANSFERENCIA` (padrão, mudança real): **encerra** o vínculo de origem com `dataSaida`, preservando o histórico.
- `CORRECAO_CADASTRO` (cadastro errado): **remove** o vínculo de origem, sem gerar histórico, pois o vínculo nunca deveria ter existido.
**Restrições:**
- A comunidade de destino pode estar em qualquer paróquia dentro do escopo do usuário; não precisa ser a mesma paróquia da origem.
- `motivo` diferente de `TRANSFERENCIA` ou `CORRECAO_CADASTRO` → 400; `motivo` ausente assume `TRANSFERENCIA`.
- Um vínculo encerrado no destino é reativado, sem duplicar o registro (ver `DI-001`).
- A operação é atômica: se qualquer encerramento, remoção ou criação falhar, nenhum vínculo DEVE ser alterado.
- A comunidade de destino e a pessoa precisam existir (404) e estar no escopo de atualização do usuário (403).
- O cônjuge vinculado é movido junto, no mesmo motivo (`PE-003`).
- A movimentação não altera a etapa: a pessoa passa a pertencer à etapa atual da comunidade de destino (a etapa pertence à comunidade, não à pessoa).

### CO-003 - Equipe que leva a comunidade

**Descrição:** No Caminho Neocatecumenal, "catequistas" tem dois significados distintos: os catequistas eleitos pela própria comunidade (carisma vinculado, a partir do 2º Escrutínio) e a **equipe de catequistas que evangeliza e leva a comunidade**, normalmente formada por pessoas de fora dela. A equipe que leva a comunidade fica registrada em `comunidade.equipeId`.
**Regra:**
- `comunidade.equipeId` é um inteiro opcional (FK para `equipe`, `onDelete: Restrict`) que representa a **equipe atual** que leva a comunidade; é a única fonte dessa informação e é exposto na API como `equipeQueLevaComunidade` (objeto `Equipe` serializado ou `null`).
- `comunidadeEtapa.equipeId` permanece opcional, mas registra apenas o histórico da equipe que conduziu aquela etapa; não define nem altera `comunidade.equipeId`.
- A equipe que leva a comunidade normalmente não é composta por pessoas da comunidade; não confundir com os catequistas eleitos por ela (carismas vinculados).

**Restrições:**
- `POST /comunidade` sem `equipeId` grava `null`; com `equipeId` válido persiste o identificador. `PATCH /comunidade/:id` sem `equipeId` preserva o valor atual, `null` limpa e inteiro positivo troca a equipe.
- `equipeId` inválido (não inteiro, zero ou negativo) → 400; equipe inexistente → 404, sem gravar a comunidade.
- `POST /comunidade`, `PATCH /comunidade/:id`, `GET /comunidade` e `GET /comunidade/:id` expõem `equipeQueLevaComunidade` conforme a equipe atual persistida.
- Operações de `comunidadeEtapa` (criar, editar, remover), com ou sem `equipeId`, não alteram `comunidade.equipeId`.

## Equipe de Catequista
### EQ-001 - Formato e identificação da equipe de catequista

**Descrição:** Toda equipe de catequista possui um responsável, um número que a identifica na comunidade e uma descrição gerada pelo sistema; a equipe pode evangelizar uma ou mais paróquias.
**Regra:**
- `numeroEquipeNaComunidade` identifica a equipe dentro da comunidade: inteiro positivo, padrão 1, sem unicidade imposta por comunidade.
- `responsavelId` é obrigatório em `POST /equipe` e `PATCH /equipe/:id`. O responsável precisa existir (404), estar no escopo de atualização do usuário (403), constar em `pessoas` e possuir vínculo ativo com comunidade (400 quando ausente, fora de `pessoas` ou sem comunidade ativa).
- A `descricao` não é recebida no payload; o sistema gera `"{paróquia} - Com. {numeroDaComunidade} - Equipe {numeroEquipeNaComunidade} - (Responsável: {nome do responsável})"` com a paróquia e a comunidade do vínculo ativo do responsável, limitada a 200 caracteres.
- Equipes legadas com `responsavelId` nulo passam a exigir o responsável na primeira edição; não há backfill de descrição.

**Restrições:**
- Descrição gerada acima de 200 caracteres → 400 sem gravar a equipe nem seus vínculos.
- O responsável precisa ser membro da equipe; responsável fora da lista `pessoas` → 400.
- A descrição usa a paróquia da comunidade do responsável, mesmo quando a equipe atende outras paróquias.

### EQ-002 - Listagem de pessoas para equipe com escopo do perfil

**Descrição:** O `GET /carismas/equipe` retorna as pessoas com carisma de equipe (catequista, família em missão, família itinerante, pós crisma) respeitando o escopo territorial do usuário.
**Regra:**
- `SECRETARIA_PAROQUIA`: somente pessoas com vínculo ativo em comunidade de uma das suas paróquias (`usuarioParoquia`), além de pessoas sem vínculo ativo.
- `SECRETARIA_CNC`: somente pessoas com vínculo ativo em comunidade de paróquia cujo setor pertence a uma das suas regiões (`usuarioRegiao`), além de pessoas sem vínculo ativo.
- `ADMIN`: todas as pessoas, sem restrição.

**Restrições:**
- Catequistas de outras regiões/setores não aparecem para `SECRETARIA_CNC` (o perfil não conhece essas pessoas), evitando equipes com pessoas fora da região.
- Pessoa sem vínculo ativo permanece no escopo (paróquia desconhecida), conforme a regra de escopo por paróquia/região.

### EQ-003 - Gestão restrita da equipe e escopo das pessoas na gravação

**Descrição:** Criar, editar e excluir equipes é restrito a `SECRETARIA_CNC` e `ADMIN`. Toda pessoa incluída em uma equipe (`POST /equipe` e `PATCH /equipe`) precisa estar dentro do escopo territorial do usuário. Excluir uma equipe vinculada como equipe atual de alguma comunidade é bloqueado com `409 Conflict`.
**Regra:**
- Criar, editar e excluir equipes: somente `SECRETARIA_CNC` e `ADMIN`. `SECRETARIA_PAROQUIA` não grava equipes (apenas lê).
- `POST /equipe` e `PATCH /equipe` validam todas as pessoas do payload antes de gravar qualquer vínculo: pessoa fora do escopo → 403; pessoa inexistente → 404.
- O `responsavelId` também é validado por existência (404) e escopo de atualização (403), além das regras de membership e comunidade ativa de EQ-001.
- `DELETE /equipe/:id` remove a equipe e seus vínculos (`equipePessoa` e `equipeParoquia`), exceto quando alguma comunidade tem essa equipe como equipe atual (`comunidade.equipeId`): nesse caso responde `409 Conflict` sem remover a equipe nem seus vínculos (`onDelete: Restrict`, ver `DI-015`).
- `ADMIN` fica irrestrito.

**Restrições:**
- Nenhum vínculo `equipePessoa` é gravado se alguma pessoa do payload ou o responsável estiver fora do escopo.
- `DELETE /equipe/:id` bloqueado por comunidade vinculada não remove a equipe, `equipePessoa` nem `equipeParoquia`.
- Após `PATCH /comunidade/:id` com `equipeId: null` ou outra equipe, a equipe anterior deixa de estar vinculada e pode ser excluída (200).

### EQ-004 - Paróquias atendidas pela equipe

**Descrição:** Toda equipe de catequista deve informar quais paróquias evangeliza. Uma equipe pode evangelizar uma ou mais paróquias e uma paróquia pode ser atendida por várias equipes, por meio da tabela de vínculo `equipeParoquia`.
**Regra:**
- `POST /equipe` e `PATCH /equipe` exigem `paroquias` com ao menos uma paróquia. Campo ausente, array vazio, id inválido ou paróquia repetida → 400.
- No `PATCH`, `paroquias` representa o conjunto completo: vínculos de paróquias ausentes são removidos, vínculos novos são criados e os mantidos preservam autoria e `createdAt`.
- Cada paróquia do payload precisa existir (404) e pertencer a um setor de região vinculada ao usuário (403). `ADMIN` é irrestrito quanto à região, mantida a validação de existência.
- Editar e excluir exigem que todas as paróquias atuais da equipe estejam nas regiões do usuário: equipe fora do escopo → 403; equipe inexistente → 404. `ADMIN` é irrestrito.
- As respostas de `POST`, `PATCH`, `GET /equipe` e `GET /equipe/:id` incluem `paroquias`.
- `GET /equipe` aceita os filtros opcionais `paroquiaId` e `tipoEquipeId` (inteiros positivos): `paroquiaId` filtra pelo vínculo `equipeParoquia` e `tipoEquipeId` pelo tipo da equipe; quando ambos são informados, os critérios são aplicados em conjunto. Valor não numérico, zero ou negativo → 400; filtro válido sem correspondência → 200 com lista vazia; sem filtros, a listagem mantém o comportamento anterior. Os filtros não alteram o escopo de leitura da rota.

**Restrições:**
- O caminho de escopo regional é `paroquia → setor → região` (`paroquia.setor.regiao.usuarioRegioes`); a diocese não define escopo territorial.
- Nenhum vínculo é gravado quando qualquer paróquia ou pessoa do payload falhar na validação.
- A criação/edição da equipe, dos vínculos de pessoas e dos vínculos de paróquias é atômica (transação).
- Equipes legadas sem paróquias não recebem backfill: permanecem sem vínculo até a primeira edição.
