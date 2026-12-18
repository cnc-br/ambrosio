# Design

## Context

- `ComunidadeService` (`src/comunidade/comunidade.service.ts`) já tem duas operações de vínculo: `adicionarPessoa` (upsert em `comunidadePessoa`, reativando vínculo encerrado) e `removerPessoa` (delete do vínculo). Ambas validam a comunidade e a pessoa contra o escopo de `update` do usuário via `validarComunidadeDentroDoEscopoDeAtualizacao` e `validarPessoaDentroDoEscopoDeAtualizacao`, distinguindo 404 de 403.
- `ComunidadeController` expõe essas operações no padrão aninhado `POST`/`DELETE /comunidade/:id/pessoa/:pessoaId`; o módulo de comunidade é legado sem repositório próprio (`ARCHITECTURE.md`), ainda que use `PrismaService` direto.
- `pessoaCasal` liga marido e mulher (`pessoa.casamentosComoMarido`/`casamentosComoMulher`), com unique `(pessoaMaridoId, pessoaMulherId)` (DI-002). `comunidadePessoa` tem unique `(comunidadeId, pessoaId)` e `dataSaida` opcional; vínculo ativo é `dataSaida IS NULL` (DI-001).
- `CasalService.createCasal` já resolve o cônjuge e mantém o casal na mesma comunidade, mas apenas no momento de criar o casal. Não existe operação de transferência de comunidade.
- Operações multi-tabela exigem `$transaction` ou compensação testada (`DATA_INTEGRITY.md` §6; `WORKFLOW.md` §3). Nenhuma alteração de schema é necessária: as tabelas e invariantes já existem.

## Goals / Non-Goals

**Goals:**

- Mover uma pessoa para outra comunidade em uma única requisição, sem janela em que a pessoa fique sem comunidade.
- Distinguir **transferência real** (preserva o histórico da origem) de **correção de cadastro errado** (remove o vínculo errado, sem histórico).
- Mover o cônjuge vinculado junto, na mesma transação, cobrindo o caso "casal não se separa" sem edição individual.
- Reaproveitar as validações de escopo existentes e manter a mensagem 403/404 atual.
- Manter o vínculo de destino reativável (upsert), preservando a possibilidade de histórico no destino.

**Non-Goals:**

- Não alterar `POST`/`DELETE /comunidade/:id/pessoa/:pessoaId`.
- Não restringir o destino à mesma paróquia da origem.
- Não implementar união/renumeração de comunidades (CO-001 / D-F01).
- Não mexer em etapa: `etapa` é da comunidade, não da pessoa; ao entrar no destino a pessoa passa a pertencer à etapa atual dele.
- Não criar migration, tabela ou coluna nova (nem `motivo` em `comunidadePessoa`).
- Não criar campo de `observacao` de cadastro errado; o `motivo` da operação cobre o caso.
- Não expor a movimentação por `/pessoa` nem por `PATCH /pessoa/:id/comunidade` (rota escolhida é a aninhada de comunidade).

## Decisions

### 1. Rota aninhada com o destino no path

`PATCH /comunidade/:idDestino/pessoa/:pessoaId`. O destino é o id do recurso comunidade do path, reaproveitando o padrão já existente e sem corpo obrigatório. A origem não entra no contrato: é derivada dos vínculos ativos atuais da pessoa. Alternativa descartada: `PATCH /pessoa/:id/comunidade` com corpo `{ comunidadeDestinoId }` — muda o recurso principal e diverge do padrão aninhado já usado pela API.

### 2. Encerrar a origem preservando histórico; remover quando foi cadastro errado

O corpo aceita `motivo` opcional (`TRANSFERENCIA` padrão | `CORRECAO_CADASTRO`), resolvendo as duas intenções sem misturá-las:

- `TRANSFERENCIA` — o vínculo existiu de verdade: o vínculo ativo de origem é **encerrado** com `dataSaida` (DI-001), preservando o histórico da comunidade de origem.
- `CORRECAO_CADASTRO` — o vínculo nunca deveria ter existido (ex.: era a comunidade 4, cadastraram na 1): o vínculo de origem é **removido**, sem gerar histórico.

Em ambos, o destino usa `upsert` por `(comunidadeId, pessoaId)`, reativando um vínculo encerrado se existir e mantendo `dataEntrada` original. Removemos/encerramos **todos** os vínculos ativos da pessoa que não sejam o destino, garantindo que ao fim ela esteja ativa apenas na comunidade de destino.

Alternativas descartadas: (a) gravar um campo `observacao` de texto livre com "cadastrado errado" — o vínculo errado continuaria existindo e contando para relatórios/escopo, sem filtro confiável; (b) `motivo` como coluna enum em `comunidadePessoa` — preserva auditoria do erro, mas exige migration e ajuste de relatórios, quando o caso é pontual. Decisão registrada em `DECISIONS.md`; `DATA_INTEGRITY.md` descreve os dois comportamentos.

### 2.1. DTO `MoverPessoaDto`

`motivo` é um enum restrito (`@IsEnum`) com valores `TRANSFERENCIA` e `CORRECAO_CADASTRO`; ausente assume `TRANSFERENCIA`, valor inválido responde 400 antes de qualquer escrita. Alternativa descartada: query param — o corpo mantém o contrato de `PATCH` e valida no `ValidationPipe`.

