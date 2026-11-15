// Positions a member of the Knesseton can hold: committee member or chair, whip, deputy speaker, deputy minister.
// The leader offers positions by the member's expertise and strength; the coalition and the opposition get different ones.
import type { Domain } from '../types/game';

export type PosKind = 'chair' | 'member' | 'whip' | 'deputy_speaker' | 'deputy_minister' | 'minister';

export interface CommitteeDef { id: string; name: string; icon: string; domain: Domain; /** the ministry this committee watches */ ministry?: string }

export const COMMITTEES: CommitteeDef[] = [
  { id: 'finance', name: 'ועדת הכספים', icon: '💰', domain: 'finance', ministry: 'finance' },
  { id: 'foreign_security', name: 'ועדת החוץ והביטחון', icon: '🛡️', domain: 'defense', ministry: 'defense' },
  { id: 'law', name: 'ועדת החוקה', icon: '⚖️', domain: 'law', ministry: 'justice' },
  { id: 'economy', name: 'ועדת הכלכלה', icon: '📈', domain: 'economy', ministry: 'economy' },
  { id: 'education', name: 'ועדת החינוך', icon: '🎓', domain: 'education', ministry: 'education' },
  { id: 'health', name: 'ועדת הבריאות', icon: '🏥', domain: 'health', ministry: 'health' },
  { id: 'interior', name: 'ועדת הפנים', icon: '🏘️', domain: 'interior', ministry: 'interior' },
  { id: 'state_control', name: 'הוועדה לביקורת המדינה', icon: '🔍', domain: 'management' },
];

/** How strong a member must be for each tier of position (merit score 0-100). */
export const TIER_NEED: Record<number, number> = { 1: 25, 2: 40, 3: 52, 4: 62 };

export const POSITION_POWER: Record<PosKind, number> = { member: 3, whip: 5, deputy_speaker: 5, chair: 8, deputy_minister: 7, minister: 10 };

export interface PositionActionSpec {
  id: string;
  title: string;
  icon: string;
  desc: string;
  capital: number;
  cooldown: number;
  /** who can use it */
  kinds: PosKind[];
  /** coalition only, opposition only, or both */
  side: 'coalition' | 'opposition' | 'both';
  /** the committee it belongs to (any when absent) */
  committee?: string;
}

export const POSITION_ACTIONS: PositionActionSpec[] = [
  { id: 'motion', title: 'הצעה לסדר היום בוועדה', icon: '📝', desc: 'מעלה נושא לדיון בוועדה. מעלה קצת את המוניטין והכוח שלך.', capital: 1, cooldown: 1, kinds: ['member', 'chair'], side: 'both' },
  { id: 'hearing', title: 'דיון מקצועי בוועדה', icon: '🎙️', desc: 'כינוס דיון עם מומחים בתחום הוועדה: מוניטין והתקשורת עולים, והשר הרלוונטי לא נהנה.', capital: 2, cooldown: 2, kinds: ['chair'], side: 'both' },
  { id: 'summon_minister', title: 'זימון השר לשימוע', icon: '📣', desc: 'מזמן את השר הרלוונטי לתת דין וחשבון בוועדה. מעלה מוניטין וסיקור, אבל השר יזכור.', capital: 3, cooldown: 2, kinds: ['chair'], side: 'both' },
  { id: 'sponsor_bill', title: 'קידום הצעת חוק בתחום הוועדה', icon: '🚀', desc: 'מקדם בוועדה הצעת חוק פעילה בתחום שלך: +15 תמיכה.', capital: 3, cooldown: 2, kinds: ['chair'], side: 'coalition' },
  { id: 'stall_bill', title: 'עיכוב הצעת חוק בוועדה', icon: '⏳', desc: 'מעכב הצעת חוק פעילה בתחום הוועדה: -15 תמיכה. מי שתמך בה יכעס.', capital: 3, cooldown: 2, kinds: ['chair'], side: 'both' },
  { id: 'budget_transfer', title: 'אישור העברה תקציבית', icon: '🧾', desc: 'מאשר העברה תקציבית לאזורי הפריפריה: שביעות הרצון שם עולה, והגירעון קצת גדל.', capital: 2, cooldown: 2, kinds: ['chair'], side: 'coalition', committee: 'finance' },
  { id: 'oversee_security', title: 'פיקוח על מערכת הביטחון', icon: '🛰️', desc: 'דרישות הוועדה מחזקות את כשירות היחידות ומעלות את המוניטין שלך.', capital: 2, cooldown: 2, kinds: ['chair', 'member'], side: 'both', committee: 'foreign_security' },
  { id: 'audit_report', title: 'דוח ביקורת על משרד', icon: '🔍', desc: 'דוח ביקורת חריף על משרד ממשלתי: המוניטין והפופולריות עולים, והשר זוכר.', capital: 3, cooldown: 3, kinds: ['chair', 'member'], side: 'opposition', committee: 'state_control' },
  { id: 'whip_discipline', title: 'משמעת סיעתית', icon: '📏', desc: 'מחזק את הנאמנות והמשמעת בקרב חברי הסיעה לפני הצבעות.', capital: 2, cooldown: 2, kinds: ['whip'], side: 'both' },
  { id: 'coordinate_votes', title: 'תיאום הצבעות', icon: '🗳️', desc: 'מתאם את ההצבעות בסיעה: המוניטין והמומנטום של המפלגה עולים.', capital: 1, cooldown: 1, kinds: ['whip'], side: 'both' },
  { id: 'chair_session', title: 'ניהול דיון במליאה', icon: '🔨', desc: 'מנהל דיון סוער במליאה בהגינות: מוניטין ופופולריות עולים.', capital: 1, cooldown: 1, kinds: ['deputy_speaker'], side: 'both' },
  { id: 'deputy_initiative', title: 'יוזמה במשרד', icon: '🏛️', desc: 'מקדם יוזמה בתחום המשרד שבו אתה סגן שר: איכות השירות עולה והשר מעריך.', capital: 2, cooldown: 2, kinds: ['deputy_minister'], side: 'coalition' },
];
