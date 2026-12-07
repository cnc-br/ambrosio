# Spec Delta

## REMOVED Requirements

### Requirement: Cascata de exclusão das comunidades
**Reason**: A exclusão de uma paróquia não pode apagar suas comunidades. A decisão de domínio é bloquear a exclusão enquanto houver comunidades vinculadas.
**Migration**: Paróquias com comunidades deixam de ser excluíveis. Para excluir uma paróquia, as comunidades devem ser tratadas antes (transferência/remoção em fluxo próprio, fora deste escopo). A rota `DELETE /paroquia/:id` responde `409 Conflict` enquanto existir ao menos uma comunidade vinculada.

## ADDED Requirements

### Requirement: Exclusão bloqueada quando há comunidades
O sistema SHALL impedir a exclusão de uma paróquia que possua ao menos uma comunidade vinculada, respondendo `409 Conflict` sem remover a paróquia, as comunidades ou seus registros dependentes.

#### Scenario: Exclusão de paróquia com comunidade é bloqueada
- **WHEN** um usuário com permissão de exclusão chama `DELETE /paroquia/:id` para uma paróquia que possui ao menos uma comunidade
- **THEN** o sistema responde 409 com `error` `Conflict` e `statusCode` 409
- **AND** a paróquia e a comunidade permanecem existentes

#### Scenario: Bloqueio preserva os dependentes das comunidades
- **WHEN** a paróquia possui comunidade com históricos, vínculos de pessoas ou etapas
- **THEN** a exclusão é bloqueada e todos esses registros permanecem existentes

#### Scenario: Exclusão de paróquia sem comunidades
- **WHEN** um usuário com permissão de exclusão chama `DELETE /paroquia/:id` para uma paróquia sem comunidades
- **THEN** o sistema responde 200 e a paróquia e o endereço vinculado são removidos
