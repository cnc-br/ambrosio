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

## D-009 — Equipe vinculada às paróquias que atende

**Decisão:** toda equipe de catequista deve informar as paróquias que atende em `POST`/`PATCH /equipe` (`paroquias`, ao menos uma). O vínculo fica na tabela `equipeParoquia`, com unique `(equipeId, paroquiaId)`, auditoria e `onDelete: Cascade` em equipe e paróquia. Cada paróquia precisa existir e pertencer a um setor de região vinculada ao usuário (`SECRETARIA_CNC`); editar/excluir exige que as paróquias atuais da equipe estejam nas regiões do usuário; `ADMIN` é irrestrito. No `PATCH`, o array substitui o conjunto e as respostas expõem `paroquias`.
**Motivo:** saber qual equipe catequiza cada paróquia e impedir que o `SECRETARIA_CNC` gerencie equipes fora das suas regiões, sem depender de validação apenas no frontend.
**Implementação:** change `vincular-paroquias-equipe` — model `equipeParoquia` + migration, DTO `paroquias` obrigatório, validação via `accessibleBy(ability, 'read').paroquia`, sincronização transacional por diferença no `PATCH`, `EquipeRepository` e `PAROQUIA_BASICA_SELECT` na resposta.
**Status:** implementada; change arquivado em `2026-12-10-vincular-paroquias-equipe`.

## D-010 — Etapas com escrita restrita a ADMIN e enum ParteEtapaEnum da lib neocatecumenal

**Decisão:** `POST /etapas` e `PATCH /etapas/:id` são exclusivos de `ADMIN`; `GET /etapas` e `GET /etapas/:id` seguem públicos. `parteEtapa` é obrigatório no cadastro e na edição e usa o enum `ParteEtapaEnum` exportado pela lib `neocatecumenal` (a partir da `2.6.23`), com os valores `PRE_CATECUMENATO`, `CATECUMENATO` e `ELEICAO`, alinhados ao enum Prisma `parteEtapaEnum`. `descricao` é obrigatória no cadastro e opcional na edição. Não há rota de exclusão de etapa.
**Motivo:** usar o contrato compartilhado entre API e frontend para o enum, evitar cadastro manual no banco e manter a escrita administrativa restrita ao `ADMIN`, como nos avisos.
**Implementação:** change `cadastro-edicao-etapas` — DTOs `CreateEtapaDto`/`UpdateEtapaDto`, `EtapasService.create/update` com autoria do usuário autenticado, controller com `AuthGuard`/`RoleGuard`/`@RequiredRoles(UserRoleEnum.ADMIN)` e dependência `neocatecumenal` atualizada para `^2.6.23`.
**Status:** implementada; change arquivado em `2026-12-16-cadastro-edicao-etapas`.

## D-011 — Movimentação de pessoa entre comunidades preserva histórico na transferência e trata cadastro errado

**Decisão:** `PATCH /comunidade/:idDestino/pessoa/:pessoaId` move a pessoa — e o cônjuge vinculado (`PE-003`) — para outra comunidade em uma única transação, com um `motivo` opcional:
- `TRANSFERENCIA` (padrão): encerra o vínculo ativo de origem com `dataSaida`, **preservando o histórico** da comunidade de origem.
- `CORRECAO_CADASTRO`: **remove** o vínculo de origem, sem histórico, para o caso de cadastro na comunidade errada (o vínculo nunca deveria ter existido).
O destino é criado/reativado por `upsert`. A comunidade de destino pode estar em outra paróquia, desde que esteja no escopo de atualização do usuário.
**Motivo:** catequistas precisam mover pessoas de comunidade (faltas constantes, casamento com alguém de outra comunidade, entre outros) sem duas chamadas, sem deixar a pessoa sem comunidade no intervalo e sem separar casais; e precisam corrigir um cadastro feito na comunidade errada sem que isso vire histórico.
**Alternativas descartadas:** (a) gravar `observacao` de texto livre no vínculo do cadastro errado — o vínculo continuaria existindo/ativo e poluindo relatórios e escopo, sem filtro confiável; (b) coluna enum `motivo` em `comunidadePessoa`, nunca apagando — preservaria a auditoria do erro, mas exigiria migration e ajuste de relatórios para um caso pontual.
**Implementação:** change `mover-pessoa-entre-comunidades` — nova rota no `ComunidadeController`, DTO `MoverPessoaDto` (`motivo`), `moverPessoa` no `ComunidadeService` com validações de escopo (destino, pessoa e cônjuge) e `$transaction`.
**Status:** proposta; implementação no change `mover-pessoa-entre-comunidades`.

