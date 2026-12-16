# Proposal

## Why

O identificador `conjuge` (e derivados `conjugeId`, `conjuges`, tipo `Pessoaconjuge`) está grafado incorretamente no contrato da API, no código, nas specs e nos docs: a palavra do domínio é **cônjuge** (grafa-se `conjuge`, sem o "u" extra e sem acento, nos identificadores técnicos). A correção padroniza o vocabulário (glossário ubíquo) e elimina a ambiguidade com a forma verbal "conjuge" (de conjugar), evitando erros de integração e leitura.

## What Changes

- **BREAKING** — Rota `GET /pessoa/conjuge` renomeada para `GET /pessoa/conjuge`.
- **BREAKING** — Campo do payload de `POST /pessoa/casal`: `conjugeId` renomeado para `conjugeId`.
- **BREAKING** — Campo de resposta `conjuge` renomeado para `conjuge` nos serializadores de pessoa e de carisma (`comunidade`/`carisma`); o plural `conjuges` (lista de casados disponíveis) renomeado para `conjuges`.
- **BREAKING (dependência externa)** — Tipo `Pessoaconjuge` renomeado para `PessoaConjuge` e campo `Pessoa.conjuge` para `Pessoa.conjuge` na lib **`neocatecumenal`** (correção feita na lib em paralelo; o repositório passa a consumir a versão corrigida).
- Renomeação dos identificadores internos: métodos `getconjuge` → `getConjuge` e `findAllconjuge` → `findAllConjuge`, variáveis (`conjuge`, `externalconjuge`, `comunidadesconjuge`, `existingconjuge`, `conjugeComoMarido/Mulher`, `conjuges`), parâmetros (`conjugeId` → `conjugeId`) e mensagens de erro ("não possui conjuge cadastrado" → "não possui conjuge cadastrado") em `src/pessoa`, `src/comunidade` e `src/carisma`.
- Atualização das specs atuais `pessoa` (`POST /pessoa/casal` e `GET /pessoa/conjuge`) e `comunidade` (campo `conjuge` do carisma), dos testes unitários e e2e e de `docs/ai/DATA_INTEGRITY.md` (DI-003), conforme a regra de sincronização do documento.
- Changes arquivadas **não** são reescritas: permanecem como registro histórico da decisão da época; o contrato vigente passa a constar nas specs principais atualizadas por esta change.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities
- `pessoa`: contrato de `POST /pessoa/casal` (campo `conjugeId` → `conjugeId`) e rota `GET /pessoa/conjuge` → `GET /pessoa/conjuge` (lista de casados disponíveis).
- `comunidade`: campo `conjuge` → `conjuge` no item de `pessoas` da resposta de carismas do `findOne` de comunidade.

## Impact

- **API (breaking)**: rota, DTO e campos de resposta renomeados — clientes e integrações precisam migrar para a nova grafia.
- **Lib externa**: `neocatecumenal` (`Pessoaconjuge` → `PessoaConjuge`; `Pessoa.conjuge` → `Pessoa.conjuge`). Depende da correção/bump da lib feitos em paralelo; a importação local deve ser atualizada junto.
- **Código**: `src/pessoa/pessoa.controller.ts`, `pessoa.service.ts`, `pessoa.serializer.ts`, `dto/create-casal.dto.ts`, `casal/casal.service.ts` (+ spec), `src/comunidade/comunidade.service.ts`, `comunidade.serialize.ts` (+ spec), `src/carisma/carisma.service.ts`.
- **Testes**: unitários (`*.spec.ts`) e e2e (`test/secretaria-cnc-regiao.e2e-spec.ts`, `test/pessoa/pessoa-update-scope.e2e-spec.ts`).
- **Docs**: `docs/ai/DATA_INTEGRITY.md` (DI-003).
- **Banco**: nenhuma mudança — a tabela `pessoaCasal` e as colunas `pessoaMaridoId`/`pessoaMulherId` permanecem intactas (`conjuge*` não existe no schema Prisma).

---

## Domínio consultado

- `docs/ai/PROJECT_CONTEXT.md` (contexto via `openspec instructions create`)
- `docs/ai/DOMAIN_GLOSSARY.md`
- `docs/ai/DATA_INTEGRITY.md` (DI-003, DI-002; regra de sincronização docs ↔ schema/código)
- `docs/ai/DECISIONS.md`
- `docs/ai/BUSINESS_RULES.md` (busca por casal/cônjuge: sem regra específica)