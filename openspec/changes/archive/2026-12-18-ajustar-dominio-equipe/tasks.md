# Tasks

## 1. Modelo e migration (`EQ-001`, `DI-013`)

- [x] 1.1 Em `prisma/schema.prisma`, alterar `equipe.descricao` para `@db.VarChar(200)` e adicionar `numeroEquipeNaComunidade Int @default(1)`, `responsavelId Int?`, relação nomeada `responsavel pessoa? @relation("EquipeResponsavel", ..., onDelete: SetNull)` e `@@index([responsavelId])`; adicionar a relação inversa `pessoa.equipesComoResponsavel`; verificar com `npx prisma validate`.
- [x] 1.2 Gerar a migration versionada com `npx prisma migrate dev --name ajustar_dominio_equipe` e conferir no SQL o `VARCHAR(200)`, o `NOT NULL DEFAULT 1`, a FK `ON DELETE SET NULL` e o índice de `responsavelId`; rodar `npm run generate` e `npx tsc --noEmit`.
- [x] 1.3 Atualizar `docs/ai/DOMAIN_MODEL.md` (campos de equipe) e `docs/ai/DATA_INTEGRITY.md` (`DI-013` e unicidade/FKs) descrevendo os novos campos, o default 1, o `SetNull` e a ausência de backfill; verificar por `grep` que os documentos citam `numeroEquipeNaComunidade` e `responsavelId`.

## 2. Composição da descrição (`EQ-001`)

- [x] 2.1 Escrever os unitários do helper de descrição (novo arquivo de teste): formato exato do exemplo `"Sé Catedral Nossa Senhora da Conceição - Com. 1 - Equipe 1 - (Responsável: Ismael Alves Rodrigues)"`, números diferentes de 1, e erro quando a concatenação excede 200 caracteres; rodar e confirmar que falham (red).
- [x] 2.2 Implementar o helper puro de montagem da descrição com o formato definido na spec e sinalização de excesso de 200 caracteres; verificar que os unitários de 2.1 ficam verdes (`npm run test -- equipe.descricao`).
- [x] 2.3 Registrar o novo formato e o limite de 200 caracteres em `docs/ai/BUSINESS_RULES.md` (`EQ-001`) e `docs/ai/DOMAIN_GLOSSARY.md` (seção Equipe); verificar que a regra descreve paróquia/comunidade do responsável, número da equipe e nome.

## 3. Consultas e persistência dos novos campos (`EQ-001`, `DI-001`, `DI-013`)

- [x] 3.1 Escrever unitários em `src/equipe/equipe.repository.spec.ts` para `findComunidadeAtivaDaPessoa` (filtra `dataSaida: null`, retorna comunidade/paróquia e escolhe o vínculo mais recente; retorna `null` sem vínculo ativo) e para `criarComVinculos`/`atualizarComVinculos` persistindo `numeroEquipeNaComunidade`, `responsavelId` e a descrição calculada; rodar e confirmar falha (red).
- [x] 3.2 Implementar `findComunidadeAtivaDaPessoa` e estender os inputs/escritas de `EquipeRepository` com os novos campos, mantendo a transação de equipe, `equipePessoa` e `equipeParoquia`; verificar que os unitários de 3.1 ficam verdes (`npm run test -- equipe.repository`).
- [x] 3.3 Garantir que a observação de `equipePessoa` continue usando a descrição persistida e que o include de detalhe/listagem carregue o necessário para a resposta; cobrir com unitário e verificar `npm run test -- equipe.repository`.

## 4. DTOs e validação do responsável (`EQ-001`, `EQ-003`, `EQ-004`)

