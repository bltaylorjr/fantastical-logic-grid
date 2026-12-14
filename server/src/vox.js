// Vox, the voice engine, on the Oracle server (docs/VOX-SERVER.md). Vox runs
// in the container flg-vox on the server's private network and has no public
// address. The admin dashboard reaches it here, on any device, through the
// puzzle server: the same Cloudflare Tunnel (the Workers VPC binding PUZZLES)
// and the same key (PUZZLE_KEY), so Vox needs nothing of its own in
// Cloudflare. The puzzle server passes /vox/v1/... on to Vox and adds Vox's
// own admin key, which never leaves the server.
//
//   GET  /admin/v1/vox-server       admins: { ready, health? }
//   ANY  /admin/v1/vox/v1/<path>    admins: passed on to Vox's own /v1/<path>
//   GET  /admin/v1/vox-health       anyone: { ok, release } (for the deploy check)
//
// Only signed-in admins get through (checked in admin.js before this runs).
// Until Vox answers, the Windows admin app keeps using Vox on the computer.

// The VPC Service decides where requests really go; this address only names it.
const ORIGIN = 'http://172.30.0.10:8080/vox';
const PATH = /^v1\/[A-Za-z0-9/_.\-]+$/;
const MAX_UPLOAD = 60 * 1024 * 1024;   // sample recordings for new voices

export const voxReady = (env) => !!(env.PUZZLES && typeof env.PUZZLES.fetch === 'function' && String(env.PUZZLE_KEY || '').length >= 32);

async function voxHealth(env) {
  const res = await env.PUZZLES.fetch(`${ORIGIN}/v1/health`, { headers: { 'X-FLG-Key': env.PUZZLE_KEY }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) {
    // 503 vox_not_set_up: the puzzle server has no Vox key yet (Vox was never
    // deployed); 404: a puzzle server release from before it passed Vox on.
    const body = await res.json().catch(() => ({}));
    throw Object.assign(new Error(`Vox answered ${res.status}`), { notSetUp: res.status === 404 || body.error === 'vox_not_set_up' });
  }
  return res.json();
}

// For signed-in admins: is Vox on the server ready?
export async function voxServerStatus(env) {
  if (!voxReady(env)) return { ready: false, reason: 'not_set_up' };
  try {
    const health = await voxHealth(env);
    return { ready: true, health };
  } catch (e) {
    return { ready: false, reason: e.notSetUp ? 'not_set_up' : 'not_answering' };
  }
}

// For the deploy workflow: only whether it answers and on which release.
export async function voxPublicHealth(env) {
  if (!voxReady(env)) return { ok: false, error: 'vox_off' };
  try {
    const h = await voxHealth(env);
    return { ok: h.status === 'ok', release: h.release || null };
  } catch (e) {
    return { ok: false, error: e.notSetUp ? 'vox_off' : 'not_answering' };
  }
}

// Pass one request on to Vox. sub is "v1/..." plus the query.
export async function voxProxy(req, env, sub, search) {
  if (!voxReady(env)) return new Response(JSON.stringify({ error: 'vox_off', detail: 'Vox is not on the server yet.' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
  if (!PATH.test(sub) || sub.includes('..')) return new Response(JSON.stringify({ error: 'not_found' }), { status: 404, headers: { 'Content-Type': 'application/json' } });
  const len = Number(req.headers.get('Content-Length') || 0);
  if (len > MAX_UPLOAD) return new Response(JSON.stringify({ error: 'too_large', detail: 'That upload is too big (60 MB at most).' }), { status: 413, headers: { 'Content-Type': 'application/json' } });
  const headers = { 'X-FLG-Key': env.PUZZLE_KEY };
  const type = req.headers.get('Content-Type');
  if (type) headers['Content-Type'] = type;
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  let res;
  try {
    res = await env.PUZZLES.fetch(`${ORIGIN}/${sub}${search || ''}`, {
      method: req.method,
      headers,
      body: hasBody ? await req.arrayBuffer() : undefined,
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: 'vox_unreachable', detail: 'Vox on the server is not answering. It may be restarting; try again in a minute.' }), { status: 502, headers: { 'Content-Type': 'application/json' } });
  }
  const out = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  for (const h of ['Content-Type', 'Content-Disposition', 'X-Vox-Take', 'X-Vox-Take-Id', 'X-Vox-Duration', 'X-Vox-Segments', 'X-Vox-Seed', 'X-Vox-Quality', 'X-Vox-Sample-Rate']) {
    const v = res.headers.get(h);
    if (v) out.set(h, v);
  }
  return new Response(res.body, { status: res.status, headers: out });
}
