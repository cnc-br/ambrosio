# Proposal

## Why

O `GET /dashboard` já informa o total de comunidades, mas não mostra em que parte do Caminho Neocatecumenal elas estão caminhando. A secretaria precisa visualizar a distribuição das comunidades entre `PRE_CATECUMENATO`, `CATECUMENATO` e `ELEICAO` para acompanhar o avanço da caminhada sem consultar comunidade por comunidade.

## What Changes

- Adicionar o indicador `parteEtapa` na resposta de `GET /dashboard`, com a quantidade de comunidades em cada valor do enum `ParteEtapaEnum` da lib `neocatecumenal` (`PRE_CATECUMENATO`, `CATECUMENATO`, `ELEICAO`).
- Considerar como etapa atual de cada comunidade a **última etapa cadastrada** em `comunidadeEtapa` (ordenada por `createdAt` decrescente e, como desempate, `id` decrescente), usando `etapa.parteEtapa` para classificar a comunidade.
- Incluir sempre as três chaves de `ParteEtapaEnum`, com valor `0` quando não houver comunidades naquela parte; comunidades sem nenhuma etapa cadastrada não entram em nenhuma chave.
- Manter os demais indicadores, a autorização, o envelope padrão e o cache de 60 segundos do dashboard inalterados.

> **Nota de nomenclatura:** o enum citado como `ParteComunidade` não existe na lib `neocatecumenal` instalada (`2.6.23`). O enum correspondente no domínio e na lib é `ParteEtapaEnum`, com os valores `PRE_CATECUMENATO`, `CATECUMENATO` e `ELEICAO` (ver `docs/ai/DECISIONS.md` D-010 e `docs/ai/DOMAIN_GLOSSARY.md` → Etapa).

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `dashboard`: adicionar o requisito de contagem de comunidades por `parteEtapa` e atualizar o requisito de indicadores agregados para incluir o novo campo.

## Impact

- **API**: `src/dashboard/dashboard.service.ts` (cálculo do novo indicador), `src/dashboard/dto/dashboard-response.dto.ts` (contrato Swagger) e `src/dashboard/dashboard.controller.ts` (registro do DTO, se necessário).
- **Testes**: `src/dashboard/dashboard.service.spec.ts`, `src/dashboard/dashboard.controller.spec.ts` e `test/dashboard.e2e-spec.ts`.
- **Specs**: `openspec/specs/dashboard/spec.md` será sincronizada após a implementação.
- **Banco**: sem alteração de schema ou migration; usa `comunidadeEtapa → etapa` existente.
- **Dependências**: sem alteração; `ParteEtapaEnum` já é exportado pela lib `neocatecumenal` `2.6.23`.

## Domínio consultado

- `docs/ai/PROJECT_CONTEXT.md`
- `docs/ai/ARCHITECTURE.md`
- `docs/ai/BUSINESS_RULES.md`
- `docs/ai/DOMAIN_GLOSSARY.md`
- `docs/ai/GLOSSARY/COMUNIDADE.md`
- `docs/ai/DOMAIN_MODEL.md`
- `docs/ai/PERMISSIONS.md`
- `docs/ai/DECISIONS.md` (D-004, D-010)
- `docs/ai/DATA_INTEGRITY.md` (DI-009)
- `docs/ai/WORKFLOW.md`
