// ALLOWED_ORIGINS entries: exact origins, or https://*.site for one game site's subdomains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { originMatches, corsHeaders, ALLOWED_METHODS } from '../src/http.js';

const LIST = ['https://thelogicgrid.com', 'https://*.poki-gdn.com', 'https://*.crazygames.com'];

test('exact origins and game-site subdomains are allowed', () => {
  assert.ok(originMatches('https://thelogicgrid.com', LIST));
  assert.ok(originMatches('https://abc123.poki-gdn.com', LIST));
  assert.ok(originMatches('https://games.crazygames.com', LIST));
});

test('look-alikes, other schemes and the bare wildcard domain are refused', () => {
  assert.ok(!originMatches('https://evilpoki-gdn.com', LIST));
  assert.ok(!originMatches('https://poki-gdn.com.evil.com', LIST));
  assert.ok(!originMatches('http://abc.poki-gdn.com', LIST));
  assert.ok(!originMatches('https://thelogicgrid.com.evil.com', LIST));
  assert.ok(!originMatches('null', LIST));
  assert.ok(!originMatches('', LIST));
});

// Report WS-XVY4DJ4P: PUT was missing from the allowed methods, so browsers
// blocked saving a screen name and the game said "You seem to be offline".
// Every method the game's own pages send must be allowed.
test('CORS allows every method the game pages send', () => {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'web', 'js');
  const used = new Set();
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js'))) {
    for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/method:\s*'([A-Z]+)'/g)) used.add(m[1]);
  }
  assert.ok(used.has('PUT'), 'the screen name call uses PUT');
  const allowed = ALLOWED_METHODS.split(',').map((s) => s.trim());
  for (const m of used) if (m !== 'HEAD') assert.ok(allowed.includes(m), `${m} is allowed`);
  const req = new Request('https://api.example/v1/profile', { method: 'OPTIONS', headers: { Origin: 'https://thelogicgrid.com' } });
  const h = corsHeaders(req, { ALLOWED_ORIGINS: 'https://thelogicgrid.com' });
  assert.match(h['Access-Control-Allow-Methods'], /\bPUT\b/);
});
