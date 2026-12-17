# Tasks

## 1. Contrato e serviço do dashboard (TDD)

- [x] 1.1 Atualizar `src/dashboard/dto/dashboard-response.dto.ts` adicionando `parteEtapa: Record<ParteEtapaEnum, number>` em `DashboardIndicadoresDto`, importando `ParteEtapaEnum` de `neocatecumenal` e documentando no Swagger com exemplo `{ PRE_CATECUMENATO: 20, CATECUMENATO: 10, ELEICAO: 4 }`; verificar com `npm run build` que a tipagem compila com o enum do Prisma/neocatecumenal.
- [x] 1.2 Em `src/dashboard/dashboard.service.spec.ts`, adicionar `comunidade.findMany` ao mock do Prisma e testes que falham antes da implementação cobrindo: distribuição 20/10/4 entre as partes, prevalência da última etapa cadastrada por `createdAt`/`id`, presença das três chaves com zero, comunidade sem `comunidadeEtapa` não contada, base sem comunidades e retorno de zeros; verificar que os testes falham antes de implementar a regra (DI-009, D-004).
- [x] 1.3 Implementar em `src/dashboard/dashboard.service.ts` a consulta `comunidade.findMany` com `comunidadeEtapas` (`orderBy: [{ createdAt: 'desc' }, { id: 'desc' }]`, `take: 1`, selecionando `etapa.parteEtapa`) dentro do `Promise.all` de `calculateIndicators`, inicializando `parteEtapa` com `Object.values(ParteEtapaEnum)` em `0` e incrementando a chave da etapa mais recente de cada comunidade; verificar que os novos testes e os existentes de `dashboard.service.spec.ts` passam com `npm run test -- dashboard.service.spec.ts` (DI-009, D-004).
- [x] 1.4 Ajustar os mocks e expectativas existentes de `src/dashboard/dashboard.service.spec.ts` e `src/dashboard/dashboard.controller.spec.ts` para incluir `parteEtapa` (incluindo o cenário de erro e o objeto `indicadores` do controller); verificar que `npm run test -- dashboard` fica verde.

## 2. Teste e2e do contrato HTTP

- [x] 2.1 Atualizar `test/dashboard.e2e-spec.ts` para conferir que `data.parteEtapa` possui exatamente as chaves `PRE_CATECUMENATO`, `CATECUMENATO` e `ELEICAO` com valores numéricos e que os totais são iguais para `ADMIN` e `SECRETARIA_PAROQUIA`; verificar executando `npm run test:e2e -- test/dashboard.e2e-spec.ts` (DI-009).
- [x] 2.2 Adicionar cenário e2e em `test/dashboard.e2e-spec.ts` criando comunidades com etapas cadastradas em partes diferentes (e uma comunidade com duas etapas para validar que prevalece a última cadastrada) e limpando os dados criados ao final; verificar que `parteEtapa` reflete exatamente a contagem esperada por parte e que comunidade sem etapa não é contada (capacidade `dashboard`; DI-009).

## 3. Verificação final

- [x] 3.1 Executar `npm run lint`, `npm run test` e `npm run test:e2e` e confirmar todos verdes.
- [x] 3.2 Executar `npx openspec validate --change dashboard-comunidades-por-parte-etapa` e confirmar o change sem erros.

## Workflow follow-up

- Revisar e aprovar a proposta antes de iniciar a implementação.
- Sincronizar a spec principal (`openspec-sync-specs`) e arquivar o change (`openspec-archive-change`) após o merge.
