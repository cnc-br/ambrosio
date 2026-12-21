# DATA INTEGRITY

Integridade, consistência e restrições dos dados do schema `ambrosio`.

> **Fontes**: estrutura em [`prisma/schema.prisma`](../../prisma/schema.prisma); regras de negócio em [`BUSINESS_RULES.md`](BUSINESS_RULES.md); comportamento acordado em [`openspec/specs/`](../../openspec/specs/).
> Quando este documento divergir do schema/código atual, **o schema vence** — atualize este arquivo na mesma mudança.
> Pontos marcados `⚠️ Confirmar` são lacunas que exigem decisão humana; não presuma.

---

## 1. Princípios

- **Banco e schema**: conexão exclusiva ao schema `ambrosio`. O schema **não** é declarado com `@@schema` no Prisma; ele vem de `DB_SCHEMA=ambrosio`, anexado ao `DATABASE_URL` como `?schema=ambrosio` por [`prisma.config.ts`](../../prisma.config.ts). Em produção o banco é o unificado `db_gestao`; localmente, o `DATABASE_URL` do `.env`.
- **Migrations**: toda alteração estrutural passa por migration versionada (`npx prisma migrate dev`). **Nunca** execute DDL manual.
- **Divisão de responsabilidade**:
  - O **banco** garante unicidade, FKs e `NOT NULL`.
  - A **aplicação (service)** garante regras de negócio: sexo de casal, escopo por paróquia, renumeração de comunidade, coerência de vínculos.
- **Atomicidade**: operações que tocam mais de uma tabela devem usar `$transaction` ou compensação explícita (ver §6).
- **Dados externos**: nome, CPF, sexo, estado civil e demais dados de identificação da pessoa vivem na API **São Pedro**. Localmente guarda-se apenas `pessoa.externalId` (ver §5, DI-008).

---

## 2. Auditoria

Regra completa em [`openspec/specs/auditoria-usuario/spec.md`](../../openspec/specs/auditoria-usuario/spec.md) e `AGENTS.md` §2.4.

- Toda tabela tem `cadastradoPorId`, `atualizadoPorId`, `createdAt`, `updatedAt`, salvo exceções: `user`, `usuarioParoquia`, `usuarioRegiao`, `ScheduledJobExecution`, enum `ScheduledJobStatus`.
- A autoria vem **do contexto autenticado** (`@CurrentUser('id')`), nunca do payload.
- Em rotas públicas, usar `OptionalAuthGuard`; grava o id quando há token, `NULL` quando não há.
- `cadastradoPorId`/`atualizadoPorId` **não podem aparecer** nas respostas (o `AuditoriaInterceptor` remove).
- Tabelas de vínculo simples (`pessoaEndereco`, `pessoaCarisma`, `pessoaCasal`, `equipePessoa`, `equipeParoquia`, `comunidadePessoa`) **também** têm auditoria no schema atual.

---

## 3. Integridade referencial (FKs)

Comportamento de exclusão definido no schema:

| Comportamento | Relações | Efeito |
|---|---|---|
| `onDelete: Cascade` | `pessoaCarisma`, `pessoaEndereco`, `pessoaCasal`, `passaportePessoa`, `equipePessoa`, `equipeParoquia` (→ `equipe`) | Excluir `pessoa`/`carisma`/`equipe` remove os vínculos |
| `onDelete: Cascade` | `equipeParoquia` (→ `paroquia`) | Excluir uma `paroquia` sem comunidades remove os vínculos com equipes; a exclusão continua bloqueada quando há comunidades (DI-011) |
| `onDelete: Cascade` | `comunidade` (→ `paroquia`), `comunidadeEtapa` (→ `comunidade`, `etapa`), `comunidadePessoa` (→ `comunidade`, `pessoa`), `comunidadeHistorico` (→ `comunidade`) | Excluir `paroquia` remove suas comunidades e, em cascata, vínculos/histórico/etapas |
| `onDelete: Cascade` | `usuarioParoquia`, `usuarioRegiao` | Excluir `user`/`paroquia`/`regiao` remove os vínculos de escopo |
| `onDelete: SetNull` | FKs de auditoria (`cadastradoPor`, `atualizadoPor`) | Excluir `user` mantém o registro e zera a autoria |
| `onDelete: SetNull` | `bispo.pessoa/diocese`, `presbitero.pessoa/paroquia`, `comunidadeEtapa.equipe` | Excluir pessoa, diocese, paróquia ou equipe mantém o registro de clero/etapa sem o vínculo (a equipe histórica da etapa é opcional) |
| **Padrão (`Restrict`)** | `estado.pais`, `cidade.estado`, `endereco.cidade`, `diocese.endereco`, `diocese.tipoDiocese`, `paroquia.diocese/endereco/setor`, `localidade.*`, `setor.regiao`, `regiao.macroRegiao`, `pessoa.situacaoReligiosa`, `comunidade.etapaAtual`, `comunidade.equipe`, `user.pessoa` | Exclusão do pai é **bloqueada** enquanto houver filhos |