## D-012 — Equipe com responsável, número na comunidade e descrição gerada

**Decisão:** toda equipe possui `responsavelId` (pessoa membro da equipe, com vínculo ativo em comunidade e no escopo de atualização do usuário), `numeroEquipeNaComunidade` (inteiro positivo, default 1, sem unicidade imposta) e `descricao` gerada pelo sistema no formato `"{paróquia} - Com. {numeroDaComunidade} - Equipe {numeroEquipeNaComunidade} - (Responsável: {nome do responsável})"`, com até 200 caracteres. A paróquia e a comunidade vêm do vínculo ativo do responsável, não das paróquias atendidas pela equipe. `POST`/`PATCH` exigem o responsável — inclusive para regularizar equipes legadas — e ignoram `descricao` enviada no payload.
**Motivo:** identificar a equipe dentro da comunidade e eliminar descrições livres inconsistentes, mantendo a possibilidade de a equipe evangelizar mais de uma paróquia.
**Alternativas descartadas:** tornar `responsavelId` obrigatório no banco (quebraria equipes existentes); truncar descrições acima de 200 caracteres (perda silenciosa de informação); impor unicidade de número por comunidade (regra não solicitada e sem coluna de comunidade na equipe).
**Implementação:** change `ajustar-dominio-equipe` — migration aditiva (`descricao` `VarChar(200)`, `numeroEquipeNaComunidade` default 1, `responsavelId` `SetNull`), helper de descrição, validações no `EquipeService`, DTOs sem `descricao` e respostas com os novos campos.
**Status:** implementada; change em `openspec/changes/ajustar-dominio-equipe` (arquivar após revisão).

## D-013 — Equipe que leva a comunidade separada do histórico de etapas

**Decisão:** registrar a equipe atual que leva a comunidade em `comunidade.equipeId` (inteiro opcional, FK para `equipe` com `onDelete: Restrict` e índice), exposta na API como `equipeQueLevaComunidade` (objeto `Equipe` serializado ou `null`). `comunidadeEtapa.equipeId` permanece opcional, mas passa a significar somente o histórico da equipe que conduziu aquela etapa, sem definir nem alterar `comunidade.equipeId`. `DELETE /equipe/:id` responde `409 Conflict` quando a equipe é a equipe atual de alguma comunidade, sem remover a equipe nem seus vínculos; a FK `onDelete: Restrict` garante a regra no banco e `P2003` é convertido no mesmo 409.
**Motivo:** no Caminho Neocatecumenal, os catequistas eleitos pela própria comunidade (carismas vinculados, a partir do 2º Escrutínio) são diferentes da equipe que evangeliza e leva a comunidade, normalmente formada por pessoas de fora dela. O único vínculo existente (`comunidadeEtapa.equipeId`) misturava histórico de etapas com a equipe atual, tornando impossível saber quem leva a comunidade hoje.
**Alternativas descartadas:** (a) derivar a equipe atual da última `comunidadeEtapa.equipeId` — confunde histórico com estado atual e deixa a comunidade sem equipe quando a última etapa não informa equipe; (b) fazer backfill de `comunidade.equipeId` a partir de `comunidadeEtapa` — não há certeza de que a equipe registrada na última etapa seja a atual, então a migração apenas adiciona a coluna nullable; (c) validar automaticamente que nenhum membro da equipe pertence à comunidade — a regra é geral e documentada, mas a validação ficaria fora do escopo por poder bloquear equipes legítimas em casos de exceção.
**Implementação:** change `equipe-que-leva-comunidade` — migration aditiva `adicionar_equipe_comunidade`, DTO `equipeId`, validação de existência e semântica de omissão/`null` em `ComunidadeService`, `equipeQueLevaComunidade` em `serializeComunidadeResponse` reutilizando `serializeEquipeResponse`, e bloqueio 409 em `EquipeService.remove` via `EquipeRepository.contarComunidadesVinculadas`.
**Status:** implementada; change em `openspec/changes/equipe-que-leva-comunidade` (arquivar após revisão).

## Decisões futuras (ainda sem change)

- **D-F01 — Unir e renumerar comunidades (CO-001).** A regra existe em `BUSINESS_RULES.md`, mas não há implementação. Criar change próprio quando priorizado.
- **D-F03 — CPF já existente no São Pedro.** Ao informar um CPF que só existe no São Pedro, os dados devem ser retornados preenchidos (sincronização). Melhoria futura; criar change quando priorizado.
