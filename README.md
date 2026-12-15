# FOXY BOT — deployment loader

Deploy FOXY BOT on your own host with a license key. This repo contains
only a small loader: on start it downloads the current FOXY BOT build
from the FOXY gateway (`https://deploy.litfoxy.space`) using your license
key, then runs it. Redeploy/restart to pick up the latest version —
your settings and session data are preserved across updates.

## You need

- A **license key** from FOXY tech
- A **SESSION_ID** from the FOXY pairing site
- An account on Heroku, Railway, or Render

## Deploy

### Heroku
[![Deploy](https://www.herokucdn.com/deploy/button.svg)](https://heroku.com/deploy?template=https://github.com/littlefoxy067/foxy-bot-loader)

Fill in `FOXY_LICENSE_KEY` and `SESSION_ID` when prompted.

### Railway
New Project → Deploy from GitHub repo → `littlefoxy067/foxy-bot-loader`,
then add variables `FOXY_LICENSE_KEY`, `SESSION_ID`, and optionally
`OWNER_NUMBER`.

### Render
New → Blueprint → this repo (`render.yaml` is included), then set
`FOXY_LICENSE_KEY` and `SESSION_ID` in the dashboard.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `FOXY_LICENSE_KEY` | yes | Your license key |
| `SESSION_ID` | yes | WhatsApp session from pairing |
| `OWNER_NUMBER` | no | Owner number with country code |
| `FOXY_GATEWAY_URL` | no | Override the gateway URL |

Never commit your license key or session ID to a repo — set them only
in your host's environment/config vars.

## How licensing works

The loader sends your key to the FOXY gateway, which checks it
(including expiry) before releasing the bot code. Invalid, expired, or
revoked keys get nothing. The gateway code is in [`gateway/`](gateway/);
its credentials live only in Cloudflare secrets, not in this repo.

## Honest note

The bot code runs on **your** host, so it is present on your deployment
while running — that is true of every self-hosted bot loader. What this
setup protects is distribution: the source repo stays private, only
licensed deployments can fetch the code, and access can be revoked or
expired per customer. There is no obfuscation in the loader because it
contains no secrets to hide.
