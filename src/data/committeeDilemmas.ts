// Dilemmas that come up in the committee: a topic for debate, a request, a temptation. Each has options with a price.
// "leader" and "minister" in a loyalty map stand for the party leader and the minister the committee watches.
import type { Effects } from '../types/game';

export interface DilemmaOption { label: string; result: string; fx: Omit<Effects, 'loyalty'> & { loyalty?: Record<string, number> } }
export interface Dilemma {
  id: string;
  title: string;
  text: string;
  /** committees it can come up in (any when absent), or the whip */
  committees?: string[];
  whip?: boolean;
  options: DilemmaOption[];
}

export const DILEMMAS: Dilemma[] = [
  {
    id: 'urgent_transfer', committees: ['finance'], title: 'בקשה להעברה תקציבית דחופה',
    text: 'משרד ממשלתי מבקש העברה תקציבית דחופה לפרויקט בפריפריה. הנהלת האוצר מתנגדת.',
    options: [
      { label: 'לאשר את ההעברה', result: 'ההעברה אושרה. הפריפריה מרוצה, והאוצר זוכר.', fx: { groups: { periphery: 4 }, oneOffCost: 0.3, loyalty: { minister: -2 } } },
      { label: 'לדרוש תנאים ופיקוח', result: 'ההעברה אושרה בתנאים. נראית כמי שמקפיד על הכסף הציבורי.', fx: { playerReputation: 2 } },
      { label: 'לדחות', result: 'דחית את הבקשה. המנהיג לא מרוצה, אבל המוניטין עלה.', fx: { playerReputation: 1, loyalty: { leader: -2 } } },
    ],
  },
  {
    id: 'tax_lobby', committees: ['finance', 'economy'], title: 'לובי מבקש הטבת מס',
    text: 'נציגי עצמאים מציעים לתמוך בך אם תקדם הטבת מס בוועדה. ההצעה יקרה למדינה.',
    options: [
      { label: 'לתמוך בהטבה', result: 'העצמאים מרוצים, והעיתונות כותבת על מי שקונה את דעתך.', fx: { groups: { selfEmployed: 4 }, playerReputation: -3 } },
      { label: 'לסרב', result: 'סירבת. הלובי כועס, והמוניטין עלה.', fx: { playerReputation: 3, groups: { selfEmployed: -1 } } },
    ],
  },
  {
    id: 'closed_briefing', committees: ['foreign_security'], title: 'תדריך חסוי על מבצע רגיש',
    text: 'ראש גוף הביטחון מבקש לתדרך את הוועדה בדלתיים סגורות על מבצע רגיש. הפרטים מושכים עיתונאים.',
    options: [
      { label: 'לשמור על סודיות', result: 'שמרת על הסודיות. הממסד הביטחוני והמנהיג מעריכים.', fx: { playerReputation: 2, loyalty: { leader: 2 } } },
      { label: 'לדלוף קטע לתקשורת', result: 'הדלפה עלתה לכותרות. הפופולריות עלתה, אבל המוניטין ירד.', fx: { playerPopularity: 3, playerReputation: -4, loyalty: { leader: -4 } } },
    ],
  },
  {
    id: 'controversial_bill', committees: ['law'], title: 'הצעה שנויה במחלוקת בדרך לוועדה',
    text: 'הקואליציה רוצה להאיץ הצעת חוק שנויה במחלוקת. היועץ המשפטי מזהיר מפגיעה בעקרונות.',
    options: [
      { label: 'להאיץ את ההצעה', result: 'ההצעה הואצה. המנהיג מרוצה, והמבקרים אומרים שנחפזת.', fx: { playerReputation: -2, loyalty: { leader: 3 } } },
      { label: 'לדרוש דיון יסודי', result: 'ההצעה תידון לעומק. המוניטין עלה, והמנהיג פחות מרוצה.', fx: { playerReputation: 3, loyalty: { leader: -2 } } },
    ],
  },
  {
    id: 'professional_org', committees: ['education', 'health', 'economy', 'interior'], title: 'ארגון מקצועי מבקש לשמוע אותך',
    text: 'ארגון מקצועי גדול מבקש להיפגש איתך לפני הדיון בוועדה, ומציג דרישות שהממשלה לא אוהבת.',
    options: [
      { label: 'להיפגש ולהקשיב', result: 'נפגשת איתם. הארגון מעריך, והציבור שמע על העניין.', fx: { playerReputation: 2, groups: { families: 2 } } },
      { label: 'להתעלם', result: 'התעלמת. הממשלה מרוצה, והארגון פחות.', fx: { loyalty: { leader: 1 }, groups: { publicSector: -2 } } },
    ],
  },
  {
    id: 'insider_document', committees: ['state_control'], title: 'מסמך פנימי הגיע אליך',
    text: 'גורם פנימי העביר לך מסמך על התנהלות בעייתית במשרד ממשלתי. הוא עוד לא בדוק עד הסוף.',
    options: [
      { label: 'לפרסם דוח מיד', result: 'הדוח עלה לכותרות. הפופולריות עלתה, והשר זוכר את זה.', fx: { playerPopularity: 4, playerReputation: 1, loyalty: { minister: -5 } } },
      { label: 'לבדוק לעומק קודם', result: 'בדקת לפני הפרסום. המוניטין עלה, והדוח שפרסמת אחר כך היה מדויק.', fx: { playerReputation: 3 } },
    ],
  },
  {
    id: 'rebel_member', whip: true, title: 'חבר סיעה מאיים להצביע נגד',
    text: 'חבר סיעה מאיים להצביע נגד הקו בהצבעה החשובה של השבוע.',
    options: [
      { label: 'ללחוץ עליו', result: 'הלחץ עבד, אבל נשארה מרירות.', fx: { playerReputation: -1, loyalty: { leader: 3 } } },
      { label: 'להגיע איתו לפשרה', result: 'הגעתם לפשרה. עלה לך הון פוליטי, והסיעה נראית מאוחדת.', fx: { playerCapital: -2, playerReputation: 1 } },
    ],
  },
  {
    id: 'interview_request', title: 'עיתונאי מבקש ראיון על דיוני הוועדה',
    text: 'עיתונאי בכיר מבקש ראיון על מה שקורה בדיוני הוועדה, כולל עמדות של שותפים.',
    options: [
      { label: 'לתת ראיון', result: 'הראיון היה מוצלח. הפופולריות עלתה, ושותפים התרעמו.', fx: { playerPopularity: 3, loyalty: { leader: -1 } } },
      { label: 'לסרב', result: 'סירבת. אתה נחשב אחראי ושקט.', fx: { playerReputation: 1 } },
    ],
  },
];
