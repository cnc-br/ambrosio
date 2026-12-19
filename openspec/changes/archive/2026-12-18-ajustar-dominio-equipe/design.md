# Design

## Context

Ver `proposal.md — Why`. O estado atual relevante:

- `equipe.descricao` é `VarChar(80)` e vem do payload; o serviço a repassa ao repositório e ela também compõe a observação de `equipePessoa` (`Equipe/Pessoa de: ...`).
- `EquipeService` já recebe `PessoaService` e valida o escopo das pessoas do payload antes da escrita transacional (`criarComVinculos`/`atualizarComVinculos`).
- `PessoaService.findOne` devolve o `nome` da API São Pedro e um objeto `comunidade`, mas o serializer escolhe o primeiro vínculo de `comunidadePessoas` sem filtrar `dataSaida`; por isso a comunidade do responsável não pode ser derivada desse objeto sem risco de pegar vínculo encerrado.
- `ValidationPipe` global não usa `whitelist`/`forbidNonWhitelisted`; propriedades fora do DTO são ignoradas silenciosamente. Remover `descricao` do DTO já faz o payload ser desconsiderado, sem 400.

## Goals / Non-Goals

**Goals:**

- Persistir `numeroEquipeNaComunidade` (default 1) e `responsavelId` (nullable por legado) com integridade referencial e auditoria preservada.
- Tornar a `descricao` um valor derivado, montado de forma determinística e testável, com limite de 200 caracteres.
- Validar o responsável (existência, escopo, membership em `pessoas` e comunidade ativa) antes de qualquer escrita.
- Manter a escrita de equipe, pessoas e paróquias atômica e compatível com o fluxo CASL existente.

**Non-Goals:**

- Impor unicidade de `numeroEquipeNaComunidade` por comunidade/paróquia.
- Fazer backfill das descrições existentes ou preencher `responsavelId` de equipes legadas.
- Alterar a matriz de permissões (`SECRETARIA_CNC`/`ADMIN`).
- Expor um objeto `responsavel` aninhado; a resposta expõe `responsavelId` e o responsável continua disponível em `pessoas` quando membro.
- Renomear a coluna `descricao` ou o endpoint.

## Decisions

### 1. Modelo e migration

Adicionar em `equipe`:

```prisma
descricao                String  @db.VarChar(200)
numeroEquipeNaComunidade Int     @default(1)
responsavelId            Int?
responsavel              pessoa? @relation("EquipeResponsavel", fields: [responsavelId], references: [id], onDelete: SetNull)

@@index([responsavelId])
```

E a relação inversa em `pessoa`:

```prisma
equipesComoResponsavel equipe[] @relation("EquipeResponsavel")
```

- `responsavelId` nullable atende as equipes já em produção; a obrigatoriedade é regra de aplicação em `POST`/`PATCH`.
- `onDelete: SetNull` segue o padrão das FKs de pessoa em bispo/presbítero e evita bloquear exclusão de pessoa. A descrição gerada permanece como registro histórico.
- `numeroEquipeNaComunidade` é `NOT NULL DEFAULT 1`; o Postgres preenche as linhas existentes sem backfill explícito.
- `descricao` passa de `VARCHAR(80)` para `VARCHAR(200)` via `ALTER COLUMN TYPE VARCHAR(200)`; o conteúdo legado é preservado.

**Alternativa descartada:** tornar `responsavelId` `NOT NULL` na migration — falharia nas equipes existentes. **Alternativa descartada:** criar tabela de responsáveis — o domínio já tem `pessoa` como identidade.

### 2. Composição da descrição em função pura

Criar um helper puro (ex.: `src/equipe/equipe.descricao.ts`) com a assinatura:

```ts
montarDescricaoEquipe({
  paroquia,
  numeroDaComunidade,
  numeroEquipeNaComunidade,
  nomeResponsavel,
}): string
```

Formato: `"{paroquia} - Com. {numeroDaComunidade} - Equipe {numeroEquipeNaComunidade} - (Responsável: {nomeResponsavel})"`.

- O helper valida o limite de 200 e sinaliza excesso para o serviço lançar `BadRequestException` — mantém a regra testável sem Prisma.
- A paróquia e a comunidade vêm do vínculo ativo do responsável, não de `equipeParoquia`. Isso resolve o caso de equipe com várias paróquias e casa com o exemplo do domínio.
- Se houver mais de um vínculo ativo (anomalia), usar o mais recente por `createdAt`/`id` para manter determinismo.

### 3. Consulta da comunidade ativa no repositório

Adicionar em `EquipeRepository`:

```ts
findComunidadeAtivaDaPessoa(pessoaId: number)
```

Consulta `comunidadePessoa.findFirst` com `where: { pessoaId, dataSaida: null }`, `include` de `comunidade` e `comunidade.paroquia` (apenas `id`, `descricao`, `numeroDaComunidade`) e ordenação determinística. Retornar `null` quando não houver vínculo ativo.

- **Por que não usar `PessoaService.findOne`?** O serializer atual pega `comunidadePessoas[0]` sem filtrar `dataSaida`; depender dele arriscaria usar comunidade encerrada. O nome continua vindo de `PessoaService.findOne` (API São Pedro), que é a fonte do dado externo.
- A consulta ocorre dentro do mesmo fluxo pré-transação; não precisa participar da transação porque é somente leitura e a validação precede a escrita.

