// Achievements: each has a condition on the game state. They are checked at the end of every turn; the ones earned are kept in the browser
// across games (see engine/achievements.ts), and the achievements screen shows all of them.
import { expertiseIn } from '../engine/expertise';
import type { GameState } from '../types/game';

export interface AchievementDef { id: string; icon: string; title: string; desc: string; check: (s: GameState) => boolean }

const me = (s: GameState) => s.politicians[s.player.politicianId];
const everRole = (s: GameState, role: string) => s.career.roleHistory.some((r) => r.role === role) || s.player.role === role;
const fronts = (s: GameState) => Object.values(s.world?.fronts ?? {});
const flag = (s: GameState, k: string) => s.flags[k] ?? 0;

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_law', icon: '📜', title: 'החוק הראשון', desc: 'חוק שהצעת או קידמת עבר בכנסטון.', check: (s) => s.career.lawsPassed >= 1 },
  { id: 'ten_laws', icon: '📚', title: 'מחוקק מנוסה', desc: '10 חוקים עברו בקדנציות שלך.', check: (s) => s.career.lawsPassed >= 10 },
  { id: 'bill_machine', icon: '✍️', title: 'מכונת הצעות', desc: 'הצעת 20 הצעות חוק.', check: (s) => s.career.billsProposed >= 20 },
  { id: 'coalition_builder', icon: '🤝', title: 'בונה קואליציות', desc: 'הקמת ממשלה בפעם הראשונה.', check: (s) => s.career.governmentsFormed >= 1 },
  { id: 'prime_minister', icon: '👔', title: 'ראש ממשלה', desc: 'כיהנת כראש הממשלה.', check: (s) => everRole(s, 'pm') },
  { id: 'minister', icon: '🏛️', title: 'שר בממשלה', desc: 'כיהנת כשר.', check: (s) => everRole(s, 'minister') },
  { id: 'party_leader', icon: '🚩', title: 'יו״ר מפלגה', desc: 'עמדת בראש מפלגה.', check: (s) => s.parties[s.player.partyId]?.leaderId === s.player.politicianId },
  { id: 'chair', icon: '🪧', title: 'יו״ר ועדה', desc: 'התמנית ליו״ר ועדה בכנסטון.', check: (s) => !!me(s).position?.startsWith('chair') },
  { id: 'election_winner', icon: '🗳️', title: 'מנצח בחירות', desc: 'ניצחת בבחירות.', check: (s) => s.career.electionsWon >= 1 },
  { id: 'comeback', icon: '🔁', title: 'קאמבק', desc: 'הפסדת בבחירות וחזרת לנצח.', check: (s) => s.career.electionsLost >= 1 && s.career.electionsWon >= 1 },
  { id: 'term_survivor', icon: '⏳', title: 'שרדת קדנציה', desc: 'סיימת קדנציה שלמה.', check: (s) => (s.termSummaries?.length ?? 0) >= 1 },
  { id: 'two_terms', icon: '🏅', title: 'שתי קדנציות', desc: 'סיימת שתי קדנציות.', check: (s) => (s.termSummaries?.length ?? 0) >= 2 },
  { id: 'great_coalition', icon: '🌟', title: 'ממשלה מצוינת', desc: 'קיבלת ציון A בסיכום קואליציוני.', check: (s) => !!s.termSummaries?.some((t) => t.coalition.grade === 'A') },
  { id: 'great_career', icon: '💫', title: 'קדנציה אישית מצוינת', desc: 'קיבלת ציון A בסיכום האישי.', check: (s) => !!s.termSummaries?.some((t) => t.personal.grade === 'A') },
  { id: 'quiet_term', icon: '🕊️', title: 'קדנציה בלי חללים', desc: 'סיימת קדנציה בלי חללי צה״ל.', check: (s) => !!s.termSummaries?.some((t) => t.coalition.fallen === 0 && t.years >= 1) },
  { id: 'peace', icon: '☮️', title: 'הפסקות אש', desc: 'שלוש חזיתות בהפסקת אש בו זמנית.', check: (s) => fronts(s).filter((f) => f.status === 'ceasefire').length >= 3 },
  { id: 'first_op', icon: '🎖️', title: 'המבצע הראשון', desc: 'ביצעת מבצע שתוכנן בחמ״ל.', check: (s) => !!s.world?.lastReport },
  { id: 'perfect_op', icon: '🎯', title: 'מבצע מושלם', desc: 'מבצע שהצליח בלי אף נפגע.', check: (s) => !!s.world?.lastReport && s.world.lastReport.success && s.world.lastReport.unitCasualties.length === 0 },
  { id: 'diplomat', icon: '🌍', title: 'דיפלומט', desc: 'חתמת על שלושה הסכמי שיתוף פעולה.', check: (s) => (s.world?.pacts?.length ?? 0) >= 3 },
  { id: 'growth', icon: '📈', title: 'נס כלכלי', desc: 'צמיחה של 4% ומעלה.', check: (s) => s.economy.growth >= 4 },
  { id: 'jobs', icon: '👷', title: 'תעסוקה מלאה', desc: 'אבטלה של 3% ומטה.', check: (s) => s.economy.unemployment <= 3 },
  { id: 'low_debt', icon: '💰', title: 'חוב נמוך', desc: 'חוב מתחת ל-60% מהתוצר.', check: (s) => s.economy.debt / Math.max(1, s.economy.gdp) < 0.6 },
  { id: 'popular', icon: '😍', title: 'אהוב על הציבור', desc: 'פופולריות של 80 ומעלה.', check: (s) => me(s).popularity >= 80 },
  { id: 'respected', icon: '🎩', title: 'מוניטין של ממש', desc: 'מוניטין של 85 ומעלה.', check: (s) => s.player.reputation >= 85 },
  { id: 'powerful', icon: '⚡', title: 'כוח פוליטי', desc: 'כוח פוליטי של 90 ומעלה.', check: (s) => me(s).power >= 90 },
  { id: 'expert', icon: '🧠', title: 'מומחה', desc: 'מומחיות של 90 ומעלה בתחום אחד.', check: (s) => Object.keys(me(s).expertise).some((d) => expertiseIn(me(s), d) >= 90) },
  { id: 'fired', icon: '📤', title: 'יד קשה', desc: 'פיטרת שר בממשלה.', check: (s) => flag(s, 'fired_ministers') >= 1 },
  { id: 'abstainer', icon: '🤷', title: 'נמנע בכבוד', desc: 'נמנעת בהצבעה על חוק.', check: (s) => flag(s, 'abstained') >= 1 },
  { id: 'decider', icon: '⚖️', title: 'מקבל החלטות', desc: 'הכרעת בחמש התלבטויות בוועדה.', check: (s) => flag(s, 'dilemmas') >= 5 },
  { id: 'hearing', icon: '🎙️', title: 'שימוע בוועדה', desc: 'זימנת שר או חבר כנסת לשימוע.', check: (s) => flag(s, 'hearings') >= 1 },
  { id: 'long_run', icon: '🏔️', title: 'הרצה ארוכה', desc: 'שרדת ארבע שנים במשחק.', check: (s) => s.turn >= 24 },
];
export const ACHIEVEMENT_BY_ID: Record<string, AchievementDef> = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));
