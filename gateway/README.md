# FOXY gateway

Cloudflare Worker that serves the private FOXY BOT source
(`littlefoxy067/f-1`) only to deployments with a valid license key.
Deployers never see the GitHub token; the loader never contains secrets.

## Routes

| Route | Auth | Returns |
|---|---|---|
| `GET /health` | none | `{ "ok": true }` |
| `GET /version` | license | latest commit SHA of `main` |
| `GET /download` | license | zip of `main` + `x-foxy-sha256` header |

License is sent as `Authorization: Bearer <key>`.

## Setup (owner only)

1. **GitHub token**: GitHub → Settings → Developer settings →
   Fine-grained tokens → Generate. Repository access: only
   `littlefoxy067/f-1`. Permissions: **Contents: Read-only**. Nothing else.
2. **Deploy the Worker**: `npx wrangler deploy` in this folder
   (creates `foxy-gateway` and the `deploy.litfoxy.space` custom domain),
   or paste `worker.js` into a new Worker in the Cloudflare dashboard
   and add the custom domain under Settings → Domains & Routes.
3. **Set secrets** (dashboard: Workers → foxy-gateway → Settings →
   Variables and Secrets, or `wrangler secret put`):
   - `GITHUB_TOKEN` — the fine-grained PAT from step 1
   - `LICENSE_KEYS` — JSON, e.g.
     `{"foxy-xxxx-yyyy": {"expires": "2027-01-01", "note": "customer name"}}`
4. **Issue keys**: add an entry to `LICENSE_KEYS` per customer. To
   revoke, delete the entry; to expire, set `expires`. Keys are never
   logged by the Worker.

Use long random keys (e.g. `foxy-` + 32 random characters). Rotating the
GitHub token only requires updating the Cloudflare secret — deployers
are unaffected.
