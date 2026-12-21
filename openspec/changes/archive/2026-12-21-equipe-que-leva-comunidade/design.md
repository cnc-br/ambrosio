# Design

## Context

Ver `proposal.md — Why`. O estado atual relevante:

- `comunidade` não possui vínculo direto com `equipe`; a única ligação entre equipe e comunidade é `comunidadeEtapa.equipeId` (`Int?`, FK opcional para `equipe`), aceito nos DTOs de criação/edição de etapa em `src/comunidade/etapa/`.
- `ComunidadeService` concentra o Prisma do módulo (sem repository próprio): `create`, `findAll`, `findOne`, `update`, movimentação de pessoas e validações de escopo por paróquia. `create` retorna `findOne`; `update` retorna o registro Prisma atualizado.
- `serializeComunidadeResponse` monta o contrato `Comunidade` da lib `neocatecumenal` e é usado em `findAll` e `findOne`; `findAll` não carrega `comunidadePessoas`.
- `UpdateComunidadeDto` estende `PartialType(CreateComunidadeDto)` e hoje declara apenas `etapaAtualId`; o `ValidationPipe` global não usa `whitelist`/`forbidNonWhitelisted`.
- `EquipeService.remove` valida permissão e escopo, chama `EquipeRepository.removeComVinculos` (transação que apaga `equipePessoa`, `equipeParoquia` e a equipe) e não verifica comunidades; erros Prisma não são tratados ali além de log.
- A FK `comunidadeEtapa.equipeId` já é `ON DELETE SET NULL` no banco (relação opcional no Prisma), embora a tabela de `DATA_INTEGRITY.md` a liste por engano em `Restrict`.
- A nova versão do pacote `neocatecumenal` (2.6.24 disponível no lock) declara `Comunidade.equipeQueLevaComunidade: Equipe`; o módulo `equipe` já usa `EquipeResponse = Equipe & {...}` e `serializeEquipeResponse` para montar o objeto `Equipe` com `tipoEquipe`, `pessoas`, `paroquias` e demais campos.
- `ComunidadeService.update` hoje retorna o registro Prisma cru; para cumprir o contrato de resposta com `equipeQueLevaComunidade`, o método passará a retornar `findOne(id)` após a escrita.
- O bloqueio de exclusão de `paroquia` com comunidades (`DI-011`) usa `onDelete: Restrict`, pré-checagem no service + conversão de `P2003` em `ConflictException` (409), padrão a ser seguido para equipe.

## Goals / Non-Goals

**Goals:**

- Persistir a equipe atual da comunidade em `comunidade.equipeId` nullable, com FK explícita (`Restrict`), índice e relação inversa.
- Permitir definir, trocar e limpar `equipeId` em `POST /comunidade` e `PATCH /comunidade/:id`, validando existência da equipe e aproveitando o escopo atualizado de comunidade.
- Expor `equipeQueLevaComunidade` nas respostas de comunidade: objeto `Equipe` serializado (mesmo contrato de `/equipe`) ou `null`, usando o atributo já declarado na lib `neocatecumenal`.
- Bloquear `DELETE /equipe/:id` com `409 Conflict` quando a equipe for a equipe atual de alguma comunidade, mantendo equipe e vínculos intactos.
- Documentar `comunidadeEtapa.equipeId` como histórico opcional da equipe que conduziu a etapa, sem que ele influencie `comunidade.equipeId`.

**Non-Goals:**

- Validar automaticamente que as pessoas da equipe não pertencem à comunidade (regra geral registrada em `docs/ai/`, sem enforcement nesta change).
- Exigir que a equipe esteja vinculada à paróquia da comunidade via `equipeParoquia`.
- Expor `equipeId` como campo escalar adicional na resposta de comunidade; o contrato usa `equipeQueLevaComunidade` (objeto `Equipe` ou `null`).
- Alterar o contrato, a persistência ou a obrigatoriedade de `comunidadeEtapa.equipeId` (continua opcional).
- Alterar permissões/CASL, mover dados históricos de `comunidadeEtapa.equipeId` para `comunidade.equipeId` ou fazer backfill.
- Renomear `catequista`/carismas existentes; a distinção de vocabulário fica em `docs/ai/`.

## Decisions

### 1. Modelo e migration

Adicionar em `comunidade`:

```prisma
equipeId Int?
equipe   equipe? @relation("ComunidadeEquipe", fields: [equipeId], references: [id], onDelete: Restrict)

@@index([equipeId])
```

E a relação inversa em `equipe`:

```prisma
comunidades comunidade[] @relation("ComunidadeEquipe")
```

