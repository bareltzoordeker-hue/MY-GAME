// Positions for a member of the Knesseton: the leader offers them by expertise and strength, the member can bargain for more,
// and each position opens its own actions. The coalition and the opposition get different positions.
import { DILEMMAS, type Dilemma } from '../data/committeeDilemmas';
import { COMMITTEES, POSITION_ACTIONS, POSITION_POWER, TIER_NEED, type PosKind, type PositionActionSpec } from '../data/positions';
import { LAW_BY_ID } from '../data/laws';
import type { Effects, GameState, InboxItem, Politician, Reaction } from '../types/game';
import { clamp } from '../utils';
import { addInbox } from './characters';
import { setRole } from './career';
import { addNews, applyEffects, logEvent } from './effects';
import { assignMinister } from './government';
import { expertiseIn } from './expertise';
import { chance, pick } from './rng';
import { world } from './security';

export interface PositionDef { id: string; kind: PosKind; name: string; icon: string; tier: 1 | 2 | 3 | 4; domain?: string; committee?: string; ministryId?: string }

const me = (s: GameState): Politician => s.politicians[s.player.politicianId];
export const inCoalition = (s: GameState): boolean => s.government.coalition.includes(me(s).partyId);

/** Every position the player could hold now, by the side of the house the party is on. */
export function listPositions(s: GameState): PositionDef[] {
  const pl = me(s);
  const coal = inCoalition(s);
  const out: PositionDef[] = [];
  for (const c of COMMITTEES) {
    out.push({ id: `member_${c.id}`, kind: 'member', name: `חבר ${c.name}`, icon: c.icon, tier: 1, domain: c.domain, committee: c.id });
    if (coal && c.id !== 'state_control') out.push({ id: `chair_${c.id}`, kind: 'chair', name: `יו״ר ${c.name}`, icon: c.icon, tier: 3, domain: c.domain, committee: c.id });
    if (!coal && c.id === 'state_control') out.push({ id: `chair_${c.id}`, kind: 'chair', name: `יו״ר ${c.name}`, icon: c.icon, tier: 3, domain: c.domain, committee: c.id });
    if (!coal && c.id !== 'state_control') out.push({ id: `subchair_${c.id}`, kind: 'chair', name: `יו״ר ועדת משנה ב${c.name}`, icon: c.icon, tier: 2, domain: c.domain, committee: c.id });
  }
  out.push({ id: 'whip', kind: 'whip', name: coal ? 'השוט של הקואליציה' : 'שוט האופוזיציה', icon: '📏', tier: 2 });
  out.push({ id: 'deputy_speaker', kind: 'deputy_speaker', name: 'סגן יו״ר הכנסטון', icon: '🔨', tier: 2 });
  if (coal) {
    for (const m of s.government.ministries) {
      if (m.agreementPartyId !== pl.partyId) continue;
      if (!m.ministerId || m.ministerId === s.government.pmId) out.push({ id: `minister_${m.id}`, kind: 'minister', name: `שר – ${m.name}`, icon: m.icon, tier: 4, domain: m.domain, ministryId: m.id });
      else if (m.ministerId !== pl.id) out.push({ id: `deputy_${m.id}`, kind: 'deputy_minister', name: `סגן שר ב${m.name}`, icon: m.icon, tier: 3, domain: m.domain, ministryId: m.id });
    }
  }
  return out;
}

export const positionById = (s: GameState, id: string | undefined): PositionDef | undefined => (id ? listPositions(s).find((p) => p.id === id) : undefined);
/** The position the player holds now, if it still exists. */
export const currentPosition = (s: GameState): PositionDef | undefined => {
  const id = me(s).position;
  if (!id) return undefined;
  const found = positionById(s, id);
  if (found) return found;
  // the side of the house changed (a new government): look the position up on the other side too
  const c = COMMITTEES.find((x) => id.endsWith(`_${x.id}`));
  if (c) return { id, kind: id.startsWith('member') ? 'member' : 'chair', name: me(s).committee ?? c.name, icon: c.icon, tier: 1, domain: c.domain, committee: c.id };
  return id === 'whip' ? { id, kind: 'whip', name: 'שוט', icon: '📏', tier: 2 } : id === 'deputy_speaker' ? { id, kind: 'deputy_speaker', name: 'סגן יו״ר הכנסטון', icon: '🔨', tier: 2 } : undefined;
};

