import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kickSocialPosts, nyHour } from '../src/social-kick.js';

const calls = [];
const fakeFetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return { ok: true, status: 204 }; };

test('New York hour follows winter and summer time', () => {
  assert.equal(nyHour(Date.parse('2026-12-05T13:23:00Z')), 8);
  assert.equal(nyHour(Date.parse('2026-07-05T12:23:00Z')), 8);
});

test('8:23 am New York starts the daily puzzle post, 10:23 am the ads', async () => {
  calls.length = 0;
  const env = { GITHUB_DISPATCH_TOKEN: 'x' };
  let r = await kickSocialPosts(env, Date.parse('2026-12-05T13:23:00Z'), fakeFetch);
  assert.deepEqual(r.started.map((s) => s.workflow), ['daily-puzzle-social.yml']);
  assert.match(calls[0].url, /daily-puzzle-social\.yml\/dispatches$/);
  assert.equal(calls[0].body.ref, 'main');
  r = await kickSocialPosts(env, Date.parse('2026-12-05T15:23:00Z'), fakeFetch);
  assert.deepEqual(r.started.map((s) => s.workflow), ['marketing-post.yml']);
  assert.equal(calls[1].body.inputs.mode, 'post');
  r = await kickSocialPosts(env, Date.parse('2026-12-05T14:23:00Z'), fakeFetch);
  assert.equal(r.started.length, 0);
});

test('12:23 am New York starts the site build for the new day', async () => {
  calls.length = 0;
  const r = await kickSocialPosts({ GITHUB_DISPATCH_TOKEN: 'x' }, Date.parse('2026-12-12T05:23:00Z'), fakeFetch);
  assert.deepEqual(r.started.map((s) => s.workflow), ['pages.yml']);
  assert.match(calls[0].url, /pages\.yml\/dispatches$/);
});

test('without the token nothing is started', async () => {
  calls.length = 0;
  const r = await kickSocialPosts({}, Date.parse('2026-12-05T13:23:00Z'), fakeFetch);
  assert.equal(r.started.length, 0);
  assert.equal(calls.length, 0);
});
