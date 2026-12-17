# Design

## Context

Ver `proposal.md` → Why e `specs/dashboard/spec.md` para o contrato. O dashboard já calcula todos os indicadores em um único ciclo (`calculateIndicators`) com `Promise.all` e cache em memória de 60 segundos. O schema possui `comunidade`, `comunidadeEtapa` (histórico de etapas da comunidade) e `etapa.parteEtapa` (enum Prisma alinhado a `ParteEtapaEnum` da lib `neocatecumenal`).

## Goals / Non-Goals

**Goals:**

- Calcular `parteEtapa` com a quantidade de comunidades por valor de `ParteEtapaEnum`, sempre com as três chaves presentes.
- Considerar a última etapa cadastrada por comunidade de forma determinística, sem depender de dados denormalizados potencialmente desatualizados.
- Manter o cálculo dentro do mesmo ciclo e da mesma política de cache/erro dos demais indicadores.

**Non-Goals:**

- Alterar schema, migrations ou o fluxo de cadastro/edição/exclusão de etapas da comunidade.
- Corrigir `comunidade.etapaAtualId` em rotas existentes.
- Recortar o indicador por paróquia, região ou perfil.
- Expor detalhamento por comunidade ou por etapa individual.

## Decisions

### 1. Origem da etapa atual: derivar a última de `comunidadeEtapa`, não ler `comunidade.etapaAtualId`

- **Decisão:** para cada comunidade, selecionar o registro mais recente de `comunidadeEtapa` por `createdAt DESC, id DESC` e usar `etapa.parteEtapa`.
- **Racional:** o requisito é a última etapa **cadastrada**. `comunidade.etapaAtualId` é uma cópia denormalizada que hoje é atualizada em `POST /comunidade/:id/etapa`, mas não é sincronizada em `PATCH /comunidade/:id/etapa` (troca de etapa) nem em `DELETE`, e pode ser alterada por `PATCH /comunidade`. Ler o histórico garante o comportamento correto mesmo nesses cenários.
- **Alternativas consideradas:**
  - `comunidade.etapaAtualId` + `etapa`: mais simples e barato, mas pode ficar defasado frente ao histórico, contrariando o cenário "última etapa cadastrada prevalece".
  - `$queryRaw` com `DISTINCT ON`: eficiente, porém adiciona SQL manual e acoplamento ao nome de colunas; desnecessário para o volume atual.

### 2. Consulta via Prisma com `take: 1` por comunidade

- **Decisão:** em `calculateIndicators`, incluir no `Promise.all` uma consulta `prisma.comunidade.findMany` selecionando apenas `{ id, comunidadeEtapas: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 1, select: { etapa: { select: { parteEtapa: true } } } } }`. No JS, reduzir a um mapa inicializado com `Object.values(ParteEtapaEnum)` em `0` e incrementar a parte da etapa atual.
- **Racional:** evita carregar todo o histórico e mantém o uso da API tipada do Prisma. `createdAt` representa o momento do cadastro; `id` desempata registros com o mesmo timestamp.
- **Alternativas consideradas:** buscar todo `comunidadeEtapa` e deduplicar em memória (cresce com o histórico) ou uma consulta por comunidade (N+1). Ambas descartadas.

### 3. Contrato de resposta e tipagem

- **Decisão:** adicionar `parteEtapa: Record<ParteEtapaEnum, number>` em `DashboardIndicadoresDto`, importando `ParteEtapaEnum` de `neocatecumenal`, com `@ApiProperty` e exemplo `{ PRE_CATECUMENATO: 20, CATECUMENATO: 10, ELEICAO: 4 }`. As chaves são inicializadas a partir de `Object.values(ParteEtapaEnum)`, seguindo o mesmo padrão de `usuarios.porPapel`.
- **Racional:** usa o enum compartilhado já consumido pelo projeto, garante todas as chaves presentes com zero e mantém o objeto no nível raiz de `data`, como pedido.
- **Alternativas consideradas:** array de `{ parteEtapa, quantidade }`; descartado por exigir transformação no frontend e não seguir o padrão de mapa do `porPapel`.

### 4. Integração ao ciclo de cálculo existente

- **Decisão:** manter o novo `findMany` dentro do mesmo `Promise.all` dos demais indicadores; erro propaga e invalida o cache como hoje.
- **Racional:** preserva a coerência de um único ciclo de cálculo e a política de cache de 60 segundos, sem alterar controller ou autorização.

## Risks / Trade-offs

- **[Consulta com relação por comunidade]** → a consulta traz uma linha por comunidade; mitigado por selecionar apenas a última etapa (`take: 1`), pelo volume esperado de comunidades e pelo cache de 60 segundos.
- **[Comunidade sem histórico]** → não aparece em nenhuma parte, então a soma de `parteEtapa` pode ser menor que `comunidades`; comportamento documentado na spec e coberto por teste.
- **[`etapaAtualId` divergente]** → por derivar do histórico, o dashboard pode divergir de telas que leem `etapaAtualId`; a divergência evidencia a inconsistência de dados (DI-009/D-004) em vez de mascará-la.

## Migration Plan

Sem alteração de banco. Deploy é apenas de código; rollback remove o cálculo e o campo `parteEtapa` do DTO. O cache em memória expira em até 60 segundos.