- `equipeId` é nullable porque nem toda comunidade tem equipe definida e o campo pode ser limpo.
- `onDelete: Restrict` garante no banco que uma equipe vinculada como equipe atual de alguma comunidade não seja excluída; a comunidade preserva o vínculo e a aplicação responde 409 com orientação para desvincular antes.
- O índice em `equipeId` atende consultas por equipe (inclusive a checagem de exclusão) e segue o checklist de novo campo/FK usado em filtro.
- Migration puramente aditiva: `ADD COLUMN equipeId INTEGER NULL`, FK `ON DELETE RESTRICT`, índice; sem backfill (comunidades existentes ficam com `equipeId` nulo).
- Não alterar `comunidadeEtapa` no schema: o campo já existe como `Int?` e a FK já é `SetNull`.

**Alternativas descartadas:** colocar a equipe em `comunidadePessoa`/carisma — mistura a equipe externa com os catequistas eleitos da comunidade; usar `onDelete: SetNull` — permitiria excluir a equipe e zerar silenciosamente a equipe atual das comunidades, contrariando a regra de bloqueio; criar tabela histórica de equipes por comunidade — `comunidadeEtapa.equipeId` já cobre o histórico por etapa e a equipe atual é um único vínculo.

### 2. Bloqueio de exclusão de equipe vinculada a comunidade

- Em `EquipeRepository`, criar um método de consulta (ex.: `existeComunidadeVinculada(equipeId)` ou `countComunidadesVinculadas(equipeId)`) usando `prisma.comunidade.count({ where: { equipeId } }) > 0`.
- Em `EquipeService.remove`, após `validarEquipeNoEscopo(id)` e antes de `removeComVinculos`, consultar a existência de comunidade vinculada; havendo, lançar `ConflictException('Não é possível excluir a equipe: existem comunidades vinculadas.')`.
- A pré-checagem garante mensagem clara e 409 no fluxo normal; a FK `Restrict` cobre a corrida entre a checagem e a exclusão. Capturar `P2003` (usando `FOREIGN_KEY_CONSTRAINT` já existente) no `try` de `remove` e converter para o mesmo `ConflictException` (409). A transação de `removeComVinculos` é revertida inteira, preservando `equipePessoa` e `equipeParoquia`.
- A ordem mantém 403/404 existentes de permissão/escopo/inexistência antes do conflito de negócio.
- Para excluir, o usuário precisa primeiro `PATCH /comunidade/:id` com outro `equipeId` ou `null` (ou excluir a comunidade, conforme regras atuais).

**Alternativa descartada:** bloquear apenas na aplicação com contagem — sujeita a corrida; **alternativa descartada:** `onDelete: Restrict` sem pré-checagem — devolveria erro genérico de FK em vez de mensagem de domínio 409 (mesmo motivo do padrão em `ParoquiaService.remove`).

### 3. DTOs e regra de limpeza no PATCH

- `CreateComunidadeDto`: adicionar `equipeId?: number | null` com `@IsOptional()`, `@IsInt()` e `@IsPositive()`. O `@IsOptional()` do `class-validator` ignora `undefined` e `null`, então `null` passa sem acionar `@IsPositive()`.
- `UpdateComunidadeDto` herda o campo via `PartialType`; a tipagem permanece `equipeId?: number | null`.
- Valor não inteiro, zero ou negativo → 400 pelo `ValidationPipe`; `null` é permitido.
- No `update`, distinguir:
  - propriedade ausente (`undefined`) → não incluir `equipeId` no `data` do Prisma (preserva o valor atual);
  - `null` → enviar `equipeId: null` (limpa);
  - inteiro positivo → enviar o inteiro.
  Implementar com verificação explícita (`!== undefined`) para não depender apenas do comportamento de `undefined` no Prisma.

**Alternativa descartada:** transformar ausência e `null` no mesmo caso — impediria limpar a equipe atual sem trocar por outra.

### 4. Validação da existência da equipe no service

Em `create`, após a validação de escopo da paróquia e antes do `prisma.comunidade.create`; em `update`, após `validarComunidadeDentroDoEscopoDeAtualizacao` e antes do `historicoService.create`/update.

- Se `equipeId` for inteiro positivo (`!= null`), validar via `prisma.equipe.findUniqueOrThrow({ where: { id: equipeId } })` — equipe inexistente retorna 404 pelo filtro padrão de erros Prisma, mesma mensagem usada nas demais FKs.
- Se `equipeId` for `null` ou omitido, não consultar equipe.
- A autorização permanece a de atualização de comunidade (CASL + escopo por paróquia/região existentes); não se exige `SECRETARIA_CNC` para definir `equipeId`, pois o campo faz parte do cadastro geral da comunidade.
- Não validar vínculo `equipeParoquia` com a paróquia da comunidade: equipes legadas podem não ter paróquias e a regra não foi solicitada; registro fica como possível evolução em `docs/ai/`.

