# PERMISSIONS
Regras de autorização e acesso

## ADMIN
Full access

## SECRETARIA_PAROQUIA
É no nivel mais baixo de um usuario do sistema. São usuarios com restrições mais limitadas para trabalhar gestão de pessoas e comuinidades apenas na paroquia dele.

## SECRETARIA_CNC
Podem fazer tudo que SECRETARIA_PAROQUIA pode fazer e ter acesso a mais paroquias e dioceses. Geralmente limitado por setor / região

## Bispo e Presbítero

- **Leitura**: qualquer usuário autenticado com papel diferente de `NAO_IDENTIFICADO` pode consultar `GET /bispo/:id` e `GET /presbitero/:id`.
- **Escrita**: `POST`, `PATCH` e `DELETE` de bispo/presbítero são restritos a `SECRETARIA_CNC` e `ADMIN`. `SECRETARIA_PAROQUIA` não escreve nesses cadastros.
- **Escopo**: a escrita não é filtrada por paróquia/região; a autorização é por papel. O vínculo com a paróquia da comunidade vem do cadastro de `pessoa`, não do clero.
- `ADMIN` mantém acesso total via `manage all`; `NAO_IDENTIFICADO` recebe 403.

## Comunidade

- **Movimentação de pessoa** (`PATCH /comunidade/:idDestino/pessoa/:pessoaId`): exige permissão de atualização de comunidade e valida o escopo de atualização do usuário sobre a comunidade de destino, a pessoa e o cônjuge movido — paróquias de `usuarioParoquia` para `SECRETARIA_PAROQUIA`, paróquias dos setores das regiões de `usuarioRegiao` para `SECRETARIA_CNC`; `ADMIN` é irrestrito. O `motivo` (`TRANSFERENCIA`/`CORRECAO_CADASTRO`) define se o vínculo de origem é encerrado com histórico ou removido.
- **Equipe atual** (`equipeId` em `POST`/`PATCH /comunidade`): segue a permissão e o escopo de atualização da comunidade — exige permissão de criação/edição e comunidade dentro do escopo do usuário (paróquias de `usuarioParoquia` para `SECRETARIA_PAROQUIA`, paróquias dos setores das regiões de `usuarioRegiao` para `SECRETARIA_CNC`; `ADMIN` irrestrito). Comunidade fora do escopo → 403; equipe inexistente → 404; valor inválido → 400. A escrita em `equipeId` não exige permissão de gestão de equipe, e sim a permissão de atualização da comunidade.
- Recurso inexistente → 404; recurso fora do escopo → 403, sem alterar nenhum vínculo; `motivo` inválido → 400, sem alterar nenhum vínculo.
- O cônjuge só é validado quando possui vínculo ativo (é quando entra na movimentação).

## Equipe

- **Leitura da listagem de pessoas para equipe** (`GET /carismas/equipe`): acessível às secretarias com escopo — `SECRETARIA_PAROQUIA` enxerga pessoas com carisma de equipe das suas paróquias; `SECRETARIA_CNC` enxerga pessoas das paróquias dos setores das suas regiões; `ADMIN` enxerga todas. Pessoas sem vínculo ativo são incluídas.
- **Escrita** (`POST`/`PATCH`/`DELETE /equipe`): restrita a `SECRETARIA_CNC` e `ADMIN`. `SECRETARIA_PAROQUIA` não cria, edita nem exclui equipes.
- **Escopo na gravação**: toda pessoa incluída na equipe deve estar no escopo de atualização do usuário (região para `SECRETARIA_CNC`); pessoa fora do escopo → 403, inexistente → 404. `ADMIN` irrestrito.
- **Responsável da equipe** (`POST`/`PATCH /equipe`): `responsavelId` é obrigatório, inclusive para regularizar equipes legadas. O responsável precisa estar em `pessoas`, ter vínculo ativo com comunidade e estar no escopo de atualização do usuário; ausente/fora de `pessoas`/sem comunidade → 400, inexistente → 404, fora do escopo → 403.
- **Paróquias evangelizadas** (`POST`/`PATCH /equipe`): `paroquias` é obrigatório (ao menos uma) e cada paróquia deve existir (404) e pertencer a um setor de região vinculada ao usuário (403). A equipe pode evangelizar mais de uma paróquia. `ADMIN` é irrestrito quanto à região.
- **Escopo da equipe**: editar/excluir exige que todas as paróquias atuais da equipe estejam nas regiões do usuário; caso contrário → 403; equipe inexistente → 404. `DELETE /equipe/:id` responde `409 Conflict` quando a equipe está vinculada como equipe atual (`comunidade.equipeId`) de alguma comunidade, sem remover a equipe nem seus vínculos; o bloqueio de escopo (403) e de inexistência (404) é preservado antes do 409.
- **Respostas**: `POST`, `PATCH`, `GET /equipe` e `GET /equipe/:id` expõem `paroquias`, `numeroEquipeNaComunidade`, `responsavelId` e a `descricao` gerada; a autoria (`cadastradoPorId`/`atualizadoPorId`) nunca é exposta.
