// The career screen: the leader's offers (to take, bargain over or decline), the position the member holds, and its actions.
import { useGame } from '../store/gameStore';
import { currentPosition, inCoalition, positionActionSpecs, positionCooldownKey } from '../../engine/positions';
import type { GameState } from '../../types/game';
import { ActionButton, Section } from './ui';
import { IncidentsPanel } from './IncidentsPanel';

export function PositionPanel({ s }: { s: GameState }) {
  const answer = useGame((x) => x.answerInbox);
  const offers = s.inbox.filter((i) => i.kind === 'pos_offer' || i.kind === 'cmt_dilemma');
  const cur = currentPosition(s);
  const specs = positionActionSpecs(s);
  if (s.player.role !== 'mk' && !cur) return null;
  return (
    <>
    <IncidentsPanel s={s} />
    <Section title="תפקיד בכנסטון" icon="🪧">
      {offers.map((it) => (
        <div key={it.id} className="inset mb-3">
          <div className="font-bold text-sm">{it.title}</div>
          <div className="text-sm muted mt-0.5">{it.text}</div>
          <div className="flex flex-wrap gap-2 mt-2">
            {it.options.map((o) => <button key={o.id} className={`btn btn-sm ${o.id.startsWith('take_') ? 'btn-blue' : ''}`} onClick={() => answer(it.id, o.id)}>{o.label}</button>)}
          </div>
        </div>
      ))}
      {cur ? (
        <>
          <div className="flex items-center gap-2 flex-wrap mb-2">
            <b>{`${cur.icon} ${cur.name}`}</b>
            <span className="chip">{inCoalition(s) ? 'קואליציה' : 'אופוזיציה'}</span>
          </div>
          {specs.length === 0 ? <div className="text-sm muted">אין כרגע פעולות לתפקיד הזה.</div> : (
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-2">
              {specs.map((a) => {
                const wait = Math.max(0, a.cooldown - (s.turn - (s.flags[positionCooldownKey(a.id)] ?? -99)));
                return (
                  <div key={a.id} className="inset flex flex-col gap-1">
                    <b className="text-sm">{`${a.icon} ${a.title}`}</b>
                    <span className="text-xs muted flex-1">{a.desc}</span>
                    <ActionButton id="position_action" params={{ actionId: a.id }} className="btn btn-sm btn-blue">{wait > 0 ? 'בוצע לאחרונה' : 'בצע'}</ActionButton>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : !offers.length && <div className="text-sm muted">אין לך תפקיד בכנסטון. "🙋 לבקש תפקיד" מביא הצעות מהמנהיג לפי המומחיות והכוח שלך, ואפשר להתמקח על תפקיד גדול יותר.</div>}
    </Section>
    </>
  );
}
