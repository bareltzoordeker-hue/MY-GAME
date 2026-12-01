// Checks the achievements at the end of a turn and announces the new ones.
import { ACHIEVEMENTS } from '../data/achievements';
import type { GameState } from '../types/game';
import { addNews, logEvent } from './effects';

export function evaluateAchievements(s: GameState): string[] {
  const have = (s.unlocked ??= []);
  const fresh: string[] = [];
  for (const a of ACHIEVEMENTS) {
    if (have.includes(a.id)) continue;
    let ok = false;
    try { ok = a.check(s); } catch { ok = false; }
    if (!ok) continue;
    have.push(a.id);
    fresh.push(a.id);
    addNews(s, `הישג חדש: ${a.title}`, 'good', a.icon);
    logEvent(s, a.icon, `הישג חדש: ${a.title}`, 3, 'good', 'career');
  }
  return fresh;
}
