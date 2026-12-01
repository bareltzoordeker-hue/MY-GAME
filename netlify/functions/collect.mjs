// Anonymous usage and error reports from the game. They are written to the function log (Netlify → Logs → Functions) and nowhere else:
// no database, no cookies, no names. The browser sends a random per-tab session id, the build, and a few short events.
const NAMES = new Set(['game_start', 'game_continue', 'screen', 'turn', 'game_end', 'term', 'exit', 'error']);
const clip = (v, n) => (typeof v === 'string' ? v.slice(0, n) : typeof v === 'number' || typeof v === 'boolean' ? v : undefined);

export default async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  let body;
  try {
    const text = await req.text();
    if (text.length > 8000) return new Response(null, { status: 413 });
    body = JSON.parse(text);
  } catch { return new Response(null, { status: 400 }); }
  const sid = String(body.sid ?? '').slice(0, 24);
  const v = String(body.v ?? '').slice(0, 12);
  for (const e of Array.isArray(body.events) ? body.events.slice(0, 20) : []) {
    if (!e || !NAMES.has(e.n)) continue;
    const p = {};
    for (const [k, val] of Object.entries(e.p ?? {}).slice(0, 10)) { const c = clip(val, k === 'stack' ? 700 : 160); if (c !== undefined) p[String(k).slice(0, 20)] = c; }
    console.log(JSON.stringify({ t: e.n === 'error' ? 'err' : 'evt', n: e.n, sid, v, at: Number(e.at) || 0, ...p }));
  }
  return new Response(null, { status: 204 });
};

export const config = { path: '/api/collect' };
