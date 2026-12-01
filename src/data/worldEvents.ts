// Events that come up while the game runs: oversight bodies, protests, coalition crises, the media, diplomacy, external events and the markets.
// Each is a decision with options and a price. "leader", "minister" and "pm" in a loyalty map stand for the party leader, a minister and the PM.
import type { Effects } from '../types/game';

export type WorldEventKind = 'oversight' | 'protest' | 'coalition' | 'media' | 'diplomacy' | 'external' | 'market';
export type WorldEventNeed = 'minister' | 'econ_bad' | 'deficit_high' | 'threat' | 'coalition2';
export type EventRole = 'pm' | 'minister' | 'leader' | 'mk';
export type EventFx = Omit<Effects, 'loyalty'> & { loyalty?: Record<string, number>; media?: { right?: number; left?: number; public?: number }; relations?: Record<string, number>; rating?: number };
export interface WorldEventOption { label: string; result: string; fx: EventFx; p?: number; failFx?: EventFx }
export interface WorldEvent { id: string; icon: string; kind: WorldEventKind; roles: EventRole[]; need?: WorldEventNeed; title: string; text: string; options: WorldEventOption[] }

export const WORLD_EVENTS: WorldEvent[] = [
  { id: 'ag_probe', icon: '🕵️', kind: 'oversight', roles: ['pm'], need: 'minister', title: "היועץ המשפטי בודק שר",
    text: "היועץ המשפטי לממשלה פותח בבדיקה נגד אחד השרים. התקשורת כבר שואלת מה תעשה.",
    options: [
      { label: "להשעות אותו עד סיום הבדיקה", result: "הציבור מעריך את הנחרצות, והשר כועס.", fx: { playerReputation: 3, stability: -1, loyalty: { minister: -8 } } },
      { label: "להגן עליו בפומבי", result: "הגנת עליו. הנאמנות שלו עלתה, והאמינות שלך נפגעה.", fx: { playerReputation: -3, stability: 1, loyalty: { minister: 6 } } },
      { label: "להמתין לתוצאות", result: "המתנה שקטה, והנושא ממשיך לככב בחדשות.", fx: { playerPopularity: -1 } },
    ] },
  { id: 'comptroller', icon: '🧾', kind: 'oversight', roles: ['pm', 'minister', 'leader'], title: "מבקר המדינה מפרסם דוח חריף",
    text: "מבקר המדינה מפרסם דוח חריף על התנהלות משרד ממשלתי. מצפים לתגובה.",
    options: [
      { label: "לקבל את הדוח ולהכריז על תיקון", result: "הצהרת על תיקון. המוניטין עלה, והמשרד לא שמח.", fx: { playerReputation: 2, groups: { publicSector: -1 } } },
      { label: "לדחות את הדוח", result: "דחית את הדוח. השר מרוצה, והמבקרים פחות.", fx: { playerReputation: -3, loyalty: { minister: 3 } } },
    ] },
  { id: 'court_petition', icon: '⚖️', kind: 'oversight', roles: ['pm', 'minister'], title: "בג״ץ מקבל עתירה נגד הממשלה",
    text: "בג״ץ מקבל עתירה נגד צעד של הממשלה ודורש תגובה תוך ימים.",
    options: [
      { label: "לקבל את פסיקת בג״ץ", result: "כיבדת את בית המשפט. המוניטין עלה, והימין כועס.", fx: { playerReputation: 2, groups: { right: -3 }, stability: 1 } },
      { label: "להתעמת עם בית המשפט", result: "התעמתת. הימין מרוצה, והליברלים ובית המשפט לא.", fx: { groups: { right: 4, liberals: -4, center: -2 }, playerReputation: -3, stability: -3 } },
      { label: "לבקש דיון נוסף ולדחות", result: "קנית זמן במחיר הון פוליטי.", fx: { playerCapital: -1, playerReputation: -1 } },
    ] },
  { id: 'whistleblower', icon: '📢', kind: 'oversight', roles: ['pm', 'minister', 'leader', 'mk'], title: "חושף שחיתות מגיע לתקשורת",
    text: "חושף שחיתות מספר לתקשורת על התנהלות בעייתית בגוף ציבורי. הציבור מצפה לתגובה.",
    options: [
      { label: "לדרוש חקירה מיידית", result: "דרשת חקירה. הציבור מעריך, והממסד פחות.", fx: { playerReputation: 3, stability: -1, media: { public: 3 } } },
      { label: "להימנע מתגובה", result: "שתקת. השתיקה הורגשה.", fx: { playerReputation: -2, media: { public: -3 } } },
    ] },
  { id: 'protest_cost', icon: '📣', kind: 'protest', roles: ['pm', 'minister', 'leader'], need: 'econ_bad', title: "מחאת יוקר המחיה",
    text: "אלפים יוצאים לרחובות במחאה על יוקר המחיה ודורשים תגובה.",
    options: [
      { label: "להיפגש עם מובילי המחאה", result: "נפגשת, והמחאה נרגעה חלקית.", fx: { playerReputation: 1, groups: { middleClass: 2, lowIncome: 2 }, playerCapital: -1 } },
      { label: "תוספת תקציב לרווחה", result: "התקציב נוסף, והעם מרוצה יותר, והגירעון גדל.", fx: { oneOffCost: 0.6, groups: { lowIncome: 4, families: 3 } } },
      { label: "להתעלם", result: "התעלמת, והציבור כועס יותר.", fx: { groups: { middleClass: -4, lowIncome: -4 }, playerPopularity: -2 } },
    ] },
  { id: 'strike_public', icon: '🪧', kind: 'protest', roles: ['pm', 'minister'], title: "שביתה במגזר הציבורי",
    text: "ועדי העובדים במגזר הציבורי מכריזים על שביתה ודורשים שיפור שכר.",
    options: [
      { label: "לנהל משא ומתן", result: "הושג הסכם. השביתה הסתיימה, וזה עלה כסף.", fx: { oneOffCost: 0.5, groups: { publicSector: 4 }, stability: 1 } },
      { label: "לעמוד על שלך", result: "לא ויתרת. השביתה פגעה בציבור והמשק.", fx: { groups: { publicSector: -5, employees: -2 }, economy: { growth: -0.1 }, playerPopularity: 1 } },
      { label: "לבקש צו מניעה", result: "הצו הוצא, והעובדים כועסים.", fx: { groups: { publicSector: -3 }, playerReputation: -2, stability: -1 } },
    ] },
  { id: 'protest_reservists', icon: '🎗️', kind: 'protest', roles: ['pm', 'minister', 'leader', 'mk'], need: 'threat', title: "מחאת המילואימניקים",
    text: "מילואימניקים מפגינים על העומס והפגיעה בפרנסתם ודורשים הטבות.",
    options: [
      { label: "להעלות הטבות למילואימניקים", result: "ההטבות אושרו, והמילואימניקים מרוצים.", fx: { oneOffCost: 0.4, groups: { reservists: 5, families: 2 } } },
      { label: "להבטיח בלי לתקצב", result: "ההבטחה נשמעה, אבל כולם מבינים שאין כיסוי.", fx: { groups: { reservists: 1 }, playerReputation: -1 } },
      { label: "להתעלם", result: "התעלמת, והמילואימניקים ייזכרו.", fx: { groups: { reservists: -5 }, playerPopularity: -2 } },
    ] },
  { id: 'protest_housing', icon: '🏠', kind: 'protest', roles: ['pm', 'minister', 'leader'], title: "מחאת הצעירים על הדיור",
    text: "צעירים מקימים מאהל מחאה על מחירי הדיור ודורשים פתרון.",
    options: [
      { label: "להכריז על תוכנית דיור מהירה", result: "התוכנית הוכרזה והצעירים נרגעו.", fx: { oneOffCost: 0.5, groups: { youth: 5, students: 3 } } },
      { label: "להעביר לדיון בכנסטון", result: "הנושא עבר לדיון, והמחאה נמשכת.", fx: { groups: { youth: -1 }, playerReputation: 1 } },
    ] },
  { id: 'ultimatum', icon: '⏱️', kind: 'coalition', roles: ['pm'], need: 'coalition2', title: "אולטימטום מפלגת קואליציה",
    text: "אחת ממפלגות הקואליציה מאיימת לפרוש אם לא תקבל תוספת תקציב לתחומה.",
    options: [
      { label: "להיענות לדרישה", result: "נעניתי. הקואליציה יציבה, וזה עלה כסף.", fx: { oneOffCost: 0.8, stability: 3, playerCapital: -1 } },
      { label: "לנהל משא ומתן", result: "המשא ומתן הצליח והאיום ירד מהפרק.", fx: { stability: 2 }, p: 0.6, failFx: { stability: -4 } },
      { label: "לקרוא לבלוף", result: "הבלוף נחשף, ואתה נראה נחוש.", fx: { playerReputation: 3, stability: 1 }, p: 0.4, failFx: { stability: -8, playerReputation: -2 } },
    ] },
  { id: 'vote_sabotage', icon: '🗳️', kind: 'coalition', roles: ['pm', 'minister', 'leader'], need: 'coalition2', title: "חבר קואליציה מאיים להצביע נגד",
    text: "חבר כנסת מהקואליציה מאיים להצביע נגד הצעה חשובה של הממשלה.",
    options: [
      { label: "להתקשר ולשכנע אותו", result: "השיחה עבדה, והוא יצביע איתך.", fx: { playerCapital: -1, stability: 2 }, p: 0.65, failFx: { stability: -3 } },
      { label: "להבטיח לו משהו", result: "הבטחת, וההצבעה מובטחת.", fx: { playerCapital: -2, stability: 3 } },
      { label: "להתעלם", result: "התעלמת, והקואליציה נעשתה רופפת יותר.", fx: { stability: -3 } },
    ] },
  { id: 'budget_blackmail', icon: '💼', kind: 'coalition', roles: ['pm'], need: 'coalition2', title: "סחטנות תקציבית",
    text: "שותפה בקואליציה דורשת כסף לעמותות הקשורות אליה, אחרת תפיל את התקציב.",
    options: [
      { label: "לשלם ולשתוק", result: "שילמת, והתקציב בטוח אבל הציבור יגלה.", fx: { oneOffCost: 0.7, stability: 3, playerReputation: -1 } },
      { label: "לסרב בפומבי", result: "סירבת, והמוניטין עלה אבל הקואליציה רועדת.", fx: { playerReputation: 3, stability: -4 } },
    ] },
  { id: 'coalition_leak', icon: '🗞️', kind: 'coalition', roles: ['pm', 'minister', 'leader'], need: 'coalition2', title: "דליפה מישיבת הקואליציה",
    text: "דברים שנאמרו בישיבה סגורה של הקואליציה דלפו לתקשורת.",
    options: [
      { label: "לפתוח בחקירת דליפה", result: "נפתחה חקירה, והאווירה בקואליציה חמוצה.", fx: { stability: -1, playerReputation: 1 } },
      { label: "להתעלם", result: "התעלמת, והעניין נשכח אחרי יומיים.", fx: { playerReputation: -1 } },
    ] },
  { id: 'scoop', icon: '🗞️', kind: 'media', roles: ['pm', 'minister', 'leader', 'mk'], title: "סקופ לא נעים עליך",
    text: "עיתון גדול מפרסם סיפור לא מחמיא עליך ומבקש תגובה.",
    options: [
      { label: "להכחיש בתוקף", result: "ההכחשה החזיקה, והקהל האמין לך.", fx: { media: { public: 2 }, playerReputation: 1 }, p: 0.5, failFx: { playerReputation: -4, media: { public: -4 } } },
      { label: "להודות ולהתנצל", result: "התנצלת, והפגיעה הוגבלה.", fx: { playerReputation: -1, media: { public: 3 } } },
      { label: "לתקוף את העיתון", result: "תקפת. הקהל שלך מרוצה, והתקשורת כועסת.", fx: { media: { right: -3, left: -3, public: -2 }, playerPopularity: 2 } },
    ] },
  { id: 'interview_offer', icon: '🎙️', kind: 'media', roles: ['pm', 'minister', 'leader', 'mk'], title: "הצעה לראיון בלעדי",
    text: "כמה כלי תקשורת מבקשים ראיון בלעדי. לאן תלך?",
    options: [
      { label: "ראיון לערוץ הציבורי", result: "הראיון הציבורי הגיע לכולם.", fx: { media: { public: 4 }, playerPopularity: 2 } },
      { label: "ראיון לעיתון הימין", result: "הימין מרוצה, והשמאל פחות.", fx: { media: { right: 5, left: -3 }, groups: { right: 2 } } },
      { label: "ראיון לעיתון השמאל", result: "השמאל מרוצה, והימין פחות.", fx: { media: { left: 5, right: -3 }, groups: { left: 2 } } },
    ] },
  { id: 'fake_news', icon: '🤥', kind: 'media', roles: ['pm', 'minister', 'leader', 'mk'], title: "ידיעה כוזבת עליך",
    text: "ברשתות החברתיות מופצת ידיעה כוזבת עליך, והיא מתפשטת מהר.",
    options: [
      { label: "להפריך ברשתות", result: "ההפרכה עבדה, והסיפור דעך.", fx: { media: { public: 2 }, playerCapital: -1 } },
      { label: "לשתוק", result: "שתקת, והסיפור נשאר בראש הדיון.", fx: { playerReputation: -2, media: { public: -2 } } },
    ] },
  { id: 'pr_crisis', icon: '📸', kind: 'media', roles: ['pm', 'minister', 'leader', 'mk'], title: "תמונה לא מחמיאה",
    text: "תמונה שלך בסיטואציה מביכה הופצה ברשת והפכה לסרטון ויראלי.",
    options: [
      { label: "לצחוק על עצמך", result: "ההומור עבד, והציבור מחבב אותך יותר.", fx: { playerPopularity: 2, media: { public: 2 } } },
      { label: "לדרוש להסיר", result: "הדרישה נראתה מגוחכת והסרטון רק התפשט.", fx: { playerReputation: -2, media: { public: -3 } } },
    ] },
  { id: 'us_visit', icon: '🇺🇸', kind: 'diplomacy', roles: ['pm'], title: "נשיא ארה״ב מבקש להיפגש",
    text: "נשיא ארה״ב מציע פסגה בבית הלבן בשבוע הבא.",
    options: [
      { label: "להסכים לפסגה", result: "הפסגה הצליחה והיחסים עם ארה״ב התחזקו.", fx: { relations: { usa: 8 }, playerReputation: 2, groups: { right: -1 }, playerCapital: -1 } },
      { label: "לדחות מטעמי לוח זמנים", result: "הדחייה נתפסה כזלזול, והיחסים נפגעו.", fx: { relations: { usa: -5 }, playerReputation: -1 } },
    ] },
  { id: 'un_speech', icon: '🇺🇳', kind: 'diplomacy', roles: ['pm'], title: "נאום באו״ם",
    text: "מתקרב נאום ראש הממשלה באסיפה הכללית של האו״ם. מה יהיה הקו?",
    options: [
      { label: "נאום תקיף", result: "הנאום עורר מחיאות כפיים בבית ושריקות בחוץ.", fx: { relations: { un: -4, eu: -2 }, groups: { right: 3 }, playerPopularity: 2 } },
      { label: "נאום מדיני", result: "הנאום שיפר את התדמית בעולם והקהל בבית חלוק.", fx: { relations: { un: 4, eu: 3 }, groups: { left: 2, right: -2 } } },
    ] },
  { id: 'sanctions', icon: '🚫', kind: 'diplomacy', roles: ['pm'], title: "איום בסנקציות אירופיות",
    text: "האיחוד האירופי מאיים בסנקציות כלכליות בגלל מדיניות הממשלה.",
    options: [
      { label: "לנהל משא ומתן", result: "נמצא נוסח מתפשר והאיום הוסר.", fx: { relations: { eu: 4 }, playerCapital: -1 } },
      { label: "להתעלם", result: "התעלמת. היחסים נפגעו, וחלק מהציבור מרוצה.", fx: { relations: { eu: -6 }, economy: { growth: -0.1 }, groups: { right: 2 } } },
    ] },
  { id: 'summit_offer', icon: '🌐', kind: 'diplomacy', roles: ['pm'], title: "הצעה לפסגה אזורית",
    text: "מדינה ידידותית מציעה לארח פסגה אזורית עם מנהיגי המזרח התיכון.",
    options: [
      { label: "להשתתף", result: "השתתפת, והיחסים עם כמה מדינות השתפרו.", fx: { relations: { usa: 3, eu: 3 }, playerReputation: 2 } },
      { label: "לוותר", result: "וויתרת. ההזדמנות עברה.", fx: { playerReputation: -1 } },
    ] },
  { id: 'wildfire', icon: '🔥', kind: 'external', roles: ['pm', 'minister', 'leader', 'mk'], title: "שריפות ענק",
    text: "שריפות ענק פורצות באזור היער ומאיימות על יישובים.",
    options: [
      { label: "להכריז מצב חירום ולבקש סיוע", result: "הסיוע הגיע והשריפות כובו. המוניטין עלה.", fx: { oneOffCost: 0.5, relations: { eu: 2 }, playerReputation: 2, groups: { periphery: 2 } } },
      { label: "לטפל בכוחות הקיימים", result: "הכוחות לא הספיקו, והציבור כועס.", fx: { groups: { periphery: -3 }, playerReputation: -1 } },
    ] },
  { id: 'earthquake', icon: '🌍', kind: 'external', roles: ['pm', 'minister', 'leader', 'mk'], title: "רעידת אדמה",
    text: "רעידת אדמה פוגעת בצפון המדינה ומותירה נזק כבד.",
    options: [
      { label: "תוכנית שיקום נרחבת", result: "התוכנית אושרה, והאזור מתאושש.", fx: { oneOffCost: 1.2, groups: { periphery: 4 }, playerReputation: 3 } },
      { label: "סיוע בסיסי בלבד", result: "הסיוע המצומצם עורר ביקורת חריפה.", fx: { groups: { periphery: -4 }, playerReputation: -2 } },
    ] },
  { id: 'pandemic', icon: '🦠', kind: 'external', roles: ['pm', 'minister', 'leader', 'mk'], title: "גל מגפה חדש",
    text: "גל חדש של מחלה מדבקת מתפשט במדינה ומעמיס על בתי החולים.",
    options: [
      { label: "להטיל הגבלות", result: "ההגבלות הפחיתו את התחלואה במחיר הכלכלה.", fx: { economy: { growth: -0.2 }, groups: { elderly: 3, youth: -2 }, playerReputation: 1 } },
      { label: "בלי הגבלות", result: "המשק המשיך לפעול, אבל החולים התרבו.", fx: { groups: { elderly: -4, youth: 1 }, economy: { growth: 0.05 } } },
    ] },
  { id: 'energy_crisis', icon: '⚡', kind: 'external', roles: ['pm', 'minister', 'leader', 'mk'], title: "משבר אנרגיה",
    text: "מחיר האנרגיה בעולם מזנק ומאיים על אספקת החשמל והמחירים.",
    options: [
      { label: "רכש חירום", result: "הרכש השלים את החסר והמחירים התייצבו.", fx: { oneOffCost: 0.8, economy: { inflation: -0.1 } } },
      { label: "קריאה לחיסכון", result: "הציבור חסך, והצמיחה נפגעה מעט.", fx: { economy: { growth: -0.05 }, playerReputation: 1 } },
    ] },
  { id: 'rating_warn', icon: '📉', kind: 'market', roles: ['pm', 'minister'], need: 'deficit_high', title: "חברת דירוג מזהירה",
    text: "חברת דירוג אשראי מזהירה שהגירעון גבוה מדי ושוקלת להוריד את הדירוג.",
    options: [
      { label: "להכריז על תוכנית התייעלות", result: "התוכנית הרגיעה את השווקים, והמגזר הציבורי כועס.", fx: { playerReputation: 2, groups: { publicSector: -2, lowIncome: -1 }, rating: 1 } },
      { label: "להתעלם מהאזהרה", result: "התעלמת, והדירוג ירד.", fx: { rating: -1, economy: { inflation: 0.1 } } },
    ] },
  { id: 'yield_spike', icon: '📊', kind: 'market', roles: ['pm', 'minister'], need: 'deficit_high', title: "זינוק בתשואות האג״ח",
    text: "תשואות אגרות החוב הממשלתיות זינקו והממשלה לוחצת לגייס חוב בריבית גבוהה.",
    options: [
      { label: "לעדכן את התוכנית הפיסקלית", result: "התוכנית הרגיעה את השוק.", fx: { playerReputation: 1, groups: { middleClass: -1 } } },
      { label: "להסתמך על בנק ישראל", result: "הבנק התערב, אבל הדירוג נפגע.", fx: { rating: -1, playerCapital: -1 } },
    ] },
];
