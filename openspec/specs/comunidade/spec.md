# Comunidade Specification

## Purpose

Capacidade que define o comportamento da consulta de comunidades no backend, incluindo a exposição dos carismas (responsável, co-responsável, catequista etc.) e das pessoas vinculadas a cada carisma na resposta do `findOne`.

## Requirements

### Requirement: findOne expõe os carismas da comunidade

Ao consultar uma comunidade individual, o sistema DEVE retornar um atributo `carismas` na resposta, conforme o contrato `ComunidadeCarisma` de `neocatecumenal`.

#### Scenario: Comunidade possui pessoas com carisma
- **WHEN** o usuário consulta uma comunidade existente via `findOne`
- **THEN** a resposta DEVE incluir `carismas` como um array de carismas, onde cada item contém `id`, `descricao` e `tipo`
- **AND** cada carisma DEVE listar em `pessoas` as pessoas da comunidade que possuem aquele carisma, com `id`, `externalId`, `nome` e `casal`

#### Scenario: Carisma andado em casal retorna o cônjuge
- **WHEN** uma pessoa vinculada à comunidade possui um carisma que anda em casal (`casalAndaJunto: true`) e possui cônjuge em `pessoaCasal`
- **THEN** o item em `pessoas` DEVE ser sempre o **marido**, com `casal` igual a `true`
- **AND** DEVE incluir `conjuge` com `id`, `externalId` e `nome` da **mulher**
- **AND** quando marido e mulher possuem o mesmo carisma, DEVE existir apenas um item para o casal

#### Scenario: Comunidade sem pessoas com carisma
- **WHEN** a comunidade consultada não possui nenhuma pessoa com carismas
- **THEN** a resposta DEVE retornar `carismas` como um array vazio

#### Scenario: findOne sem carismas não quebra as demais consultas
- **WHEN** os carismas são populados apenas no `findOne`
- **THEN** `findAll` e os demais métodos de comunidade continuam trabalhando sem o atributo `carismas` e sem alterações de comportamento

### Requirement: Movimentação de pessoa entre comunidades

O sistema SHALL permitir mover uma pessoa entre comunidades por `PATCH /comunidade/:idDestino/pessoa/:pessoaId`, criando ou reativando o vínculo na comunidade de destino e tratando o vínculo ativo de origem conforme o `motivo` informado. A operação SHALL ser atômica e SHALL NOT exigir edição individual de cada pessoa.

#### Scenario: Transferência preserva o histórico da origem

- **WHEN** um usuário com permissão envia `PATCH /comunidade/:idDestino/pessoa/:pessoaId` com `motivo` `TRANSFERENCIA` para uma pessoa com vínculo ativo em outra comunidade
- **THEN** o sistema responde 200
- **AND** o vínculo de origem é encerrado com `dataSaida` preenchida, preservando o histórico
- **AND** a pessoa passa a ter vínculo ativo na comunidade de destino

#### Scenario: Motivo ausente assume transferência

- **WHEN** um usuário com permissão envia `PATCH /comunidade/:idDestino/pessoa/:pessoaId` sem informar `motivo`
- **THEN** o sistema trata a operação como `TRANSFERENCIA`
- **AND** o vínculo de origem é encerrado com `dataSaida` preenchida

#### Scenario: Correção de cadastro errado não gera histórico

- **WHEN** um usuário com permissão envia `PATCH /comunidade/:idDestino/pessoa/:pessoaId` com `motivo` `CORRECAO_CADASTRO` para uma pessoa cadastrada na comunidade errada
- **THEN** o sistema responde 200
- **AND** o vínculo de origem é removido, sem registro de histórico
- **AND** a pessoa passa a ter vínculo ativo na comunidade de destino

#### Scenario: Motivo inválido

- **WHEN** um usuário com permissão envia `PATCH /comunidade/:idDestino/pessoa/:pessoaId` com um `motivo` diferente de `TRANSFERENCIA` ou `CORRECAO_CADASTRO`
- **THEN** o sistema responde 400 e nenhum vínculo é alterado