> **Regra de exclusão de paróquia (DI-011)**: excluir uma `paroquia` que ainda possui comunidades **é bloqueado**, sem cascatear. Implementado com `onDelete: Restrict` em `comunidade.paroquia` e `DELETE /paroquia/:id` respondendo `409 Conflict` (migration `20261207001314_restringir_exclusao_paroquia_com_comunidade`). Ver §5, DI-011.

> **Regra de exclusão de equipe (DI-015)**: excluir uma `equipe` que é a equipe atual (`comunidade.equipeId`) de alguma comunidade **é bloqueado**, sem remover a equipe nem seus vínculos. Implementado com `onDelete: Restrict` em `comunidade.equipe` e `DELETE /equipe/:id` respondendo `409 Conflict`. Ver §5, DI-015.

---

## 4. Unicidade garantida pelo banco

| Tabela | Restrição |
|---|---|
| `pais` | `nome` |
| `estado` | `nome`, `sigla` |
| `cidade` | `nome` |
| `escolaridade` | `descricao` |
| `situacaoReligiosa` | `descricao` |
| `pessoa` | `externalId` |
| `bispo` | `pessoaId` |
| `presbitero` | `pessoaId` |
| `user` | `email` |
| `carisma` | `(descricao, tipo)` |
| `setor` | `descricao`, `(descricao, regiaoId)` |
| `regiao` | `descricao`, `(descricao, macroRegiaoId)` |
| `pessoaCarisma` | `(pessoaId, carismaId)` |
| `pessoaCasal` | `(pessoaMaridoId, pessoaMulherId)` |
| `equipePessoa` | `(equipeId, pessoaId)` |
| `equipeParoquia` | `(equipeId, paroquiaId)` |
| `comunidadePessoa` | `(comunidadeId, pessoaId)` |
| `comunidade` | `(numeroDaComunidade, paroquiaId)` |
| `usuarioParoquia` | `(userId, paroquiaId)` |
| `usuarioRegiao` | `(userId, regiaoId)` |

> **Decisão (D-002)**: `cidade.nome` permanece único **globalmente** por enquanto — nem todas as cidades têm o Caminho Neocatecumenal, e homônimos entre estados ainda não são necessários. Reavaliar quando o cadastro passar a cobrir homônimos (a chave natural passaria a `(nome, estadoId)`).

---

## 5. Invariantes de domínio (garantidas pela aplicação)

### DI-001 — Vínculo ativo com comunidade
`comunidadePessoa` com `dataSaida IS NULL` é um **vínculo ativo**. Todo cálculo de escopo, autorização e listagem de membros usa essa definição.
- Reingresso de pessoa que saiu **reativa o mesmo registro** (`dataSaida = null`), não cria duplicado — a unique `(comunidadeId, pessoaId)` impede dois vínculos.
- `findAll` de comunidades e agregação de carismas ignoram vínculos encerrados.

### DI-002 — Casal heterossexual e não duplicado
`pessoaCasal` só pode unir um **marido** (sexo masculino) e uma **mulher** (sexo feminino), nunca do mesmo sexo. O sexo é validado contra a API São Pedro (`casal.service.ts`). A unique `(pessoaMaridoId, pessoaMulherId)` impede duplicidade.
- Regra de negócio: `BUSINESS_RULES.md` PE-001.

