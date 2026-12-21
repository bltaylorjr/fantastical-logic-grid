// Hand repairs: puzzles the team fixed by hand, for reports that asked for a
// change the puzzle doctor cannot make by itself (server/PUZZLE-REPORTS.md,
// "Hand repairs"). A fixed puzzle is a player's own puzzle, and this
// repository is public, so it never goes through GitHub in plain text: it is
// sealed with the server's repair key, and only the Worker can open it.
//
//   node scripts/hand-repair.mjs seal KEY < repairs.json > sealed.txt
//     KEY: the repair key (base64), from the encrypted Daily player report
//     ("repairKey") or GET /admin/v1/puzzle-reports/repair-key.
//     repairs.json: { "repairs": [{ "tracking": "PZ-...", "puzzle": {...},
//       "found": "What the player asked for", "note": "What we changed" }] }
//     found and note are in everyday words: the player reads both by email.
//   Then run the Hand repair Action (hand-repair.yml) with sealed.txt as input.
//
//   node scripts/hand-repair.mjs send     (in the Action) posts SEALED to the
//     Worker with FLG_CLOUD_URL and FLG_ADMIN_TOKEN; prints counts and ids only.
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { subtle } = globalThis.crypto;
const OAEP = { name: 'RSA-OAEP', hash: 'SHA-256' };
const b64 = (buf) => Buffer.from(buf).toString('base64');
export const SEALED_MAX = 64_000;

export async function seal(keyB64, repairs) {
  const pub = await subtle.importKey('spki', Buffer.from(String(keyB64).trim(), 'base64'), OAEP, false, ['encrypt']);
  const raw = globalThis.crypto.getRandomValues(new Uint8Array(32));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const aes = await subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  const d = await subtle.encrypt({ name: 'AES-GCM', iv }, aes, gzipSync(JSON.stringify({ repairs })));
  const k = await subtle.encrypt(OAEP, pub, raw);
  return b64(JSON.stringify({ k: b64(k), iv: b64(iv), d: b64(d) }));
}

async function main() {
  const [mode, key] = process.argv.slice(2);
  if (mode === 'seal') {
    const data = JSON.parse(readFileSync(0, 'utf8'));
    const out = await seal(key, data.repairs || []);
    if (out.length > SEALED_MAX) { console.error(`Too big to send in one go (${out.length} characters); seal fewer puzzles at a time.`); process.exitCode = 1; return; }
    process.stdout.write(`${out}\n`);
    return;
  }
  if (mode !== 'send') { console.error('Use: hand-repair.mjs seal KEY < repairs.json   or   hand-repair.mjs send'); process.exitCode = 2; return; }
  const API = (process.env.FLG_CLOUD_URL || '').trim().replace(/\/+$/, '');
  const TOKEN = (process.env.FLG_ADMIN_TOKEN || '').trim();
  const sealed = (process.env.SEALED || '').trim();
  if (!sealed) { console.log('::error::Nothing to send: paste the sealed text from scripts/hand-repair.mjs seal.'); process.exitCode = 1; return; }
  if (!API || !TOKEN) { console.log('Hand repair is not set up yet (needs FLG_CLOUD_URL and FLG_ADMIN_TOKEN).'); process.exitCode = 1; return; }
  const res = await fetch(`${API}/admin/v1/puzzle-reports/hand-repair-sealed`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', 'User-Agent': 'flg-hand-repair' },
    body: JSON.stringify({ sealed }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) { console.log(`::error::The Worker answered ${res.status}.`); process.exitCode = 1; return; }
  const r = await res.json();
  console.log(`${r.repaired} reports repaired by hand (${r.emailed} players emailed the fixed puzzle).`
    + (r.refused.length ? ` Not repaired: ${r.refused.map((x) => `${x.tracking || '?'} (${x.error})`).join(', ')}.` : ''));
  if (r.refused.length) process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
