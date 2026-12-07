# Tasks

## 1. Schema e migração

- [x] 1.1 Trocar `onDelete: Cascade` por `onDelete: Restrict` na relação `comunidade.paroquia` em `prisma/schema.prisma` e verificar com `grep -n "onDelete: Restrict" prisma/schema.prisma` que a relação aponta para `paroquia`
- [x] 1.2 Gerar a migração com `npx prisma migrate dev --name restringir_exclusao_paroquia_com_comunidade` e verificar no `migration.sql` gerado que a FK `comunidade_paroquiaId_fkey` foi recriada com `ON DELETE RESTRICT`; executar `npx prisma generate` e confirmar que o build (`npm run build`) compila

## 2. Service e testes unitários (DI-011)

- [x] 2.1 Escrever o teste unitário que falha em `src/paroquia/paroquia.service.spec.ts`: paróquia com comunidade → `ConflictException` e `paroquia.delete` não chamado; rodar `npm run test -- paroquia.service` e confirmar a falha
- [x] 2.2 Escrever o teste unitário que falha: paróquia sem comunidades → `paroquia.delete` e `endereco.delete` chamados dentro da transação; rodar e confirmar a falha
- [x] 2.3 Implementar em `ParoquiaService.remove` a contagem de comunidades (`comunidade.count({ where: { paroquiaId: id } })`) após as validações de permissão/escopo e lançar `ConflictException('Não é possível excluir a paróquia: existem comunidades vinculadas.')` quando houver ao menos uma; rodar os testes do grupo e confirmar verde
- [x] 2.4 Tratar a corrida entre contagem e exclusão: capturar `P2003` no `paroquia.delete` e relançar `ConflictException` com a mesma mensagem; cobrir com teste unitário e confirmar verde

## 3. Testes e2e

- [x] 3.1 Adicionar em `test/paroquia.e2e-spec.ts` o caso `DELETE /paroquia/:id` com comunidade vinculada → 409 com `error` `Conflict` e `statusCode` 409; verificar que `GET /paroquia/:id` e `GET /comunidade/:id` continuam 200
- [x] 3.2 Adicionar o caso `DELETE /paroquia/:id` sem comunidades → 200 e `GET /endereco/:id` do endereço da paróquia → 404
- [x] 3.3 Manter/validar os casos existentes de 401, 403 e 404 da rota e executar `npm run test:e2e`, confirmando a suíte verde

## 4. Documentação

- [x] 4.1 Atualizar `docs/ai/DATA_INTEGRITY.md` (DI-011) para o estado implementado (`onDelete: Restrict` + 409) e conferir que `docs/ai/DECISIONS.md` reflete a decisão; verificar os links relativos dos arquivos alterados

## Workflow follow-up

- Revisar a proposta e, após aprovação, implementar pelo fluxo de apply.
- Arquivar o change (`openspec-archive-change`) depois da implementação, promovendo a delta para `openspec/specs/paroquia/spec.md`.
- Confirmar que a spec principal não contém mais o requisito de cascata.
