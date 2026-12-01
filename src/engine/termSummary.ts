// The summary of a term in office, shown before the elections: how the coalition did, and how the player did.
// A snapshot is taken when a term begins, and the summary compares the end of the term with it.
import type { GameState, TermStart, TermSummary } from '../types/game';
import { world } from './security';

const r1 = (n: number) => Math.round(n * 10) / 10;
const me = (s: GameState) => s.politicians[s.player.politicianId];

export function snapshotTerm(s: GameState): TermStart {
  const w = world(s);
  const pl = me(s);
  return {
    turn: s.turn, gdp: s.economy.gdp, unemployment: s.economy.unemployment, inflation: s.economy.inflation, debtPct: (s.economy.debt / Math.max(1, s.economy.gdp)) * 100,
    soldiers: w.casualties.soldiers, civilians: w.casualties.civilians, laws: s.career.lawsPassed, bills: s.career.billsProposed, decisions: s.career.decisions,
    approval: s.government.approval, stability: s.government.stability, popularity: pl.popularity, reputation: s.player.reputation, power: pl.power,
    achievements: s.career.achievements.length, failures: s.career.failures.length, memorable: s.career.memorable.length,
  };
}
export function ensureTermStart(s: GameState): void { s.termStart ??= snapshotTerm(s); }

const LETTERS = ['F', 'D', 'C', 'B', 'A'];
const grade = (score: number) => LETTERS[Math.max(0, Math.min(4, Math.floor(score / 20)))];

/** Builds the summary of the term that is ending and stores it; the game shows it before the elections. */
export function buildTermSummary(s: GameState): TermSummary {
  ensureTermStart(s);
  const t = s.termStart!;
  const w = world(s);
  const pl = me(s);
  const gov = s.government;
  const pm = s.politicians[gov.pmId];
  const years = Math.max(0.5, Math.round(((s.turn - t.turn) * 2 / 12) * 10) / 10);
  const growth = r1((s.economy.gdp / Math.max(1, t.gdp) - 1) * 100);
  const debtNow = (s.economy.debt / Math.max(1, s.economy.gdp)) * 100;
  const fallen = w.casualties.soldiers - t.soldiers;
  const civ = w.casualties.civilians - t.civilians;
  const coalitionScore = 50 + (gov.approval - 50) * 0.6 + (gov.stability - 50) * 0.3 - (s.economy.unemployment - 5) * 3 - (s.economy.inflation - 3) * 2 - (debtNow - t.debtPct) * 0.6 + growth * 0.4 - fallen * 0.05;
  const personalScore = 45 + (pl.popularity - t.popularity) * 0.8 + (s.player.reputation - t.reputation) * 0.6 + (pl.power - t.power) * 0.5 + (s.career.achievements.length - t.achievements) * 6 - (s.career.failures.length - t.failures) * 8 + (s.career.lawsPassed - t.laws) * 1.5;
  const partyList = gov.coalition.map((id) => s.parties[id]).filter(Boolean);
  const summary: TermSummary = {
    n: (s.elections.count ?? 0) + 1, fromTurn: t.turn, toTurn: s.turn, years,
    coalition: {
      pm: pm?.name ?? '', parties: partyList.map((p) => ({ name: p.name, seats: p.seats })), seats: partyList.reduce((a, p) => a + p.seats, 0),
      stability: [Math.round(t.stability), Math.round(gov.stability)], approval: [Math.round(t.approval), Math.round(gov.approval)],
      growth, unemployment: [r1(t.unemployment), r1(s.economy.unemployment)], inflation: [r1(t.inflation), r1(s.economy.inflation)], debt: [Math.round(t.debtPct), Math.round(debtNow)],
      laws: s.career.lawsPassed - t.laws, fallen, civilians: civ, grade: grade(coalitionScore),
    },
    personal: {
      role: s.player.role, roleLabel: s.career.roleHistory[s.career.roleHistory.length - 1]?.label ?? '',
      journey: s.career.roleHistory.filter((x) => x.turn >= t.turn).map((x) => x.label),
      power: [Math.round(t.power), Math.round(pl.power)], popularity: [Math.round(t.popularity), Math.round(pl.popularity)], reputation: [Math.round(t.reputation), Math.round(s.player.reputation)],
      decisions: s.career.decisions - t.decisions, bills: s.career.billsProposed - t.bills, lawsPassed: s.career.lawsPassed - t.laws,
      achievements: s.career.achievements.slice(t.achievements), failures: s.career.failures.slice(t.failures), memorable: s.career.memorable.slice(t.memorable).slice(-5), grade: grade(personalScore),
    },
  };
  (s.termSummaries ??= []).push(summary);
  s.flags.term_pending = 1;
  return summary;
}
