# Proposal

## Why

`GET /carismas/equipe` (`CarismaService.findAllPessoaComCarismaParaEquipe`) retorna **todas** as pessoas com carisma de equipe (catequista, família em missão, família itinerante, pós crisma) sem respeitar o escopo do usuário: um `SECRETARIA_CNC` enxerga catequistas de outras regiões/setores que ele não conhece e não deveria adicionar à equipe. Além disso, `POST /equipe` e `PATCH /equipe` aceitam na gravação pessoas de qualquer região (bastaria informar o id), e `DELETE /equipe` é apenas um stub reservado ao `ADMIN`.

## What Changes

- **Listagem com escopo** — `GET /carismas/equipe` passa a filtrar as pessoas conforme o escopo do perfil:
  - `SECRETARIA_PAROQUIA`: pessoas com vínculo ativo em comunidade de uma das suas paróquias (`usuarioParoquia`), ou sem vínculo ativo. Continua com acesso à listagem (a secretaria local informa quem é a equipe que catequisa a comunidade).
  - `SECRETARIA_CNC`: pessoas com vínculo ativo em comunidade de paróquia cujo setor pertence a uma das regiões vinculadas (`usuarioRegiao`), ou sem vínculo ativo. Sem catequistas de outras regiões/setores.
  - `ADMIN`: irrestrito.
- **Escopo na gravação** — `POST /equipe` e `PATCH /equipe` passam a validar, **antes** de gravar qualquer vínculo, que todas as pessoas do payload estão dentro do escopo de atualização do usuário (região para `SECRETARIA_CNC`, paróquia para `SECRETARIA_PAROQUIA`); pessoa fora do escopo recebe 403 e pessoa inexistente recebe 404. `ADMIN` permanece irrestrito.
- **Gestão restrita e completa** — criar, editar e excluir equipes fica restrito a `SECRETARIA_CNC` e `ADMIN`; `DELETE /equipe` é implementado (remove a equipe e seus vínculos em `equipePessoa`) e `delete equipe` é concedido ao `SECRETARIA_CNC` no CASL.
- **Documentação de domínio** — `docs/ai/BUSINESS_RULES.md`, `docs/ai/PERMISSIONS.md` e `docs/ai/DECISIONS.md` passam a registrar essas regras.
- Nenhum schema de banco muda.

## Capabilities

### New Capabilities

- `equipe`: regras de gestão de equipe — quem pode criar, editar e excluir, escopo das pessoas que podem compor a equipe e comportamento do `DELETE /equipe`.

### Modified Capabilities

- `carisma`: o requisito de escopo passa a cobrir também a listagem de pessoas com carisma para equipe (`GET /carismas/equipe`), hoje sem filtro de escopo.

## Domínio consultado

- `docs/ai/PROJECT_CONTEXT.md`
- `docs/ai/ARCHITECTURE.md`
- `docs/ai/BUSINESS_RULES.md`
- `docs/ai/DOMAIN_GLOSSARY.md`
- `docs/ai/DOMAIN_MODEL.md`
- `docs/ai/PERMISSIONS.md`
- `docs/ai/DECISIONS.md`
- `docs/ai/DATA_INTEGRITY.md`
- `docs/ai/WORKFLOW.md`
- `openspec/specs/carisma/spec.md`
- `openspec/specs/escopo-acesso-paroquia/spec.md`

## Impact

- `src/carisma/carisma.service.ts` — filtro de escopo em `findAllPessoaComCarismaParaEquipe`.
- `src/carisma/carisma.controller.ts` — documentação Swagger do `GET /carismas/equipe`.
- `src/equipe/equipe.service.ts` — validação de escopo das pessoas no `create`/`update` (via `PessoaService.validarPessoaDentroDoEscopoDeAtualizacao`) e implementação do `remove`.
- `src/casl/casl-ability/casl-ability.service.ts` — concessão de `delete equipe` ao `SECRETARIA_CNC`.
- Testes unitários (`carisma.service.spec.ts`, `equipe.service.spec.ts`, `casl-ability.service.spec.ts`) e testes e2e do contrato HTTP.
- `docs/ai/BUSINESS_RULES.md`, `docs/ai/PERMISSIONS.md`, `docs/ai/DECISIONS.md`.