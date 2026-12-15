# Design

## Context

O identificador `conjugue` (e derivados) está espalhado pelo contrato da API, código, specs e docs — e é a grafia incorreta de "cônjuge". A motivação está no `proposal.md`. O contrato atual expõe: rota `GET /pessoa/conjugue`, campo de resposta `conjugue` (pessoa e carisma de comunidade), campo de payload `conjugueId` em `POST /pessoa/casal`, plural `conjugues` na listagem de casados, e o tipo `PessoaConjugue` importado da lib `neocatecumenal` (`Pessoa.conjugue`). Nada disso existe no schema Prisma — a tabela `pessoaCasal` usa `pessoaMaridoId`/`pessoaMulherId` — portanto não há migration.

## Goals / Non-Goals

**Goals:**
- Corrigir a grafia para `conjuge` (sem o "u" extra e sem acento) em todo o contrato da API e identificadores internos.
- Manter compatibilidade tipográfica com a codebase (identificadores ASCII: `presbitero`, `situacaoReligiosa`, `usuarioParoquia`).
- Atualizar specs principais, testes (unit + e2e), docs (`DATA_INTEGRITY.md`) e a importação do tipo corrigido da lib.

**Non-Goals:**
- Não renomear a tabela `pessoaCasal` nem as colunas `pessoaMaridoId`/`pessoaMulherId` (sem mudança de schema/banco).
- Não renomear `EstadoCivilEnum` nem os demais tipos de `neocatecumenal` (`Pessoa`, `PessoaContato`, `PessoaVisitante`).
- Não reescrever changes arquivadas em `openspec/changes/archive/` — permanecem como registro histórico; o contrato vigente passa a constar nas specs principais atualizadas por esta change.
- Não mudar regras de negócio, escopo, autorização ou comportamento além da grafia dos identificadores.

## Decisions

### D1 — Grafia alvo: `conjuge` (ASCII), não `cônjuge`
O correto em português é "cônjuge", mas identificadores da API (rota, campos JSON, nomes de método) devem permanecer ASCII — consistente com o restante da codebase (`presbitero`, `numeroDaComunidade`). A correção remove o "u" extra (`conjugue` → `conjuge`) e o acento não é representado.
- **Alternativa rejeitada**: `cônjuge` com acento em rota/campos — exigiria percent-encoding em URLs, é não convencional em JSON/identifiers e criaria fricção com ferramentas; o usuário confirmou "sem acento nos atributos da API".
- **Alternativa rejeitada**: manter `conjugue` — é a grafia incorreta que motiva a change.

### D2 — Escopo do rename (contrato + código + testes + docs)
Todo ponto que usa a grafia `conjugue*` é renomeado, sem distinção entre "contrato" e "código interno", para não deixar resíduos:

| Local | De → Para |
|---|---|
| `GET /pessoa` (listagem) | campo `conjugues` → `conjuges`; `serializePessoasListResponse(conjugues)` → `conjuges` |
| `GET /pessoa/conjugue` | rota `/pessoa/conjuge`; método `findAllConjugue` → `findAllConjuge` |
| `POST /pessoa/casal` | `conjugueId` → `conjugeId` (DTO `create-casal.dto.ts` e payloads de teste) |
| `pessoa.service.ts` | `getConjugue` → `getConjuge`; var `conjugue`/`externalConjugue` → `conjuge`/`externalConjuge`; mensagem "não possui conjugue cadastrado" → "não possui conjuge cadastrado" |
| `pessoa.serializer.ts` | param/field `conjugue` → `conjuge`; `conjugues` → `conjuges` |
| `casal/casal.service.ts` (+ spec) | `conjugueId`, `conjugue`, `conjugueExternal`, `comunidadesConjugue`, `existingConjugue` → variantes `conjuge*`; mensagem de erro |
| `comunidade/comunidade.service.ts` | `conjugueComoMarido`/`conjugueComoMulher`/`conjugue` → `conjuge*` |
| `comunidade/comunidade.serialize.ts` (+ spec) | chave `conjugue` → `conjuge` no item de carisma; comentários |
| `carisma/carisma.service.ts` | `pessoaDetails.conjugue` → `pessoaDetails.conjuge` (após bump da lib) |
| Tests e2e (`test/secretaria-cnc-regiao.e2e-spec.ts`, `test/pessoa/pessoa-update-scope.e2e-spec.ts`) | payloads `conjugueId` → `conjugeId`, rotas `/pessoa/conjugue` → `/pessoa/conjuge`, nomes de dados (`'e2e-scope-conjugue-*'`) → `conjuge` |
| `docs/ai/DATA_INTEGRITY.md` (DI-003) | `conjugue` → `conjuge` |

- **Rationale**: rename total em um único commit/PR (com TDD) minimiza resíduos e evita estado intermediário com contrato misto.

### D3 — Dependência da lib `neocatecumenal` (correção em paralelo)
A lib exporta `PessoaConjugue` e o tipo `Pessoa` tem `conjugue?: PessoaConjugue`. A correção da lib (`PessoaConjugue` → `PessoaConjuge`, `Pessoa.conjugue` → `Pessoa.conjuge`) é feita pelo usuário em paralelo; o repositório passa a importar `PessoaConjuge` na mesma versão corrigida.
- **Alternativa considerada**: alias local `type PessoaConjuge = PessoaConjugue` para não depender do bump — **rejeitada**: manteria a grafia errada no código e o `carisma.service.ts:265` continuaria acessando `.conjugue`; a correção na lib é o caminho decidido pelo usuário.

### D4 — Verificação de regressão
O accept de "não resta nenhuma ocorrência de `conjugue`" é verificável por grep (`conjugue` case-insensitive no repo, exceto `openspec/changes/archive/`). Unit tests (`npm run test`), e2e (`npm run test:e2e`) e `npm run build` fecham o critério.

## Risks / Trade-offs

- **Dependência de bump da lib** → se `neocatecumenal` corrigida não estiver publicada/instalada, o repo não compila (import de `PessoaConjuge` e `.conjuge`). *Mitigação*: sequenciar — corrigir/publicar a lib primeiro (usuário), então aplicar esta change; o PR daqui fica aberto até o bump entrar.
- **Rename parcial (resíduo de `conjugue`)** → contrato misto e erro em runtime. *Mitigação*: testes unit + e2e cobrem rota/payload/campos renomeados; grep final de `conjugue` (excluindo `archive/`) como verificação em tasks.
- **Breaking para clientes** → rota, payload e resposta mudam. *Mitigação*: documentar no proposal/PR (breaking) e coordenar o release em conjunto com os consumidores; rollback = reverter o PR (edit reversível de identificadores).
- **Specs arquivadas com a grafia antiga** → leitura histórica pode causar confusão. *Mitigação*: decisão registrada (proposal + design): archives não são reescritos; specs principais são a fonte do contrato vigente.