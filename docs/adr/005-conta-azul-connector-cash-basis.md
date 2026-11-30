# 005 - Conta Azul connector: cash basis, payment detail, daily full load and test data

- **Status:** accepted
- **Date:** 2026-11-30
- **Decided by:** Thales Reiser
- **Reference:** Q-02; Q-04; Q-A, Q-B and Q-D of the
  [INT-01.1 spike](../spikes/INT-01.1-conta-azul-api.md); INT-01.2

## Context

The `financeiro` template can show entries by payment date (cash basis) or by due date (accrual
basis) (RN-01, Q-02). The dbt models already take a `regime` variable for this. The INT-01.1 spike
found that the Conta Azul search endpoints do not return the payment date or the financial account;
they come only from the detail of each installment (Q-A). It also left open whether the connector
reads the whole window every day or only the changes (Q-D), and how to test without real data,
since the API has no sandbox (Q-B, Q-04).

## Options considered

Q-02, basis of the `financeiro` template:

1. **Fixed cash basis** for every client.
2. **Fixed accrual basis** for every client.
3. **Setting per client**, with a default.

Q-A, payment date and account:

1. **Fetch the detail of each paid installment:** full data, one extra call per paid installment.
2. **Search result only:** `dt_pagamento` and `nm_conta` stay empty for Conta Azul sources.

Q-D, daily load:

1. **Full reload of the 24-month window every day:** simple and self-healing; more calls.
2. **Incremental via `alteracoes`** with an overlap: fewer calls; response shape unverified.

Q-B, test data:

1. **Development app on Thales's own account**, checking whether it receives fictitious data.
2. **A pilot office's account** with written consent, recording and anonymising responses.
3. **No real API access until a pilot needs it:** build from the published spec with synthetic
   fixtures.

## Decision

- **Q-02:** option 3. Cash or accrual is a setting per client; the default is cash (`caixa`), as
  already implemented through the dbt variable `regime`.
- **Q-A:** option 1. Because the default is cash basis, the connector fetches the detail of each
  paid installment to get the payment date and the financial account.
- **Q-D:** option 1 during the pilot. The connector reloads the 24-month window daily; the
  incremental load via `alteracoes` is added later only if volume or rate limits require it.
- **Q-B:** option 3. No real API access until a pilot needs it. The connector is written from the
  published OpenAPI spec and tested with synthetic fixtures in the spec's shape; the pilot runs on
  CSV/XLSX exports. A prospect or pilot office account is never used before a signed data
  processing agreement.

## Consequences

- INT-01.2 includes the installment detail calls, client-side throttling and backoff on 429.
- The first-run/incremental split in the spike's proposed design is dropped for the pilot; every run
  reads the full window.
- Where the tokens live (Q-C) is decided in
  [tax-reform-saas ADR 011](https://github.com/thalesreiser/tax-reform-saas/blob/develop/docs/adr/011-conta-azul-token-storage.md).
- No development app is registered and no responses are recorded for now; the 1 h prerequisite in
  the spike is dropped. Fixtures may differ from real responses, so the first real connection
  (after a signed agreement) includes a check of the response shapes.
