# Runbook: public demo on Cloudflare Pages

The workflow `.github/workflows/deploy-demo.yml` builds the `demo-bpo` demo exactly like CI (demo
data, ingest, `dbt build`, mart export when available, site build) and publishes `web/dist` to the
Cloudflare Pages project `painel-demo`:

- **Push to `main`:** production deploy.
- **Pull request from this repository:** preview deploy; the preview URL is commented on the PR.
- **Pull requests from forks and Dependabot:** no deploy (they get no secrets).

Until both secrets below exist, the deploy job succeeds with a warning and publishes nothing. The
Pages project is created through the Cloudflare API on the first deploy if it does not exist.

## One-time setup (Thales)

1. In the Cloudflare dashboard, open **My Profile > API Tokens > Create Token > Create Custom
   Token** and grant only **Account > Cloudflare Pages > Edit**, restricted to your account. Set an
   expiry date you will remember to renew.
2. Copy the **Account ID** from the Workers & Pages overview page.
3. Store both as repository secrets. Run each command without a value and paste it at the prompt
   (stdin), so it never lands in your shell history:

   ```sh
   gh secret set CLOUDFLARE_API_TOKEN --repo thalesreiser/painel-clientes
   gh secret set CLOUDFLARE_ACCOUNT_ID --repo thalesreiser/painel-clientes
   ```

4. Re-run the latest **Deploy demo** workflow (or push to a PR) and check that the deploy job
   prints a URL instead of the warning.

Never paste the token in a chat, an issue, a PR, a commit or any file in this repository. If it
leaks, revoke it in Cloudflare and create a new one.

## Rotating the token

Create a new token with the same permission, run `gh secret set CLOUDFLARE_API_TOKEN` again and
delete the old token in Cloudflare.
