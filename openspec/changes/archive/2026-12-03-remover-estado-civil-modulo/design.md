# Design

## Context

Estado civil é hoje representado de duas formas sobrepostas: (1) a tabela `estadoCivil` no Prisma, populada apenas por seed com 5 valores fixos, exposta via `GET /estado-civil` e `GET /estado-civil/:id` e coberta por subject CASL e campos de auditoria; e (2) o `EstadoCivilEnum` da lib `neocatecumenal` (v2.6.9, **imutável neste change**), usado na validação (`@IsEnum(EstadoCivilEnum)` no `CreatePessoaDto`) e na serialização (`ESTADO_CIVIL_MAP[external.estadoCivil]`). Nenhum model referencia a tabela por FK (grep por `estadoCivilId` não retorna nada); os mappers de pessoa enviam à API externa apenas o código de uma letra (`substring(0,1).toUpperCase()`).

Achados que condicionam a remoção (verificado neste repositório e na lib):

- `EstadoCivilEnum` da lib tem **exatamente 3 valores** (`SOLTEIRO`, `CASADO`, `VIUVO`), e esta é a decisão de domínio: **não** se altera a lib; `DIVORCIADO` e `NAO_INFORMADO` saem do domínio da API.
- A tabela tem 5 valores (`SOLTEIRO(A)`, `CASADO(A)`, `VIUVO(A)`, `DIVORCIADO(A)`, `NÃO INFORMADO`).
- A API externa sao-pedro mantém 5 códigos de uma letra (`S/C/D/V/N` — `pessoas/models.py`); os códigos `D` e `N` ficam **sem correspondência** no enum e serializam `estadoCivil` como `undefined`.
- `ESTADO_CIVIL_MAP` referencia `EstadoCivilEnum.DIVORCIADO` e `EstadoCivilEnum.NAO_INFORMADO`, que não existem → `npx tsc --noEmit` falha com `TS2339` em `src/commons/enums/enums.ts`. O build atual já está quebrado nesse ponto.
- O módulo `EstadoCivilModule` é importado em `app.module.ts`, `configuracoes.module.ts` e `pessoa.module.ts`, mas **nenhum provider de produção injeta `EstadoCivilService`** (apenas specs o mockam) — a importação em `pessoa.module.ts` é dependência morta.
- A tabela só é referenciada pelo model `user` via relações de auditoria (`estadosCivisCadastrados`/`estadosCivisAtualizados`).

## Goals / Non-Goals

**Goals:**

- Remover tabela, seed, módulo, endpoints, subject CASL, entrada no `MODEL_NAME_MAP` e testes/mocks órfãos de estado civil.
- Deixar o estado civil representado exclusivamente por `EstadoCivilEnum` (3 valores), com validação e serialização consistentes e restritas a `SOLTEIRO`, `CASADO`, `VIUVO`.
- Destravar o build (`tsc --noEmit` verde) corrigindo `ESTADO_CIVIL_MAP`.

**Non-Goals:**

- Não alterar o contrato da API sao-pedro (códigos de uma letra `S/C/D/V/N` continuam vindo dela; `D`/`N` são ignorados na serialização).
- Não alterar a lib `neocatecumenal` (permanece na `2.6.9` com 3 valores).
- Não migrar dados: a tabela é estática e sem FK, não há dado de negócio a preservar.
- Não mexer em `escolaridade` (mesmo padrão de tabela de configuração, porém fora do escopo desta proposta — ver Open Questions).

## Decisions

### 1. Domínio restrito aos 3 valores do enum (sem mudança na lib)

**Decisão:** a lib `neocatecumenal` NÃO é alterada; `EstadoCivilEnum` permanece com `SOLTEIRO`, `CASADO`, `VIUVO`. O domínio da API passa a ter exatamente esses 3 valores.

**Por quê:** a lib é a fonte canônica compartilhada e não será estendida neste change. Como a tabela será removida, `DIVORCIADO` e `NAO_INFORMADO` deixam de existir na API; a validação (`@IsEnum`) já os rejeita hoje — o comportamento só se torna intencional e documentado.

**Alternativa considerada:** estender o enum na lib para 5 valores — rejeitada pelo dono do domínio; a lib fica como está.

