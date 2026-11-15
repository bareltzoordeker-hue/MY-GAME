// What other ministers and members did lately (the news), with the player's ways to answer.
import { currentPosition } from '../../engine/positions';
import { openIncidents } from '../../engine/ministerEvents';
import { isPM } from '../../engine/roles';
import type { GameState } from '../../types/game';
import { ActionButton, Section } from './ui';

export function IncidentsPanel({ s }: { s: GameState }) {
  const cur = currentPosition(s);
  const canHear = s.player.role === 'mk' && cur?.kind === 'chair';
  const pm = isPM(s);
  const list = openIncidents(s).slice(0, 5);
  if ((!canHear && !pm) || !list.length) return null;
  return (
    <Section title="מה עושים השרים והחברים" icon="🗞️">
      <div className="space-y-2">
        {list.map((i) => (
          <div key={i.id} className="inset flex items-center gap-2 flex-wrap">
            <div className="flex-1 min-w-[220px] text-sm">{i.text}</div>
            {canHear && <ActionButton id="incident_response" params={{ incidentId: i.id, response: 'hearing' }} className="btn btn-sm btn-blue">🎙️ לזמן לשימוע</ActionButton>}
            {pm && <ActionButton id="incident_response" params={{ incidentId: i.id, response: 'warn' }} className="btn btn-sm">⚠️ התראה</ActionButton>}
            {pm && (i.kind === 'budget' || i.kind === 'trouble') && <ActionButton id="incident_response" params={{ incidentId: i.id, response: 'cancel' }} className="btn btn-sm btn-danger">↩️ לבטל את ההחלטה</ActionButton>}
            {pm && i.ministryId && i.kind !== 'budget' && <ActionButton id="fire_minister" params={{ ministryId: i.ministryId }} className="btn btn-sm btn-danger" confirm="לפטר את השר?">📤 פיטורים</ActionButton>}
          </div>
        ))}
      </div>
    </Section>
  );
}
