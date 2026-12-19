# Proposal

## Why

Hoje `GET /equipe` devolve todas as equipes de catequistas sem qualquer filtro, obrigando a interface a baixar e filtrar a lista no cliente. Não é possível listar apenas as equipes que evangelizam uma paróquia nem separar equipes por tipo, o que torna telas por paróquia e por tipo de equipe custosas e sujeitas a inconsistência.

## What Changes

- **Novo query param opcional `paroquiaId` em `GET /equipe`** — filtra as equipes que atendem a paróquia informada, pelo vínculo `equipeParoquia`, sem alterar o escopo de leitura já existente.
- **Novo query param opcional `tipoEquipeId` em `GET /equipe`** — filtra as equipes pelo `tipoEquipe` informado.
- **Combinação dos filtros** — quando ambos são informados, a listagem aplica os dois critérios em conjunto (E lógico); quando nenhum é informado, o comportamento atual (todas as equipes legíveis) é preservado.
- **Validação dos filtros** — valores não numéricos, zero ou negativos respondem 400; valores válidos sem correspondência respondem 200 com lista vazia.
- **Sem alteração de contrato de resposta** — o formato da lista e o escopo de acesso de `GET /equipe` permanecem os mesmos.

## Capabilities

### New Capabilities

- _Nenhuma._

### Modified Capabilities

- `equipe`: a listagem `GET /equipe` passa a aceitar os filtros opcionais `paroquiaId` e `tipoEquipeId`.

## Domínio consultado

- `docs/ai/PROJECT_CONTEXT.md`
- `docs/ai/ARCHITECTURE.md`
- `docs/ai/BUSINESS_RULES.md` (EQ-001, EQ-002, EQ-003, EQ-004)
- `docs/ai/DOMAIN_GLOSSARY.md` (Equipe, Paróquia)
- `docs/ai/GLOSSARY/COMUNIDADE.md`
- `docs/ai/DOMAIN_MODEL.md` (Equipe)
- `docs/ai/PERMISSIONS.md` (Equipe)
- `docs/ai/DECISIONS.md` (D-008, D-009, D-012)
- `docs/ai/DATA_INTEGRITY.md`
- `docs/ai/WORKFLOW.md`
- `openspec/specs/equipe/spec.md`
- `openspec/specs/testes-e2e/spec.md`

## Impact

- `src/equipe/equipe.controller.ts` — `GET /equipe` passa a receber o DTO de query.
- `src/equipe/dto/` — novo DTO de filtros da listagem com validação de inteiro positivo.
- `src/equipe/equipe.service.ts` — `findAll` recebe os filtros opcionais e repassa ao repositório.
- `src/equipe/equipe.repository.ts` — `findManyParaListagem` monta o `where` com `equipeParoquias.some.paroquiaId` e `tipoEquipeId`.
- `src/equipe/equipe.service.spec.ts`, `src/equipe/equipe.repository.spec.ts`, `src/equipe/equipe.controller.spec.ts` e `test/equipe.e2e-spec.ts` — cobertura dos filtros, combinação e validação.
- Sem migration: os filtros usam colunas e índices existentes (`equipe.tipoEquipeId`, `equipeParoquia.paroquiaId`).