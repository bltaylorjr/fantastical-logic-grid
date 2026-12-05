// ALLOWED_ORIGINS entries: exact origins, or https://*.site for one game site's subdomains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { originMatches } from '../src/http.js';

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
