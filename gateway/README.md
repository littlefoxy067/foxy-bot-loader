# FOXY gateway

Cloudflare Worker that serves the private FOXY BOT source
(`littlefoxy067/f-1`) to deployments of the public loader. Deployers
never see the GitHub token. The loader's shared download key is baked
into the loader (encoded); only its SHA-256 hash lives in `worker.js`.
Optional per-customer license keys are also accepted if `LICENSE_KEYS`
is set.

## Routes

| Route | Auth | Returns |
|---|---|---|
| `GET /health` | none | `{ "ok": true }` |
| `GET /version` | download/license key | latest commit SHA of `main` |
| `GET /download` | download/license key | zip of `main` + `x-foxy-sha256` header |

Key is sent as `Authorization: Bearer <key>`. Keys are never logged.

## Setup (owner only)

1. **GitHub token**: GitHub → Settings → Developer settings →
   Fine-grained tokens → Generate. Repository access: only
   `littlefoxy067/f-1`. Permissions: **Contents: Read-only**. Nothing else.
2. **Deploy the Worker**: `npx wrangler deploy` in this folder
   (creates `foxy-gateway` and the `deploy.litfoxy.space` custom domain).
3. **Set the secret** (dashboard: Workers → foxy-gateway → Settings →
   Variables and Secrets, or `wrangler secret put GITHUB_TOKEN`):
   - `GITHUB_TOKEN` — the fine-grained PAT from step 1 (**only required secret**)
   - `LICENSE_KEYS` — optional JSON per-customer keys, e.g.
     `{"foxy-xxxx": {"expires": "2027-01-01", "note": "customer"}}`

Rotating the shared key: generate a new key, put its SHA-256 in
`SHARED_KEY_HASH` in `worker.js`, redeploy the Worker, and ship a
loader with the new key encoded. Old loaders stop working.
