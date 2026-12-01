// All the achievements: the ones earned (in this game and in earlier ones) and the ones still to earn.
import { useGame } from '../store/gameStore';
import { ACHIEVEMENTS } from '../../data/achievements';
import { savedAchievements } from '../achievementsStore';
import { ScreenHeader } from '../components/ui';

export function AchievementsScreen() {
  const s = useGame((x) => x.game)!;
  const now = new Set(s.unlocked ?? []);
  const ever = new Set([...savedAchievements(), ...now]);
  return (
    <div className="space-y-4">
      <ScreenHeader title="הישגים" sub={`${ever.size} מתוך ${ACHIEVEMENTS.length} הישגים. ההישגים נשמרים בדפדפן בין משחקים.`} />
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-2">
        {ACHIEVEMENTS.map((a) => {
          const got = ever.has(a.id);
          return (
            <div key={a.id} className="inset flex gap-3 items-start" style={got ? undefined : { opacity: 0.55 }}>
              <div className="text-3xl" aria-hidden="true">{got ? a.icon : '🔒'}</div>
              <div className="min-w-0">
                <b className="text-sm">{a.title}</b>
                <div className="text-xs muted">{a.desc}</div>
                {got && <div className="text-[11px] mt-1 good">{now.has(a.id) ? '✔ הושג במשחק הזה' : '✔ הושג במשחק קודם'}</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
