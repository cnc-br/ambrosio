# Spec Delta

## REMOVED Requirements

### Requirement: Cadastro de pessoa visitante

**Reason**: A rota `POST /pessoa-visitante` foi substituída por `POST /bispo` e `POST /presbitero`.

**Migration**: Use `POST /bispo` com os campos do bispo ou `POST /presbitero` com os campos do presbítero. Não há mais `tipo`, `descricao`, `dioceseId` nem `paroquiaId`.

### Requirement: Validação dos campos da pessoa visitante

**Reason**: Os campos e limites de `pessoaVisitante` não existem mais; cada nova tabela tem seu próprio contrato de validação.

**Migration**: Consulte os requisitos de validação de `bispo` e de `presbitero`.

### Requirement: Tipo de pessoa visitante

**Reason**: O enum `tipoPessoaVisitante` (`PADRE`/`BISPO`) foi removido; o tipo agora é implícito na rota (`/bispo` ou `/presbitero`).

**Migration**: Use a rota correspondente ao tipo desejado. Não há campo `tipo` no payload nem na resposta.

### Requirement: Localização da pessoa visitante

**Reason**: `dioceseId` e `paroquiaId` foram removidos de `pessoaVisitante`; o bispo usa `dioceseId` e o presbítero usa `paroquiaId` (paróquia de trabalho).

**Migration**: Não envie `dioceseId` nem `paroquiaId` para a rota antiga. Use `dioceseId` em `/bispo` e `paroquiaId` em `/presbitero`.

### Requirement: Consulta de pessoa visitante

**Reason**: `GET /pessoa-visitante/:id` foi removida.

**Migration**: Use `GET /bispo/:id` ou `GET /presbitero/:id`. Registros vinculados a uma pessoa aparecem em `GET /pessoa` com `origem` `PESSOA`.

### Requirement: Atualização de pessoa visitante

**Reason**: `PATCH /pessoa-visitante/:id` foi removida.

**Migration**: Use `PATCH /bispo/:id` ou `PATCH /presbitero/:id` com os campos da respectiva tabela.

### Requirement: Exclusão lógica de pessoa visitante

**Reason**: A exclusão lógica com `ativo = false` foi substituída por exclusão física em `DELETE /bispo/:id` e `DELETE /presbitero/:id`.

**Migration**: Use a rota correspondente; registros excluídos não podem ser restaurados nem reaparecerão na listagem.

### Requirement: Autorização de escrita de pessoa visitante

**Reason**: O subject CASL `pessoaVisitante` foi removido; as novas rotas usam os subjects `bispo` e `presbitero`.

**Migration**: `SECRETARIA_CNC` e `ADMIN` mantêm a escrita; os demais papéis recebem 403 e requisições sem token recebem 401.

### Requirement: Leitura de pessoa visitante

**Reason**: `GET /pessoa-visitante/:id` foi removida; a leitura passa a ser feita nas rotas de `bispo` e `presbitero`.

**Migration**: Qualquer papel autenticado exceto `NAO_IDENTIFICADO` pode ler `GET /bispo/:id` e `GET /presbitero/:id`.

### Requirement: Registro da autoria no cadastro de pessoa visitante

**Reason**: A tabela `pessoaVisitante` foi removida; a autoria passa a ser registrada nas tabelas `bispo` e `presbitero`.

**Migration**: Os novos cadastros gravam `cadastradoPorId` e `atualizadoPorId` a partir do usuário autenticado.

### Requirement: Registro da autoria na atualização de pessoa visitante

**Reason**: A tabela `pessoaVisitante` foi removida; a autoria de edição passa a ser registrada nas tabelas `bispo` e `presbitero`.

**Migration**: As atualizações gravam apenas `atualizadoPorId` a partir do usuário autenticado.

### Requirement: Campos de auditoria não expostos nas respostas

**Reason**: O requisito era específico de `pessoaVisitante`, que foi removida.

**Migration**: As respostas de `bispo` e `presbitero` também não expõem campos de auditoria; consulte o requisito de contrato de resposta de cada capability.

### Requirement: Independência em relação ao cadastro de pessoa

**Reason**: O vínculo entre `pessoaVisitante` e `pessoa` não existe mais. As novas tabelas podem ser vinculadas a uma pessoa por `pessoaId`, preenchido automaticamente no `POST /pessoa`.

**Migration**: Consulte o requisito de cadastro automático de bispo ou presbítero na capability `pessoa`.