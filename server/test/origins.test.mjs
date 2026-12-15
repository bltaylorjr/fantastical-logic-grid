// ALLOWED_ORIGINS entries: exact origins, or https://*.site for one game site's subdomains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { originMatches, corsHeaders } from '../src/http.js';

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

// The game page calls the Worker from another origin, so the browser asks
// first (a preflight) and refuses any method the answer leaves out. Saving a
// screen name uses PUT, which was missing: the fetch failed and players saw
// "You seem to be offline" (player report WS-XVY4DJ4P). Every method the
// game's own code sends must be allowed.
test('the preflight allows every method the game page sends', () => {
  const req = new Request('https://api.example/v1/profile', { method: 'OPTIONS', headers: { Origin: 'https://thelogicgrid.com' } });
  const allowed = corsHeaders(req, { ALLOWED_ORIGINS: 'https://thelogicgrid.com' })['Access-Control-Allow-Methods'].split(/,\s*/);
  const dir = new URL('../../web/js/', import.meta.url);
  const used = new Set();
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js'))) {
    for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(/method: ?['"]([A-Z]+)['"]/g)) used.add(m[1]);
  }
  assert.ok(used.has('PUT'), 'the scan finds the screen name save');
  // GET, HEAD and POST never need the browser's permission; the rest do.
  for (const m of [...used].filter((x) => !['GET', 'HEAD', 'POST'].includes(x))) assert.ok(allowed.includes(m), `${m} is allowed (${allowed.join(', ')})`);
});