/** How strong the member is for a position: mostly expertise in the field, then strength and reputation. */
export function merit(s: GameState, p: PositionDef): number {
  const pl = me(s);
  return p.domain ? 0.65 * expertiseIn(pl, p.domain) + 0.2 * pl.power + 0.15 * s.player.reputation : 0.4 * pl.power + 0.3 * s.player.reputation + 0.3 * pl.loyalty;
}
/** The big committees are worth more. */
const prestige = (p: PositionDef) => (p.committee === 'finance' ? 2 : p.committee === 'foreign_security' ? 2 : p.committee === 'law' ? 1 : 0);
/** The minimum expertise a position in a field needs: nobody chairs a committee or runs a ministry he knows nothing about. */
const NEED_EXP: Record<string, number> = { chair: 45, minister: 50, deputy_minister: 40, member: 25 };
function fit(s: GameState, p: PositionDef): number {
  const base = merit(s, p) - TIER_NEED[p.tier];
  if (!p.domain) return base;
  const need = NEED_EXP[p.kind] ?? 0;
  const exp = expertiseIn(me(s), p.domain);
  return exp < need ? Math.min(base, -1 - (need - exp) / 4) : base;
}

/** The leader's offers (up to three) and the one the member could win by bargaining. The best match for the member's expertise comes first. */
export function buildOffers(s: GameState): { offers: PositionDef[]; stretch?: PositionDef } {
  const cur = me(s).position;
  const all = listPositions(s).filter((p) => p.id !== cur);
  const ok = all.filter((p) => fit(s, p) >= 0).sort((a, b) => merit(s, b) - merit(s, a) || b.tier - a.tier);
  const offers: PositionDef[] = [];
  for (const p of ok) {
    if (offers.length >= 3) break;
    if (p.committee && offers.some((o) => o.committee === p.committee)) continue;
    if (!p.committee && offers.some((o) => o.kind === p.kind)) continue;
    offers.push(p);
  }
  const top = offers[0]?.tier ?? 0;
  const stretch = all.filter((p) => fit(s, p) < 0 && fit(s, p) >= -15 && p.tier >= Math.max(3, top)).sort((a, b) => b.tier - a.tier || prestige(b) - prestige(a) || merit(s, b) - merit(s, a))[0];
  return { offers, stretch };
}

const R = (title: string, status: Reaction['status'], quip?: string, subtitle?: string): Reaction => ({ title, status, stats: [], groups: [], people: [], quip, subtitle });

/** Gives the player a position. */
export function applyPosition(s: GameState, p: PositionDef): Reaction {
  const pl = me(s);
  if (p.kind === 'minister' && p.ministryId) {
    assignMinister(s, p.ministryId, pl.id);
    setRole(s, 'minister', `מונה ל${p.name}`);
    return R(`מונית ל${p.name}`, 'approved');
  }
  pl.position = p.id;
  pl.committee = p.kind === 'chair' && p.committee ? COMMITTEES.find((c) => c.id === p.committee)!.name : null;
  pl.power = clamp(pl.power + POSITION_POWER[p.kind]);
  s.career.memorable.push(`מונה ל${p.name}`);
  addNews(s, `${pl.name} מונה ל${p.name}`, 'good', p.icon);
  logEvent(s, p.icon, `מונית ל${p.name}`, 3, 'good', 'career');
  return R(`קיבלת: ${p.name}`, 'approved', undefined, 'פעולות התפקיד נמצאות במסך הקריירה');
}

/** The player asks the leader for a position: the leader comes back with offers, and the player may take one, bargain or decline. */
export function requestPosition(s: GameState): Reaction {
  const leader = s.politicians[s.parties[me(s).partyId].leaderId];
  const pl = me(s);
  if (!(leader.loyalty > 58 && pl.power > 32 && s.player.reputation > 40)) {
    leader.loyalty = clamp(leader.loyalty - 3);
    return { title: 'הבקשה נדחתה', status: 'rejected', stats: [], groups: [], people: [{ icon: '🤨', label: leader.name, text: 'עוד לא הגיע הזמן. תוכיח את עצמך בעבודה.', tone: 'bad' }] };
  }
  const { offers, stretch } = buildOffers(s);
  if (!offers.length) return R('אין כרגע תפקיד שמתאים לך', 'info', `${leader.name}: "תחזור כשיהיה לך יותר ניסיון."`);
  postOffer(s, leader, offers, stretch, false);
  return R(`${leader.name} הציע לך ${offers.length === 1 ? 'תפקיד' : 'כמה תפקידים'}`, 'approved', 'ההצעות מחכות בהחלטות הממתינות בלוח הבקרה ובמסך הקריירה. אפשר לקבל, להתמקח על תפקיד גדול יותר, או לסרב.');
}

