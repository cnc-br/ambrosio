# Tasks

## 1. Listagem com escopo — EQ-002 (GET /carismas/equipe)

- [x] 1.1 Adicionar teste unitário em `src/carisma/carisma.service.spec.ts` para `findAllPessoaComCarismaParaEquipe` com usuário de secretaria: o `where` de `prisma.pessoaCarisma.findMany` deve incluir `pessoa: { is: <escopo> }` (via `pessoaNoEscopoDeParoquia` + `accessibleBy(ability, 'read').paroquia`); com `ADMIN` (`manage all`) o filtro deve ser `{}`. Verificar com `npm run test carisma`.
- [x] 1.2 Implementar em `findAllPessoaComCarismaParaEquipe` o filtro de escopo de pessoa (mesmo padrão do `CasalService.findAllBySexoEstadoCivilCasado`), cobrindo `SECRETARIA_CNC` (regiões), `SECRETARIA_PAROQUIA` (paróquias) e `ADMIN` (irrestrito). Verificar que o teste 1.1 fica verde.
- [x] 1.3 Atualizar o `@ApiOkResponse` de `GET /carismas/equipe` em `src/carisma/carisma.controller.ts` documentando o escopo por perfil. Verificar com `npm run lint`.

## 2. Escopo das pessoas na gravação de equipe — EQ-003

- [x] 2.1 Adicionar testes unitários em `src/equipe/equipe.service.spec.ts`: `POST`/`PATCH /equipe` validam todas as pessoas do payload com `PessoaService.validarPessoaDentroDoEscopoDeAtualizacao` **antes** de criar/atualizar e de gravar vínculos — pessoa inexistente → 404, pessoa fora do escopo → 403 sem vínculos gravados, `ADMIN` irrestrito. Verificar com `npm run test equipe`.
- [x] 2.2 Implementar a pré-validação de todas as pessoas em `EquipeService.create` e `EquipeService.update` (chamada antes do `equipe.create`/`equipe.update` e do `syncEquipePessoas`). Verificar que o teste 2.1 fica verde.

## 3. DELETE /equipe e gestão restrita — EQ-001

- [x] 3.1 Adicionar em `src/casl/casl-ability/casl-ability.service.ts` a regra `delete` de `equipe` para `SECRETARIA_CNC` e atualizar `src/casl/casl-ability/casl-ability.service.spec.ts` (`SECRETARIA_CNC` pode deletar equipe; `SECRETARIA_PAROQUIA` não). Verificar com `npm run test casl-ability`.
- [x] 3.2 Implementar `EquipeService.remove(id)` (com `validateDeleteAbility('equipe')`, remoção dos vínculos em `equipePessoa` e exclusão da equipe — padrão de `CarismaService.remove`) + testes unitários (equipe existente remove vínculos; equipe inexistente → 404). Verificar com `npm run test equipe`.
- [x] 3.3 Escrever caso e2e em `test/` cobrindo o contrato HTTP: `POST/PATCH/DELETE /equipe` → 403 para `SECRETARIA_PAROQUIA`, `DELETE` 200 para `SECRETARIA_CNC`/`ADMIN`, 404 para equipe inexistente, e `GET /carismas/equipe` respeitando o escopo. Verificar com `npm run test:e2e`.

## 4. Documentação de domínio — docs/ai

- [x] 4.1 Atualizar `docs/ai/BUSINESS_RULES.md`: registrar EQ-002 (listagem de pessoas para equipe com escopo do perfil) e EQ-003 (escopo das pessoas na gravação + gestão restrita a `SECRETARIA_CNC`/`ADMIN`). Verificar que as regras refletem os specs da change.
- [x] 4.2 Atualizar `docs/ai/PERMISSIONS.md`: seção de Equipe — criar/editar/excluir restrito a `SECRETARIA_CNC` e `ADMIN`; `GET /carismas/equipe` acessível a secretarias com escopo (paróquia para `SECRETARIA_PAROQUIA`, região para `SECRETARIA_CNC`) e irrestrito para `ADMIN`. Verificar consistência com `BUSINESS_RULES.md`.
- [x] 4.3 Registrar decisão em `docs/ai/DECISIONS.md` (nova entrada D-008) sobre o escopo territorial na formação/exclusão de equipes e a gestão restrita. Verificar que a entrada descreve contexto, decisão, implementação e status.

## 5. Integração

- [x] 5.1 Rodar `npm run lint`, `npm run test`, `npm run test:e2e` e `npx openspec validate` e confirmar tudo verde.

## Workflow follow-up

- Após aprovação humana da proposta, aplicar o change (skill `openspec-apply-change`).
- Sincronizar specs (`openspec-sync-specs`) e arquivar (`openspec-archive-change`).