# INT-01.1 - Spike: Conta Azul API v2 (OAuth 2.0 and financial endpoints)

- **Date:** 2026-11-30
- **Task:** INT-01.1 (RF-09), related questions Q-03 and Q-04
- **Method:** public documentation only. No credentials exist, so no call was made to the real API.
  Everything marked **unverified** must be confirmed with a real (or development) app before
  INT-01.2 starts.

## Summary

- The API v2 is REST + JSON at `https://api-v2.contaazul.com`, authenticated with OAuth 2.0
  Authorization Code flow. Each office (Conta Azul tenant) authorises our app once; we then keep an
  access token and a refresh token per office.
- Everything the `financeiro` template needs is available read-only: receivable and payable
  installments with filters by due, competence, payment and change date; categories (with type
  RECEITA/DESPESA); financial accounts; current balance per account; a change feed.
- Two gaps against our canonical columns: the search endpoints do **not** return the payment date
  or the financial account of an installment. Both come from the installment detail endpoint (one
  extra call per paid installment) or from a design choice to drop them (see Q-A).
- The developer portal mentions development apps that receive fictitious data, which may answer
  Q-04 better than the "production only" blog post. **Unverified.**
- Rate limits are not documented officially; every operation declares HTTP 429. Third-party posts
  quote 50 requests per minute and 10 per second. **Unverified.**
- Estimate update: INT-01.2 6 h -> 8 h, INT-01.3 4 h -> 6 h (reasons below).

## Sources

- Developer portal overview: https://developers.contaazul.com/
- Financial APIs reference:
  https://developers.contaazul.com/docs/financial-apis-openapi/v1/retornaroslancamentosdecontasareceberpelofiltro
- Financial APIs OpenAPI spec: https://developers.contaazul.com/_bundle/docs/financial-apis-openapi.yaml
- Authorization request: https://developers.contaazul.com/requestingcode
- Third-party guide (token endpoint, rate limits; not official):
  https://www.robertodiasduarte.com.br/?p=98563
- Blog post behind Q-04 (no sandbox):
  https://contaazul.com/blog/api-conta-azul-integracoes-para-o-seu-negocio/

## Findings

### App registration and cost

- Apps are created in the Conta Azul Developer Portal, which issues a `client_id` and
  `client_secret` and stores the registered `redirect_uri`. The redirect URI must match exactly.
- The portal distinguishes development and production apps. Production apps get a ready-made
  authorization URL.
- No price for API access was found in public pages. Each office already pays for its Conta Azul
  plan; whether every plan includes API access is **unverified**.
- Whether a production app needs a review or partner agreement with Conta Azul is **unverified**.

### OAuth 2.0

- Authorize: `https://login.contaazul.com/#/oauth/authorize?response_type=code&client_id=...`
  `&redirect_uri=...&state=...&scope=openid+profile+aws.cognito.signin.user.admin`.
- The scope is fixed and grants **administrator** access to the office's Conta Azul account. There
  is no read-only scope. This matters for security (Q-C).
- The user who authorises logs in with an ERP account (the office or its client), not the developer
  account.
- Token: `POST https://auth.contaazul.com/oauth2/token` with HTTP Basic
  (`client_id:client_secret`), `grant_type=authorization_code` and later
  `grant_type=refresh_token`. Source is third-party; **unverified**.
- Token lifetime: the response carries `expires_in`; the value is not documented publicly. The
  scope names point to AWS Cognito, where access tokens usually last 1 hour and refresh tokens up to
  30 days by default, without rotation. **Unverified**; the refresh token lifetime decides whether
  an office has to re-authorise periodically.

### Financial endpoints (read)

All list endpoints share the envelope `{ itens_totais, itens, totais }` and paginate with `pagina`
(from 1) and `tamanho_pagina` (enum 10, 20, 50, 100, 200, 500, 1000).

- `GET /v1/financeiro/eventos-financeiros/contas-a-receber/buscar` - receivable installments.
  Required: `pagina`, `tamanho_pagina`, `data_vencimento_de`, `data_vencimento_ate`. Optional:
  `data_competencia_*`, `data_pagamento_*`, `data_alteracao_*`, `valor_*`, `status` (PERDIDO,
  RECEBIDO, EM_ABERTO, RENEGOCIADO, RECEBIDO_PARCIAL, ATRASADO), ids of accounts, categories, cost
  centres and customers. Item: `id`, `descricao`, `data_vencimento`, `data_competencia`, `status`,
  `total`, `pago`, `nao_pago`, `data_criacao`, `data_alteracao`, `categorias[{id, nome}]`,
  `centros_custo[{id, nome}]`, `cliente{id, nome}`, `renegociacao`.
