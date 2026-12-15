// FOXY gateway (Cloudflare Worker)
//
// Holds the only credential that can read the private FOXY BOT source
// repo. Deployments authenticate with the shared download key baked into
// the public loader (only its SHA-256 hash lives here), or with a
// per-customer license key if LICENSE_KEYS is set. Secrets live in
// Cloudflare, never in this repo:
//   GITHUB_TOKEN  - fine-grained PAT, read-only Contents on the source repo only
//   LICENSE_KEYS  - optional JSON map: { "<key>": { "expires": "2027-01-01", "note": "who" } }
//
// Routes:
//   GET /health    public, reveals nothing
//   GET /version   key required, latest source commit SHA
//   GET /download  key required, zip of the source repo (main)

const OWNER = 'littlefoxy067';
const REPO = 'f-1';
const BRANCH = 'main';
// SHA-256 of the shared download key baked into the loader. The key
// itself is not stored here; rotating it means updating this hash and
// shipping a new loader.
const SHARED_KEY_HASH = 'e3aa38d90e272cbc52db609a18631d89087c3709437b59bb1417333f47163059';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

// Compare without early exit so response timing does not reveal how much
// of a guessed key was correct.
function safeEqual(a, b) {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  const len = Math.max(x.length, y.length);
  for (let i = 0; i < len; i++) diff |= (x[i % x.length] || 0) ^ (y[i % y.length] || 0);
  return diff === 0;
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function checkAuth(request, env) {
  const header = request.headers.get('authorization') || '';
  const presented = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!presented) return false;
  if (safeEqual(await sha256Hex(presented), SHARED_KEY_HASH)) return true;
  // Optional per-customer license keys, if configured.
  let keys;
  try {
    keys = JSON.parse(env.LICENSE_KEYS || '{}');
  } catch {
    return false;
  }
  let matched = null;
  for (const key of Object.keys(keys)) {
    if (safeEqual(presented, key)) matched = keys[key];
  }
  if (!matched) return false;
  if (matched.expires && Date.parse(matched.expires) < Date.now()) return false;
  return true;
}

function githubHeaders(env) {
  return {
    authorization: `Bearer ${env.GITHUB_TOKEN}`,
    accept: 'application/vnd.github+json',
    'x-github-api-version': '2022-11-28',
    'user-agent': 'foxy-gateway/1.0',
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/health') return json({ ok: true });
    if (request.method !== 'GET') return json({ error: 'method not allowed' }, 405);

    if (url.pathname !== '/download' && url.pathname !== '/version') {
      return json({ error: 'not found' }, 404);
    }
    if (!(await checkAuth(request, env))) {
      return json({ error: 'invalid download key' }, 403);
    }
    if (!env.GITHUB_TOKEN) {
      return json({ error: 'gateway not configured' }, 503);
    }

    if (url.pathname === '/version') {
      const res = await fetch(
        `https://api.github.com/repos/${OWNER}/${REPO}/commits/${BRANCH}`,
        { headers: githubHeaders(env) },
      );
      if (!res.ok) return json({ error: 'upstream error' }, 502);
      const data = await res.json();
      return json({ sha: data.sha });
    }

    // /download - buffer the zip so we can attach a sha256 the loader
    // verifies. The bot zip is a few MB, so buffering is fine; if it ever
    // grows past ~50 MB, stream instead and drop the hash header.
    const res = await fetch(
      `https://api.github.com/repos/${OWNER}/${REPO}/zipball/${BRANCH}`,
      { headers: githubHeaders(env), redirect: 'follow' },
    );
    if (!res.ok) return json({ error: 'upstream error' }, 502);
    const buf = await res.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buf);
    const sha256 = [...new Uint8Array(digest)]
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return new Response(buf, {
      headers: {
        'content-type': 'application/zip',
        'cache-control': 'no-store',
        'x-foxy-sha256': sha256,
      },
    });
  },
};
