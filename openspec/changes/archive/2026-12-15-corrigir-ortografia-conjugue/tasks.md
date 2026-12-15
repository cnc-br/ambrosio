# Tasks

## 1. Dependência externa — lib `neocatecumenal` (em paralelo)

- [x] 1.1 Corrigir a grafia na lib `neocatecumenal` (tipo `PessoaConjugue` → `PessoaConjuge`; campo `Pessoa.conjugue` → `Pessoa.conjuge`) e publicar a versão corrigida. Verificação: a nova versão exporta `PessoaConjuge` e `Pessoa` com `conjuge`.
- [x] 1.2 Atualizar `package.json` para a versão corrigida da lib e instalá-la. Verificação: `npm install` conclui e `node_modules/neocatecumenal/dist/Caminho/index.d.ts` exporta `PessoaConjuge` (grep).

## 2. Pessoa — contrato e código `conjugue*` → `conjuge*`

- [x] 2.1 Atualizar `src/pessoa/dto/create-casal.dto.ts`: campo `conjugueId` → `conjugeId`. Verificação: o DTO de `POST /pessoa/casal` aceita `conjugeId`.
- [x] 2.2 Atualizar os testes unitários de `src/pessoa/casal/casal.service.spec.ts` (DTO `{ pessoaId, conjugeId }`, mocks/vars `conjuge`/`externalConjuge`). Verificação: `npm run test -- pessoa/casal` passa.
- [x] 2.3 Renomear `src/pessoa/casal/casal.service.ts` (vars `conjugue*`, `comunidadesConjugue`, `existingConjugue`, mensagens de erro) para `conjuge*`. Verificação: `npm run test -- pessoa/casal` passa e build OK.
- [x] 2.4 Renomear `src/pessoa/pessoa.controller.ts`: rota `@Get('/conjugue')` → `@Get('/conjuge')`, método `findAllConjugue` → `findAllConjuge`, exemplos do Swagger com `conjugueId` → `conjugeId`. Verificação: `npm run build` passa; Swagger expõe `/pessoa/conjuge` e o payload com `conjugeId`.
- [x] 2.5 Renomear `src/pessoa/pessoa.service.ts` (método `getConjugue` → `getConjuge`, import e retorno `PessoaConjugue` → `PessoaConjuge`, vars `conjugue`/`externalConjugue`, mensagem "não possui conjugue cadastrado" → "conjuge cadastrado"). Verificação: build + specs de pessoa passam.
- [x] 2.6 Renomear `src/pessoa/pessoa.serializer.ts`: param/chave de resposta `conjugue` → `conjuge` e plural `conjugues` → `conjuges` (lista de casados). Verificação: build pass; campos serializados de `GET /pessoa` e `GET /pessoa/:id` usam `conjuge`/`conjuges`.

## 3. Comunidade e Carisma — campo `conjugue` → `conjuge` (DI-003)

- [x] 3.1 Renomear `src/comunidade/comunidade.service.ts` (vars `conjugueComoMarido`, `conjugueComoMulher`, `conjugue` → variantes `conjuge`) e `src/comunidade/comunidade.serialize.ts` (chave de resposta `conjugue` → `conjuge`, comentários), atualizando as expectativas de `src/comunidade/comunidade.serialize.spec.ts`. Verificação: `npm run test -- comunidade` passa.
- [x] 3.2 Atualizar `src/carisma/carisma.service.ts` (`pessoaDetails.conjugue` → `pessoaDetails.conjuge`, após o bump da lib da task 1.2). Verificação: build e testes de carisma passam.
- [x] 3.3 Atualizar `docs/ai/DATA_INTEGRITY.md` (DI-003): `conjugue` → `conjuge`, mantendo a referência à spec. Verificação: grep confirma nenhuma ocorrência de `conjugue` no arquivo.

## 4. Testes e2e e verificação final

- [x] 4.1 Atualizar `test/pessoa/pessoa-update-scope.e2e-spec.ts` (payloads `conjugueId` → `conjugeId`, rotas `/pessoa/conjugue` → `/pessoa/conjuge`, nomes de dados `'…-conjugue-…'` → `'…-conjuge-…'`). Verificação: `npm run test:e2e -- test/pessoa/pessoa-update-scope.e2e-spec.ts` passa.
- [x] 4.2 Atualizar `test/secretaria-cnc-regiao.e2e-spec.ts` (payloads `conjugueId` → `conjugeId`, rotas `/pessoa/conjugue` → `/pessoa/conjuge`). Verificação: `npm run test:e2e -- test/secretaria-cnc-regiao.e2e-spec.ts` passa.
- [x] 4.3 Rodar a suíte completa e o grep de regressão. Verificação: `npm run build`, `npm run test` e `npm run test:e2e` passam; grep de `conjugue` (case-insensitive) no repo retorna apenas `openspec/changes/archive/` (histórico).

## Workflow follow-up

- Após a revisão do plano, iniciar o fluxo `opsx-apply` para implementar as tasks.
- Sincronizar as specs principais (`openspec/specs/pessoa/spec.md` e `openspec/specs/comunidade/spec.md`) com os deltas desta change e arquivar (as changes arquivadas anteriores permanecem com a grafia histórica).
- O bump da lib `neocatecumenal` corrigida (task 1) é pré-requisito para o build local.