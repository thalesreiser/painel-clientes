# 004 - Dashboard becomes a module of tax-reform-saas

- **Status:** accepted
- **Date:** 2026-11-30
- **Decided by:** Thales Reiser
- **Reference:** DEC-01 option (c); supersedes parts of ADR 001 and ADR 002

## Context

The dashboard and tax-reform-saas sell to the same customer: accounting offices. Thales wants one
product, not two. tax-reform-saas already has what the dashboard would otherwise build: organisations
per office, authentication, billing, Postgres with row-level security per office and a Nuxt 4 web app.
The public `financeiro` demo is due on 2026-12-18 for the prospecting meetings and its base is already
built in Astro.

## Options considered

1. **Demo now in Astro, dashboard inside the SaaS in January:** the 18/12 demo is not at risk; the Python
   ingestion and the dbt models carry over; only the web layer is rebuilt in Nuxt.
2. **Build directly inside the SaaS now:** one product from day one, but the 18/12 demo and the 08/01
   pilot are at risk.

## Decision

Option 1. The `entregas` template (carriers) is out of scope: the SaaS serves accounting offices only.

## Consequences

- The Astro site in `web/` is the public demo only. It is not deployed per client and has no login;
  ADR 002 (Cloudflare Access per client) no longer applies to production.
- Chart option builders and formatting helpers stay framework-agnostic TypeScript so they move to Nuxt
  (vue-echarts takes the same options).
- The ingestion (`pipeline/`) and the dbt models stay; in January the marts are loaded into the SaaS
  Postgres, isolated per office. dbt models avoid DuckDB-only SQL where a portable form exists.
- Real client data lives in the SaaS database, never in this repository (ADR 003 still holds).
- Removed from the plan: DAD-02.3, WEB-02.2, the `entregas` demo and schema option. WEB-03.1 and the
  per-client scheduled deploy (EST-03.2) are replaced by an integration track in tax-reform-saas, to be
  planned there with its own ADR.
