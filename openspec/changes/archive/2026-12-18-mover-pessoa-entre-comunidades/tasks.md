# Tasks

## 1. Documentação de domínio (regras e invariantes)

- [x] 1.1 Adicionar em `docs/ai/BUSINESS_RULES.md` a regra `CO-002 - Movimentação de pessoa entre comunidades` (rota, `motivo` `TRANSFERENCIA` preserva histórico / `CORRECAO_CADASTRO` remove o vínculo errado, destino reativável, destino pode ser outra paróquia) e a regra `PE-003 - Cônjuge é movido junto` (cônjuge vinculado acompanha a pessoa nos dois motivos; cônjuge sem vínculo ativo não é adicionado); verificar coerência com `CO-001` e `PE-001`.
- [x] 1.2 Atualizar `docs/ai/DOMAIN_MODEL.md` (seção Movimentação) e `docs/ai/GLOSSARY/COMUNIDADE.md` com a movimentação, o `motivo` e a regra de casal junto.
- [x] 1.3 Atualizar `docs/ai/DATA_INTEGRITY.md` com a invariante da movimentação (`TRANSFERENCIA` encerra com `dataSaida`; `CORRECAO_CADASTRO` remove; `upsert` no destino; operação atômica) e a entrada em §6; referenciar DI-001 e DI-002.
- [x] 1.4 Atualizar `docs/ai/PERMISSIONS.md` com o escopo da movimentação (comunidade de destino, pessoa e cônjuge dentro do escopo de atualização; `ADMIN` irrestrito; 404/403; motivo inválido → 400) e `docs/ai/DECISIONS.md` com a decisão da movimentação (histórico na transferência + `CORRECAO_CADASTRO` sem histórico; alternativas `observacao` e coluna `motivo` descartadas); revisar as seções e conferir coerência com `openspec/specs/comunidade/spec.md` e `openspec/specs/escopo-acesso-paroquia/spec.md`.

## 2. Testes e2e da movimentação (TDD - red)

- [x] 2.1 Criar `test/comunidade/comunidade-movimentacao.e2e-spec.ts` (padrão `testes-e2e`, título `/<rota> (MÉTODO) - <status> | <descrição>`, `setupTestModule()` e login `admin@admin.com`) com os casos que devem falhar antes da implementação: 200 `TRANSFERENCIA` (origem encerrada com `dataSaida`, destino ativo) e 200 `CORRECAO_CADASTRO` (origem removida, destino ativo) (CO-002); rodar `npm run test:e2e -- comunidade-movimentacao` e confirmar que falham (red).
- [x] 2.2 Cobrir no e2e a regra de casal nos dois motivos (cônjuge vinculado é movido junto; cônjuge sem vínculo ativo não é adicionado) (PE-003); confirmar que falham antes da implementação.
- [x] 2.3 Cobrir no e2e os erros e bordas: 400 `motivo` inválido (nenhum vínculo alterado); 406 com `idDestino`/`pessoaId` não numérico; 404 comunidade de destino inexistente e pessoa inexistente; 403 destino fora do escopo, pessoa fora do escopo, cônjuge fora do escopo e perfil sem permissão de atualização de comunidade (CO-002, DI-001, DI-002); confirmar que falham antes da implementação.
- [x] 2.4 Cobrir a reativação de vínculo encerrado no destino, a idempotência (pessoa sem vínculo ativo; pessoa já vinculada apenas ao destino) e o `motivo` ausente assumindo `TRANSFERENCIA` (DI-001); confirmar o comportamento esperado na spec.

## 3. DTO e service de movimentação (TDD - green)

- [x] 3.1 Criar `src/comunidade/dto/mover-pessoa.dto.ts` com `motivo` opcional `@IsEnum` restrito a `TRANSFERENCIA`/`CORRECAO_CADASTRO` e teste unitário do DTO (ausente ok, valor válido ok, inválido → 400); verificar que o teste falha antes e passa depois (CO-002).
- [x] 3.2 Escrever unitários em `src/comunidade/comunidade.service.spec.ts` para o novo método de movimentação: validações de escopo na ordem (comunidade destino → pessoa → cônjuge) distinguindo 404/403, resolução do cônjuge em `pessoaCasal` (marido ou mulher) e montagem da lista de pessoas a mover (CO-002, PE-003); confirmar falha (red).
- [x] 3.3 Implementar `moverPessoa(idDestino, pessoaId, motivo, userId)` em `src/comunidade/comunidade.service.ts`, reutilizando `validarComunidadeDentroDoEscopoDeAtualizacao` e `validarPessoaDentroDoEscopoDeAtualizacao`; confirmar unitários de 3.2 verdes.
- [x] 3.4 Implementar a escrita atômica com `this.prisma.$transaction`: para cada pessoa a mover, tratar os vínculos ativos fora do destino conforme o `motivo` (`TRANSFERENCIA` → `updateMany` gravando `dataSaida` e `atualizadoPorId`; `CORRECAO_CADASTRO` → `deleteMany`) e `upsert` do vínculo no destino (reativando `dataSaida`), com autoria do usuário autenticado (AGENTS.md §2.4, DATA_INTEGRITY.md §6); escrever unitário de falha parcial comprovando que nenhum vínculo é alterado e `$transaction` é usado.
- [x] 3.5 Retornar a comunidade de destino serializada (`findOne`) e cobrir o retorno em unitário; garantir que a resposta não expõe `cadastradoPorId`/`atualizadoPorId`.

## 4. Controller e contrato HTTP

- [x] 4.1 Adicionar `PATCH /comunidade/:idDestino/pessoa/:pessoaId` em `src/comunidade/comunidade.controller.ts` com `AuthGuard`/`RoleGuard`, `@CurrentUser('id')`, `@Body() MoverPessoaDto`, `ParseIntPipe` com `errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE` nos dois params (406) e anotações Swagger (`ApiOkResponse`, `ApiBadRequestResponse`, `ApiForbiddenResponse`, `ApiNotFoundResponse`, `ApiNotAcceptableResponse`).
- [x] 4.2 Estender `src/comunidade/comunidade.controller.spec.ts` verificando a rota, os pipes, o DTO e a delegação ao service; rodar `npm run test -- comunidade.controller` e confirmar verde.

## 5. Verificação final

- [x] 5.1 Rodar `npm run lint`, `npm run test` e `npm run test:e2e` e confirmar todos verdes (CO-002, PE-003).
- [x] 5.2 Rodar `npx openspec validate mover-pessoa-entre-comunidades --strict` e corrigir o que falhar (CO-002, PE-003).
- [x] 5.3 Conferir que `docs/ai/` está coerente com o comportamento implementado (regras CO-002/PE-003, DI e decisão registrada) e sem conflito silencioso com as specs.

## Workflow follow-up

- Revisar e aprovar a proposta antes de iniciar a implementação.
- Sincronizar as specs principais (`openspec-sync-specs`) e arquivar o change (`openspec-archive-change`) após o merge.