function postOffer(s: GameState, leader: Politician, offers: PositionDef[], stretch: PositionDef | undefined, bargained: boolean): void {
  const payload: Record<string, string | number> = { counter: bargained ? 1 : 0 };
  offers.forEach((o, i) => { payload[`o${i}`] = o.id; });
  if (stretch) payload.stretch = stretch.id;
  addInbox(s, {
    kind: 'pos_offer', title: `${leader.name} מציע לך תפקיד`, fromId: leader.id, expiresTurn: s.turn + 2, payload,
    text: `"לפי הניסיון והמומחיות שלך, אלה התפקידים שאני יכול להציע: ${offers.map((o) => o.name).join(', ')}."${stretch && !bargained ? ' אפשר גם לנסות להתמקח על תפקיד גדול יותר (2 הון, ללא ערובה).' : ''}`,
    options: [
      ...offers.map((o, i) => ({ id: `take_${i}`, label: `${o.icon} ${o.name}` })),
      ...(stretch && !bargained ? [{ id: 'counter', label: `🤝 להתמקח על ${stretch.name}` }] : []),
      { id: 'decline', label: 'לסרב' },
    ],
    defaultOptionId: 'decline',
  });
}

/** The player's answer to the leader's offer. */
export function resolvePositionOffer(s: GameState, it: InboxItem, opt: string): Reaction {
  const leader = it.fromId ? s.politicians[it.fromId] : undefined;
  if (!leader) return R('ההצעה בוטלה', 'info');
  const get = (key: string) => positionById(s, String(it.payload[key] ?? ''));
  if (opt.startsWith('take_')) {
    const p = get(`o${opt.slice(5)}`);
    return p ? applyPosition(s, p) : R('התפקיד כבר לא פנוי', 'info');
  }
  if (opt === 'counter') {
    const target = get('stretch');
    if (!target) return R('התפקיד כבר לא פנוי', 'info');
    if (s.player.politicalCapital < 2) {
      const offers = [0, 1, 2].map((i) => get(`o${i}`)).filter((x): x is PositionDef => !!x);
      postOffer(s, leader, offers, target, false);
      return R('אין לך מספיק הון פוליטי להתמקח', 'info', 'צריך 2 הון. ההצעות עדיין מחכות.');
    }
    s.player.politicalCapital -= 2;
    const p = clamp(0.3 + (leader.loyalty - 60) / 120 + merit(s, target) / 400, 0.1, 0.75);
    if (chance(s, p)) { const r = applyPosition(s, target); r.quip = `${leader.name}: "בסדר, הרווחת את זה."`; return r; }
    leader.loyalty = clamp(leader.loyalty - 3);
    const offers = [0, 1, 2].map((i) => get(`o${i}`)).filter((x): x is PositionDef => !!x);
    postOffer(s, leader, offers, undefined, true);
    return R('המיקוח נכשל', 'rejected', `${leader.name}: "אמרתי מה אני מציע. קח או עזוב."`, 'ההצעות המקוריות עדיין מחכות');
  }
  return R('סירבת להצעה', 'info', `${leader.name} רשם לעצמו.`);
}

// ------------------------------------------------------------ the actions of a position
export function positionActionSpecs(s: GameState): PositionActionSpec[] {
  const cur = currentPosition(s);
  if (!cur) return [];
  const coal = inCoalition(s);
  return POSITION_ACTIONS.filter((a) => a.kinds.includes(cur.kind) && (a.side === 'both' || (a.side === 'coalition') === coal) && (!a.committee || a.committee === cur.committee));
}

