# painel-clientes

Painel financeiro por cliente para escritórios contábeis com BPO financeiro. O escritório envia os
arquivos que o cliente já exporta do sistema dele (CSV ou XLSX) e recebe um painel pronto, montado a
partir de um arquivo JSON de configuração (template `financeiro`).

**Demo ao vivo:** <https://painel-demo-b34.pages.dev> (empresa e números fictícios).

<!-- GIF da demo: será gravado pelo Thales e adicionado aqui. -->

Este repositório público contém apenas o código e as demos com dados fictícios. As configurações e os
dados reais de clientes ficam fora dele ([ADR 003](docs/adr/003-public-code-private-config.md)).

## O que o painel mostra

- **KPIs do período:** receita, despesa, resultado e margem.
- **Resultado mensal:** receitas e despesas mês a mês.
- **Fluxo de caixa:** realizado x previsto, dia a dia.
- **Vencidos:** contas a pagar e a receber em atraso.
- **Filtro de período** aplicado a todo o painel.
- **Versão para impressão**, para levar o painel para a reunião com o cliente.

## Arquitetura

Todo o fluxo roda no GitHub Actions; nada depende de um servidor próprio.

```mermaid
flowchart LR
  A[CSV / XLSX do cliente] --> B[Ingestão em Python]
  B --> C[dbt + DuckDB]
  C --> D[JSON por cliente]
  D --> E[Site Astro + ECharts]
  E --> F[Cloudflare Pages]
```

- `pipeline/`: ingestão e validação dos arquivos e gerador dos dados fictícios da demo.
- `dbt/`: modelos e testes das regras de negócio, em DuckDB.
- `clientes/`: configuração de cada painel (só demos, validadas por `schemas/`).
- `web/`: site estático em Astro com gráficos ECharts.

## Stack

Python (uv, Ruff, pytest) · dbt + DuckDB · Node.js 24 · Astro · ECharts · TypeScript · GitHub
Actions · Cloudflare Pages.

## Qualidade e CI

Cada pull request para `develop` roda o CI, e o merge só acontece com o check `ci-ok` verde:

- commitlint (Conventional Commits com o ID da tarefa);
- Ruff, formatação e pytest no Python;
- `dbt build` com os dados fictícios de cada demo;
- validação dos JSON de `clientes/` contra o schema;
- ESLint, Prettier, checagem de tipos, testes e build do site;
- gitleaks no histórico e CodeQL.

O workflow `Deploy demo` gera os dados, roda o dbt, faz o build e publica a demo no Cloudflare Pages.

## Próximos passos

O painel vai virar um módulo de um SaaS maior para escritórios contábeis
([ADR 004](docs/adr/004-dashboard-inside-tax-reform-saas.md)). A ingestão em Python e os modelos dbt
seguem como estão; a camada web é reescrita dentro do SaaS. O site Astro deste repositório fica como
demo pública.

## Desenvolvimento

Os comandos abaixo rodam no CI; veja [CONTRIBUTING.md](CONTRIBUTING.md) e
[CLAUDE.md](CLAUDE.md) para o fluxo de trabalho.

- `make install`: `uv sync` e `npm ci`.
- `make lint`: Ruff, ESLint e Prettier.
- `make test`: pytest.
- `make demo`: `dbt build` nas demos e build do site.

## Documentação

- [Visão e escopo](docs/01-vision-and-scope.md)
- [Requisitos](docs/02-requirements.md)
- [Questões em aberto](docs/03-open-questions.md)
- [Plano de desenvolvimento](docs/development-plan.md)
- [Runbook da demo](docs/runbook-demo.md)
- [Decisões (ADRs)](docs/adr/)
