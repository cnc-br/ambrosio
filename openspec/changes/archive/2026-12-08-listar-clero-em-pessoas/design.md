# Design

## Context

Ver `proposal.md` para a motivação. Estado atual relevante:

- `PessoaService.findAll` busca `pessoa` (via `PessoaRepository.findManyParaListagem`) e `pessoaVisitante` (via `PessoaVisitanteRepository.findManyAtivos`) em paralelo, monta uma lista com `origem` `PESSOA`/`PESSOA_VISITANTE`, ordena por `createdAt desc` e fatia a página.
- O `PaginationInterceptor` global envelopa arrays em `{ data, ... }`; o `AuditoriaInterceptor` remove campos de auditoria.
- `pessoa` usa `PESSOA_LISTAGEM_INCLUDE`; bispo/presbítero usam os serializers criados no change 1.
- Os filtros `cpf`/`externalId` são tratados no `PessoaController` antes de `findAll`; `findOneByCpf`/`findByExternalId` só consultam `pessoa`.
- `pessoaVisitante` ainda existe e deve continuar aparecendo até o change de remoção.

## Goals / Non-Goals

**Goals:**

- Incluir bispos e presbíteros em `GET /pessoa` com `origem` própria e deduplicação de registros vinculados.
- Manter a paginação correta sobre quatro fontes.
- Manter `PESSOA_VISITANTE` funcionando temporariamente.

**Non-Goals:**

- Remover `pessoaVisitante`.
- Criar projeção automática.
- Alterar schema, DTOs, CASL ou rotas.
- Alterar o detalhe `GET /pessoa/:id`.

## Decisions

### 1. Quatro fontes na listagem

- `PessoaService.findAll` passa a buscar em paralelo:
  - `pessoaRepository.findManyParaListagem({ where, skip: 0, take })`;
  - `bispoRepository.findManySemPessoa({ take })` (`pessoaId: null`, `orderBy: createdAt desc`);
  - `presbiteroRepository.findManySemPessoa({ take })` (idem);
  - `pessoaVisitanteRepository.findManyAtivos({ take })` (inalterado).
- `take = skip + limit` em cada fonte; o merge ordena por `createdAt desc`, desempata por `origem` e `id`, fatia `[skip, skip + limit]` e serializa. O over-fetch é aceitável pelo volume baixo e já é o padrão atual.
- Cada fonte contribui com um item:
  - `pessoa` → `serializePessoaResponse(...)` + `origem: 'PESSOA'`;
  - `bispo` → `serializeBispoResponse(...)` + `origem: 'BISPO'`;
  - `presbitero` → `serializePresbiteroResponse(...)` + `origem: 'PRESBITERO'`;
  - `pessoaVisitante` → `serializePessoaVisitanteResponse(...)` + `origem: 'PESSOA_VISITANTE'`.
- O enrich com a API São Pedro continua restrito às pessoas; bispos, presbíteros e visitantes são serializados localmente.

### 2. Deduplicação de clero vinculado

- `findManySemPessoa` filtra `pessoaId: null`. Registros criados pela projeção automática (change 3) têm `pessoaId` e não entram na listagem, porque a pessoa já aparece como `PESSOA`.
- Alternativa considerada: incluir todos e deixar o cliente deduplicar. Rejeitada porque o mesmo indivíduo apareceria duas vezes com dados parciais diferentes.
- Consequência aceita: a listagem não expõe o id do registro de clero vinculado. Uma evolução futura pode incluir o vínculo no detalhe de `GET /pessoa/:id`.

### 3. Filtros e detalhe

- `cpf`/`externalId` continuam no controller e não passam por `findAll`; portanto não retornam clero nem visitantes.
- `GET /pessoa/:id` continua exclusivo de `pessoa`; o detalhe de clero é `GET /bispo/:id`/`GET /presbitero/:id`.

### 4. Testes

- Unitários de `PessoaService.findAll`: lista mista, item de bispo, item de presbítero, visitante ainda presente, deduplicação de `pessoaId`, paginação entre origens e ordenação.
- E2E de `GET /pessoa`: pessoas + bispo + presbítero + visitante, origens corretas, item vinculado ausente, filtros `cpf`/`externalId` sem clero nem visitantes.

## Risks / Trade-offs

- **Over-fetch de quatro fontes** → volume baixo e `limit` padrão de 50; evolução para view/`UNION` se necessário.
- **Ordem e desempate** → `createdAt` pode empatar; o desempate por `origem`/`id` garante página determinística.
- **Deduplicação esconde o id do clero vinculado** → aceito; o detalhe de clero continua acessível por rota própria, e o vínculo pode ser exposto no detalhe de pessoa no futuro.
- **Dependência da API São Pedro** → a listagem inteira continua falhando se a API externa falhar, como hoje; fora do escopo criar fallback.

## Migration Plan

1. Implementar a busca das novas fontes e o merge; rodar testes unitários.
2. Atualizar a suíte e2e da listagem; rodar `npm run test:e2e`.
3. Deploy: mudança apenas de código/API, sem migration.
4. Rollback: reverter o código; nenhum dado é alterado.

## Open Questions

Nenhuma.