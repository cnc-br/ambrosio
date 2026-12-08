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