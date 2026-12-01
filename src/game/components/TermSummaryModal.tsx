// The summary of a term in office, shown before the elections: the coalition's summary and the personal one.
import { useEffect, useState } from 'react';
import { useGame } from '../store/gameStore';
import type { TermSummary } from '../../types/game';
import { Tabs } from './ui';

const COALITION_VERDICT: Record<string, string> = {
  A: 'קדנציה מצוינת: הכלכלה, היציבות והאמון הציבורי בשיאם.',
  B: 'קדנציה טובה. היו כשלים, אבל הכיוון הכללי חיובי.',
  C: 'קדנציה בינונית. הציבור חלוק לגבי מה שהושג.',
  D: 'קדנציה קשה. הציבור מאוכזב, והבחירות הקרובות מאיימות.',
  F: 'קדנציה כושלת. הממשלה מגיעה לבחירות עם אמון נמוך מאוד.',
};
const PERSONAL_VERDICT: Record<string, string> = {
  A: 'התקדמת מאוד: הכוח, המוניטין והפופולריות שלך גבוהים משהיו.',
  B: 'קדנציה טובה אישית. בנית מעמד והשגת כמה הישגים.',
  C: 'קדנציה בינונית אישית. נשארת בערך במקומך.',
  D: 'קדנציה קשה אישית. איבדת מעמד, וכדאי לתקן לפני הבחירות.',
  F: 'קדנציה כושלת אישית. המעמד שלך נפגע קשות.',
};
const toneOf = (g: string) => (g === 'A' || g === 'B' ? 'good' : g === 'C' ? 'warn' : 'bad');
const arrow = (v: [number, number], unit = '') => `${v[0]}${unit} ← ${v[1]}${unit}`;
const up = (v: [number, number]) => (v[1] > v[0] ? 'good' : v[1] < v[0] ? 'bad' : '');
const down = (v: [number, number]) => (v[1] < v[0] ? 'good' : v[1] > v[0] ? 'bad' : '');

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="inset">
      <div className="label">{label}</div>
      <b className={`num ${tone ?? ''}`}>{value}</b>
    </div>
  );
}

function Body({ t, tab }: { t: TermSummary; tab: 'coalition' | 'personal' }) {
  if (tab === 'coalition') {
    const c = t.coalition;
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`chip chip-${toneOf(c.grade) === 'good' ? 'good' : toneOf(c.grade) === 'warn' ? 'warn' : 'bad'}`}>{`ציון הקואליציה: ${c.grade}`}</span>
          <span className="text-sm muted">{COALITION_VERDICT[c.grade]}</span>
        </div>
        <div className="text-sm">{`${c.parties.length} מפלגות, ${c.seats} מנדטים, בראשות ${c.pm}`}</div>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <Stat label="יציבות הממשלה" value={arrow(c.stability)} tone={up(c.stability)} />
          <Stat label="שביעות רצון מהממשלה" value={arrow(c.approval, '%')} tone={up(c.approval)} />
          <Stat label="צמיחה מצטברת" value={`${c.growth > 0 ? '+' : ''}${c.growth}%`} tone={c.growth >= 0 ? 'good' : 'bad'} />
          <Stat label="אבטלה" value={arrow(c.unemployment, '%')} tone={down(c.unemployment)} />
          <Stat label="אינפלציה" value={arrow(c.inflation, '%')} tone={down(c.inflation)} />
          <Stat label="חוב מהתוצר" value={arrow(c.debt, '%')} tone={down(c.debt)} />
          <Stat label="חוקים שעברו" value={String(c.laws)} />
          <Stat label="חללי צה״ל" value={String(c.fallen)} tone={c.fallen > 0 ? 'bad' : ''} />
          <Stat label="אזרחים שנהרגו" value={String(c.civilians)} tone={c.civilians > 0 ? 'bad' : ''} />
        </div>
        <div className="text-xs muted">{`מפלגות הקואליציה: ${c.parties.map((p) => `${p.name} (${p.seats})`).join(', ')}`}</div>
      </div>
    );
  }
  const p = t.personal;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <span className={`chip chip-${toneOf(p.grade) === 'good' ? 'good' : toneOf(p.grade) === 'warn' ? 'warn' : 'bad'}`}>{`הציון האישי: ${p.grade}`}</span>
        <span className="text-sm muted">{PERSONAL_VERDICT[p.grade]}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <Stat label="תפקיד בסוף הקדנציה" value={p.roleLabel} />
        <Stat label="כוח פוליטי" value={arrow(p.power)} tone={up(p.power)} />
        <Stat label="פופולריות" value={arrow(p.popularity)} tone={up(p.popularity)} />
        <Stat label="מוניטין" value={arrow(p.reputation)} tone={up(p.reputation)} />
        <Stat label="החלטות שקיבלת" value={String(p.decisions)} />
        <Stat label="חוקים שהצעת" value={String(p.bills)} />
        <Stat label="חוקים שעברו" value={String(p.lawsPassed)} />
      </div>
      {p.journey.length > 0 && <div className="text-sm">{`הדרך: ${p.journey.join(' ← ')}`}</div>}
      {p.achievements.length > 0 && <div><div className="font-bold text-sm mb-1">🏆 הישגים</div><ul className="text-sm space-y-0.5">{p.achievements.map((a, i) => <li key={i}>{a}</li>)}</ul></div>}
      {p.failures.length > 0 && <div><div className="font-bold text-sm mb-1">💥 כשלונות</div><ul className="text-sm space-y-0.5">{p.failures.map((a, i) => <li key={i}>{a}</li>)}</ul></div>}
      {p.memorable.length > 0 && <div><div className="font-bold text-sm mb-1">📌 רגעים בולטים</div><ul className="text-sm space-y-0.5 muted">{p.memorable.map((a, i) => <li key={i}>{a}</li>)}</ul></div>}
    </div>
  );
}

export function TermSummaryModal() {
  const s = useGame((x) => x.game);
  const view = useGame((x) => x.termSummaryView);
  const open = useGame((x) => x.openTermSummary);
  const close = useGame((x) => x.closeTermSummary);
  const [tab, setTab] = useState<'coalition' | 'personal'>('coalition');
  const list = s?.termSummaries ?? [];
  // a term has just ended: show its summary once, before the election results
  useEffect(() => { if (s && s.flags.term_pending && view === null && list.length) open(list.length - 1); }, [s?.flags.term_pending, view, list.length]); // eslint-disable-line react-hooks/exhaustive-deps
  if (view === null || !list[view]) return null;
  const t = list[view];
  return (
    <div className="backdrop" role="presentation">
      <div className="modal modal-wide" role="dialog" aria-modal="true" aria-label="סיכום הקדנציה" style={{ maxHeight: '92vh', overflowY: 'auto' }}>
        <div className="p-5 border-b" style={{ borderColor: 'var(--line)' }}>
          <div className="text-xs font-bold" style={{ color: 'var(--gold)' }}>{`🗳️ סיכום קדנציה ${t.n}`}</div>
          <div className="text-2xl font-black">סיכום הקדנציה</div>
          <div className="text-sm muted mt-1">{`${t.years} שנים בכנסטון, לפני הבחירות`}</div>
        </div>
        <div className="p-5 space-y-4">
          <Tabs value={tab} onChange={setTab} items={[{ id: 'coalition', label: 'סיכום קואליציוני' }, { id: 'personal', label: 'סיכום אישי' }]} />
          <Body t={t} tab={tab} />
        </div>
        <div className="p-4 pt-0 flex justify-end">
          <button className="btn btn-primary" onClick={close}>המשך לבחירות</button>
        </div>
      </div>
    </div>
  );
}
