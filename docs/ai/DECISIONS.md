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
**Status:** implementada; conclui a decisão futura D-F02 (pessoas visitantes substituídas pelas tabelas de bispo/presbítero).

## D-008 — Equipes restritas a SECRETARIA_CNC/ADMIN com escopo territorial na formação

**Decisão:** criar, editar e excluir equipes fica restrito a `SECRETARIA_CNC` e `ADMIN`. A listagem `GET /carismas/equipe` (pessoas com carisma de equipe) respeita o escopo territorial do perfil — paróquias para `SECRETARIA_PAROQUIA`, regiões para `SECRETARIA_CNC`, irrestrito para `ADMIN` — e `POST`/`PATCH /equipe` validam o escopo de todas as pessoas do payload antes de gravar vínculos.
**Motivo:** o `SECRETARIA_CNC` não conhece catequistas de outras regiões/setores; listar pessoas fora da região e permitir adicioná-las por ID gerava equipes incorretas.
**Implementação:** change `escopo-regional-equipe-catequista` — filtro `pessoaNoEscopoDeParoquia` na listagem, pré-validação com `validarPessoaDentroDoEscopoDeAtualizacao` na gravação, `delete equipe` concedido ao `SECRETARIA_CNC` no CASL e `DELETE /equipe` implementado.
**Status:** implementada; arquivamento do change pendente.

## Decisões futuras (ainda sem change)

- **D-F01 — Unir e renumerar comunidades (CO-001).** A regra existe em `BUSINESS_RULES.md`, mas não há implementação. Criar change próprio quando priorizado.
- **D-F03 — CPF já existente no São Pedro.** Ao informar um CPF que só existe no São Pedro, os dados devem ser retornados preenchidos (sincronização). Melhoria futura; criar change quando priorizado.
