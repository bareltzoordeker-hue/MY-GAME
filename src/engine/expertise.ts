// A member's expertise in a field, counting the fields that overlap: a security expert is also good at defense, an economist at finance.
// The ministries, the positions and the minister's effects all read expertise through this one function.
import type { Politician } from '../types/game';

/** How much of another field's expertise carries over (0-1). */
const OVERLAP: Record<string, Record<string, number>> = {
  defense: { security: 0.9 },
  security: { defense: 0.8 },
  finance: { economy: 0.85 },
  economy: { finance: 0.85 },
  foreign: { defense: 0.4 },
  law: { security: 0.3 },
  housing: { infrastructure: 0.8 },
  energy: { infrastructure: 0.8 },
};

export function expertiseIn(p: Politician | undefined, domain: string, fallback = 20): number {
  if (!p) return fallback;
  const own = p.expertise[domain as keyof typeof p.expertise];
  let best = own ?? fallback;
  for (const [other, k] of Object.entries(OVERLAP[domain] ?? {})) {
    const v = p.expertise[other as keyof typeof p.expertise];
    if (v !== undefined) best = Math.max(best, v * k);
  }
  return best;
}