### DI-003 — Carisma de casal
Quando o carisma tem `casalAndaJunto = true`, o casal é tratado como **um único item** (marido + `conjuge`), mesmo que os dois tenham o carisma. Ver `openspec/specs/comunidade/spec.md`.

### DI-004 — Sexo coerente com a situação religiosa
`situacaoReligiosa.sexoUnico` restringe o sexo da pessoa (ex.: padre/bispo só masculino, freira só feminino). A validação ocorre na aplicação contra os dados externos.

### DI-005 — Número da comunidade é sequencial por paróquia
`comunidade.numeroDaComunidade` **deve** ser sequencial dentro da `paroquiaId`; o banco só garante a unicidade da dupla `(numeroDaComunidade, paroquiaId)` — a sequência é regra de aplicação.
- Regra CO-001 (`BUSINESS_RULES.md`): ao **unir** duas comunidades, a numeração das seguintes é renumerada (3→2, 4→3, …).
- **Decisão (D-F01)**: a união/renumeração (CO-001) é implementação futura; não há change aberto. O serviço hoje apenas grava o número informado.

### DI-007 — `quantidadeMembros` é informado manualmente
`comunidade.quantidadeMembros` vem do payload de criação/edição e **não é derivado** de `comunidadePessoa`. Pode divergir da contagem real de vínculos ativos.
- **Decisão (D-003)**: permanece um valor declarado; nem todos os membros da comunidade são cadastrados, apenas os que têm função nela.

### DI-008 — `externalId` é a chave da pessoa na API São Pedro
`pessoa.externalId` é único e obrigatório. Não há cópia local de nome/CPF; a leitura combina o registro local com a API externa.
- Falha da API externa não deve corromper dados locais.
- **Decisão (D-F03)**: informar um CPF que só existe no São Pedro deve retornar os dados preenchidos — melhoria futura, sem change aberto.

### DI-009 — Etapa atual e histórico
`comunidade.etapaAtualId` é opcional; o histórico de etapas fica em `comunidadeEtapa`. `etapa.parteEtapa` (`PRE_CATECUMENATO`, `CATECUMENATO`, `ELEICAO`) classifica a etapa. `comunidadeEtapa.equipeId` é apenas o histórico opcional da equipe que conduziu a etapa e não define a equipe atual de `comunidade` (ver DI-015).
- **Decisão (D-004)**: `etapaAtualId` deve ser sempre a última etapa cadastrada em `comunidadeEtapa`.

### DI-010 — Aviso expira por data
`aviso.dataFim` define a validade; avisos vencidos não devem aparecer nas listagens. **Decisão (D-005)**: o job `aviso-expiration` (cron horário) remove os avisos com `dataFim` no passado.

### DI-011 — Exclusão de paróquia é bloqueada
Excluir uma `paroquia` que ainda possui `comunidade` **deve falhar**, preservando as comunidades e seus vínculos. Não é permitido apagar em cascata.
- **Implementado**: `comunidade.paroquia` com `onDelete: Restrict` e a API respondendo `409 Conflict` (`Não é possível excluir a paróquia: existem comunidades vinculadas.`), sem exclusão parcial. A violação de FK (`P2003`) em corrida também é convertida em 409.
- Excluir paróquia **sem** comunidades continua permitido (remove a paróquia e o endereço).

### DI-012 — Bispo e presbítero com projeção automática a partir de pessoa
`bispo` e `presbitero` possuem `pessoaId` **opcional** e unique por tabela. Um registro de clero pode existir sem pessoa (cadastro direto em `/bispo`/`/presbitero`) ou vinculado a uma pessoa (projeção automática do `POST /pessoa`).
- `POST /pessoa` projeta conforme a situação religiosa efetiva: `Bispo`, `Papa` ou `Cardeal` → `bispo`; `Presbítero` ou `Diácono` → `presbitero`; `Arcebispo` e demais → nenhum registro.
- A projeção copia `nome` e `pessoaId`, grava a autoria do usuário autenticado e deixa `dioceseId`/`paroquiaId` nulos.
- **Idempotência**: consulta prévia por `pessoaId` e `P2002` da unique `(pessoaId)` tratado como projeção já existente. As demais violações de unique continuam propagadas.
- **Compensação**: se a projeção falhar, a pessoa local é removida; se o vínculo com a comunidade falhar depois da projeção, a projeção é removida antes da pessoa.
- **Localização**: o bispo pertence a uma diocese e não tem paróquia própria; a paróquia exibida é derivada do vínculo da pessoa com a comunidade. O presbítero pode ter uma paróquia de trabalho (`paroquiaId`) que pode diferir da paróquia da comunidade onde caminha.
- `PATCH /pessoa` **não** cria, altera nem remove registros de clero.

