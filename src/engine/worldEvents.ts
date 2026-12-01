// The events of the world around the player (see data/worldEvents.ts): they come as pending decisions, a few turns apart.
// Also the media relations (three audiences whose mood moves the player's popularity) and the credit rating of the state.
import { WORLD_EVENTS, type EventFx, type EventRole, type WorldEvent } from '../data/worldEvents';
import { atWar } from '../data/warActions';
import type { GameState, InboxItem, Reaction } from '../types/game';
import { clamp } from '../utils';
import { addInbox } from './characters';
import { addNews, applyEffects, logEvent } from './effects';
import { chance, pick } from './rng';
import { securityRole, world } from './security';
import { isPM, isPartyLeader } from './roles';

const R = (title: string, status: Reaction['status'], quip?: string, subtitle?: string): Reaction => ({ title, status, stats: [], groups: [], people: [], quip, subtitle });

export const RATINGS = ['CCC', 'B', 'BB', 'BBB', 'A-', 'A', 'A+', 'AA', 'AAA'];
export const mediaOf = (s: GameState) => (s.media ??= { right: 0, left: 0, public: 0 });
export const ratingOf = (s: GameState): number => (s.markets ??= { rating: 5, last: 0 }).rating;

const roleOf = (s: GameState): EventRole => (isPM(s) ? 'pm' : s.player.role === 'minister' ? 'minister' : isPartyLeader(s) ? 'leader' : 'mk');
const deficitPct = (s: GameState) => (s.economy.deficit / Math.max(1, s.economy.gdp)) * 100;

function allowed(s: GameState, e: WorldEvent): boolean {
  if (!e.roles.includes(roleOf(s))) return false;
  if ((s.flags[`we_${e.id}`] ?? -99) > s.turn - 10) return false;
  switch (e.need) {
    case 'minister': return s.government.ministries.some((m) => m.ministerId && m.ministerId !== s.player.politicianId);
    case 'econ_bad': return s.economy.inflation > 4 || s.economy.unemployment > 5.5;
    case 'deficit_high': return deficitPct(s) > 4.5;
    case 'threat': return atWar(s) || Object.values(world(s).fronts).some((f) => f.threat >= 70);
    case 'coalition2': return s.government.coalition.length >= 2 && (isPM(s) || s.government.coalition.includes(s.player.partyId));
    default: return true;
  }
}

/** Once a turn, sometimes: an event comes up. */
export function maybePostWorldEvent(s: GameState, force = false): boolean {
  if (s.government.caretaker || s.elections.phase !== 'none' || s.inbox.some((i) => i.kind === 'wevent')) return false;
  if (!force && !chance(s, 0.3)) return false;
  const pool = WORLD_EVENTS.filter((e) => allowed(s, e));
  const e = pick(s, pool);
  if (!e) return false;
  s.flags[`we_${e.id}`] = s.turn;
  addInbox(s, {
    kind: 'wevent', title: `${e.icon} ${e.title}`, expiresTurn: s.turn + 2, text: e.text, payload: { event: e.id },
    options: [...e.options.map((o, i) => ({ id: `opt_${i}`, label: o.label })), { id: 'skip', label: 'להימנע מהכרעה' }], defaultOptionId: 'skip',
  });
  return true;
}

function applyFx(s: GameState, fx: EventFx): void {
  const { media, relations, rating, loyalty, ...rest } = fx;
  const map: Record<string, number> = {};
  const leaderId = s.parties[s.politicians[s.player.politicianId].partyId].leaderId;
  for (const [k, v] of Object.entries(loyalty ?? {})) {
    const id = k === 'leader' ? leaderId : k === 'pm' ? s.government.pmId : k === 'minister' ? pick(s, s.government.ministries.filter((m) => m.ministerId && m.ministerId !== s.player.politicianId))?.ministerId ?? undefined : k;
    if (id) map[id] = (map[id] ?? 0) + v;
  }
  applyEffects(s, { ...rest, loyalty: map });
  if (media) { const m = mediaOf(s); for (const k of ['right', 'left', 'public'] as const) m[k] = clamp((m[k] ?? 0) + (media[k] ?? 0), -50, 50); }
  if (relations) { const w = world(s); for (const [c, v] of Object.entries(relations)) if (c in w.relations) w.relations[c] = clamp(w.relations[c] + v); }
  if (rating) { const mk = (s.markets ??= { rating: 5, last: 0 }); mk.rating = clamp(mk.rating + rating, 0, 8); }
}

export function resolveWorldEvent(s: GameState, it: InboxItem, opt: string): Reaction {
  const e = WORLD_EVENTS.find((x) => x.id === it.payload.event);
  const o = e && opt.startsWith('opt_') ? e.options[Number(opt.slice(4))] : undefined;
  if (!e || !o) return R('נמנעת מהכרעה', 'info', 'הנושא ירד מסדר היום.');
  const win = o.p === undefined || chance(s, o.p);
  applyFx(s, win ? o.fx : o.failFx ?? o.fx);
  s.flags.events_resolved = (s.flags.events_resolved ?? 0) + 1;
  logEvent(s, e.icon, `${e.title}: ${o.label}`, 2, win ? 'good' : 'bad', 'event');
  return R(o.label, win ? 'approved' : 'rejected', win ? o.result : 'הצעד לא הצליח, והמצב החמיר.', e.title);
}

/** Once a turn: the media moods fade and move the player's popularity a little; the rating moves with the deficit and the debt. */
export function mediaAndMarketsTick(s: GameState): void {
  const m = mediaOf(s);
  applyEffects(s, { playerPopularity: clamp((m.right + m.left + m.public) / 200, -0.8, 0.8) });
  for (const k of ['right', 'left', 'public'] as const) m[k] = Math.round(m[k] * 0.93 * 10) / 10;
  const mk = (s.markets ??= { rating: 5, last: 0 });
  if (s.turn - mk.last >= 4) {
    mk.last = s.turn;
    const debtPct = (s.economy.debt / Math.max(1, s.economy.gdp)) * 100;
    const target = clamp(Math.round(6 - (deficitPct(s) - 3) * 0.8 - (debtPct - 60) / 12 + (s.economy.growth - 2) * 0.3), 0, 8);
    if (target !== mk.rating) {
      const before = mk.rating;
      mk.rating += Math.sign(target - mk.rating);
      const up = mk.rating > before;
      s.economy.interestRate = clamp(s.economy.interestRate + (up ? -0.25 : 0.25), 0, 15);
      const text = `חברות הדירוג ${up ? 'העלו' : 'הורידו'} את דירוג האשראי של ישמעאל ל-${RATINGS[mk.rating]}`;
      addNews(s, text, up ? 'good' : 'bad', up ? '📈' : '📉');
      logEvent(s, up ? '📈' : '📉', text, 3, up ? 'good' : 'bad', 'economy');
    }
  }
}
export const securityOnly = securityRole;