### 4. Ordem de validação no `EquipeService`

`create` e `update` passam a executar, antes de qualquer escrita:

1. Permissão CASL (já existente).
2. Escopo da equipe existente no `update` (já existente).
3. Escopo de paróquias e de todas as pessoas do payload (já existente).
4. `responsavelId` obrigatório (garantido pelo DTO).
5. Responsável presente em `pessoas` → ausente responde 400.
6. `PessoaService.validarPessoaDentroDoEscopoDeAtualizacao(responsavelId)` → 404/403.
7. `PessoaService.findOne(responsavelId)` para o nome externo.
8. `findComunidadeAtivaDaPessoa` → ausente responde 400.
9. Composição da descrição e checagem de 200 caracteres → excesso responde 400.

A ordem 5 antes de 6 garante que "não é membro da equipe" seja 400 mesmo que a pessoa também esteja fora do escopo, alinhado à spec.

No `update`, a descrição é sempre recalculada a partir do responsável e do número persistidos/atualizados, mesmo que o payload altere apenas `tipoEquipeId`, `observacao` ou vínculos. Equipes legadas sem responsável passam a exigir o campo para serem editadas.

### 5. DTOs

- `CreateEquipeDto`: remover `descricao`; adicionar `responsavelId: number` (`@IsInt`, `@IsPositive`) e `numeroEquipeNaComunidade?: number` (`@IsOptional`, `@IsInt`, `@IsPositive`). O default 1 é aplicado no serviço (`?? 1`).
- `UpdateEquipeDto`: continua derivando de `PartialType(OmitType(CreateEquipeDto, ['paroquias', 'responsavelId']))`, redeclarando `paroquias` e `responsavelId` como obrigatórios, e mantendo `numeroEquipeNaComunidade` opcional.
- `descricao` não é declarada; o `ValidationPipe` atual ignora a propriedade, e o serviço nunca a lê.

**Alternativa descartada:** ativar `forbidNonWhitelisted` globalmente — mudaria o contrato de todos os endpoints do projeto.

### 6. Repositório e transação

Estender `CriarEquipeComVinculosInput`/`AtualizarEquipeComVinculosInput` e as escritas com `numeroEquipeNaComunidade` e `responsavelId`. O `descricao` continua sendo recebido pelo repositório como valor já calculado (fonte única no serviço/helper), e a observação de `equipePessoa` continua usando a descrição persistida.

- `criarComVinculos`: grava os novos campos na mesma transação.
- `atualizarComVinculos`: grava `descricao`, `numeroEquipeNaComunidade` e `responsavelId` junto com a sincronização de vínculos.
- O include de detalhe/listagem passa a carregar `responsavel` apenas se necessário para serialização; para a resposta, `responsavelId` vem direto da equipe.

### 7. Serialização e contrato da lib

`serializeEquipeResponse` passa a devolver `numeroEquipeNaComunidade` e `responsavelId`. O tipo `Equipe` do pacote `neocatecumenal` precisa ser estendido; a implementação deve atualizar a dependência para uma versão que contenha os campos ou, enquanto isso, declarar um tipo local compatível sem alterar o formato do JSON.

## Risks / Trade-offs

- **Descrições legadas fora do novo formato** → não há backfill; a próxima edição recalcula e exige responsável. Documentar em `DECISIONS.md` e nos avisos de release.
- **Equipes legadas não editáveis sem responsável** → comportamento desejado pela spec; o erro 400 orienta o usuário a regularizar.
- **Dependência do nome na API São Pedro** → falha externa interrompe a gravação antes da transação (sem dados parciais); manter o tratamento de erro já existente do `PessoaService`.
- **Mais de um vínculo ativo de comunidade para a mesma pessoa** → escolher o mais recente de forma determinística; se o dado exigir regra própria, tratar em change futuro.
- **Nome do responsável ou paróquia muito longos** → a gravação responde 400 em vez de truncar silenciosamente, preservando a integridade do texto.
- **`onDelete: SetNull` em `responsavelId`** → exclusão de pessoa deixa a equipe sem responsável (como uma equipe legada) e a descrição antiga permanece; a próxima edição exige um novo responsável.
- **Unicidade de `numeroEquipeNaComunidade` não imposta** → duas equipes podem repetir o número na mesma comunidade; decisão registrada como não-objetivo para este change.

## Migration Plan

1. Criar migration versionada (`npx prisma migrate dev --name ajustar_dominio_equipe`) com: `ALTER COLUMN descricao TYPE VARCHAR(200)`, `ADD COLUMN numeroEquipeNaComunidade INTEGER NOT NULL DEFAULT 1`, `ADD COLUMN responsavelId INTEGER NULL`, FK `ON DELETE SET NULL`, índice de `responsavelId`.
2. Rodar `npm run generate` e `npx tsc --noEmit`.
3. Deploy da API antes de qualquer alteração de frontend; o campo `descricao` continua presente nas respostas (agora calculado), então leitores atuais não quebram. `POST`/`PATCH` que ainda enviem `descricao` têm o valor ignorado.
4. Rollback: a migration é aditiva, exceto o alargamento de `descricao` (reversível para 80 apenas se não houver valores maiores). Reverter o código antes de reverter a migration evita perda de dados.