### DI-013 — Equipe possui responsável, número na comunidade e ao menos uma paróquia

Toda `equipe` deve possuir `responsavelId`, `numeroEquipeNaComunidade` (inteiro positivo, `NOT NULL DEFAULT 1`) e ao menos um vínculo em `equipeParoquia`; o banco garante a unicidade do par `(equipeId, paroquiaId)`, mas a obrigatoriedade de ao menos uma paróquia é regra de aplicação (`POST`/`PATCH /equipe`).
- `responsavelId` referencia `pessoa` com `onDelete: SetNull`; é nullable apenas para equipes legadas. A obrigatoriedade e a validação (pessoa existente, no escopo, membro da equipe e com vínculo ativo em comunidade) são regras de aplicação em `POST`/`PATCH /equipe`.
- `descricao` é `VarChar(200)` e gerada pelo sistema a partir da paróquia/comunidade do responsável, do `numeroEquipeNaComunidade` e do nome do responsável; não é recebida no payload.
- A equipe pode evangelizar uma ou mais paróquias; cada paróquia vinculada deve pertencer a um setor de região do usuário (`SECRETARIA_CNC`); a diocese não define escopo.
- O conjunto de paróquias é substituído no `PATCH`: vínculos ausentes são removidos, novos são criados e os mantidos preservam autoria/`createdAt`.
- Excluir uma paróquia sem comunidades remove os vínculos com equipes (Cascade), sem bloquear a exclusão; com comunidades vale DI-011.
- Equipes anteriores à migration permanecem sem vínculo até a primeira edição (sem backfill). O número na comunidade recebe o default 1 nas linhas existentes; a descrição legada é preservada até a primeira edição.
- Regra de negócio: `BUSINESS_RULES.md` EQ-001/EQ-004; decisão: `DECISIONS.md` D-009.

### DI-014 — Movimentação de pessoa entre comunidades é atômica

`PATCH /comunidade/:idDestino/pessoa/:pessoaId` trata o vínculo ativo de origem conforme o `motivo` e faz `upsert` do vínculo em `comunidadePessoa` no destino, tudo em uma única `$transaction`.
- `TRANSFERENCIA`: o vínculo ativo de origem é **encerrado** (`dataSaida` preenchida), preservando o histórico.
- `CORRECAO_CADASTRO`: o vínculo ativo de origem é **removido** (delete), sem histórico, por se tratar de cadastro errado.
- O `upsert` reativa um vínculo encerrado no destino (`dataSaida = null`), preservando `dataEntrada`; a unique `(comunidadeId, pessoaId)` impede duplicidade.
- Se qualquer encerramento, remoção ou criação falhar, nenhum vínculo é alterado.
- O cônjuge só entra na operação quando possui vínculo ativo (DI-001) e é movido no mesmo `motivo`; a validação de escopo cobre a comunidade de destino, a pessoa e o cônjuge.
- **Definida no change `mover-pessoa-entre-comunidades`**; implementação pendente. Regra de negócio: `BUSINESS_RULES.md` CO-002/PE-003; decisão: `DECISIONS.md` D-011.

### DI-015 — Equipe atual da comunidade e bloqueio de exclusão de equipe

