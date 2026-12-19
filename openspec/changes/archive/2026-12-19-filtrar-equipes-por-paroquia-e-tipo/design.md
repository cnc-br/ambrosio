# Design

## Context

`GET /equipe` chama `EquipeService.findAll()`, que valida a leitura (`equipe` é leitura liberada a `ADMIN` e às secretarias; `NAO_IDENTIFICADO` recebe 403) e delega a `EquipeRepository.findManyParaListagem()`, um `findMany` com `EQUIPE_DETALHE_INCLUDE` e sem `where`. A resposta já expõe `tipoEquipe` e `paroquias` de cada equipe. O projeto valida query params com DTOs (`FindAllParoquiasQueryDto`, `FindAllExecutionsQueryDto`) usando `@Type(() => Number)`, `@IsInt` e `@Min(1)`; como o `ValidationPipe` global roda sem `transform: true`, o service converte os valores com `+` antes de consultar (mesmo padrão de `ParoquiaService.findAll`).

## Goals / Non-Goals

**Goals:**

- Filtrar a listagem por paróquia atendida e por tipo de equipe, isolada ou conjuntamente.
- Rejeitar filtros com formato inválido (400) antes de consultar o banco.
- Manter inalterados o contrato da resposta, o escopo de leitura e o comportamento sem filtros.

**Non-Goals:**

- Alterar a autorização/escopo de leitura de `GET /equipe`.
- Validar a existência da paróquia ou do tipo de equipe informados.
- Paginar, ordenar ou filtrar a lista de paróquias/pessoas dentro de cada equipe.
- Criar índices ou migration.

## Decisions

### 1. DTO de query dedicado, seguindo o padrão do projeto

Criar `FindAllEquipesQueryDto` em `src/equipe/dto/find-all-equipes-query.dto.ts` com `paroquiaId?: number` e `tipoEquipeId?: number`, ambos `@IsOptional()`, `@Type(() => Number)`, `@IsInt()` e `@Min(1)`. O `ValidationPipe` global responde 400 para valores não numéricos, zero ou negativos.

**Alternativas descartadas:** ler `@Query('paroquiaId')` direto no controller (como em `setor.controller.ts`) — não valida nem documenta os parâmetros; converter no controller — espalha validação fora do DTO.

### 2. Conversão numérica no service

`findAll(query: FindAllEquipesQueryDto = {})` converte `paroquiaId` e `tipoEquipeId` com `+` antes de repassar ao repositório, porque o `ValidationPipe` não transforma o objeto devolvido ao controller. Assinatura com valor padrão preserva chamadas existentes sem argumento.

### 3. Filtro no repositório com `where` tipado

`findManyParaListagem(filtros?)` monta `Prisma.equipeWhereInput`:

- `paroquiaId` → `equipeParoquias: { some: { paroquiaId } }` (a equipe pode atender várias paróquias; `some` casa pelo vínculo e usa o índice `equipeParoquia.paroquiaId`);
- `tipoEquipeId` → `tipoEquipeId`;
- ambos → os dois campos no mesmo `where` (E lógico).

O `include` continua o mesmo, então uma equipe filtrada pela paróquia 10 ainda retorna **todas** as suas paróquias no corpo — o filtro seleciona equipes, não recorta o vínculo.

**Alternativas descartadas:** filtrar em memória no service — desperdiça a consulta e ignora índices; usar `JOIN`/`$queryRaw` — desnecessário para um filtro simples de relação.

### 4. Sem validação de existência e sem mudança de escopo

`paroquiaId`/`tipoEquipeId` válidos que não existem ou não casam com nenhuma equipe retornam 200 com `[]`; a rota não ganha 404 nem consulta prévia de paróquia/tipo. O `validateReadAbility('equipe')` permanece como única barreira de acesso, e os filtros não são usados para montar `accessibleBy` — o escopo de leitura atual não é alterado por esta mudança.

## Risks / Trade-offs

- **`equipe.tipoEquipeId` não tem índice** → tabela de equipes é pequena e o filtro é sempre opcional; aceitável por ora, sem migration.
- **Filtro por paróquia não recorta `paroquias` da resposta** → é intencional: o consumidor recebe a equipe completa; um frontend que queira destacar apenas a paróquia filtrada deve usar o `paroquiaId` enviado.
- **Query string não numérica** → coberta pelo DTO (400); service ainda converte defensivamente para número, evitando `where` com string.
- **Regressão do comportamento sem filtros** → coberta por teste de repositório (sem `where`) e e2e da listagem sem query params.