- `GET /v1/financeiro/eventos-financeiros/contas-a-pagar/buscar` - payable installments. Same
  filters except customers; item has `fornecedor` instead of `cliente`.
- `GET /v1/financeiro/eventos-financeiros/parcelas/{id}` - installment detail, including
  `conta_financeira`, `data_pagamento_previsto`, `valor_pago` and `baixas[]` (each with
  `data_pagamento`, `valor_composicao`, `conta_financeira`).
- `GET /v1/financeiro/eventos-financeiros/alteracoes` - events changed between `data_inicio` and
  `data_fim` (date-time, GMT-3). Useful for incremental loads. The docs say it returns ids, the
  schema says full events: **unverified**.
- `GET /v1/categorias` - `pagina`, `tamanho_pagina` and `permite_apenas_filhos` are required.
  Item: `id`, `nome`, `categoria_pai`, `tipo` (RECEITA/DESPESA), `entrada_dre`.
- `GET /v1/financeiro/categorias-dre` - DRE structure; may be useful later for a DRE view.
- `GET /v1/conta-financeira` - financial accounts: `id`, `nome`, `tipo`, `banco`, `ativo`.
- `GET /v1/conta-financeira/{id}/saldo-atual` - `{ saldo_atual }`, current balance only.
- `GET /v1/financeiro/eventos-financeiros/saldo-inicial` - initial balances for a period.
- `GET /v1/financeiro/transferencias` - transfers between accounts (must not count as revenue or
  expense).

### Limits, errors and changes

- Every operation declares `429 Too Many Requests`; no quota, window or `Retry-After` header is
  documented. Third-party figure: about 50 requests per minute and 10 per second (**unverified**).
- The spec announces a breaking change on 2026-10-18 for the create (POST) endpoints. It does not
  affect a read-only connector, but shows that the API changes with short notice: pin the fields we
  read and fail loudly on schema drift.
- Dates are GMT-3 in filters; amounts are JSON numbers (doubles). We convert to `DECIMAL(18, 2)` on
  load, as the CSV path already does.

### Sandbox (Q-04)

The authorization page says development apps use `https://www.contaazul.com` as test URL and
"receive fictitious data". The blog post linked in Q-04 says there is no sandbox. Both may be true
(a development app on a normal account). **Unverified** until we register a development app.

## Mapping to canonical columns

Canonical columns of the `financeiro` template (`schemas/cliente.schema.json`, `colunas_financeiro`),
loaded by `pipeline/ingest.py`:

- `id_lancamento` <- installment `id` (uuid). Prefix with `r:`/`p:` is not needed; ids are unique.
- `dt_competencia` <- `data_competencia`.
- `dt_vencimento` <- `data_vencimento` (required by the schema; always present).
- `dt_pagamento` <- `baixas[].data_pagamento` from the installment detail; **not** in the search
  result. With partial payments (RECEBIDO_PARCIAL) there are several dates; we take the last one or
  emit one row per `baixa` (Q-A).
- `vl_lancamento` <- `total` (open + paid). For cash basis, `pago` or the `baixas` amounts fit
  better; depends on Q-02.
- `tp_lancamento` <- endpoint: `contas-a-receber` = receita, `contas-a-pagar` = despesa (same
  values the CSV path uses).
- `nm_categoria` <- `categorias[].nome`. An installment can have several categories (rateio); the
  search result does not give the amount per category. **Unverified** whether the detail does.
- `nm_conta` <- `conta_financeira` from the installment detail, joined to `/v1/conta-financeira`
  for the name; not in the search result.
- `nm_contraparte` <- `cliente.nome` / `fornecedor.nome`.

Not mapped today but available: `status` (useful for `contas_*_vencidas`, which today are derived
from dates), cost centres, current balance per account.

## Proposed connector design (INT-01.2 / INT-01.3)

Runs in the tax-reform-saas daily GitHub Actions job (ADR 004 here, ADR 010 there). Outline only;
nothing here is built in this spike.

1. **Source type:** add `contaazul` to `fonte.tipo` (already reserved in the schema). The connector
   writes the same `raw_financeiro` table and rejects table as the CSV path, so dbt does not change.
2. **Per office, per run:** load the office's refresh token, call the token endpoint, store the new
   refresh token if one comes back, then read with the access token.
3. **Window:** full load of the last 24 months by due date on first run; afterwards use `alteracoes`
   for the last 2 days (overlap) and re-fetch changed installments. Fallback: full window daily if
   `alteracoes` proves unreliable (volume for a small office is a few thousand rows).
4. **Calls:** receivables and payables search with `tamanho_pagina=1000`, categories and accounts
   once, then the installment detail only for paid installments (for `dt_pagamento`/`nm_conta`).
