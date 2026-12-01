// After a minister is dismissed, the PM can negotiate with the dismissed minister's party who takes the portfolio: the party leader offers
// candidates from the party, or gives up the portfolio for something else, or the PM can insist on his own choice and pay for it.
import { expertiseIn } from './expertise';
import { addNews, applyEffects, logEvent } from './effects';
import { addInbox } from './characters';
import { assignMinister, ministerCandidates } from './government';
import { clamp } from '../utils';
import type { GameState, InboxItem, Politician, Reaction } from '../types/game';

const R = (title: string, status: Reaction['status'], quip?: string): Reaction => ({ title, status, stats: [], groups: [], people: [], quip });

/** The party's candidates for the portfolio, best first. */
export function partyCandidates(s: GameState, partyId: string, domain: string, exceptId: string): Politician[] {
  return ministerCandidates(s).filter((c) => c.partyId === partyId && c.id !== exceptId && !c.ministryId && !c.isPlayer).sort((a, b) => expertiseIn(b, domain) + b.power * 0.4 - (expertiseIn(a, domain) + a.power * 0.4));
}

/** The party leader comes back with his offers. */
export function postFireDeal(s: GameState, ministryId: string, firedId: string): boolean {
  const m = s.government.ministries.find((x) => x.id === ministryId);
  const fired = s.politicians[firedId];
  if (!m || !fired) return false;
  const leader = s.politicians[s.parties[fired.partyId].leaderId];
  const cands = partyCandidates(s, fired.partyId, m.domain, firedId).slice(0, 2);
  if (!leader || !cands.length) return false;
  const payload: Record<string, string | number> = { ministryId, partyId: fired.partyId };
  cands.forEach((c, i) => { payload[`c${i}`] = c.id; });
  addInbox(s, {
    kind: 'fire_deal', title: `${leader.name}: מי ייכנס לתפקיד ב${m.name}?`, fromId: leader.id, expiresTurn: s.turn + 2, payload,
    text: `"פיטרת את ${fired.name}. אנחנו לא יוצאים מהממשלה, אבל התיק שלנו. אלה המועמדים שלנו, או שנוותר על התיק בתמורה למשהו אחר."`,
    options: [
      ...cands.map((c, i) => ({ id: `take_${i}`, label: `${c.name} · מומחיות ${expertiseIn(c, m.domain).toFixed(0)}` })),
      { id: 'sweet', label: 'התיק נשאר אצלי, והמפלגה מקבלת תמורה (2 הון)' },
      { id: 'insist', label: 'אני ממנה את מי שאני רוצה' },
    ],
    defaultOptionId: 'take_0',
  });
  return true;
}

export function resolveFireDeal(s: GameState, it: InboxItem, opt: string): Reaction {
  const m = s.government.ministries.find((x) => x.id === it.payload.ministryId);
  const leader = it.fromId ? s.politicians[it.fromId] : undefined;
  if (!m || !leader) return R('העניין נסגר', 'info');
  if (opt.startsWith('take_')) {
    const c = s.politicians[String(it.payload[`c${opt.slice(5)}`] ?? '')];
    if (!c || c.ministryId) return R('המועמד כבר לא פנוי', 'info');
    assignMinister(s, m.id, c.id);
    leader.loyalty = clamp(leader.loyalty + 3);
    addNews(s, `${c.name} מונה לשר במשרד ${m.name.replace(/^משרד ה?/, '')} בהסכמת מפלגתו`, 'good', '🤝');
    logEvent(s, '🤝', `הסכמת על ${c.name} כשר חדש`, 2, 'good', 'government');
    return R(`${c.name} מונה`, 'approved', `${leader.name}: "תודה על ההבנה. לא תתאכזב."`);
  }
  if (opt === 'sweet') {
    if (s.player.politicalCapital < 2) return R('אין לך מספיק הון פוליטי', 'rejected', 'התמורה לא נסגרה, והמפלגה כועסת.');
    s.player.politicalCapital -= 2;
    leader.loyalty = clamp(leader.loyalty + 5);
    applyEffects(s, { partyMomentum: { [leader.partyId]: 1 } });
    return R('התיק נשאר אצלך', 'approved', `${leader.name}: "קיבלנו את מה שביקשנו. נמשיך לשתף פעולה."`);
  }
  leader.loyalty = clamp(leader.loyalty - 8);
  applyEffects(s, { stability: -2 });
  return R('התעקשת על המינוי שלך', 'rejected', `${leader.name}: "זה לא ישכח. הסיעה שלנו לא אוהבת שמתייחסים אלינו ככה."`);
}
