// The achievements are kept in the browser across games.
const KEY = 'hakise.achievements';
export function savedAchievements(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
}
export function saveAchievements(ids: string[]): void {
  try { localStorage.setItem(KEY, JSON.stringify([...new Set([...savedAchievements(), ...ids])])); } catch { /* ignore */ }
}
