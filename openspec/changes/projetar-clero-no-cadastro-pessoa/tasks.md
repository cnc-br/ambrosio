# Tasks

## 1. Mapeamento de situação religiosa

- [ ] 1.1 Criar `src/pessoa/clero/situacao-religiosa-clero.ts` com `resolverTabelaClero(descricao)`, normalizando acentos/caixa e mapeando `bispo`/`papa`/`cardeal` → `bispo`, `presbitero`/`diacono` → `presbitero` e `arcebispo`/demais → `null`; verificar com testes unitários de todas as descrições, com e sem acento/caixa (PE-002)

## 2. Projeção no cadastro de pessoa

- [ ] 2.1 Injetar `BispoRepository` e `PresbiteroRepository` no `PessoaService` e projetar o registro após a criação local, copiando `nome`, `pessoaId` e auditoria e deixando os demais campos nulos, incluindo `dioceseId`/`paroquiaId`; verificar com testes unitários de criação com `Bispo`, `Papa`, `Cardeal`, `Presbítero`, `Diácono` e `Leigo`, inclusive com `comunidadeId` (PE-002, DI-012)
- [ ] 2.2 Garantir idempotência por `pessoaId` com consulta prévia e tratamento de `P2002`; verificar com testes unitários de registro já existente e de violação de unique (DI-012)
- [ ] 2.3 Ajustar as compensações para remover a projeção antes de excluir a pessoa em falha de projeção ou de vínculo com comunidade; verificar com testes unitários de falha na projeção e de falha no vínculo com comunidade (PE-002, DI-012)
- [ ] 2.4 Garantir que `PATCH /pessoa` não cria, atualiza nem remove registros de clero; verificar com teste unitário de alteração de situação religiosa (DI-012)

## 3. Testes e2e

- [ ] 3.1 Adicionar casos em `test/pessoa/pessoa-create.e2e-spec.ts` criando pessoa com situação `Bispo` e com situação `Presbítero`, conferindo o registro nas tabelas e o vínculo `pessoaId`; verificar com `npm run test:e2e` (PE-002, DI-012)
- [ ] 3.2 Adicionar caso e2e de pessoa com situação não mapeada, conferindo que nenhum registro de clero é criado; verificar com `npm run test:e2e` (PE-002)

## 4. Documentação de domínio

- [ ] 4.1 Adicionar DI-012 em `docs/ai/DATA_INTEGRITY.md` com o vínculo opcional `pessoaId`, a unique por tabela, a projeção automática e a compensação; documentar que a paróquia da comunidade é derivada do vínculo da pessoa com a comunidade e não é gravada no clero (o bispo pertence a uma diocese; o presbítero pode trabalhar em outra paróquia); verificar que não conflita com DI-006 (que ainda descreve `pessoaVisitante`)
- [ ] 4.2 Adicionar D-007 em `docs/ai/DECISIONS.md` com a decisão de manter bispos/presbíteros em tabelas próprias e projetá-los a partir de `pessoa`; verificar que D-F02 continua registrada como futura até o change de remoção

## 5. Verificação de integração

- [ ] 5.1 Rodar `npm run lint`, `npm run test` e `npm run test:e2e`; verificar que lint, testes unitários e e2e passam sem regressões
- [ ] 5.2 Rodar `openspec validate "projetar-clero-no-cadastro-pessoa"` e `npm run build`; verificar que o change é válido e o build compila

## Workflow follow-up

- Arquivar o change após revisão e aprovação humana.
- Verificar a spec arquivada de `pessoa` com o requisito de projeção automática.