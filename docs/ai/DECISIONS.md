# DECISIONS

Decisões de negócio e técnicas já tomadas. Cada decisão registra contexto e status; mudanças de rumo atualizam a entrada em vez de apagar o histórico.

## Estado Civil

Não existe módulo, tabela ou endpoints dedicados (`GET /estado-civil` removidos — breaking change para o dropdown).
O estado civil é representado exclusivamente pelo enum `EstadoCivilEnum` da lib `neocatecumenal` (valores: `SOLTEIRO`, `CASADO`, `VIUVO`);
códigos externos `D` e `N` da API sao-pedro serializam como `undefined`.

## D-001 — Exclusão de paróquia bloqueada quando há comunidades

**Decisão:** `DELETE /paroquia/:id` deve falhar com `409 Conflict` se a paróquia tiver ao menos uma comunidade. A exclusão em cascata foi descartada.
**Motivo:** a cascata apagava comunidades, históricos, vínculos e etapas de forma irreversível.
**Implementação:** change `bloquear-exclusao-paroquia-com-comunidade` (FK `onDelete: Restrict` + validação no service).
**Reversão:** esta decisão reverte a migration `20261022221847_delete_paroquia_cascade_comunidades`.
**Status:** implementada; arquivamento do change pendente.

## D-002 — `cidade.nome` permanece único global (por enquanto)

**Decisão:** manter a unique global em `cidade.nome`.
**Motivo:** nem todas as cidades possuem o Caminho Neocatecumenal; homônimos entre estados ainda não são uma necessidade.
**Reavaliar:** quando o cadastro passar a cobrir cidades homônimas; a chave natural passaria a `(nome, estadoId)`.
**Status:** vigente.

## D-003 — `quantidadeMembros` é declarado, não derivado

**Decisão:** `comunidade.quantidadeMembros` continua informado no payload; não é calculado a partir de `comunidadePessoa`.
**Motivo:** nem todos os membros da comunidade são cadastrados no sistema — apenas os que têm função na comunidade.
**Status:** vigente.

## D-004 — `etapaAtualId` é a última etapa cadastrada

**Decisão:** `comunidade.etapaAtualId` deve apontar para a etapa mais recente registrada em `comunidadeEtapa`.
**Status:** vigente (validar/derivar na aplicação).

## D-005 — Avisos vencidos são removidos por job

**Decisão:** o job `aviso-expiration` (`src/maintenance/jobs/aviso-expiration.job.ts`, cron horário) remove avisos com `dataFim` no passado. As listagens também devem considerar a validade.
**Status:** vigente.

## D-006 — Fluxo de PR e merge

**Decisão:** trabalho em branch a partir de `main`, PR obrigatório com CI verde e merge na `main`; o merge dispara release minor + deploy.
**Status:** vigente (ver `docs/ai/WORKFLOW.md`).

## D-007 — Bispos e presbíteros em tabelas próprias, projetados a partir de pessoa

**Decisão:** manter `bispo` e `presbitero` em tabelas próprias e criar automaticamente o registro correspondente no `POST /pessoa` quando a situação religiosa for `Bispo`/`Papa`/`Cardeal` (→ `bispo`) ou `Presbítero`/`Diácono` (→ `presbitero`). `Arcebispo` e demais situações não geram projeção.
**Motivo:** os dados eclesiásticos específicos não pertencem ao cadastro de pessoa, e a projeção evita que o operador tenha de criar o registro manualmente em dois lugares.
**Escopo:** a projeção ocorre apenas no `POST /pessoa`; copia `nome` e `pessoaId`, grava a autoria e deixa `dioceseId`/`paroquiaId` nulos. `PATCH /pessoa` não sincroniza. Falhas compensam pessoa e projeção conforme DI-012.
**Status:** implementada. `D-F02` continua registrada como futura até o change `remover-pessoa-visitante`.

## Decisões futuras (ainda sem change)

- **D-F01 — Unir e renumerar comunidades (CO-001).** A regra existe em `BUSINESS_RULES.md`, mas não há implementação. Criar change próprio quando priorizado.
- **D-F02 — Pessoas visitantes em tabelas próprias.** `pessoaVisitante` será substituída por tabelas `bispo` e `presbitero` (padre), com dados específicos de cada uma; `dioceseId`/`paroquiaId` saem e o vínculo passa a ser com uma das novas tabelas, exigindo exatamente uma. Requer design das tabelas antes da proposta.
- **D-F03 — CPF já existente no São Pedro.** Ao informar um CPF que só existe no São Pedro, os dados devem ser retornados preenchidos (sincronização). Melhoria futura; criar change quando priorizado.
