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

**Descrição:** Criar, editar e excluir equipes é restrito a `SECRETARIA_CNC` e `ADMIN`. Toda pessoa incluída em uma equipe (`POST /equipe` e `PATCH /equipe`) precisa estar dentro do escopo territorial do usuário.
**Regra:**
- Criar, editar e excluir equipes: somente `SECRETARIA_CNC` e `ADMIN`. `SECRETARIA_PAROQUIA` não grava equipes (apenas lê).
- `POST /equipe` e `PATCH /equipe` validam todas as pessoas do payload antes de gravar qualquer vínculo: pessoa fora do escopo → 403; pessoa inexistente → 404.
- `ADMIN` fica irrestrito.

**Restrições:**
- Nenhum vínculo `equipePessoa` é gravado se alguma pessoa do payload estiver fora do escopo.
- `DELETE /equipe/:id` remove a equipe e seus vínculos (`equipePessoa`).

### EQ-004 - Paróquias atendidas pela equipe

**Descrição:** Toda equipe de catequista deve informar quais paróquias atende. Uma equipe pode atender uma ou mais paróquias e uma paróquia pode ser atendida por várias equipes, por meio da tabela de vínculo `equipeParoquia`.
**Regra:**
- `POST /equipe` e `PATCH /equipe` exigem `paroquias` com ao menos uma paróquia. Campo ausente, array vazio, id inválido ou paróquia repetida → 400.
- No `PATCH`, `paroquias` representa o conjunto completo: vínculos de paróquias ausentes são removidos, vínculos novos são criados e os mantidos preservam autoria e `createdAt`.
- Cada paróquia do payload precisa existir (404) e pertencer a um setor de região vinculada ao usuário (403). `ADMIN` é irrestrito quanto à região, mantida a validação de existência.
- Editar e excluir exigem que todas as paróquias atuais da equipe estejam nas regiões do usuário: equipe fora do escopo → 403; equipe inexistente → 404. `ADMIN` é irrestrito.
- As respostas de `POST`, `PATCH`, `GET /equipe` e `GET /equipe/:id` incluem `paroquias`.

**Restrições:**
- O caminho de escopo regional é `paroquia → setor → região` (`paroquia.setor.regiao.usuarioRegioes`); a diocese não define escopo territorial.
- Nenhum vínculo é gravado quando qualquer paróquia ou pessoa do payload falhar na validação.
- A criação/edição da equipe, dos vínculos de pessoas e dos vínculos de paróquias é atômica (transação).
- Equipes legadas sem paróquias não recebem backfill: permanecem sem vínculo até a primeira edição.
