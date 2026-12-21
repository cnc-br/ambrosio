# DOMAIN GLOSSARY
Vocabulário e conceitos da Igreja

## Comunidade
Consultar docs/ai/GLOSSARY/COMUNIDADE.md

**Equipe que leva a comunidade**: equipe atual de catequistas que evangeliza e acompanha a comunidade, registrada em `comunidade.equipeId` e exposta na API como `equipeQueLevaComunidade` (objeto `Equipe` ou `null`). É diferente dos catequistas eleitos pela própria comunidade (carismas vinculados): em geral a equipe que leva a comunidade não é formada por membros dela. O campo `comunidadeEtapa.equipeId` registra apenas o histórico da equipe que conduziu cada etapa e não altera a equipe atual.

## Etapa
São etapas da caminhada. 
Quando um catecumeno chega na igreja, ele começa pela etapa inicial PRE_CATECUMENATO e vai subindo de etapa conforme a caminhada dentro da comunidade.

Cada tempo de caminhada dos irmãos eles "sobem" de nivel. Ou seja, passam de uma etapa para outra.

Cada etapa esta dentro de uma "parte". (parteEtapaEnum)

## Carisma
Pessoas podem ter carismas.
- **Carisma primitivo**: São as pessoas que a medida que a comunidade caminha se colocam a disposição da Igreja para o missão específica Basicamente estes carismas são: Vocacionados (Levantados. seminarista, diácono, presbítero e bispo); Vocacionadas (levantadas e freira); Famílias em Missão (Levantados e Famílias em missão enviadas para o Brasil ou para o exterior); Irmãos/Irmãs em Missão (levantados, enviados para o Brasil ou para o Exterior); Famílias Itinerantes (Levantados e Famílias itinerantes enviadas para o Brasil ou para o exterior); Irmãos/Irmãs Itinerantes (levantados, enviados para o Brasil ou para o Exterior). 
- **Carisma Vinculado**: São carismas que a comunidade elege (votação). São as pessoas que tem a finalidade de garantir o caminhar da comunidade sempre em comunhão com a equipe de catequistas da comunidade. 
- **Carisma serviço**: São carismas para uso desse sistema

## Equipe

**Catequista**: A palavra tem dois significados distintos no Caminho Neocatecumenal:
- **Catequistas eleitos pela comunidade**: pessoas que a própria comunidade elege (carismas vinculados, a partir do 2º Escrutínio) para garantir o caminhar da comunidade em comunhão com a equipe de catequistas.
- **Equipe de catequistas que leva a comunidade**: equipe externa responsável por evangelizar e acompanhar a comunidade, normalmente formada por pessoas de fora dela. Fica registrada como equipe atual da comunidade em `comunidade.equipeId` (API: `equipeQueLevaComunidade`). Uma equipe também pode conduzir uma etapa específica, registrada como histórico opcional em `comunidadeEtapa.equipeId`, sem alterar a equipe atual. Enquanto uma equipe for a equipe atual de alguma comunidade, sua exclusão é bloqueada com `409 Conflict`.

**Responsável da equipe**: toda equipe deve possuir um responsável, que é uma pessoa membro da equipe com vínculo ativo em comunidade. O responsável é obrigatório em novos cadastros e em toda edição e precisa estar no escopo de atualização do usuário.

**Número da equipe na comunidade**: cada equipe é identificada pelo `numeroEquipeNaComunidade` (inteiro positivo, padrão 1), que a distingue das demais equipes da mesma comunidade.

**Paróquias atendidas**: uma equipe de catequistas pode evangelizar uma ou mais paróquias. O vínculo fica em `equipeParoquia` e a equipe é gerenciada por quem tem as regiões dessas paróquias (o escopo regional segue `paróquia → setor → região`).

**Descrição da equipe**: a descrição é gerada pelo sistema juntando paróquia, comunidade do responsável, número da equipe na comunidade e nome do responsável, no formato `"{paróquia} - Com. {numeroDaComunidade} - Equipe {numeroEquipeNaComunidade} - (Responsável: {nome do responsável})"`, com limite de 200 caracteres.

## Diocese
Circunscrição eclesiástica. Pode ter várias paroquias.

## Paroquia
Pertence a uma Diocese. Dentro e cada paroquia pode e deve ter uma ou mais de uma comunidade com membros.

## Bispo
Autoridade eclesiástica que pertence a uma **diocese**, não a uma paróquia. Pode caminhar em uma comunidade; nesse caso, a paróquia é a da comunidade, derivada do vínculo da pessoa com a comunidade. O cadastro de bispo guarda a diocese e os dados específicos do episcopado.

## Presbítero
Padre. Pode caminhar em uma comunidade de uma paróquia e, ao mesmo tempo, celebrar ou trabalhar como vigário em **outra paróquia**. O cadastro de presbítero guarda a paróquia de trabalho; a paróquia da comunidade vem do vínculo da pessoa com a comunidade.