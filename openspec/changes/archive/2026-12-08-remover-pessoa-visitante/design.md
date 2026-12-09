# Design

## Context

Ver `proposal.md` para a motivação. Estado atual relevante:

- `pessoaVisitante` tem model, enum, rotas em `src/pessoa/visitante/`, repository, DTOs, serializer, subject CASL, entrada no `MODEL_NAME_MAP` e suíte e2e.
- `PessoaService.findAll` mescla `pessoa` + `pessoaVisitante`; após o change 2, também mescla `bispo`/`presbitero`.
- `pessoaVisitante` tem FKs para `diocese`/`paroquia` e back-relations nesses models.
- O change 3 já criou a projeção automática e o change 2 já colocou o clero na listagem; a remoção pode ocorrer sem perda funcional.

## Goals / Non-Goals

**Goals:**

- Remover a rota, tabela, enum, subject CASL, constantes, testes e spec de `pessoaVisitante`.
- Deixar `GET /pessoa` apenas com `PESSOA`, `BISPO` e `PRESBITERO`.
- Atualizar a documentação de domínio para o estado final.

**Non-Goals:**

- Backfill dos dados antigos.
- Alterar as rotas de bispo/presbítero.
- Alterar a projeção automática.
- Restaurar registros removidos.

## Decisions

### 1. Remoção do schema

- Remover do `prisma/schema.prisma`: `model pessoaVisitante`, `enum tipoPessoaVisitante`, as back-relations em `diocese` (`pessoasVisitantes`), `paroquia` (`pessoasVisitantes`) e `user`, e os índices/FKs correspondentes.
- Migration `drop_pessoa_visitante`: `DROP TABLE "pessoaVisitante"; DROP TYPE "tipoPessoaVisitante";`.
- Sem backfill: decisão explícita do usuário. A migration é destrutiva; rollback só restaura o schema, não os dados.

### 2. Remoção do código

- Remover `src/pessoa/visitante/` (controller, service, DTOs, serializer e testes).
- Remover `src/pessoa/repositories/pessoa-visitante.repository.ts` e seu teste.
- Remover os providers/controllers do `PessoaModule`.
- Remover `pessoaVisitante` do `PermissionResource`, dos imports e de todas as regras CASL. Manter `bispo`/`presbitero`.
- Remover `pessoavisitante` do `MODEL_NAME_MAP`. Manter `bispo`/`presbitero`.
- Remover `test/pessoa/pessoa-visitante.e2e-spec.ts`.
- Ajustar os testing modules de `equipe`, `carisma` e `users` que injetam `PessoaVisitanteRepository`.

### 3. Listagem

- `PessoaService.findAll` deixa de buscar `pessoaVisitanteRepository.findManyAtivos` e de montar itens `PESSOA_VISITANTE`.
- Mantém as fontes `pessoa`, `bispo` (`pessoaId: null`) e `presbitero` (`pessoaId: null`), com `take = skip + limit` e o merge por `createdAt desc`.
- A ordenação e o desempate passam a considerar três origens.
- `test/pessoa/pessoa-listagem.e2e-spec.ts` remove fixtures/asserts de visitante e passa a cobrir apenas `PESSOA`/`BISPO`/`PRESBITERO`.

### 4. Documentação

- `DECISIONS.md`: D-F02 passa a “implementada” e referencia D-007; remover a entrada de “decisões futuras” ou marcá-la como concluída.
- `DATA_INTEGRITY.md`: remover as FKs de `pessoaVisitante` da tabela de integridade e remover DI-006; manter DI-012.
- `BUSINESS_RULES.md`: PE-002 sem `PESSOA_VISITANTE`.
- `DOMAIN_MODEL.md`/`DOMAIN_GLOSSARY.md`: remover referências à pessoa visitante, se existirem.
- `PERMISSIONS.md`: remover menção a pessoa visitante, se existir.

### 5. Testes

- Unitários: remover specs de visitante; ajustar `PessoaService` (sem fonte de visitante), CASL (sem subject) e `PrismaExceptionsFilter` (sem `pessoavisitante`).
- E2E: remover a suíte de `/pessoa-visitante`; ajustar a listagem; garantir 404/405 para a rota removida? A rota deixa de existir no Nest, então a resposta padrão é 404. Adicionar um caso e2e simples confirmando que `GET /pessoa-visitante/1` retorna 404.

## Risks / Trade-offs

- **Breaking change** → clientes de `/pessoa-visitante` e `origem: PESSOA_VISITANTE` quebram. Documentar no release e migrar para `/bispo`/`/presbitero`.
- **Perda de dados** → sem backfill; a migration é destrutiva. Garantir backup se os dados forem necessários.
- **Ordem de deploy** → a remoção deve ocorrer depois dos changes 1–3 aplicados; caso contrário, `GET /pessoa` perde a cobertura de clero.
- **Referências esquecidas** → buscar globalmente por `PessoaVisitante`, `pessoaVisitante`, `pessoa-visitante` e `PESSOA_VISITANTE` antes de fechar.
- **Rota removida** → `GET /pessoa-visitante/:id` passa a 404; não há alias de compatibilidade.

## Migration Plan

1. Confirmar que os changes 1–3 estão aplicados e verdes.
2. Remover o código e ajustar a listagem/CASL/constantes; rodar testes unitários.
3. Criar a migration `drop_pessoa_visitante` e regenerar o client; rodar `npx prisma migrate status`.
4. Remover/ajustar os e2e; rodar `npm run test:e2e`.
5. Atualizar `docs/ai/`.
6. Deploy: a migration dropa a tabela; se houver dados a preservar, exportar antes.
7. Rollback: reverter o código e criar migration de restauração do schema; dados só voltam de backup.

## Open Questions

Nenhuma.