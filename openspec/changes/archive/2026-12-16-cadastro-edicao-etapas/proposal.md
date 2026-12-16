# Proposal

## Why

Hoje o cadastro de `etapa` (etapa do Caminho Neocatecumenal) só pode ser consultado pela API: `GET /etapas` e `GET /etapas/:id`. Não existe forma autenticada de cadastrar ou corrigir uma etapa, e a classificação `parteEtapa` (`PRE_CATECUMENATO`, `CATECUMENATO`, `ELEICAO`) existe no enum Prisma e já está exportada como `ParteEtapaEnum` na lib `neocatecumenal` 2.6.23, mas o projeto ainda usa a 2.6.19 e não consome esse tipo. Isso obriga ajustes manuais no banco e deixa frontend/backend sem um contrato comum para o enum.

## What Changes

- Adicionar `POST /etapas` (cadastro) e `PATCH /etapas/:id` (edição) em `src/configuracoes/etapas`, restritos ao papel `ADMIN`.
- Exigir `parteEtapa` (enum) em ambas as rotas; exigir `descricao` no cadastro e torná-la opcional na edição.
- Atualizar a dependência `neocatecumenal` para `2.6.23`, versão que já exporta `ParteEtapaEnum` (`PRE_CATECUMENATO`, `CATECUMENATO`, `ELEICAO`), e consumi-lo via `import { ParteEtapaEnum } from 'neocatecumenal'`.
- Manter `GET /etapas` e `GET /etapas/:id` sem alteração de contrato e sem exigir autenticação.
- Não criar rota de exclusão (`DELETE /etapas/:id`) neste change.
- Não alterar o schema Prisma: `etapa` já possui `descricao`, `parteEtapa`, auditoria e FKs necessárias.

## Capabilities

### New Capabilities

- `etapas`: contrato de leitura e escrita das etapas do Caminho Neocatecumenal, incluindo o enum compartilhado `ParteEtapaEnum`, a obrigatoriedade dos campos e a restrição de escrita ao papel `ADMIN`.

### Modified Capabilities

Nenhuma. O comportamento de leitura existente não muda e ainda não há spec de `etapas`.

## Impact

- **Dependência**: atualizar `neocatecumenal` de `2.6.19` para `2.6.23` no `package.json` e `package-lock.json` do `ambrosio` (a versão `2.6.23` já publicada exporta `ParteEtapaEnum`).
- **API**: `src/configuracoes/etapas/etapas.controller.ts`, `etapas.service.ts`, novos DTOs (`create-etapa.dto.ts`, `update-etapa.dto.ts`) e registro no `ConfiguracoesModule`.
- **Testes**: unitários de DTO/service/controller e e2e de `/etapas` cobrindo 201, 200, 400, 401, 403, 404 e 406.
- **Documentação**: registrar em `docs/ai/DECISIONS.md` que `ParteEtapaEnum` é consumido da lib `neocatecumenal` (2.6.23) e que a escrita de etapas é exclusiva de `ADMIN`.

## Domínio consultado

- `docs/ai/PROJECT_CONTEXT.md`
- `docs/ai/ARCHITECTURE.md`
- `docs/ai/BUSINESS_RULES.md`
- `docs/ai/DOMAIN_GLOSSARY.md`
- `docs/ai/DOMAIN_MODEL.md`
- `docs/ai/PERMISSIONS.md`
- `docs/ai/DECISIONS.md`
- `docs/ai/DATA_INTEGRITY.md` (DI-009)
- `docs/ai/WORKFLOW.md`
