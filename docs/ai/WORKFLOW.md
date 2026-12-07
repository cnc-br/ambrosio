# WORKFLOW

Como a IA deve trabalhar antes, durante e depois de implementar neste repositório.

> Regras de processo vivem no [`AGENTS.md`](../../AGENTS.md). Este documento detalha o **fluxo de trabalho** e a ordem de leitura/execução.
> Skills OpenSpec: `openspec-propose`, `openspec-apply-change`, `openspec-archive-change`, `openspec-sync-specs`.

---

## 0. Antes de qualquer coisa

1. Leia [`docs/ai/`](.) conforme o tema (`AGENTS.md` §0): contexto, arquitetura, regras, glossário, permissões, decisões, integridade.
2. Leia a spec OpenSpec da área em `openspec/specs/<capacidade>/spec.md`.
3. Leia [`CLAUDE.md`](../../CLAUDE.md) para arquitetura e padrão de testes.
4. Se `docs/ai/` tiver `[Pendente de explicação do usuario humano]` ou `⚠️ Confirmar` que bloqueie a decisão, **pergunte antes de codar**.

**Hierarquia em caso de conflito** (a de cima vence, mas o conflito deve ser sinalizado):

1. `docs/ai/` — domínio (o que o sistema significa)
2. `openspec/specs/` — comportamento acordado (o que o sistema faz)
3. `prisma/schema.prisma` + `src/` — implementação atual
4. `AGENTS.md` / `CLAUDE.md` — processo e arquitetura

Nunca resolva conflito silenciosamente: exponha o conflito e pergunte.

---

## 1. Ciclo de uma mudança

```
entender → propor → revisar/aprovar → implementar → validar → sincronizar → arquivar
```

| Etapa | Ferramenta / artefato |
|---|---|
| propor | skill `openspec-propose` → `proposal.md`, `specs/`, `design.md`, `tasks.md` |
| revisar/aprovar | humano |
| implementar | skill `openspec-apply-change` |
| validar | testes + `npx openspec validate` |
| sincronizar | skill `openspec-sync-specs` |
| arquivar | skill `openspec-archive-change` |

### 1.1 Propor
- Use a skill `openspec-propose` (ou o comando de proposta do agente).
- Gere **apenas** artefatos de planejamento: `proposal.md`, `specs/`, `design.md`, `tasks.md`.
- **NÃO** edite código de produção nesta etapa (`AGENTS.md` §2.3).
- Inclua a seção **"Domínio consultado"** listando os arquivos de `docs/ai/` lidos (regra em `openspec/config.yaml`).
- Toda task que toca regra de negócio cita o ID correspondente (`PE-001`, `CO-001`, `EQ-001`, `DI-00x`).

### 1.2 Aprovar
- A implementação só começa após aprovação humana da proposta.

### 1.3 Implementar
- Use a skill `openspec-apply-change`.
- Siga TDD (§2) e o padrão de módulo (§3).
- Marque as tasks em `tasks.md` conforme conclui.

### 1.4 Validar
```bash
npx openspec validate            # valida changes e specs
npx openspec list                # lista changes ativos
npx openspec show <change>       # inspeciona um change
```

### 1.5 Sincronizar e arquivar
- Atualize as specs principais (`openspec-sync-specs`) quando o comportamento mudou.
- Arquive com `openspec-archive-change` (ou `npx openspec archive <change>`).
- Mudanças de documentação/infra podem usar `--skip-specs`.

---

## 2. TDD (obrigatório)

Ciclo **red → green → refactor**:

1. Escreva o teste que falha.
2. Implemente o mínimo para passar.
3. Refatore mantendo o teste verde.

### Testes unitários
- Arquivo ao lado do código: `*.spec.ts` (ex.: `src/comunidade/comunidade.service.spec.ts`).
- Rodar: `npm run test`.

### Testes e2e
- Em `test/*.e2e-spec.ts`, usando `setupTestModule()` e banco real.
- Título no formato `/<rota> (MÉTODO) - <status> | <descrição>` (pt-br).
- Cobertura mínima por controller: 401, 403, 404, 400, leitura 200, criação 201, atualização 200.
- Rodar: `npm run test:e2e` (faz seed antes).
- Fonte de verdade: [`openspec/specs/testes-e2e/spec.md`](../../openspec/specs/testes-e2e/spec.md).

### Qualidade
```bash
npm run lint
npm run format
npm run test:cov
```

---

## 3. Padrão de implementação

- **Novo módulo**: criar `controller`, `module`, `service` e `repository` ([`ARCHITECTURE.md`](ARCHITECTURE.md)). Módulos antigos sem repository são legado em refatoração.
- **Validação**: DTOs estritos com `class-validator`/`class-transformer`; payload inválido → 400.
- **Params numéricos**: `ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE })` no `@Param('id')`/`@Query` numérico, antes do service; id não numérico → 406 (nunca `NaN` no Prisma).
- **Autorização**: CASL + `@RequiredRoles` + escopo por paróquia/região (`openspec/specs/escopo-acesso-paroquia/spec.md`).
- **Auditoria**: gravar `cadastradoPorId`/`atualizadoPorId` via `@CurrentUser('id')`; nunca expor (`AGENTS.md` §2.4).
- **Banco**: migrations versionadas; `onDelete` explícito; invariantes em [`DATA_INTEGRITY.md`](DATA_INTEGRITY.md).
- **Idempotência/atomicidade**: operações multi-tabela em `$transaction` ou com compensação testada.

---

## 4. Git, PR e release

- **Branch**: a partir de `main`, nome curto em kebab-case (ex.: `catequista`, `sem-cpf`, `parte-etapa`).
- **Commits**: conventional commits — `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`.
- **PR para `main`**: o CI (`.github/workflows/tests.yml`) roda `npm run test` + `npm run test:e2e` em PostgreSQL 17. PR só entra com CI verde; o merge é feito na `main` (sem squash).
- **Merge na `main`**: o workflow `release.yml` incrementa a versão **minor**, cria tag/release e faz deploy. Não versione manualmente.
- **Nunca commitar**: `.env`, segredos, `logs/`, artefatos gerados.

---

## 5. Definition of Done

- [ ] Spec OpenSpec atualizada (ou change arquivado).
- [ ] Teste unitário cobrindo a regra nova.
- [ ] Caso e2e cobrindo o contrato HTTP (incluindo 401/403/404/400 quando aplicável).
- [ ] `npm run lint` e `npm run test` verdes.
- [ ] `npm run test:e2e` verde.
- [ ] Auditoria gravada e não exposta.
- [ ] Migration versionada (se houve mudança de schema).
- [ ] `docs/ai/` atualizado se a regra de domínio/integridade mudou.
- [ ] Sem conflito silencioso com `docs/ai/` ou specs.

---

## 6. Comandos úteis

| Objetivo | Comando |
|---|---|
| Subir API em watch | `npm run start:dev` |
| Testes unitários | `npm run test` |
| Testes e2e (com seed) | `npm run test:e2e` |
| Cobertura | `npm run test:cov` |
| Lint / format | `npm run lint` / `npm run format` |
| Gerar Prisma Client | `npm run generate` |
| Migration (dev) | `npx prisma migrate dev` |
| Seed (destrutivo, local) | `npm run seed` |
| Validar OpenSpec | `npx openspec validate` |
| Listar changes | `npx openspec list` |
