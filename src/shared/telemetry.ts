// Anonymous usage measurement and error reports. Nothing personal: a random per-tab id, the build, and short events (a screen, a turn, an exit,
// an error). They go to /api/collect, a Netlify function that only writes them to its log. Off in development, with "Do Not Track",
// and when the player turns it off (localStorage "hakise.telemetry" = "off").
declare const __BUILD__: string;

type Props = Record<string, string | number | boolean>;
interface Ev { n: string; at: number; p?: Props }

const KEY = 'hakise.telemetry';
const queue: Ev[] = [];
let sid = '';
let sentErrors = 0;
const seenErrors = new Set<string>();
const ctx: { screen: string; turn: number; role: string; since: number } = { screen: '', turn: 0, role: '', since: Date.now() };

const build = (): string => { try { return __BUILD__; } catch { return 'dev'; } };
export function telemetryOn(): boolean {
  try {
    if (import.meta.env.DEV) return false;
    if (navigator.doNotTrack === '1' || (window as unknown as { doNotTrack?: string }).doNotTrack === '1') return false;
    return localStorage.getItem(KEY) !== 'off';
  } catch { return false; }
}
export function setTelemetry(on: boolean): void { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* ignore */ } if (!on) queue.length = 0; }

function session(): string {
  if (sid) return sid;
  try {
    sid = sessionStorage.getItem('hakise.sid') ?? '';
    if (!sid) { const a = new Uint8Array(6); crypto.getRandomValues(a); sid = [...a].map((x) => x.toString(16).padStart(2, '0')).join(''); sessionStorage.setItem('hakise.sid', sid); }
  } catch { sid = 'na'; }
  return sid;
}

export const device = (): string => {
  try { return matchMedia('(pointer: coarse)').matches || innerWidth < 768 ? 'mobile' : 'desktop'; } catch { return 'unknown'; }
};

export function flush(): void {
  if (!queue.length || !telemetryOn()) { queue.length = 0; return; }
  const body = JSON.stringify({ sid: session(), v: build(), events: queue.splice(0, 20) });
  try {
    if (navigator.sendBeacon?.('/api/collect', new Blob([body], { type: 'application/json' }))) return;
    void fetch('/api/collect', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } }).catch(() => undefined);
  } catch { /* ignore */ }
}

export function track(n: string, p?: Props): void {
  if (!telemetryOn()) return;
  queue.push({ n, at: Math.round((Date.now() - ctx.since) / 1000), p });
  if (queue.length >= 12) flush();
}

/** What the player is doing now: used for the exit event and for errors. */
export function setContext(c: Partial<typeof ctx>): void { Object.assign(ctx, c); }

export function reportError(err: unknown, where: string): void {
  if (!telemetryOn() || sentErrors >= 5) return;
  const e = err instanceof Error ? err : new Error(String(err));
  const key = `${e.name}:${e.message}`.slice(0, 120);
  if (seenErrors.has(key)) return;
  seenErrors.add(key);
  sentErrors += 1;
  queue.push({ n: 'error', at: Math.round((Date.now() - ctx.since) / 1000), p: { where, name: e.name, msg: e.message.slice(0, 160), stack: (e.stack ?? '').split('\n').slice(0, 5).join(' | '), screen: ctx.screen, turn: ctx.turn, device: device() } });
  flush();
}

export function initTelemetry(): void {
  window.addEventListener('error', (e) => reportError(e.error ?? e.message, 'window'));
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason, 'promise'));
  const leave = () => { track('exit', { screen: ctx.screen, turn: ctx.turn, role: ctx.role, secs: Math.round((Date.now() - ctx.since) / 1000), device: device() }); flush(); };
  window.addEventListener('pagehide', leave);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  window.setInterval(flush, 60000);
}
