// FOXY BOT loader
// Downloads the current FOXY BOT build from the FOXY gateway using your
// license key, then runs it. This loader contains no secrets and no bot
// code, so it does not need obfuscation: the license key comes from your
// environment, and the gateway (not this repo) holds the access token
// for the private source repository.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const mainDir = path.join(rootDir, '.foxy-main');
const dataDir = path.join(rootDir, '.foxy-data');
const gateway = (process.env.FOXY_GATEWAY_URL || 'https://deploy.litfoxy.space').replace(/\/+$/, '');
const license = process.env.FOXY_LICENSE_KEY;

// Files/directories the bot creates at runtime. On update these are kept
// from the previous install instead of being overwritten by the fresh zip.
const PRESERVE = [
  'mysettings.json',
  'blocked_users.json',
  'group.json',
  'data',
  'session',
  'sessions',
  'auth',
  'database.db',
  'bot.db',
  '.env',
];

function fail(message) {
  console.error(`[foxy-loader] ${message}`);
  process.exit(1);
}

async function download() {
  let res;
  try {
    res = await fetch(`${gateway}/download`, {
      headers: {
        authorization: `Bearer ${license}`,
        accept: 'application/zip',
        'user-agent': 'foxy-bot-loader/1.0',
      },
      redirect: 'follow',
    });
  } catch {
    fail(`Could not reach the FOXY gateway at ${gateway}. Check your connection, or try again shortly.`);
  }
  if (res.status === 401 || res.status === 403) {
    fail('License key rejected (invalid, expired, or revoked). Check FOXY_LICENSE_KEY, or contact FOXY tech for a new key.');
  }
  if (!res.ok) {
    fail(`Gateway returned HTTP ${res.status}. The bot was not downloaded; try again shortly.`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const expected = res.headers.get('x-foxy-sha256');
  if (expected) {
    const actual = createHash('sha256').update(buf).digest('hex');
    if (actual !== expected.toLowerCase()) {
      fail('Downloaded file failed its integrity check (sha256 mismatch). Not running it; try redeploying.');
    }
  }
  return buf;
}

function backupPreserved() {
  // Copy runtime data out of the old install before replacing it.
  fs.mkdirSync(dataDir, { recursive: true });
  for (const name of PRESERVE) {
    const src = path.join(mainDir, name);
    if (fs.existsSync(src)) {
      fs.cpSync(src, path.join(dataDir, name), { recursive: true, force: true });
    }
  }
}

function restorePreserved() {
  for (const name of PRESERVE) {
    const src = path.join(dataDir, name);
    if (fs.existsSync(src)) {
      fs.cpSync(src, path.join(mainDir, name), { recursive: true, force: true });
    }
  }
}

function extract(buf) {
  let zip;
  try {
    zip = new AdmZip(buf);
  } catch {
    fail('Downloaded file is not a valid zip. Try redeploying; if it persists, contact FOXY tech.');
  }
  const entries = zip.getEntries().filter((e) => !e.isDirectory);
  if (entries.length === 0) fail('Downloaded zip was empty. Try redeploying.');

  // GitHub zipballs wrap everything in one top folder: owner-repo-sha/
  const first = entries[0].entryName;
  const slash = first.indexOf('/');
  const prefix = slash > 0 && entries.every((e) => e.entryName.startsWith(first.slice(0, slash + 1)))
    ? first.slice(0, slash + 1)
    : '';

  backupPreserved();
  fs.rmSync(mainDir, { recursive: true, force: true });
  fs.mkdirSync(mainDir, { recursive: true });

  for (const entry of entries) {
    const rel = entry.entryName.slice(prefix.length);
    if (!rel) continue;
    // Never let a zip entry write outside the install directory.
    const dest = path.resolve(mainDir, rel);
    if (!dest.startsWith(mainDir + path.sep)) continue;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, entry.getData());
  }
  restorePreserved();

  if (!fs.existsSync(path.join(mainDir, 'index.js'))) {
    fail('Downloaded build has no index.js. Contact FOXY tech.');
  }
}

function run() {
  const child = spawn(
    process.execPath,
    ['--no-warnings', '--expose-gc', '--experimental-global-webcrypto', 'index.js'],
    { cwd: mainDir, env: process.env, stdio: 'inherit' },
  );
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.on(signal, () => child.kill(signal));
  }
  child.on('error', (err) => fail(`Could not start the bot: ${err.message}`));
  child.on('exit', (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    else process.exit(code ?? 1);
  });
}

if (!license) {
  fail('FOXY_LICENSE_KEY is not set. Add your license key in your host\'s environment/config vars, then redeploy.');
}

console.log('[foxy-loader] Downloading the latest FOXY BOT build...');
extract(await download());
console.log('[foxy-loader] Starting FOXY BOT...');
run();
