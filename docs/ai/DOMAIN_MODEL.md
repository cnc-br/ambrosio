# DOMAIN MODEL
Explicar entidades e relacionamentos

## Entidades e relacionamentos

### Pessoas
Cada pessoa é unica. E dados como nome, estado civil, sexo, cpf, etc ficam registrado em uma API externa. A API externa guarda esses dados pois outros sistemas de Caminho Neocatecumenal também usam dados de passoas.

As pessoas qui nesse sistema guarda dados de particularidades desse sistema
- Toda pessoa precisa ter uma situação religiosa. A grande maioria é "Leigo"
- Padres, Bispos, Papa não podem ser do sexo Feminino. O mesmo vale para Freiras que não podem ser do sexo Masculino
- Pessoas podem ter mais de um endereço.
- Podem estar casados ou não.

### Movimentação entre comunidades
Uma pessoa pode ser movida de uma comunidade para outra (`PATCH /comunidade/:idDestino/pessoa/:pessoaId`), informando o `motivo`: `TRANSFERENCIA` (mudança real de comunidade) encerra o vínculo de origem com `dataSaida`, preservando o histórico; `CORRECAO_CADASTRO` (a pessoa foi cadastrada na comunidade errada) remove o vínculo de origem, sem histórico. Nos dois casos o vínculo com a comunidade de destino é criado ou reativado em `comunidadePessoa`, em uma única operação atômica. Quando a pessoa tem cônjuge em `pessoaCasal` com vínculo ativo, o cônjuge é movido junto, no mesmo motivo (regra `PE-003`), pois casal não se separa. A comunidade de destino pode estar em outra paróquia, desde que esteja no escopo do usuário. A movimentação não altera a etapa: a etapa pertence à comunidade, não à pessoa.


### Pais, Estado, Cidade, Endereço
Responsavel por guardar dados de endereço de uma pessoa, de uma paroquia, de uma diocese ou arquidiocese.

Uma pessoa pode ter mais de um endereço, mas locais fixos somente podem ter um unico endereço.

### Bispo e Presbítero
São cadastros eclesiásticos próprios, separados de `pessoa`, usados principalmente para pessoas que não fazem parte do Caminho Neocatecumenal.

- **Bispo**: pertence a uma **diocese** (`dioceseId` opcional). Não possui vínculo direto com paróquia. Quando caminha em uma comunidade, a paróquia é derivada do vínculo da pessoa com a comunidade.
- **Presbítero**: pode ter uma **paróquia de trabalho** (`paroquiaId` opcional), onde celebra ou atua como vigário. Essa paróquia pode ser diferente da paróquia da comunidade em que ele caminha.
- Ambos podem ter `pessoaId` opcional, preenchido automaticamente quando a pessoa é criada com situação religiosa correspondente. O vínculo com a comunidade e com a paróquia da comunidade vem sempre de `pessoa`, não do cadastro de clero.
- A ausência de diocese/paróquia é válida: os campos são opcionais e podem ser completados depois.

### Situacao Religiosa
- Padres, Bispos e Padres por exemplo são apenas masculino. Por isso tem sexo unico
- Leigos podem ser Feminino ou masculino
- Usado por pessoas

### Carisma
Toda pessoa precisa ter um carisma. Há carisma que casais sempre estarão juntos, por isso a flag casalAndaJunto. Casal não se separa

### Comunidade
Uma comunidade pertence a uma paróquia (`paroquiaId`) e pode ter uma **equipe que leva a comunidade** (`comunidade.equipeId`, inteiro opcional → `equipe`), que representa a equipe atual de catequistas que acompanha a comunidade. O campo é a única fonte da equipe atual, pode ser nulo e é exposto na API como `equipeQueLevaComunidade` (objeto `Equipe` serializado ou `null`).

- `comunidadeEtapa.equipeId` é apenas o registro histórico opcional da equipe de catequistas que conduziu aquela etapa; não define nem altera `comunidade.equipeId`.
- A equipe que leva a comunidade é distinta dos catequistas eleitos pela própria comunidade (carismas vinculados): normalmente é formada por pessoas de fora da comunidade e não deve ser composta por membros dela.
- Enquanto houver comunidade com `equipeId` apontando para uma equipe, a exclusão dessa equipe é bloqueada (`onDelete: Restrict` e `409 Conflict` em `DELETE /equipe/:id`).
- Regras: `BUSINESS_RULES.md` CO-003/EQ-003; decisão: `DECISIONS.md` D-013; integridade: `DATA_INTEGRITY.md` DI-015.

### Equipe
A equipe de catequistas é formada por pessoas (`equipePessoa`), pertence a um tipo de equipe e possui um responsável (`responsavelId` → `pessoa`). Uma equipe pode evangelizar uma ou mais paróquias por meio de `equipeParoquia` e pode ser a equipe atual (`comunidade.equipeId`) de uma ou mais comunidades; uma paróquia pode ser atendida por várias equipes.

- **Identificação e descrição**: cada equipe possui `numeroEquipeNaComunidade` (inteiro positivo, padrão 1) e uma `descricao` gerada pelo sistema no formato `"{paróquia} - Com. {numeroDaComunidade} - Equipe {numeroEquipeNaComunidade} - (Responsável: {nome do responsável})"`, com no máximo 200 caracteres. A paróquia e a comunidade usadas vêm do vínculo ativo do responsável, independentemente das paróquias atendidas pela equipe.
- **Responsável**: toda equipe deve possuir um responsável. Ele precisa ser uma pessoa existente, estar entre as pessoas da equipe (`equipePessoa`), ter vínculo ativo com comunidade e estar no escopo de atualização do usuário. Equipes legadas podem manter `responsavelId` nulo até a primeira edição, que passa a exigir o responsável.
- **Autoria e vínculo**: equipe, vínculos de pessoas e vínculos de paróquias são gravados na mesma transação, com autoria do usuário autenticado.
- **Escopo de gestão**: criar, editar e excluir equipes é restrito a `SECRETARIA_CNC`/`ADMIN`; o `SECRETARIA_CNC` só gerencia equipes cujas paróquias estão nas suas regiões. O caminho de escopo é `paróquia → setor → região`; a diocese não define escopo.
- **Listagem e filtros**: `GET /equipe` aceita os filtros opcionais `paroquiaId` (equipes que atendem a paróquia, via `equipeParoquia`) e `tipoEquipeId`; ambos são inteiros positivos, combinam em E lógico e não alteram o escopo de leitura. Filtro válido sem correspondência retorna lista vazia; valor inválido retorna 400.
- **Exclusão**: excluir a equipe remove seus vínculos (`equipePessoa` e `equipeParoquia`), salvo quando ela é a equipe atual (`comunidade.equipeId`) de alguma comunidade: nesse caso a exclusão é bloqueada com `409 Conflict` e nada é removido (DI-015). Excluir uma paróquia sem comunidades remove os vínculos com equipes, mas continua bloqueada se houver comunidades (DI-011).
- Regras: `BUSINESS_RULES.md` EQ-001/EQ-003/EQ-004; decisão: `DECISIONS.md` D-008/D-009/D-013; integridade: `DATA_INTEGRITY.md` DI-013/DI-015.
