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

### Situacao Religiosa
- Padres, Bispos e Padres por exemplo são apenas masculino. Por isso tem sexo unico
- Leigos podem ser Feminino ou masculino
- Usado por pessoas

### Carisma
Toda pessoa precisa ter um carisma. Há carisma que casais sempre estarão juntos, por isso a flag casalAndaJunto. Casal não se separa
