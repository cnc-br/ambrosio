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