**Alternativa descartada:** validar por `accessibleBy(ability, 'read').equipe` — a leitura de equipe não tem condição de escopo no CASL hoje; uma validação regional inventada restringiria `SECRETARIA_PAROQUIA` sem regra de domínio.

### 5. Persistência, includes e serialização

- `create`: gravar `equipeId: createComunidadeDto.equipeId ?? null` no `data`; `findOne` retorna o serializer com `equipeQueLevaComunidade`.
- `update`: montar `data` incluindo `equipeId` quando presente; após o `prisma.comunidade.update`, retornar `this.findOne(id)` em vez do registro cru, para responder no contrato `Comunidade` com `equipeQueLevaComunidade`.
- `findAll`/`findOne`: incluir `equipe` com `include: EQUIPE_DETALHE_INCLUDE` (exportado de `src/equipe/equipe.repository.ts`), carregando `tipoEquipe`, `equipePessoas.pessoa` e `equipeParoquias.paroquia` para montar o objeto `Equipe` completo.
- `serializeComunidadeResponse`: retornar `equipeQueLevaComunidade: comunidade.equipe ? serializeEquipeResponse(comunidade.equipe, pessoasDaEquipe) : null`, onde `pessoasDaEquipe = comunidade.equipe?.equipePessoas?.map((vinculo) => vinculo.pessoa) ?? []` (mesmo padrão de `EquipeService.serializarEquipeComVinculos`, sem chamada adicional ao São Pedro). Reutilizar o `serializeEquipeResponse` de `src/equipe/equipe.serializer.ts` para garantir o mesmo contrato de `/equipe` (incluindo `id`, `descricao`, `tipoEquipe`, `pessoas`, `paroquias`, `observacao`, `createdAt`, `updatedAt`, `responsavelId` e `numeroEquipeNaComunidade`).
- Tipagem local: `ComunidadeResponse = Omit<Comunidade, 'equipeQueLevaComunidade'> & { equipeQueLevaComunidade: EquipeResponse | null }`, porque a lib declara o campo como `Equipe` não nulo, mas o domínio é opcional e a resposta precisa ser `null` quando `equipeId` for nulo. Atualizar os retornos de `findAll`/`findOne` para `ComunidadeResponse[]`/`ComunidadeResponse`.
- `comunidadeEtapa`: nenhuma mudança de persistência. Atualizar comentários/JSDoc nos DTOs de etapa para deixar claro que `equipeId` é histórico e opcional; garantir que `EtapaComunidadeService.create/update/remove` não toque em `comunidade.equipeId`.

**Alternativa descartada:** retornar apenas `equipeId` e deixar o consumidor consultar `GET /equipe` — contraria o contrato `Comunidade` da nova versão da lib `neocatecumenal`; **alternativa descartada:** montar um objeto `Equipe` reduzido — duplicaria o contrato e divergiria de `serializeEquipeResponse`.

### 6. Documentação de domínio

Atualizar em `docs/ai/`:

- `DOMAIN_GLOSSARY.md` (Equipe): separar **catequistas eleitos pela comunidade** (carisma vinculado, a partir do 2º Escrutínio) de **equipe que leva a comunidade** (equipe de catequistas que evangeliza a comunidade, em regra formada por pessoas de fora dela; uma comunidade nasce quando uma equipe evangeliza a paróquia e forma novas comunidades).
- `GLOSSARY/COMUNIDADE.md`: atributo/relacionamento da equipe atual (`comunidade.equipeId`) e sua exposição na API como `equipeQueLevaComunidade`, além do histórico de equipe por etapa (`comunidadeEtapa.equipeId`).
- `BUSINESS_RULES.md`: novo `CO-003` com o significado de `comunidade.equipeId`, o caráter opcional, a semântica histórica de `comunidadeEtapa.equipeId` e a regra geral sobre a equipe não ser composta por membros da comunidade; atualizar `EQ-003` para registrar o bloqueio de exclusão de equipe vinculada a comunidade (409).
- `DOMAIN_MODEL.md`: entidade Comunidade com `equipeId`/relação com equipe e atualização da seção Equipe (exclusão bloqueada quando vinculada a comunidade).
- `PERMISSIONS.md` (Comunidade e Equipe): `equipeId` segue a permissão/escopo de atualização da comunidade; `DELETE /equipe/:id` com comunidade vinculada responde 409.
- `DATA_INTEGRITY.md`: novo `DI-015`; mover `comunidadeEtapa.equipe` da linha `Restrict` para `SetNull` e incluir `comunidade.equipe` em `Restrict`.
- `DECISIONS.md`: novo `D-013` registrando a separação dos conceitos, o campo em `comunidade`, o `onDelete: Restrict` e o 409 na exclusão de equipe vinculada.

