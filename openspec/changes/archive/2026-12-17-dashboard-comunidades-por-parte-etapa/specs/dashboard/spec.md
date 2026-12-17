# Spec Delta

## MODIFIED Requirements

### Requirement: Indicadores agregados do dashboard

O sistema SHALL expor `GET /dashboard` retornando, em uma única resposta, os indicadores `pessoas`, `paroquias`, `dioceses`, `comunidades`, `membros`, `equipes`, `carismas`, `usuarios` e `parteEtapa`. Cada indicador SHALL ser um número inteiro não negativo ou um objeto com os campos definidos nos requisitos seguintes.

#### Scenario: Leitura bem-sucedida do dashboard

- **WHEN** um usuário identificado autenticado chama `GET /dashboard`
- **THEN** o sistema responde 200 com `data` contendo exatamente os grupos `pessoas`, `paroquias`, `dioceses`, `comunidades`, `membros`, `equipes`, `carismas`, `usuarios` e `parteEtapa`

#### Scenario: Base vazia

- **WHEN** não existe nenhum registro de negócio no banco
- **THEN** o sistema responde 200 com todos os indicadores iguais a zero, sem campos nulos e sem erro

## ADDED Requirements

### Requirement: Contagem de comunidades por parte da etapa

O indicador `parteEtapa` SHALL conter a quantidade de comunidades em cada valor de `ParteEtapaEnum` da lib `neocatecumenal` (`PRE_CATECUMENATO`, `CATECUMENATO` e `ELEICAO`). A etapa atual de cada comunidade SHALL ser a última etapa cadastrada em `comunidadeEtapa` (maior `createdAt`; em empate, maior `id`), classificada pelo `parteEtapa` da etapa correspondente. `parteEtapa` SHALL incluir as três chaves, inclusive com valor `0` quando não houver comunidades naquela parte.

#### Scenario: Distribuição das comunidades entre as partes

- **WHEN** a base contém 20 comunidades cuja última etapa cadastrada pertence a `PRE_CATECUMENATO`, 10 comunidades cuja última etapa pertence a `CATECUMENATO` e 4 comunidades cuja última etapa pertence a `ELEICAO`
- **THEN** a resposta contém `parteEtapa.PRE_CATECUMENATO` 20, `parteEtapa.CATECUMENATO` 10 e `parteEtapa.ELEICAO` 4

#### Scenario: Última etapa cadastrada prevalece

- **WHEN** uma comunidade possui etapas cadastradas de `PRE_CATECUMENATO`, `CATECUMENATO` e `ELEICAO`, sendo a última cadastrada de `ELEICAO`
- **THEN** a comunidade é contada somente em `parteEtapa.ELEICAO`, e não nas partes das etapas anteriores

#### Scenario: Parte sem comunidades

- **WHEN** nenhuma comunidade tem como última etapa cadastrada uma etapa de `CATECUMENATO`
- **THEN** a resposta contém `parteEtapa.CATECUMENATO` igual a 0, mantendo as três chaves presentes

#### Scenario: Comunidade sem etapa cadastrada

- **WHEN** uma comunidade não possui nenhum registro em `comunidadeEtapa`
- **THEN** ela não é contada em nenhuma chave de `parteEtapa` e as demais comunidades continuam contadas normalmente

#### Scenario: Base sem comunidades

- **WHEN** não existe nenhuma comunidade cadastrada
- **THEN** a resposta contém `parteEtapa.PRE_CATECUMENATO`, `parteEtapa.CATECUMENATO` e `parteEtapa.ELEICAO` iguais a 0

#### Scenario: Distribuição global e independente do perfil

- **WHEN** um usuário `SECRETARIA_PAROQUIA` vinculado a uma única paróquia e um usuário `ADMIN` chamam `GET /dashboard` sobre a mesma base
- **THEN** ambos recebem o mesmo valor de `parteEtapa`
