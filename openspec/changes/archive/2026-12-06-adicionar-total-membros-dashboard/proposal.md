# Proposal

## Why

O dashboard já informa quantas comunidades existem, mas não quantas pessoas essas comunidades representam. A gestão precisa de um indicador nacional do total de membros. Esse número não é derivado dos vínculos de pessoa: ele é declarado por comunidade no campo `comunidade.quantidadeMembros` (DI-007 / D-003), porque nem todos os membros são cadastrados — apenas os que têm função na comunidade. O total do dashboard deve ser a soma desse campo em todas as comunidades.

## What Changes

- `GET /dashboard` passa a retornar o indicador `membros`, um inteiro não negativo igual à soma de `comunidade.quantidadeMembros` de todas as comunidades.
- `membros` SHALL ser `0` quando não houver comunidade ou quando a soma for nula.
- `membros` SHALL ser calculado no mesmo ciclo dos demais indicadores, preservando a coerência da resposta e o cache de 60 segundos.
- O indicador `comunidades` continua sendo a contagem de comunidades; `membros` é independente dele.
- `membros` SHALL NOT ser derivado de `comunidadePessoa` (vínculos ativos): segue a decisão D-003 de valor declarado.
- O indicador continua global, sem recorte por paróquia, região ou perfil.

## Capabilities

### New Capabilities

<!-- Nenhuma nova capacidade: a mudança amplia uma capacidade existente. -->

### Modified Capabilities

- `dashboard`: o requisito "Indicadores agregados do dashboard" passa a incluir `membros`; é adicionado o requisito "Contagem total de membros das comunidades".

## Impact

- `src/dashboard/dashboard.service.ts` — nova agregação `comunidade.aggregate({ _sum: { quantidadeMembros: true } })` dentro do `Promise.all` do cálculo.
- `src/dashboard/dto/dashboard-response.dto.ts` — campo `membros` com documentação Swagger.
- `src/dashboard/dashboard.service.spec.ts` — testes unitários da soma, do caso nulo e da coerência com o cache.
- `test/dashboard.e2e-spec.ts` — asserção do novo indicador e da base vazia.
- `openspec/specs/dashboard/spec.md` — requisito de indicadores atualizado e novo requisito de membros.
- Sem migration: nenhum schema é alterado; `comunidade.quantidadeMembros` já existe.
- Sem alteração de permissões: a rota e o controle de acesso permanecem os mesmos.

## Domínio consultado

- `docs/ai/BUSINESS_RULES.md` (CO-001 — comunidade e seus membros)
- `docs/ai/DATA_INTEGRITY.md` (DI-007 — `quantidadeMembros` é informado manualmente)
- `docs/ai/DECISIONS.md` (D-003 — `quantidadeMembros` é declarado, não derivado)
- `docs/ai/DOMAIN_GLOSSARY.md` e `docs/ai/GLOSSARY/COMUNIDADE.md` (comunidade e membros)
- `docs/ai/DOMAIN_MODEL.md` (modelo `comunidade` e `comunidadePessoa`)
- `docs/ai/PERMISSIONS.md` (leitura do dashboard permanece inalterada)
- `openspec/specs/dashboard/spec.md` (comportamento atual dos indicadores)