### 7. Testes (TDD)

- Unitários de `ComunidadeService`: `create` persiste `equipeId` e valida existência (404); `update` grava inteiro, limpa com `null`, preserva quando omitido, valida existência e retorna o contrato serializado via `findOne`; ordem escopo → equipe; sem efeito colateral no histórico.
- Unitários de `serializeComunidadeResponse`: expõe `equipeQueLevaComunidade` como objeto `Equipe` serializado (mesmo contrato de `serializeEquipeResponse`) quando `equipe` está presente e `null` quando ausente.
- Unitários de `EquipeService`/`EquipeRepository`: `remove` bloqueia com `ConflictException` quando existe comunidade vinculada, sem chamar `removeComVinculos`; converte `P2003` em `ConflictException`; permite exclusão quando não há comunidade.
- Unitários/e2e de etapa: criação/edição com e sem `equipeId` não altera `comunidade.equipeId`; `comunidadeEtapa.equipeId` continua opcional.
- E2E `test/comunidade.e2e-spec.ts`: criar/editar com equipe válida, sem equipe, `null`, inexistente (404), inválido (400), comunidade fora do escopo (403), leitura em `GET /comunidade` e `GET /comunidade/:id` com `equipeQueLevaComunidade` objeto ou `null`, incluindo `PATCH` com limpeza e `PATCH` com troca de equipe.
- E2E `test/equipe.e2e-spec.ts`: `DELETE /equipe/:id` com comunidade vinculada → 409 sem remover equipe nem vínculos; após `PATCH /comunidade/:id` com `equipeId: null` → 200.

## Risks / Trade-offs

- **Bloqueio exige desvincular antes de excluir** → operação em dois passos (`PATCH /comunidade/:id` com outro equipe/`null` e depois `DELETE /equipe/:id`); retorno 409 com mensagem explícita orienta o usuário, e a FK `Restrict` protege contra corrida.
- **Regra de sobreposição não bloqueada** → uma equipe com pessoas da comunidade pode ser vinculada; a regra fica documentada em `docs/ai/` e o bloqueio automático depende de decisão futura (exigiria checagens em `comunidade`, `comunidadePessoa` e `equipe`).
- **Dados históricos de `comunidadeEtapa.equipeId`** → permanecem intactos; a mudança é apenas de interpretação/documentação, sem backfill para `comunidade.equipeId`.
- **`@IsOptional()` aceita `null`** → garantir que a checagem de existência trate `null` separadamente para não chamar o Prisma com `null` em `findUniqueOrThrow`.
- **Lib declara `equipeQueLevaComunidade: Equipe` não nulo** → o domínio permite `equipeId` nulo; o tipo local `ComunidadeResponse` acomoda `EquipeResponse | null` sem alterar o JSON nem depender de nova publicação da lib.
- **Payload de comunidade cresce** → `GET /comunidade` e `GET /comunidade/:id` passam a carregar `equipe` com pessoas, paróquias e tipo; aceitável para manter o contrato `Equipe` completo e evitar chamadas extras do consumidor.
- **Versão da lib `neocatecumenal`** → confirmar que o ambiente/CI usa versão com `Comunidade.equipeQueLevaComunidade` (2.6.24 ou superior); o `package.json` com `^2.6.23` precisa resolver para essa versão e o lock deve ser atualizado se necessário.

## Migration Plan

1. Confirmar/atualizar a dependência `neocatecumenal` para uma versão que contenha `Comunidade.equipeQueLevaComunidade: Equipe` (2.6.24 ou superior) e conferir o lock/CI.
2. Gerar migration versionada (`npx prisma migrate dev --name adicionar_equipe_comunidade`) contendo `ALTER TABLE "comunidade" ADD COLUMN "equipeId" INTEGER`, FK `ON DELETE RESTRICT ON UPDATE CASCADE` para `equipe("id")` e índice em `comunidade.equipeId`.
3. Rodar `npm run generate` e `npx tsc --noEmit`.
4. Deploy aditivo: comunidades existentes ficam com `equipeId` nulo e `equipeQueLevaComunidade: null`; o frontend atual continua funcionando ignorando o novo campo; `comunidadeEtapa.equipeId` não muda.
5. Rollback: remover a FK, o índice e a coluna é seguro (nenhum dado existente depende deles); reverter o código antes de reverter a migration evita gravações em coluna inexistente.