const ministerOfCommittee = (s: GameState, committee?: string): Politician | undefined => {
  const mid = COMMITTEES.find((c) => c.id === committee)?.ministry;
  const m = mid ? s.government.ministries.find((x) => x.id === mid || (x.origins ?? []).includes(mid)) : pick(s, s.government.ministries.filter((x) => x.ministerId && x.ministerId !== s.player.politicianId));
  const p = m?.ministerId ? s.politicians[m.ministerId] : undefined;
  return p && p.active && !p.isPlayer ? p : undefined;
};

/** Runs a position action: returns a title and a text, and applies the effects. */
export function runPositionAction(s: GameState, spec: PositionActionSpec): { title: string; text: string; ok: boolean } {
  const cur = currentPosition(s)!;
  const pl = me(s);
  const committee = cur.committee;
  const minister = ministerOfCommittee(s, committee);
  const cdef = COMMITTEES.find((c) => c.id === committee);
  const fx = (e: Effects) => applyEffects(s, e);
  switch (spec.id) {
    case 'motion':
      pl.power = clamp(pl.power + 1); fx({ playerReputation: 1 });
      return { title: 'ההצעה עלתה לדיון', text: `${cdef?.name ?? 'הוועדה'} דנה בנושא שהעלית.`, ok: true };
    case 'hearing':
      fx({ playerReputation: 3, playerPopularity: 2, ...(minister ? { loyalty: { [minister.id]: -2 } } : {}) });
      return { title: 'הדיון בוועדה סוקר בהרחבה', text: `${cdef?.name ?? 'הוועדה'} שמעה מומחים, והמסקנות הגיעו לכותרות.`, ok: true };
    case 'summon_minister': {
      if (!minister) return { title: 'אין שר לזמן', text: 'לא נמצא שר שמתאים לוועדה.', ok: false };
      fx({ playerReputation: 3, playerPopularity: 2, loyalty: { [minister.id]: -4 } });
      addNews(s, `${minister.name} זומן לשימוע בוועדה בראשות ${pl.name}`, 'neutral', '📣');
      return { title: `${minister.name} זומן לשימוע`, text: 'השר הגיע, נשאל שאלות קשות, ויזכור את זה.', ok: true };
    }
    case 'sponsor_bill':
    case 'stall_bill': {
      const up = spec.id === 'sponsor_bill';
      const bills = s.bills.filter((b) => b.status === 'active' && b.sponsorId !== pl.id && LAW_BY_ID[b.lawId]?.domain === (cur.domain ?? cdef?.domain));
      const bill = bills.length ? pick(s, bills) : undefined;
      if (!bill) return { title: 'אין הצעה בתחום', text: 'אין כרגע הצעת חוק פעילה בתחום הוועדה.', ok: false };
      bill.push += up ? 15 : -15;
      fx({ playerReputation: 1 });
      return { title: up ? `קידמת את "${bill.title}"` : `עיכבת את "${bill.title}"`, text: up ? 'ההצעה עלתה בסדר העדיפויות של הוועדה.' : 'ההצעה נתקעה בוועדה, ותומכיה לא שמחים.', ok: true };
    }
    case 'budget_transfer':
      fx({ groups: { periphery: 4 }, playerPopularity: 1, oneOffCost: 0.2 });
      return { title: 'ההעברה התקציבית אושרה', text: 'הפריפריה קיבלה כסף. הגירעון גדל קצת (₪0.2 מיליארד).', ok: true };
    case 'oversee_security': {
      const w = world(s);
      for (const u of Object.values(w.units)) u.readiness = clamp(u.readiness + 2);
      fx({ playerReputation: 3 });
      return { title: 'הוועדה פיקחה על מערכת הביטחון', text: 'דרישות הוועדה שיפרו את כשירות היחידות (+2).', ok: true };
    }
    case 'audit_report': {
      const target = minister ?? ministerOfCommittee(s, undefined);
      const m = target ? s.government.ministries.find((x) => x.ministerId === target.id) : undefined;
      if (!target || !m) return { title: 'אין משרד לבקר', text: 'לא נמצא משרד שמתאים לדוח.', ok: false };
      m.efficiency = clamp(m.efficiency - 3);
      fx({ playerReputation: 4, playerPopularity: 3, loyalty: { [target.id]: -5 } });
      addNews(s, `דוח ביקורת חריף על ${m.name}`, 'bad', '🔍');
      return { title: `דוח ביקורת על ${m.name}`, text: 'הדוח עלה לכותרות. יעילות המשרד נפגעה, והשר זוכר.', ok: true };
    }
    case 'whip_discipline': {
      const mates = Object.values(s.politicians).filter((p) => p.active && !p.isPlayer && p.partyId === pl.partyId);
      fx({ loyalty: Object.fromEntries(mates.map((p) => [p.id, 2])) });
      pl.power = clamp(pl.power + 1);
      return { title: 'המשמעת הסיעתית התחזקה', text: `${mates.length} חברי סיעה חזרו לקו.`, ok: true };
    }
    case 'coordinate_votes':
      fx({ playerReputation: 2, partyMomentum: { [pl.partyId]: 1 } });
      return { title: 'ההצבעות תואמו', text: 'הסיעה הצביעה כגוש, והמפלגה נראתה מאוחדת.', ok: true };
    case 'chair_session':
      fx({ playerReputation: 2, playerPopularity: 1 });
      return { title: 'ניהלת את הדיון בהגינות', text: 'הדיון היה סוער, ואתה יצאת ממנו מכובד.', ok: true };
    case 'deputy_initiative': {
      const m = s.government.ministries.find((x) => x.id === cur.ministryId);
      if (!m) return { title: 'המשרד לא נמצא', text: '', ok: false };
      const sid = m.services[0];
      fx({ playerReputation: 2, ...(sid ? { serviceBonus: { [sid]: 1 } } : {}), ...(m.ministerId ? { loyalty: { [m.ministerId]: 3 } } : {}) });
      return { title: `יוזמה ב${m.name}`, text: 'השירות ישתפר בהדרגה, והשר מעריך את העזרה.', ok: true };
    }
    default:
      return { title: 'הפעולה לא מוכרת', text: '', ok: false };
  }
}

