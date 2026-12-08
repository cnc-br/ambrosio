# Tasks

## 1. Listagem unificada

- [ ] 1.1 Alterar `PessoaService.findAll` para buscar `pessoa`, `bispo` (`pessoaId: null`), `presbitero` (`pessoaId: null`) e `pessoaVisitante` em paralelo, com `take = skip + limit`; verificar com testes unitários de lista mista e paginação entre as quatro origens (PE-002)
- [ ] 1.2 Montar os itens com `origem` `PESSOA`, `BISPO`, `PRESBITERO` e `PESSOA_VISITANTE`, ordenando por `createdAt desc` com desempate por `origem`/`id` e fatiando a página; verificar com testes unitários de ordenação e de página 1/2 (PE-002)
- [ ] 1.3 Garantir a deduplicação de bispos/presbíteros com `pessoaId` preenchido; verificar com teste unitário em que o mesmo indivíduo aparece apenas como `PESSOA` (PE-002)
- [ ] 1.4 Garantir que `cpf`/`externalId` continuam retornando apenas `pessoa`; verificar com testes unitários do controller e com os testes existentes de filtro (PE-002)

## 2. Contratos e serialização

- [ ] 2.1 Usar `serializeBispoResponse`/`serializePresbiteroResponse` na listagem, incluindo `diocese` no bispo e `paroquia` de trabalho no presbítero quando preenchidas, omitindo campos nulos; verificar com testes unitários dos itens de bispo e presbítero (PE-002)
- [ ] 2.2 Manter `serializePessoaVisitanteResponse` e `origem` `PESSOA_VISITANTE` na listagem até o change de remoção; verificar com teste unitário de visitante ativo presente e inativo ausente (PE-002)

## 3. Testes e2e

- [ ] 3.1 Atualizar `test/pessoa/pessoa-listagem.e2e-spec.ts` para criar pessoa, bispo, presbítero e visitante e conferir as origens `PESSOA`, `BISPO`, `PRESBITERO` e `PESSOA_VISITANTE`; verificar com `npm run test:e2e` (PE-002)
- [ ] 3.2 Adicionar caso e2e de bispo/presbítero vinculado a `pessoaId`, conferindo que apenas o item `PESSOA` aparece; verificar com `npm run test:e2e` (PE-002)
- [ ] 3.3 Adicionar casos e2e de filtros `cpf`/`externalId` sem bispos, presbíteros ou visitantes; verificar com `npm run test:e2e` (PE-002)

## 4. Documentação de domínio

- [ ] 4.1 Atualizar `docs/ai/BUSINESS_RULES.md` (PE-002) com as origens `BISPO`/`PRESBITERO`, a permanência temporária de `PESSOA_VISITANTE`, a deduplicação de registros vinculados e a distinção entre a paróquia da comunidade (derivada do vínculo da pessoa) e a paróquia de trabalho do presbítero/bispo; verificar que a regra descreve o comportamento implementado

## 5. Verificação de integração

- [ ] 5.1 Rodar `npm run lint`, `npm run test` e `npm run test:e2e`; verificar que lint, testes unitários e e2e passam sem regressões
- [ ] 5.2 Rodar `openspec validate "listar-clero-em-pessoas"` e `npm run build`; verificar que o change é válido e o build compila

## Workflow follow-up

- Arquivar o change após revisão e aprovação humana.
- Verificar a spec arquivada de `pessoa` com as novas origens.