- [x] 4.1 Escrever em `test/equipe.e2e-spec.ts` os casos vermelhos de contrato: `POST` sem `responsavelId` → 400; responsável inexistente → 404; responsável fora do escopo → 403; responsável não pertencente a `pessoas` → 400; responsável sem comunidade ativa → 400; `numeroEquipeNaComunidade` omitido → 201 com 1; zero/negativo → 400; `PATCH` de equipe legada sem responsável → 400; descrição enviada no payload é ignorada; descrição acima de 200 caracteres → 400; rodar e confirmar falha (red).
- [x] 4.2 Ajustar `CreateEquipeDto`/`UpdateEquipeDto`: remover `descricao`, tornar `responsavelId` obrigatório (`@IsInt`, `@IsPositive`), incluir `numeroEquipeNaComunidade` opcional e positivo, e manter `paroquias` obrigatório no `PATCH`; verificar que os 400 de validação de 4.1 passam.
- [x] 4.3 Escrever unitários em `src/equipe/equipe.service.spec.ts` para a ordem de validação do responsável (membership em `pessoas`, escopo, existência e comunidade ativa) e para o default 1; rodar e confirmar falha (red).
- [x] 4.4 Implementar no `EquipeService.create` a validação do responsável, a leitura da comunidade ativa, a composição da descrição e a checagem de 200 caracteres antes da transação; verificar os unitários de 4.3 e os e2e de 4.1.
- [x] 4.5 Implementar no `EquipeService.update` a exigência e validação do responsável e o recálculo da descrição a cada edição, inclusive para equipes legadas; cobrir com unitários e verificar `npm run test -- equipe.service`.
- [x] 4.6 Atualizar `docs/ai/BUSINESS_RULES.md` (`EQ-003`/`EQ-004`) e `docs/ai/PERMISSIONS.md` com a obrigatoriedade do responsável, as validações 400/403/404 e a remoção de `descricao` do payload; verificar que os documentos citam `responsavelId`, `numeroEquipeNaComunidade` e a descrição automática.

## 5. Respostas e contrato compartilhado (`EQ-001`)

- [x] 5.1 Escrever/ajustar `src/equipe/equipe.serializer.spec.ts` para exigir `numeroEquipeNaComunidade` e `responsavelId` além da `descricao`, sem `cadastradoPorId`/`atualizadoPorId`; implementar no serializer e verificar `npm run test -- equipe.serializer` (red → green).
- [x] 5.2 Atualizar o tipo `Equipe` do pacote `neocatecumenal` (dependência) ou declarar o tipo local compatível com os novos campos; verificar com `npx tsc --noEmit`.
- [x] 5.3 Ampliar `test/equipe.e2e-spec.ts` para conferir `numeroEquipeNaComunidade`, `responsavelId` e a descrição gerada em `POST`, `PATCH`, `GET /equipe` e `GET /equipe/:id`, sem campos de auditoria; verificar com `npm run test:e2e -- equipe`.
- [x] 5.4 Registrar a decisão do domínio de equipe em `docs/ai/DECISIONS.md` (novo `D-012`) e revisar `docs/ai/DOMAIN_MODEL.md`; verificar que a decisão cita a comunidade do responsável como fonte da descrição, o default 1 e a ausência de unicidade do número.

## 6. Integração e validação final

- [x] 6.1 Rodar `npm run lint`, `npm run test` e `npm run test:e2e` e corrigir regressões, incluindo `test/secretaria-cnc-regiao.e2e-spec.ts` (equipes com responsável no escopo regional).
- [x] 6.2 Rodar `npx openspec validate ajustar-dominio-equipe` e revisar `proposal.md`, `specs/equipe/spec.md`, `design.md` e `tasks.md` contra o comportamento implementado.
- [x] 6.3 Conferir manualmente que uma equipe legada sem responsável recebe 400 no `PATCH` e que, após informar um responsável válido, a descrição é recalculada e persistida no formato da spec.

## Workflow follow-up

- Sincronizar a spec principal `openspec/specs/equipe/spec.md` com o delta após aprovação/implementação.
- Arquivar a change após revisão humana e CI verde; verificar o resultado arquivado.