5. **Throttling:** client-side limit at 40 requests per minute, exponential backoff on 429 and 5xx,
   a hard stop per office so one office cannot exhaust the job time.
6. **Testing without real data (Q-04):** recorded responses from a development app, anonymised
   into fictional fixtures (`@example.com`, fake names), replayed in pytest with an HTTP mock. No
   network in CI.
7. **Failure isolation:** one office failing (revoked token, 401) does not fail the others; the job
   reports which office needs re-authorisation.

## Risks

- **Administrator scope:** a leaked token gives full write access to an office's books, not only
  read. Highest risk; affects where tokens live (Q-C).
- **Refresh token expiry:** if refresh tokens expire (e.g. 30 days) and do not rotate on use, every
  office must re-authorise periodically; if they rotate, a failed write of the new token locks the
  office out. Both need handling in INT-01.3.
- **N+1 calls for payment data:** cash basis (Q-02) needs the installment detail per paid item;
  with ~50 req/min a large office could take many minutes.
- **Rateio:** multi-category installments without amounts per category would distort
  `top_categorias`.
- **API drift:** recent breaking changes with weeks of notice.
- **No official rate limit:** the job could be throttled in ways we cannot predict.

## Estimate update

- **INT-01.2 (connector): 6 h -> 8 h.** Extra for the installment detail calls, pagination,
  throttling and fixture recording/anonymisation.
- **INT-01.3 (token refresh and secrets): 4 h -> 6 h.** Extra for the authorisation callback flow
  (one-time per office), refresh token persistence with rotation and the re-authorisation report.
  If tokens are stored in the SaaS database (option 2 of Q-C) part of this moves to tax-reform-saas.
- Prerequisite not estimated before: registering a development app and recording responses (about
  1 h, needs Thales's Conta Azul account, see Q-B).

## Questions for Thales

All answered on 2026-11-30. Q-A, Q-B and Q-D (with Q-02) are recorded in
[ADR 005](../adr/005-conta-azul-connector-cash-basis.md); Q-C in
[tax-reform-saas ADR 011](https://github.com/thalesreiser/tax-reform-saas/blob/develop/docs/adr/011-conta-azul-token-storage.md).

### Q-A: payment date and account per installment

- **Decided (2026-11-30):** option 1, because the default is cash basis. See ADR 005.

- **Option 1:** call the installment detail for every paid installment. Full data; more calls.
- **Option 2:** use only the search result; `dt_pagamento` and `nm_conta` stay empty for Conta
  Azul sources. Fast, but no cash-basis view or account breakdown.
- **Recommendation:** decide together with Q-02. If cash basis is chosen, option 1; otherwise
  option 2 first and add details later.

### Q-B: development app and test account (Q-04)

- **Decided (2026-11-30):** a third option: no real API access until a pilot needs it. Build from
  the published spec with synthetic fixtures; the pilot runs on CSV/XLSX exports; never use a
  prospect or pilot office account before a signed data processing agreement. See ADR 005.

- **Option 1:** Thales registers a development app in the Conta Azul Developer Portal with his own
  account and checks whether it receives fictitious data.
- **Option 2:** use a pilot office's account with its written consent, recording and anonymising
  responses.
- **Recommendation:** option 1 first; it costs nothing if available and keeps real data out.

### Q-C: where the tokens live (security)

- **Decided (2026-11-30):** option 2; the encryption key is in the platform secrets, never in
  GitHub secrets per office. See tax-reform-saas ADR 011.

- **Option 1:** GitHub Actions secrets per office in the tax-reform-saas repository. Simple, but
  rotating refresh tokens cannot be written back by the job without a privileged token, and adding
  an office requires a repository change.
- **Option 2:** encrypted column in the SaaS Postgres (per office, under row-level security), key in
  a single Actions secret. Supports rotation and self-service authorisation; more code.
- **Option 3:** an external secret manager (e.g. Cloudflare or a cloud vault). Best isolation; a
  new provider and possible cost.
- **Recommendation:** option 2, because rotation and per-office onboarding are likely needed and
  the SaaS already isolates offices. This is a security decision and needs an ADR in tax-reform-saas.

### Q-D: incremental vs full daily load

- **Decided (2026-11-30):** option 1 for the pilot; option 2 later if limits require it. See
  ADR 005.

- **Option 1:** full window (24 months) daily. Simple and self-healing; more calls.
- **Option 2:** incremental via `alteracoes` with an overlap. Fewer calls; depends on an endpoint
  whose response shape is unverified.
- **Recommendation:** option 1 for the pilot, option 2 once volume or rate limits require it.
