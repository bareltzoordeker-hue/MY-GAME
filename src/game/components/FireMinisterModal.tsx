// Dismissing a minister: say why, and choose who replaces him (from his party, or the party leader's nominee), so the party does not walk out.
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useGame } from '../store/gameStore';
import { expertiseIn } from '../../engine/expertise';
import { ministerCandidates } from '../../engine/government';
import type { GameState } from '../../types/game';

const REASONS: [string, string][] = [['', 'בלי הסבר'], ['performance', 'ביצועי המשרד'], ['scandal', 'פרשה'], ['policy', 'חילוקי דעות על המדיניות']];

export function FireMinisterModal({ s, ministryId, preset, onClose }: { s: GameState; ministryId: string; preset?: string; onClose: () => void }) {
  const act = useGame((x) => x.act);
  const m = s.government.ministries.find((x) => x.id === ministryId);
  const min = m?.ministerId ? s.politicians[m.ministerId] : undefined;
  const [reason, setReason] = useState('performance');
  const [succ, setSucc] = useState(preset ?? 'negotiate');
  if (!m || !min) return null;
  const leader = s.politicians[s.parties[min.partyId].leaderId];
  const pool = ministerCandidates(s).filter((c) => c.partyId === min.partyId && c.id !== min.id && !c.ministryId && !c.isPlayer && c.id !== preset).sort((a, b) => expertiseIn(b, m.domain) - expertiseIn(a, m.domain));
  const chosen = preset ? s.politicians[preset] : undefined;
  return createPortal(
    <div className="backdrop" role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label="פיטורי שר" style={{ maxHeight: '92vh', overflowY: 'auto' }}>
        <div className="p-5 space-y-4">
          <div>
            <div className="text-xs font-bold" style={{ color: 'var(--gold)' }}>📤 פיטורי שר</div>
            <div className="text-xl font-black">{`${min.name} · ${m.name}`}</div>
            {chosen && <div className="text-sm mt-1">{`מחליפים אותו ב${chosen.name}`}</div>}
            <div className="text-sm muted mt-1">הסבר ומחליף מהמפלגה מרגיעים את המפלגה ומקטינים את הסיכוי שתפרוש מהממשלה.</div>
          </div>
          <div>
            <div className="text-sm font-bold mb-1">למה מפטרים?</div>
            <div className="flex flex-wrap gap-1.5">{REASONS.map(([id, label]) => <button key={id} type="button" className={`btn btn-sm ${reason === id ? 'btn-blue' : ''}`} aria-pressed={reason === id} onClick={() => setReason(id)}>{label}</button>)}</div>
            <div className="text-[11px] muted mt-1">הסבר עולה הון נוסף (1), אבל מקטין את הפגיעה ביחסים.</div>
          </div>
          <div>
            <div className="text-sm font-bold mb-1">מי מחליף אותו?</div>
            <select className="w-full text-sm" value={succ} onChange={(e) => setSucc(e.target.value)} aria-label="מחליף">
              {chosen && <option value={chosen.id}>{`המועמד שבחרת: ${chosen.name} (${s.parties[chosen.partyId]?.shortName ?? ''})`}</option>}
              <option value="negotiate">לנהל משא ומתן עם מפלגת המודח: היא תציע מועמדים או תקבל תמורה</option>
              <option value="leader">{`ראש המפלגה (${leader?.name ?? ''}) מציע מועמד`}</option>
              <option value="best">המתאים ביותר מהמפלגה לפי מומחיות</option>
              {pool.map((c) => <option key={c.id} value={c.id}>{`${c.name} · מומחיות ${expertiseIn(c, m.domain).toFixed(0)}`}</option>)}
              <option value="">אף אחד, התיק עובר אליי זמנית</option>
            </select>
          </div>
        </div>
        <div className="p-4 pt-0 flex justify-between gap-2">
          <button className="btn btn-sm" onClick={onClose}>ביטול</button>
          <button className="btn btn-danger" onClick={() => { act('fire_minister', { ministryId, reason, successorId: succ }); onClose(); }}>📤 לפטר</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
