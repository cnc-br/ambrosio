# Proposal

## Why

Hoje `DELETE /paroquia/:id` exclui a paróquia e, por cascata no banco, apaga todas as comunidades vinculadas e seus dependentes (históricos, vínculos de pessoas e etapas). Isso é irreversível e contraria a decisão de domínio: **uma paróquia com comunidades não pode ser excluída**. Excluir uma paróquia deve ser bloqueado enquanto houver comunidades, preservando os dados.

## What Changes

- **BREAKING**: excluir uma paróquia que possui comunidades passa a ser **bloqueado** com `409 Conflict`, em vez de apagar em cascata. A paróquia, as comunidades e os registros dependentes permanecem intactos.
- A FK `comunidade.paroquia` deixa de ser `onDelete: Cascade` e passa a `onDelete: Restrict`, como defesa no nível do banco.
- `ParoquiaService.remove(id)` valida a existência de comunidades **antes** da exclusão e lança `ConflictException` com mensagem de negócio.
- Excluir uma paróquia **sem** comunidades continua funcionando como hoje (remove a paróquia e o endereço vinculado em transação).
- A spec `paroquia` é atualizada: o requisito de cascata é removido e substituído pelo requisito de bloqueio.

## Capabilities

### New Capabilities

<!-- Nenhuma nova capacidade: a mudança altera comportamento de uma capacidade existente. -->

### Modified Capabilities

- `paroquia`: o requisito "Cascata de exclusão das comunidades" é removido e substituído por "Exclusão bloqueada quando há comunidades".

## Impact

- `prisma/schema.prisma` — `comunidade.paroquia` passa de `onDelete: Cascade` para `onDelete: Restrict`.
- Nova migration Prisma revertendo a FK (`CASCADE` → `RESTRICT`).
- `src/paroquia/paroquia.service.ts` — `remove` passa a bloquear quando há comunidades (409).
- `test/paroquia.e2e-spec.ts` — casos de bloqueio (409) e de sucesso sem comunidades; os casos de 401/403/404 existentes permanecem.
- `openspec/specs/paroquia/spec.md` — requisito de cascata substituído pelo de bloqueio.
- Comportamento de dados: deixa de haver exclusão em cascata de comunidades; a operação passa a ser segura e reversível (basta não excluir).

## Domínio consultado

- `docs/ai/DATA_INTEGRITY.md` (DI-011 — exclusão de paróquia bloqueada; política de FKs)
- `docs/ai/DECISIONS.md` (decisão de bloquear exclusão de paróquia)
- `docs/ai/BUSINESS_RULES.md` (regras de comunidade)
- `docs/ai/PERMISSIONS.md` (papéis com permissão de exclusão)
- `openspec/specs/paroquia/spec.md` (comportamento atual)
