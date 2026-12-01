// What the other ministers and members do while the player plays: the finance minister or the prime minister raises or cuts a ministry's
// budget, ministers launch good moves or make trouble in their field, and committee chairs say senseless things. It all reaches the player
// as news, and the player can answer: a committee chair summons them to a hearing, the prime minister warns, cancels or dismisses.
import { coreId } from '../data/coreMinistries';
import type { GameState, Incident, Ministry, Politician } from '../types/game';
import { expertiseIn } from './expertise';
import { clamp } from '../utils';
import { assignMinister } from './government';
import { remember } from './effects';
import { addNews, applyEffects, logEvent } from './effects';
import { chance, pick, randInt } from './rng';
import { currentPosition } from './positions';
import { world } from './security';
import { isPM, isPartyLeader } from './roles';

export const ministrySatisfaction = (m: Ministry): number => m.satisfaction ?? 60;
const ministerOf = (s: GameState, m: Ministry): Politician | undefined => (m.ministerId ? s.politicians[m.ministerId] : undefined);
const expertiseOf = (p: Politician | undefined, m: Ministry) => (p ? expertiseIn(p, m.domain, 25) : 40);

/** The ministry a ministry belongs to (its core), or itself. */
export function coreMinistry(s: GameState, m: Ministry): Ministry {
  const id = coreId(m.origins?.[0] ?? m.id);
  return s.government.ministries.find((x) => x.id === id || (x.origins ?? []).includes(id)) ?? m;
}

/** Once a turn: satisfaction with each ministry moves toward what its service, its minister's expertise and its efficiency say. */
export function ministryTick(s: GameState): void {
  for (const m of s.government.ministries) {
    const core = coreMinistry(s, m);
    const sid = m.services[0] ?? core.services[0];
    const base = sid && s.services[sid] ? s.services[sid].quality : 55 + (m.budgetShift ?? 0) * 0.8;
    const target = 0.5 * base + 0.35 * expertiseOf(ministerOf(s, m), m) + 0.15 * m.efficiency;
    m.satisfaction = clamp(ministrySatisfaction(m) + (target - ministrySatisfaction(m)) * 0.35);
  }
}

const titleOf = (s: GameState, p: Politician): string => {
  const m = s.government.ministries.find((x) => x.ministerId === p.id);
  return p.id === s.government.pmId ? 'ראש הממשלה' : m ? `שר – ${m.name}` : p.committee ? `יו״ר ${p.committee}` : 'חבר הכנסטון';
};

function record(s: GameState, i: Omit<Incident, 'id' | 'turn' | 'resolved'>): void {
  const list = (s.incidents ??= []);
  list.unshift({ ...i, id: `inc_${s.turn}_${list.length}_${randInt(s, 0, 9999)}`, turn: s.turn, resolved: false });
  list.length = Math.min(list.length, 14);
}

function budgetMove(s: GameState): void {
  const finance = s.government.ministries.find((m) => m.id === 'finance');
  const fm = finance?.ministerId ? s.politicians[finance.ministerId] : undefined;
  const actor = fm && !fm.isPlayer && fm.active ? fm : s.government.pmId !== s.player.politicianId ? s.politicians[s.government.pmId] : undefined;
  if (!actor) return;
  const targets = s.government.ministries.filter((m) => m.id !== 'finance' && m.ministerId);
  const m = pick(s, targets);
  if (!m) return;
  const up = chance(s, 0.45);
  const pct = randInt(s, 4, 12);
  const sign = up ? 1 : -1;
  const cat = m.categories[0] ?? coreMinistry(s, m).categories[0];
  let amount = 0;
  if (cat) { amount = Math.round(s.budget.allocations[cat] * pct / 100 * 0.4 * 100) / 100; applyEffects(s, { budget: { [cat]: sign * amount } }); }
  else m.budgetShift = clamp((m.budgetShift ?? 0) + sign * pct, -40, 40);
  const delta = sign * pct * 0.6;
  m.satisfaction = clamp(ministrySatisfaction(m) + delta);
  const text = `${titleOf(s, actor)} ${up ? 'העלה' : 'הוריד'} את התקציב של ${m.name} ב-${pct}%`;
  addNews(s, text, up ? 'good' : 'bad', up ? '📈' : '📉');
  logEvent(s, up ? '📈' : '📉', text, 2, up ? 'good' : 'bad', 'government');
  record(s, { kind: 'budget', actorId: actor.id, ministryId: m.id, text, delta, category: cat, amount: sign * amount, shift: cat ? 0 : sign * pct });
}

