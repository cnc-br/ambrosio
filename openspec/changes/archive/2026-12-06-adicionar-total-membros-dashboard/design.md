# Design

## Contexto

O dashboard calcula indicadores globais em um único ciclo (`Promise.all`) e os mantém em cache em memória por 60 segundos (`CACHE_TTL_MS`). O total de membros já existe por comunidade em `comunidade.quantidadeMembros`, campo declarado no cadastro e não derivado de `comunidadePessoa` (DI-007 / D-003).

## Decisões

### D1 — Formato do indicador: `membros` como número

`membros` será um inteiro plano, no mesmo formato dos indicadores `paroquias`, `dioceses`, `comunidades` e `equipes`:

```json
{
  "pessoas": { "total": 100, "ativas": 90, "inativas": 10 },
  "paroquias": 12,
  "dioceses": 2,
  "comunidades": 30,
  "membros": 1500,
  "equipes": 8,
  "carismas": { "total": 4, "vinculos": 15 },
  "usuarios": { "total": 5, "porPapel": { "ADMIN": 3 } }
}
```

Não será um objeto `{ total }` porque não há subdivisão prevista: o requisito é apenas a soma total. Se uma subdivisão futura for necessária, ela deve vir em um change próprio.

### D2 — Soma via agregação do Prisma

O cálculo usa `comunidade.aggregate({ _sum: { quantidadeMembros: true } })` e converte `_sum.quantidadeMembros ?? 0` para número. A agregação entra no mesmo `Promise.all` das demais contagens, garantindo que todos os indicadores da resposta pertençam ao mesmo ciclo.

- Não é necessário carregar registros de comunidade para somar em memória.
- `quantidadeMembros` é `Int` não nulo no schema, mas o `_sum` pode ser `null` quando não há linhas; o coalesce garante `0` na base vazia.
- Não há migration nem alteração de schema.

### D3 — `membros` não é contagem de `comunidadePessoa`

Seguindo D-003, o indicador soma o valor declarado por comunidade. Contar vínculos ativos de `comunidadePessoa` produziria um número menor e divergente do que a gestão registra, pois apenas parte dos membros é cadastrada. A spec explicita essa diferença em cenário próprio.

### D4 — Cache e coerência inalterados

`membros` é calculado dentro de `calculateIndicators`, portanto herda o cache de 60 segundos, o compartilhamento de cálculo concorrente e a limpeza em caso de erro já existentes. Nenhum contador é persistido em tabela própria.

## Alternativas descartadas

- **Somar em JavaScript após `findMany`**: carrega todas as comunidades sem necessidade e não escala.
- **Derivar de `comunidadePessoa`**: contraria DI-007 / D-003.
- **Criar tabela de agregados**: contraria o requisito de cálculo sob demanda já existente no dashboard.
