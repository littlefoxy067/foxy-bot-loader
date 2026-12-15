# 🦊 FOXY BOT

[![Fork](https://img.shields.io/badge/Fork-Repo-blue?style=for-the-badge&logo=github)](https://github.com/littlefoxy067/foxy-bot-loader/fork)
[![Pair](https://img.shields.io/badge/Pair-Session-green?style=for-the-badge&logo=whatsapp)](https://foxy.pairsite.space)
[![Download](https://img.shields.io/badge/Download-Zip-orange?style=for-the-badge&logo=github)](https://github.com/littlefoxy067/foxy-bot-loader/archive/refs/heads/main.zip)
[![Deploy](https://www.herokucdn.com/deploy/button.svg)](https://heroku.com/deploy?template=https://github.com/littlefoxy067/foxy-bot-loader)

Deploy FOXY BOT on your own host. **No license key** — this repo is a
small loader: on start it downloads the current FOXY BOT build from the
FOXY gateway (`https://deploy.litfoxy.space`) and runs it. Restart or
redeploy to pick up the latest version; your settings and session data
are preserved across updates.

## Steps

1. **Pair**: get your `SESSION_ID` at https://foxy.pairsite.space
2. **Deploy** (pick one):
   - **Heroku**: click the Deploy button above, fill in `SESSION_ID` and `OWNER_NUMBER`
   - **Railway**: New Project → Deploy from GitHub repo → `littlefoxy067/foxy-bot-loader`, add variables `SESSION_ID`, `OWNER_NUMBER`
   - **Render**: New → Blueprint → this repo (`render.yaml` included), set `SESSION_ID`, `OWNER_NUMBER`
   - **Panel/VPS**: download the zip, copy `.env.example` to `.env`, fill it in, `npm install && npm start`
3. Done — the bot downloads itself and comes online.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `SESSION_ID` | yes | WhatsApp session from pairing |
| `OWNER_NUMBER` | yes | Owner number with country code |
| `BOT_NAME` / `BOT_PREFIX` / `BOT_MODE` / `BOT_TIMEZONE` | no | Bot identity and behaviour |
| `DATABASE_URL` | no | PostgreSQL; blank = SQLite |
| `PTERODACTYL_URL` / `PTERODACTYL_KEY` | no | Panel commands |
| `PAYSTACK_KEY` | no | M-Pesa payments |
| `FOXY_GATEWAY_URL` / `FOXY_DOWNLOAD_KEY` | no | Override gateway/key (advanced) |

Never commit a filled `.env` — set values only in your host's
environment/config vars.

## Honest note

The download key is baked into this loader (encoded, not plain text),
which is what makes one-click deploy work. Anyone determined can
extract it, and the bot code runs on **your** host while deployed —
that is true of every self-hosted bot loader. What this setup protects
is distribution: the source repo stays private on GitHub, the gateway
holds the only GitHub credential, and the shared key can be rotated
(gateway hash + new loader) if it is abused. Gateway code is in
[`gateway/`](gateway/).
