// The mood of the media toward the player and the credit rating of the state.
import { RATINGS, mediaOf, ratingOf } from '../../engine/worldEvents';
import type { GameState } from '../../types/game';
import { Meter, Section } from './ui';

export function MediaMarketsCard({ s }: { s: GameState }) {
  const m = mediaOf(s);
  const rows: [string, number][] = [['עיתון הימין', m.right], ['עיתון השמאל', m.left], ['הציבור והרשתות', m.public]];
  return (
    <Section title="יחסי תקשורת" icon="📰">
      <div className="space-y-1.5">
        {rows.map(([label, v]) => (
          <div key={label} className="flex items-center gap-2 text-sm">
            <span className="w-36 shrink-0">{label}</span>
            <div className="flex-1"><Meter value={50 + v} /></div>
            <b className={`num w-9 text-end ${v > 3 ? 'good' : v < -3 ? 'bad' : ''}`}>{v > 0 ? `+${Math.round(v)}` : Math.round(v)}</b>
          </div>
        ))}
        <div className="flex items-center justify-between text-sm pt-1"><span>דירוג האשראי</span><b className="num">{RATINGS[ratingOf(s)]}</b></div>
      </div>
    </Section>
  );
}