`comunidade.equipeId` (inteiro opcional, FK para `equipe` com `onDelete: Restrict` e índice) representa a **equipe que leva a comunidade** — a equipe atual. É a única fonte da equipe atual e exposta na API como `equipeQueLevaComunidade` (objeto `Equipe` serializado ou `null`).
- `comunidadeEtapa.equipeId` permanece opcional e é somente o **histórico** da equipe que conduziu cada etapa; criar, editar ou remover uma etapa não altera `comunidade.equipeId`.
- **Exclusão de equipe vinculada**: enquanto houver comunidade com `comunidade.equipeId` apontando para uma equipe, excluir essa equipe é bloqueado. `DELETE /equipe/:id` responde `409 Conflict` (`Não é possível excluir a equipe: existem comunidades vinculadas.`) sem remover a equipe nem seus vínculos em `equipePessoa`/`equipeParoquia`; a FK `onDelete: Restrict` também bloqueia a operação no banco, e o erro `P2003` é convertido no mesmo 409. Limpar ou trocar `comunidade.equipeId` libera a exclusão.
- **Integridade na escrita**: `POST /comunidade` e `PATCH /comunidade/:id` validam que a equipe informada existe (404) antes de gravar; `PATCH` sem `equipeId` preserva o valor e `equipeId: null` limpa a equipe.
- **Definida no change `equipe-que-leva-comunidade`**; regra de negócio: `BUSINESS_RULES.md` CO-003/EQ-003; decisão: `DECISIONS.md` D-013.

---

## 6. Operações compostas (atomicidade)

Regras já especificadas:

- **`POST /pessoa?comunidadeId=N`**: valida comunidade e escopo **antes** de criar a pessoa. Se o vínculo `comunidadePessoa` falhar depois, o cadastro local da pessoa é **desfeito** e o erro propagado (`openspec/specs/pessoa/spec.md`).
- **`PATCH /comunidade/:idDestino/pessoa/:pessoaId`**: valida comunidade de destino, pessoa e cônjuge **antes** de escrever; trata o vínculo de origem conforme o `motivo` (`TRANSFERENCIA` → `dataSaida`; `CORRECAO_CADASTRO` → delete) e faz `upsert` no destino (pessoa e cônjuge) em uma única `$transaction` (DI-014).
- **`POST /pessoa` com situação de clero**: cria a pessoa e projeta o registro em `bispo`/`presbitero`. Se a projeção falhar, a pessoa é removida; se o vínculo com a comunidade falhar, a projeção e a pessoa são removidas, nessa ordem (DI-012).
- **`POST /comunidade`**: cria a comunidade e o registro em `comunidadeHistorico`; se o histórico falhar, a comunidade é removida (compensação em `comunidade.service.ts`).
- **`POST /equipe` e `PATCH /equipe`**: validam paróquias e pessoas **antes** da escrita e gravam equipe, `equipePessoa` e `equipeParoquia` em uma única `$transaction` (`equipe.repository.ts`). No `PATCH`, o conjunto de paróquias é sincronizado por diferença dentro da transação.
- **Criação de usuário / paróquia / diocese**: há fluxos que usam `$transaction` (`users.service.ts`, `paroquia.service.ts`, `diocese.service.ts`).

Diretriz: se a operação toca mais de uma tabela e **não** houver compensação explícita testada, use `$transaction`.

---

## 7. Seed e dados de teste

- `npm run seed` executa `prisma migrate reset --force` + `prisma/seed.ts` — **destrutivo**, apenas local/teste.
- `npm run test:e2e` roda o seed antes da suíte (CI também).
- Testes e2e usam banco real, sem mocks, com `faker` em `pt_BR` e dados descartáveis (`openspec/specs/testes-e2e/spec.md`).
- **Nunca** aponte seed/testes para banco de produção.
- Usuário de teste: `admin@admin.com` / `admin` (criado pelo seed).

---

## 8. Checklist para novo model

- [ ] Schema `ambrosio` preservado (via `DB_SCHEMA`/`DATABASE_URL`; **não** adicione `@@schema` sem habilitar `multiSchema`).
- [ ] Quatro campos de auditoria + relations com `user` + índices — exceto exceções do §2.
- [ ] `onDelete` explícito em **toda** FK (Cascade / SetNull / Restrict), justificado.
- [ ] `@@unique` para a chave natural (e composta quando o escopo exigir).
- [ ] `@@index` para colunas usadas em filtro/ordenação.
- [ ] Migration versionada (`npx prisma migrate dev`), nunca DDL manual.
- [ ] Spec correspondente em `openspec/specs/<capacidade>/spec.md`.
- [ ] Teste unitário + caso e2e cobrindo a integridade nova.
