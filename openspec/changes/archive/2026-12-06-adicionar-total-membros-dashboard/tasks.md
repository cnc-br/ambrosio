# Tasks

## 1. Testes unitários (red)

- [x] 1.1 Atualizar o `PrismaMock` de `src/dashboard/dashboard.service.spec.ts` para incluir `comunidade.aggregate`, com retorno padrão `{ _sum: { quantidadeMembros: 1500 } }`, e acrescentar `membros: 1500` ao `toEqual` do teste "calcula todos os indicadores"; executar `npm run test -- dashboard.service` e confirmar a falha (DI-007 / D-003)
- [x] 1.2 Escrever o teste que falha para soma nula: `comunidade.aggregate` resolve `{ _sum: { quantidadeMembros: null } }` e o indicador `membros` deve ser `0`; executar e confirmar a falha (DI-007)
- [x] 1.3 Ajustar o teste "retorna zeros em uma base vazia" para esperar `membros` `0` e `comunidade.aggregate` resolvendo `{ _sum: { quantidadeMembros: null } }`; executar e confirmar a falha

## 2. Implementação

- [x] 2.1 Adicionar `this.prisma.comunidade.aggregate({ _sum: { quantidadeMembros: true } })` ao `Promise.all` de `DashboardService.calculateIndicators`, expor `membros` no retorno com `?? 0` e executar `npm run test -- dashboard.service` até ficar verde (DI-007 / D-003)
- [x] 2.2 Acrescentar `membros` ao `DashboardIndicadoresDto` em `src/dashboard/dto/dashboard-response.dto.ts` com `@ApiProperty` (inteiro não negativo, exemplo coerente) e confirmar que `npm run build` compila

## 3. Teste e2e

- [x] 3.1 Em `test/dashboard.e2e-spec.ts`, obter `PrismaService` com `app.get(PrismaService)`, calcular a soma esperada com `comunidade.aggregate({ _sum: { quantidadeMembros: true } })` e afirmar que `res.body.data.membros` é um número igual a essa soma; executar `npm run test:e2e` e confirmar a suíte verde (DI-007)
- [x] 3.2 Manter as asserções existentes de envelope, ausência de dados pessoais, 401/403 e igualdade entre admin e secretaria, confirmando que `membros` também é igual entre os perfis

## 4. Documentação e validação

- [x] 4.1 Conferir que `docs/ai/DATA_INTEGRITY.md` (DI-007) e `docs/ai/DECISIONS.md` (D-003) continuam descrevendo `quantidadeMembros` como valor declarado; se o texto precisar citar o dashboard, atualizar apenas a redação, sem mudar a decisão
- [x] 4.2 Executar `openspec validate adicionar-total-membros-dashboard` e confirmar que os artefatos passam

## Workflow follow-up

- Revisar a proposta e, após aprovação, implementar pelo fluxo de apply.
- Arquivar o change (`openspec-archive-change`) depois da implementação, promovendo a delta para `openspec/specs/dashboard/spec.md`.
