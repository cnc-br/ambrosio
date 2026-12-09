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
- `GET /pessoa` unifica pessoas, bispos, presbíteros e, temporariamente, pessoas visitantes, cada item com `origem` igual a `PESSOA`, `BISPO`, `PRESBITERO` ou `PESSOA_VISITANTE`.
- Bispos e presbíteros vinculados a uma pessoa (`pessoaId` preenchido) não são repetidos na listagem: o indivíduo aparece apenas como `PESSOA`.
- A paróquia exibida para um bispo é derivada do vínculo da pessoa com a comunidade, não do cadastro de bispo. A paróquia exibida para um presbítero é a paróquia de trabalho do cadastro dele e pode ser diferente da paróquia da comunidade onde caminha.
- Os filtros `cpf` e `externalId` continuam restritos a `pessoa` e não retornam bispos, presbíteros nem pessoas visitantes.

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

## Equipe de Catequista
### EQ-001 - Formato da equipe de catequista