const GOOD = ['השיק תוכנית חירום', 'קידם רפורמה מקצועית', 'חתם על הסכם עבודה עם הוועדים', 'פתח מרכז שירות חדש'];
const TROUBLE = ['מינה מקורבים לתפקידים בכירים', 'נסע לחו״ל על חשבון המשרד', 'העביר כספים לעמותה של בן משפחה', 'עקף את עמדת המנכ״ל והתעלם מהיועצים'];
const STATEMENTS = ['אמר בראיון שהמדינה "לא צריכה מדיניות" בתחום', 'תקף את המקצוענים ודרש לבטל את הדוחות', 'האשים בדיון בוועדה את כל הנוכחים בלי לפרט', 'הציע ברצינות להעביר את הדיון לשעה שלוש לפנות בוקר'];

function ministerAction(s: GameState): void {
  const ms = s.government.ministries.filter((m) => m.ministerId && !s.politicians[m.ministerId]?.isPlayer);
  const m = pick(s, ms);
  const p = m ? ministerOf(s, m) : undefined;
  if (!m || !p) return;
  const e = expertiseOf(p, m);
  const good = chance(s, clamp(0.25 + (e - 40) / 100 + (p.loyalty - 50) / 300, 0.1, 0.8));
  const t = pick(s, good ? GOOD : TROUBLE);
  const delta = good ? Math.round((2 + e / 25) * 10) / 10 : -Math.round((3 + (100 - e) / 20) * 10) / 10;
  m.satisfaction = clamp(ministrySatisfaction(m) + delta);
  m.efficiency = clamp(m.efficiency + (good ? 1 : -2));
  const sid = m.services[0] ?? coreMinistry(s, m).services[0];
  if (good && sid) applyEffects(s, { services: { [sid]: 1 } });
  const text = `${titleOf(s, p)} ${p.name} ${t}`;
  addNews(s, text, good ? 'good' : 'bad', good ? '🏛️' : '⚠️');
  logEvent(s, good ? '🏛️' : '⚠️', text, 2, good ? 'good' : 'bad', 'government');
  record(s, { kind: good ? 'good' : 'trouble', actorId: p.id, ministryId: m.id, text, delta });
}

function statement(s: GameState): void {
  const pool = Object.values(s.politicians).filter((p) => p.active && !p.isPlayer && p.inKnesset && p.committee);
  const p = pick(s, pool);
  if (!p) return;
  const text = `${titleOf(s, p)} ${p.name} ${pick(s, STATEMENTS)}`;
  applyEffects(s, { partyMomentum: { [p.partyId]: -1 } });
  addNews(s, text, 'bad', '🗣️');
  logEvent(s, '🗣️', text, 2, 'bad', 'parliament');
  record(s, { kind: 'statement', actorId: p.id, text, delta: 0 });
}

/** Once a turn, one or two things happen that the player reads about. */
export function generateMinisterNews(s: GameState): void {
  if (s.government.caretaker) return;
  const n = chance(s, 0.35) ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const r = (s.turn * 7 + i * 3 + randInt(s, 0, 99)) % 100;
    if (r < 35) budgetMove(s); else if (r < 62) ministerAction(s); else if (r < 85) ministerAction(s); else statement(s);
  }
}

/** The recent events the player can still answer. */
export const openIncidents = (s: GameState): Incident[] => (s.incidents ?? []).filter((i) => !i.resolved && s.turn - i.turn <= 4 && i.kind !== 'good');

export type IncidentResponse = 'hearing' | 'warn' | 'cancel' | 'talk' | 'pressure' | 'criticize' | 'demand_removal';

/** Is the actor a member of the player's own party, and the player its leader? */
export const isMyPartyActor = (s: GameState, inc: Incident): boolean => isPartyLeader(s) && s.politicians[inc.actorId]?.partyId === s.player.partyId && inc.actorId !== s.player.politicianId;

/** Can the player respond this way? Returns the reason it cannot, or null. */
export function incidentBlock(s: GameState, inc: Incident | undefined, response: IncidentResponse): string | null {
  if (!inc || inc.resolved) return 'האירוע כבר טופל';
  if (inc.actorId === s.player.politicianId) return 'זה אתה';
  switch (response) {
    case 'hearing': {
      const cur = currentPosition(s);
      return cur && cur.kind === 'chair' && s.player.role === 'mk' ? null : 'שימוע בוועדה יכול לזמן רק יו״ר ועדה';
    }
    case 'warn': return isPM(s) ? null : 'רק ראש הממשלה';
    case 'cancel': return !isPM(s) ? 'רק ראש הממשלה' : inc.kind !== 'budget' && inc.kind !== 'trouble' ? 'אין מה לבטל באירוע הזה' : null;
    case 'talk': case 'pressure': return isMyPartyActor(s, inc) ? null : 'זמין רק מול חבר במפלגה שאתה עומד בראשה';
    case 'demand_removal': {
      if (!isMyPartyActor(s, inc)) return 'זמין רק מול חבר במפלגה שאתה עומד בראשה';
      const held = s.government.ministries.some((m) => m.ministerId === inc.actorId);
      return held ? null : 'הוא לא שר';
    }
    case 'criticize': return null;
  }
}

