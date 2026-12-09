# Tasks

## 1. Remoção do código e da listagem

- [x] 1.1 Remover `src/pessoa/visitante/` e `src/pessoa/repositories/pessoa-visitante.repository.ts` com seus testes; remover os providers/controllers do `PessoaModule`; ajustar os testing modules de `equipe`, `carisma` e `users`; verificar com `npm run build` e busca global por `PessoaVisitante`
- [x] 1.2 Remover a fonte de visitantes de `PessoaService.findAll`, mantendo `pessoa`, bispos (`pessoaId: null`) e presbíteros (`pessoaId: null`); verificar com testes unitários de lista sem `PESSOA_VISITANTE` (PE-002)
- [x] 1.3 Remover `pessoaVisitante` do `PermissionResource`, dos imports e das regras CASL, mantendo `bispo`/`presbitero`; verificar com testes do `CaslAbilityService` (PE-002)
- [x] 1.4 Remover `pessoavisitante` do `MODEL_NAME_MAP`, mantendo `bispo`/`presbitero`; verificar com teste do `PrismaExceptionsFilter` (PE-002)

## 2. Schema e migration

- [x] 2.1 Remover `model pessoaVisitante`, `enum tipoPessoaVisitante` e as back-relations em `diocese`, `paroquia` e `user` do schema; verificar com `npx prisma validate` e `npx prisma format` (D-F02, DI-006)
- [x] 2.2 Criar a migration `drop_pessoa_visitante` com `npx prisma migrate dev --name drop_pessoa_visitante`; verificar com `npx prisma migrate status` que tabela e enum não existem mais (D-F02, DI-006)
- [x] 2.3 Regenerar o client Prisma e confirmar que não expõe mais `pessoaVisitante`/`tipoPessoaVisitante`; verificar com `npm run build`

## 3. Testes

- [x] 3.1 Remover `test/pessoa/pessoa-visitante.e2e-spec.ts` e ajustar `test/pessoa/pessoa-listagem.e2e-spec.ts` para as origens `PESSOA`/`BISPO`/`PRESBITERO`; verificar com `npm run test:e2e` (PE-002)
- [x] 3.2 Adicionar caso e2e confirmando que `GET /pessoa-visitante/1` retorna 404 após a remoção; verificar com `npm run test:e2e`
- [x] 3.3 Ajustar/remover specs unitários que mockam `PessoaVisitanteRepository` ou o subject `pessoaVisitante`; verificar com `npm run test` (PE-002)

## 4. Documentação de domínio

- [x] 4.1 Atualizar `docs/ai/DECISIONS.md`: D-F02 implementada, referenciando D-007; remover/marcar a entrada de decisão futura (D-F02)
- [x] 4.2 Atualizar `docs/ai/DATA_INTEGRITY.md`: remover FKs de `pessoaVisitante` e DI-006; manter DI-012; verificar que não restou referência à tabela removida (DI-006, DI-012)
- [x] 4.3 Atualizar `docs/ai/BUSINESS_RULES.md` (PE-002) e `docs/ai/DOMAIN_MODEL.md`/`DOMAIN_GLOSSARY.md`/`PERMISSIONS.md` para o estado final, sem pessoa visitante (PE-002)

## 5. Verificação de integração

- [x] 5.1 Rodar `npm run lint`, `npm run test` e `npm run test:e2e`; verificar que lint, testes unitários e e2e passam sem regressões
- [x] 5.2 Rodar `openspec validate "remover-pessoa-visitante"` e `npm run build`; verificar que o change é válido e o build compila
- [x] 5.3 Buscar globalmente por `PessoaVisitante`, `pessoaVisitante`, `pessoa-visitante` e `PESSOA_VISITANTE`; verificar que só restam referências históricas em `openspec/changes/archive/` e na lib

## Workflow follow-up

- Arquivar o change após revisão e aprovação humana.
- Confirmar que a spec principal de `pessoa-visitante` foi removida ou ficou sem requisitos após o archive.
- Verificar a spec arquivada de `pessoa` sem `PESSOA_VISITANTE`.