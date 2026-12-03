# Proposal

## Why

A tabela `estadoCivil` e o módulo `estadocivil` duplicam um domínio que já é um conjunto fechado e estático representado pelo enum `EstadoCivilEnum` da lib `neocatecumenal`. A tabela é populada apenas por seed (5 registros fixos), não possui nenhuma FK de outros modelos, é exposta somente por endpoints GET de consulta (`GET /estado-civil` e `GET /estado-civil/:id`) e ainda obriga a manter campos de auditoria, subject CASL, entry no `MODEL_NAME_MAP` e seed — tudo sem valor prático, enquanto o estado civil real flui pela API externa sao-pedro como código de uma letra mapeado para `EstadoCivilEnum`. Manter essa estrutura é custo de manutenção sem benefício.

## What Changes

- **Remove o contrato de API** (**BREAKING**): os endpoints `GET /estado-civil` e `GET /estado-civil/:id` deixam de existir; qualquer cliente que consuma a lista estática de estados civis precisa migrar para uma lista derivada de `EstadoCivilEnum`.
- **Remove o modelo e a tabela `estadoCivil`**: model Prisma, relações de auditoria em `user` e migration de `DROP TABLE` (com os campos de auditoria e índices).
- **Remove o módulo `estadocivil`**: arquivos `src/configuracoes/estado-civil/` e imports em `app.module.ts`, `configuracoes.module.ts` e `pessoa.module.ts` (este último é dependência morta — nenhum provider injeta `EstadoCivilService`).
- **Remove o subject CASL `estadoCivil`** e as regras `can('read', 'estadoCivil')` em `casl-ability.service.ts`.
- **Restringe o domínio aos 3 valores do enum**: `EstadoCivilEnum` da lib `neocatecumenal` (v2.6.9) contém apenas `SOLTEIRO`, `CASADO` e `VIUVO`; o estado civil da API passa a tratar exatamente esses três valores, e `DIVORCIADO`/`NÃO INFORMADO` saem do domínio (decisão assumida neste change).
- **Corrige `ESTADO_CIVIL_MAP`**: hoje referencia `EstadoCivilEnum.DIVORCIADO` e `EstadoCivilEnum.NAO_INFORMADO`, que NÃO existem no enum instalado — o `tsc --noEmit` já acusa `TS2339` nesses pontos. O mapa deve ser reescrito de forma type-safe contendo apenas as chaves `S`, `C` e `V`; os códigos `D` e `N` vindos da API externa ficam sem correspondência (serializam como `undefined`).
- **Não altera a lib**: `cnc-br/neocatecumenal` permanece na `2.6.9`, sem nova versão, sem mudança no enum.
- **Remove seed e dados de apoio**: função `estadoCivil()` em `prisma/seed.ts` e inserts em `prisma/data/all-datas.sql`.
- **Remove artefatos de teste**: e2e `test/configuracoes/estado-civil.e2e-spec.ts` e mocks órfãos de `EstadoCivilService` em `pessoa.controller.spec.ts` e `users.controller.spec.ts`.
- **Remove a entrada `estadocivil: 'Estado Civil'`** do `MODEL_NAME_MAP` em `src/commons/constants/constants.ts`.

## Capabilities

### New Capabilities

- `estado-civil`: representação de estado civil exclusivamente por `EstadoCivilEnum` (3 valores: `SOLTEIRO`, `CASADO`, `VIUVO`), sem tabela própria nem endpoints dedicados — define a ausência de contrato de API para estado civil, a cobertura dos valores no enum e a validação/serialização dos dados de pessoa a partir desse enum.

### Modified Capabilities

Nenhuma — não existe spec atual que cubra os endpoints de configuração de estado civil.

## Impact

- **Código**: remoção de `src/configuracoes/estado-civil/*`; imports em `src/app.module.ts`, `src/configuracoes/configuracoes.module.ts`, `src/pessoa/pessoa.module.ts`; subject e regras em `src/casl/casl-ability/casl-ability.service.ts`; reescrita de `src/commons/enums/enums.ts` (`ESTADO_CIVIL_MAP`); remoção em `src/commons/constants/constants.ts`.
- **Banco**: remoção do model `estadoCivil` no `prisma/schema.prisma`, remoção das relações de auditoria no model `user`, migration `DROP TABLE "estadoCivil"` e ajustes em `prisma/seed.ts` e `prisma/data/all-datas.sql`.
- **API**: remoção de `GET /estado-civil` e `GET /estado-civil/:id` (**BREAKING** para consumidores do dropdown estático; migração para lista derivada do enum). `POST/PATCH /pessoa` continua aceitando apenas os 3 valores do enum (`SOLTEIRO`, `CASADO`, `VIUVO`); `DIVORCIADO` e `NAO_INFORMADO` passam a ser rejeitados na validação, e os códigos externos `D`/`N` serializam `estadoCivil` como `undefined`.
- **Dependências**: nenhuma — `neocatecumenal` permanece na `2.6.9`; a lib não é alterada.
- **Testes**: remoção do e2e de estado civil; limpeza de mocks órfãos; casos para o mapa type-safe (3 chaves) e para a validação que rejeita `DIVORCIADO`/`NAO_INFORMADO`.
- **Documentação**: `AGENTS.md` (assinatura de modelos novos), specs (`estado-civil`) e aviso de breaking change para o frontend.
