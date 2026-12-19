# Tasks

## 1. Filtros no repositório (TDD)

- [x] 1.1 Em `src/equipe/equipe.repository.spec.ts`, escrever testes para `findManyParaListagem` cobrindo: sem filtros (mantém `include` e sem `where`), `paroquiaId` (where com `equipeParoquias.some.paroquiaId`), `tipoEquipeId` e ambos combinados (EQ-004). Rodar `npm run test -- src/equipe/equipe.repository.spec.ts` e confirmar que os novos testes falham.
- [x] 1.2 Implementar o `where` tipado em `EquipeRepository.findManyParaListagem(filtros?)` conforme `design.md` (decisão 3), preservando `EQUIPE_DETALHE_INCLUDE`; rodar `npm run test -- src/equipe/equipe.repository.spec.ts` e confirmar que todos os testes passam (EQ-004).

## 2. Conversão dos filtros no service (TDD)

- [x] 2.1 Em `src/equipe/equipe.service.spec.ts`, escrever testes para `findAll` cobrindo: repasse dos filtros convertidos para número, ausência de filtros e continuidade do `validateReadAbility` (EQ-004). Rodar `npm run test -- src/equipe/equipe.service.spec.ts` e confirmar que os novos testes falham.
- [x] 2.2 Alterar `EquipeService.findAll(query: FindAllEquipesQueryDto = {})` para converter `paroquiaId`/`tipoEquipeId` com `+` e repassar ao repositório (decisão 2); rodar `npm run test -- src/equipe/equipe.service.spec.ts` e confirmar que todos os testes passam (EQ-004).

## 3. Contrato HTTP da listagem (TDD)

- [x] 3.1 Em `test/equipe.e2e-spec.ts`, escrever os cenários de `GET /equipe`: filtro por `paroquiaId`, filtro por `tipoEquipeId`, filtros combinados, sem filtros, filtro válido sem correspondência retornando `[]`, filtro inválido (`0`, negativo, não numérico) retornando 400 e `SECRETARIA_PAROQUIA` mantendo leitura permitida. Rodar `npm run test:e2e -- test/equipe.e2e-spec.ts` e confirmar que os cenários novos falham (EQ-004).
- [x] 3.2 Criar `src/equipe/dto/find-all-equipes-query.dto.ts` com `paroquiaId` e `tipoEquipeId` opcionais, inteiros positivos, validados com `class-validator` (decisão 1); rodar o teste de DTO/tipos (`npm run test -- src/equipe`) e confirmar que compila.
- [x] 3.3 No `EquipeController`, fazer `GET /equipe` receber `@Query() query: FindAllEquipesQueryDto` e repassar a `findAll`; rodar `npm run test:e2e -- test/equipe.e2e-spec.ts` e confirmar que os cenários de filtro, combinação, lista vazia, 400 e permissão passam (EQ-004).

## 4. Documentação do domínio

- [x] 4.1 Atualizar `docs/ai/BUSINESS_RULES.md` (EQ-004) e `docs/ai/DOMAIN_MODEL.md` (entidade Equipe) registrando que `GET /equipe` aceita `paroquiaId` e `tipoEquipeId` opcionais, com E lógico e sem alteração de escopo; revisar o diff e confirmar que o vocabulário do glossário foi mantido (EQ-004).

## 5. Verificação de integração

- [x] 5.1 Rodar `npm run test` e confirmar que toda a suíte unitária passa.
- [x] 5.2 Rodar `npm run test:e2e` e confirmar que toda a suíte e2e passa.
- [x] 5.3 Rodar `openspec validate filtrar-equipes-por-paroquia-e-tipo --strict` e confirmar que a proposta está válida.

## Workflow follow-up

- Revisar e aprovar a proposta antes de iniciar a implementação.
- Fazer o sync das specs (`openspec-sync-specs`) e arquivar o change após a implementação validada.