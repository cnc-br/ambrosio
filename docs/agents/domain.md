# Domain Docs

Como as skills de engenharia devem consumir a documentação de domínio deste repositório ao explorar o código.

## Neste repositório: `docs/ai/`

A fonte de verdade do domínio é **[`docs/ai/`](../ai/)**. Antes de explorar o código, leia os arquivos relevantes:

- [`PROJECT_CONTEXT.md`](../ai/PROJECT_CONTEXT.md) — visão geral e objetivo do sistema
- [`ARCHITECTURE.md`](../ai/ARCHITECTURE.md) — arquitetura e padrões técnicos
- [`BUSINESS_RULES.md`](../ai/BUSINESS_RULES.md) — regras de negócio (IDs `PE-*`, `CO-*`, `EQ-*`)
- [`DOMAIN_GLOSSARY.md`](../ai/DOMAIN_GLOSSARY.md) e [`GLOSSARY/`](../ai/GLOSSARY/) — vocabulário
- [`DOMAIN_MODEL.md`](../ai/DOMAIN_MODEL.md) — entidades e relacionamentos
- [`PERMISSIONS.md`](../ai/PERMISSIONS.md) — papéis e autorização
- [`DECISIONS.md`](../ai/DECISIONS.md) — decisões já tomadas
- [`DATA_INTEGRITY.md`](../ai/DATA_INTEGRITY.md) — restrições e consistência
- [`WORKFLOW.md`](../ai/WORKFLOW.md) — fluxo de trabalho da IA

Se `docs/ai/` conflitar com código ou spec, sinalize o conflito em vez de escolher silenciosamente. Lacunas marcadas `[Pendente de explicação do usuario humano]` devem virar pergunta, não suposição.

As instruções genéricas abaixo (`CONTEXT.md`, `docs/adr/`) são fallback: neste repositório, `CONTEXT.md`/`CONTEXT-MAP.md`/`docs/adr/` não existem — use `docs/ai/`.

## Antes de explorar, leia estes

- **`CONTEXT.md`** na raiz do repositório, ou
- **`CONTEXT-MAP.md`** na raiz do repositório, se existir: ele aponta para um `CONTEXT.md` por contexto. Leia cada um relevante ao tópico.
- **`docs/adr/`**: leia os ADRs que tocam a área em que você está prestes a trabalhar. Em repositórios multi-contexto, verifique também `src/<context>/docs/adr/` para decisões com escopo de contexto.

Se algum desses arquivos não existir, **prossiga em silêncio**. Não sinalize a ausência; não sugira criá-los de antemão. A skill `/domain-modeling` (acessada via `/grill-with-docs` e `/improve-codebase-architecture`) os cria de forma preguiçosa quando termos ou decisões realmente são resolvidos.

## Estrutura de arquivos

Repositório de contexto único (a maioria dos repositórios):

```
/
├── CONTEXT.md
├── docs/adr/
│   ├── 0001-event-sourced-orders.md
│   └── 0002-postgres-for-write-model.md
└── src/
```

Repositório multi-contexto (presença de `CONTEXT-MAP.md` na raiz):

```
/
├── CONTEXT-MAP.md
├── docs/adr/                          ← decisões de todo o sistema
└── src/
    ├── ordering/
    │   ├── CONTEXT.md
    │   └── docs/adr/                  ← decisões específicas do contexto
    └── billing/
        ├── CONTEXT.md
        └── docs/adr/
```

## Use o vocabulário do glossário

Quando sua saída nomeia um conceito de domínio (no título de uma issue, uma proposta de refatoração, uma hipótese, um nome de teste), use o termo como definido em `CONTEXT.md`. Não derive para sinônimos que o glossário evita explicitamente.

Se o conceito de que você precisa ainda não está no glossário, isso é um sinal: ou você está inventando linguagem que o projeto não usa (reconsidere) ou há uma lacuna real (anote para `/domain-modeling`).

## Sinalize conflitos de ADR

Se sua saída contradiz um ADR existente, exponha isso explicitamente em vez de sobrescrever silenciosamente:

> _Contradiz o ADR-0007 (event-sourced orders), mas vale reabrir porque…_