export function respondToIncident(s: GameState, inc: Incident, response: IncidentResponse): { title: string; text: string } {
  const actor = s.politicians[inc.actorId];
  const m = inc.ministryId ? s.government.ministries.find((x) => x.id === inc.ministryId) : undefined;
  const undo = (share: number) => {
    if (m) m.satisfaction = clamp(ministrySatisfaction(m) - (inc.delta ?? 0) * share);
    if (share >= 1 && inc.category && inc.amount) applyEffects(s, { budget: { [inc.category]: -inc.amount } });
    if (share >= 1 && m && inc.shift) m.budgetShift = clamp((m.budgetShift ?? 0) - inc.shift, -40, 40);
  };
  inc.resolved = true;
  if (response === 'hearing') {
    s.flags.hearings = (s.flags.hearings ?? 0) + 1;
    const win = chance(s, clamp(0.4 + s.politicians[s.player.politicianId].power / 200, 0.3, 0.8));
    applyEffects(s, { playerReputation: 3, playerPopularity: 2, ...(actor ? { loyalty: { [actor.id]: -3 } } : {}) });
    if (win) { undo(0.6); addNews(s, `${actor?.name ?? 'הנוגע בדבר'} הודה בשימוע שטעה`, 'good', '🎙️'); return { title: 'השימוע הצליח', text: `${actor?.name ?? 'הנוגע בדבר'} נאלץ להסביר את עצמו, ונסוג בחלקו.` }; }
    return { title: 'השימוע לא שינה הרבה', text: `${actor?.name ?? 'הנוגע בדבר'} התעקש על שלו, אבל הנושא עלה לכותרות.` };
  }
  if (response === 'talk') {
    undo(0.4);
    if (actor) applyEffects(s, { loyalty: { [actor.id]: 2 } });
    return { title: 'שוחחת איתו', text: `${actor?.name ?? 'הוא'} הבין את הנקודה ויתאפק מעכשיו.` };
  }
  if (response === 'pressure') {
    undo(0.6);
    if (actor) applyEffects(s, { loyalty: { [actor.id]: -4 } });
    return { title: 'הפעלת עליו לחץ', text: `${actor?.name ?? 'הוא'} נרתע, אבל לא שכח.` };
  }
  if (response === 'criticize') {
    undo(0.2);
    applyEffects(s, { playerPopularity: 1, playerReputation: -1, ...(actor ? { loyalty: { [actor.id]: -3 }, partyMomentum: { [actor.partyId]: -1 } } : {}) });
    if (actor) addNews(s, `${s.politicians[s.player.politicianId].name} מתח ביקורת פומבית על ${actor.name}`, 'neutral', '🎤');
    return { title: 'מתחת ביקורת פומבית', text: 'הביקורת עלתה לכותרות. הציבור שמע, והוא לא ישכח.' };
  }
  if (response === 'demand_removal') {
    if (m) { assignMinister(s, m.id, s.government.pmId); m.satisfaction = clamp(ministrySatisfaction(m) - (inc.delta ?? 0) * 0.6); }
    if (actor) { actor.ministryId = null; remember(s, actor.id, 'fired', 'הוצא מהתפקיד על ידי יו״ר המפלגה', -20); }
    applyEffects(s, { stability: -2, playerReputation: 2 });
    addNews(s, `${actor?.name ?? 'השר'} הוצא מתפקידו בדרישת יו״ר המפלגה`, 'bad', '📤');
    return { title: 'הוצאת אותו מהתפקיד', text: 'התיק עבר לראש הממשלה עד למינוי חדש.' };
  }
  if (response === 'warn') {
    undo(0.3);
    if (actor) applyEffects(s, { loyalty: { [actor.id]: -2 } });
    return { title: 'הוצאת התראה', text: `${actor?.name ?? 'השר'} קיבל התראה מראש הממשלה, והדברים נרגעו מעט.` };
  }
  undo(1);
  if (actor) applyEffects(s, { loyalty: { [actor.id]: -4 } });
  addNews(s, `ראש הממשלה ביטל את ההחלטה: ${inc.text}`, 'neutral', '↩️');
  return { title: 'ההחלטה בוטלה', text: 'ראש הממשלה ביטל את ההחלטה, והשר זוכר.' };
}

/** Each turn the ministers who are not the player improve or worsen their ministry by their expertise. A weak defense minister lets the fronts heat up. */
export function ministerPerformance(s: GameState): void {
  const w = world(s);
  for (const m of s.government.ministries) {
    const p = ministerOf(s, m);
    if (!p || p.isPlayer || !p.active) continue;
    const k = (expertiseOf(p, m) - 45) / 55; // -0.8 .. +1
    m.efficiency = clamp(m.efficiency + k * 0.6);
    if (coreId(m.origins?.[0] ?? m.id) === 'defense') {
      for (const st of Object.values(w.fronts)) st.threat = clamp(st.threat - k * 1.8);
      for (const u of Object.values(w.units)) u.readiness = clamp(u.readiness + k * 0.8);
    }
  }
}