### 3. Cônjuge resolvido em `pessoaCasal` e movido quando tem vínculo ativo

A partir de `pessoa.id`, buscamos o registro em `pessoaCasal` onde ela é `marido` ou `mulher`. Se houver cônjuge com ao menos um vínculo ativo, ele é incluído no mesmo movimento: valida-se o escopo do cônjuge e o vínculo ativo dele fora do destino é encerrado ou removido conforme o `motivo`, criando/reativando no destino. Cônjuge sem vínculo ativo não é adicionado (a pessoa não está "saindo" de lugar nenhum). A regra não depende de `carisma.casalAndaJunto`: vale para todo casal de `pessoaCasal`, alinhada a "casal não se separa".

### 4. Ordem das validações e transação

Fluxo do service:

1. `validateUpdateAbility('comunidade')`; validar o DTO (motivo).
2. `validarComunidadeDentroDoEscopoDeAtualizacao(idDestino)` — 404 inexistente / 403 fora do escopo.
3. `validarPessoaDentroDoEscopoDeAtualizacao(pessoaId)` — 404 / 403.
4. Resolver o cônjuge; se ele tiver vínculo ativo, `validarPessoaDentroDoEscopoDeAtualizacao(conjugeId)`.
5. Em uma única `$transaction`: para cada pessoa a mover, tratar os vínculos ativos fora do destino (`TRANSFERENCIA` → `dataSaida`; `CORRECAO_CADASTRO` → delete) e `upsert` do vínculo no destino.

As validações são somente leitura e ficam fora da transação; a escrita concentra-se no passo 5, atômica. Alternativa descartada: compensação manual — mais código e mais risco que a transação nativa.

### 5. Reaproveitamento do service, sem novo repositório

A operação vive em `ComunidadeService`, ao lado de `adicionarPessoa`/`removerPessoa`, reutilizando as validações públicas existentes. O módulo de comunidade é legado sem repositório (`ARCHITECTURE.md`); criar um repositório agora seria escopo maior que a mudança. A transação usa `this.prisma.$transaction`.

### 6. Resposta com a comunidade de destino

A resposta 200 é a comunidade de destino serializada (mesmo `findOne`), coerente com `create`/`update`/`adicionarPessoa` e suficiente para o frontend recarregar a tela. Alternativa descartada: devolver só o vínculo criado — obrigaria uma segunda chamada para refletir os dois lados da movimentação.

### 7. Documentação de domínio

Registrar a movimentação, o `motivo` (transferência vs correção) e a regra "casal junto" em `BUSINESS_RULES.md` (regras CO-002/PE-003), `DOMAIN_MODEL.md`, `DATA_INTEGRITY.md` (invariante da movimentação e §6), `PERMISSIONS.md`, `DECISIONS.md` (decisão da movimentação) e `GLOSSARY/COMUNIDADE.md`.

## Risks / Trade-offs

- **Correção de cadastro apaga a origem** → em `CORRECAO_CADASTRO` não há histórico (é o comportamento pedido, pois o vínculo nunca deveria existir); quem cadastrou errado deixa de ter o registro do engano. Se a auditoria do erro for necessária, avaliar a opção de coluna `motivo` em `comunidadePessoa` (descartada agora).
- **Confundir os motivos** → usar `TRANSFERENCIA` num cadastro errado cria histórico indevido. O `motivo` é explícito no payload e o padrão (`TRANSFERENCIA`) só preserva histórico.
- **Cônjuge mover inesperadamente** → quem move uma pessoa com cônjuge vinculado move os dois. É o comportamento pedido; a resposta retorna a comunidade de destino para o frontend refletir os dois vínculos.
- **Cônjuge fora do escopo bloqueia a operação** → 403 sem mover ninguém. Evita mover o casal parcialmente; é o comportamento seguro.
- **`findOne` da resposta chama a API São Pedro** para resolver nomes dos carismas → falha externa é tratada com `logger.warn` (comportamento atual), sem corromper a movimentação já persistida.
- **Concorrência** → duas movimentações simultâneas da mesma pessoa são protegidas pela unique `(comunidadeId, pessoaId)` no `upsert`; a transação evita estado parcial.
- **Cônjuge fora do escopo bloqueia a operação** → 403 sem mover ninguém. Evita mover o casal parcialmente; é o comportamento seguro.
- **`findOne` da resposta chama a API São Pedro** para resolver nomes dos carismas → falha externa é tratada com `logger.warn` (comportamento atual), sem corromper a movimentação já persistida.
- **Concorrência** → duas movimentações simultâneas da mesma pessoa são protegidas pela unique `(comunidadeId, pessoaId)` no `upsert`; a transação evita estado parcial.

## Migration Plan

1. Sem migration de banco — a mudança é apenas de aplicação.
2. Deploy da API com a nova rota.
3. Rollback: reverter a aplicação; nenhum dado novo depende da rota (as operações usam tabelas existentes).

## Open Questions

- Nenhuma pendente que altere spec, abordagem ou tasks.