#### Scenario: Pessoa sem vínculo ativo é vinculada ao destino

- **WHEN** um usuário com permissão envia `PATCH /comunidade/:idDestino/pessoa/:pessoaId` para uma pessoa sem nenhum vínculo ativo
- **THEN** o sistema responde 200
- **AND** a pessoa passa a ter vínculo ativo na comunidade de destino

#### Scenario: Pessoa já vinculada apenas ao destino permanece inalterada

- **WHEN** um usuário com permissão envia `PATCH /comunidade/:idDestino/pessoa/:pessoaId` para uma pessoa cujo único vínculo ativo já é a comunidade de destino
- **THEN** o sistema responde 200
- **AND** o vínculo ativo da pessoa na comunidade de destino é preservado

#### Scenario: Vínculo encerrado no destino é reativado

- **WHEN** um usuário com permissão envia `PATCH /comunidade/:idDestino/pessoa/:pessoaId` para uma pessoa que possui um vínculo encerrado na comunidade de destino
- **THEN** o sistema responde 200
- **AND** o vínculo existente na comunidade de destino é reativado, sem duplicar o registro

#### Scenario: Id não numérico

- **WHEN** `PATCH /comunidade/:idDestino/pessoa/:pessoaId` é chamado com `idDestino` ou `pessoaId` não numérico
- **THEN** o sistema responde 406 e nenhum vínculo é alterado

### Requirement: Cônjuge é movido junto

Quando a pessoa movida possui cônjuge em `pessoaCasal` e esse cônjuge possui vínculo ativo, o sistema SHALL mover o cônjuge para a mesma comunidade de destino na mesma operação, nos dois motivos (`TRANSFERENCIA` e `CORRECAO_CADASTRO`). Cônjuge sem vínculo ativo SHALL NOT ser vinculado ao destino.

#### Scenario: Cônjuge vinculado é movido com a pessoa

- **WHEN** um usuário move uma pessoa que possui cônjuge com vínculo ativo em comunidade
- **THEN** o sistema responde 200
- **AND** o cônjuge passa a ter vínculo ativo na mesma comunidade de destino
- **AND** o vínculo de origem do cônjuge é tratado com o mesmo motivo informado

#### Scenario: Cônjuge em comunidade de origem diferente

- **WHEN** um usuário move uma pessoa cujo cônjuge possui vínculo ativo em outra comunidade que não a de origem da pessoa
- **THEN** o sistema responde 200
- **AND** o cônjuge passa a ter vínculo ativo na comunidade de destino
- **AND** o vínculo anterior do cônjuge é tratado com o mesmo motivo informado

#### Scenario: Cônjuge sem vínculo ativo não é adicionado

- **WHEN** um usuário move uma pessoa cujo cônjuge não possui vínculo ativo com comunidade
- **THEN** o sistema responde 200
- **AND** nenhum vínculo é criado para o cônjuge

#### Scenario: Pessoa sem cônjuge é movida sozinha

- **WHEN** um usuário move uma pessoa sem cônjuge em `pessoaCasal`
- **THEN** o sistema responde 200
- **AND** somente os vínculos da pessoa são alterados

### Requirement: Integridade da movimentação

O sistema SHALL executar a movimentação da pessoa e do cônjuge de forma atômica: se qualquer encerramento, remoção ou criação de vínculo falhar, nenhum vínculo SHALL ser alterado.

#### Scenario: Falha parcial não deixa vínculo inconsistente

- **WHEN** a movimentação da pessoa ou do cônjuge falha após iniciada
- **THEN** o erro é propagado
- **AND** os vínculos de origem e de destino permanecem como estavam antes da operação

#### Scenario: Resposta reflete a comunidade de destino

- **WHEN** um usuário move uma pessoa com sucesso
- **THEN** a resposta contém a comunidade de destino com as pessoas nela vinculadas