### 2. `ESTADO_CIVIL_MAP` type-safe restrito a 3 códigos

**Decisão:** reescrever o mapa com apenas as chaves `S`, `C` e `V`, tipado como `Partial<Record<string, EstadoCivilEnum>>` (ou equivalente com union `'S' | 'C' | 'V'` + acesso seguro), retornando `undefined` para `D`/`N`.

**Por quê:** mantém a leitura type-safe (corrige o TS2339), preserva o contrato com a API externa (`S/C/V` mapeiam; `D/N` caem no `undefined` conforme a spec) e não esconde a regra de mapeamento.

**Alternativa considerada:** derivar o mapa via `Object.values(EstadoCivilEnum)` + primeira letra; descartada por gerar códigos ambíguos/incorretos (e por não cobrir futuros valores).

### 3. Remoção da tabela via migration única

**Decisão:** remover `model estadoCivil` e as relações `estadosCivisCadastrados`/`estadosCivisAtualizados` de `user` no `schema.prisma`, gerar migration com `prisma migrate dev` (DROP TABLE + remoção de índices/FK), e remover o bloco `estadoCivil()` do `seed.ts` e os inserts de `prisma/data/all-datas.sql`. A tabela não tem dados de negócio referenciados, então o `DROP` é seguro.

**Por quê:** elimina o custo de auditoria/seed/CASL sem preservar nada.

### 4. Ordem de remoção no código

**Decisão:** remover primeiro o que torna o deploy inválido (subject CASL e regras `read` em `permissoesSecretaria` e `grantReadPessoaDiocese`, imports em `app.module.ts`, `configuracoes.module.ts`, `pessoa.module.ts`), depois o módulo em si e os artefatos de teste, por último a entrada de `MODEL_NAME_MAP`.

**Alternativa considerada:** TDD com teste primeiro para uma mudança puramente destrutiva não se aplica; em vez disso, cada remoção é validada por `tsc --noEmit`, `npm run test` e `npm run test:e2e` rodando verdes após o passo.

## Risks / Trade-offs

- **[Dados existentes com `D`/`N` na base externa]** → Pessoas divorciadas/não informadas serializam `estadoCivil` como `undefined` na resposta da API. Mitigação: é a decisão de domínio assumida (3 valores); nenhuma informação é destruída em banco — apenas não é exposta. Ainda assim, é um comportamento observável: cobertura de teste garante o `undefined` esperado e o e2e de serialização documenta.
- **[Breaking change para o frontend]** → Clientes que consomem `GET /estado-civil` para popular dropdown quebram. Mitigação: coordenar com o consumidor (lista estática derivada do enum) e registrar breaking change na proposal. Endpoints removidos retornam 404, comportamento padrão de rota inexistente.
- **[Build já quebrado por TS2339]** → O `tsc --noEmit` falha hoje; o design corrige no passo 2, mas qualquer PR intermediário deve manter o build verde.
- **[Mapa codificado pode divergir do enum no futuro]** → Garantia parcial via tipagem do mapa contra `EstadoCivilEnum`; o restante (chaves `S/C/V`) fica documentado na spec de serialização.

## Migration Plan

1. Reescrita do `ESTADO_CIVIL_MAP` (corrige build) — passo reversível e independente.
2. Remoção do módulo/endpoints/CASL/constants + `pessoa.module.ts` etc.
3. Remoção do model Prisma + migration `DROP TABLE` + seed/all-datas.
4. Limpeza de testes e mocks; `npm run test` e `npm run test:e2e` verdes; `openspec validate`.

**Rollback:** a remoção agrupa mudanças de código e uma migration; em caso de problema em staging, restaurar a migration com `prisma migrate` sobre o backup e reverter o PR da aplicação (não há migração de dados).

## Open Questions

- O frontend (repositório de UI) de fato consome `GET /estado-civil`? Se sim, confirma-se a necessidade de coordenação do breaking change; se não, a remoção é transparente.
- `escolaridade` segue o mesmo padrão (tabela seed + módulo GET-only + enum na lib) e poderia ser removida em uma proposta futura com o mesmo desenho — fora do escopo desta.