// ------------------------------------------------------------ dilemmas in the committee
/** Posts a dilemma that fits the player's position. force skips the dice (an action can open a dilemma). */
export function maybePostDilemma(s: GameState, force = false): boolean {
  if (s.player.role !== 'mk' || s.inbox.some((i) => i.kind === 'cmt_dilemma')) return false;
  const cur = currentPosition(s);
  if (!cur || (!force && !chance(s, 0.4))) return false;
  const fits = DILEMMAS.filter((d) => (d.whip ? cur.kind === 'whip' : !d.committees || (!!cur.committee && d.committees.includes(cur.committee))));
  const specific = fits.filter((d) => d.whip || d.committees);
  const d = pick(s, specific.length && chance(s, 0.7) ? specific : fits);
  if (!d) return false;
  addInbox(s, {
    kind: 'cmt_dilemma', title: d.title, fromId: undefined, expiresTurn: s.turn + 2, text: d.text, payload: { dilemma: d.id },
    options: [...d.options.map((o, i) => ({ id: `opt_${i}`, label: o.label })), { id: 'skip', label: 'להימנע מהכרעה' }], defaultOptionId: 'skip',
  });
  return true;
}

/** The player's choice in a dilemma. */
export function resolveDilemma(s: GameState, it: InboxItem, opt: string): Reaction {
  const d: Dilemma | undefined = DILEMMAS.find((x) => x.id === it.payload.dilemma);
  const o = d && opt.startsWith('opt_') ? d.options[Number(opt.slice(4))] : undefined;
  if (!d || !o) return R('נמנעת מהכרעה', 'info', 'הנושא ירד מסדר היום.');
  const leaderId = s.parties[me(s).partyId].leaderId;
  const cur = currentPosition(s);
  const minister = ministerOfCommittee(s, cur?.committee);
  const loyalty: Record<string, number> = {};
  for (const [k, v] of Object.entries(o.fx.loyalty ?? {})) { const id = k === 'leader' ? leaderId : k === 'minister' ? minister?.id : k; if (id) loyalty[id] = (loyalty[id] ?? 0) + v; }
  applyEffects(s, { ...o.fx, loyalty });
  s.flags.dilemmas = (s.flags.dilemmas ?? 0) + 1;
  return R(o.label, 'approved', o.result, d.title);
}

export const positionCooldownKey = (id: string) => `pos_${id}`;
