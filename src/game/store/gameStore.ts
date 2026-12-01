import { create } from 'zustand';
import type { Demand, GameState, Reaction } from '../../types/game';
import { clone } from '../../utils';
import { createGame, type NewGameConfig } from '../../engine/newGame';
import { advanceTurn, canAdvance } from '../../engine/turn';
import {
  actionNeedsMeeting, meetingStep, performAction, prepareMeeting, type Meeting, type MeetingChoice, type Params,
} from '../../engine/decisions';
import { resolveInbox } from '../../engine/inbox';
import { markRead } from '../../engine/chat';
import { device, setContext, track } from '../../shared/telemetry';
import { saveAchievements } from '../achievementsStore';
import { getLang } from '../../shared/i18n';
import { briefCabinet, deleteSavedPlan, persuadeMember, planHasbara, savePlan, type StrikePlan } from '../../engine/strikePlan';
import { answerBargain, answerOffer, playMove, sendChatSmart, type BargainAnswer, type Move, type OfferAnswer } from '../../engine/chatMoves';
import { resolveCrisis, startCrisis } from '../../engine/crises';
import { abandonMandate, answerCoalitionOffer, finalizeCoalition, negotiate, type PortfolioAssignment } from '../../engine/elections';
import { deleteSave, loadGame, saveGame } from '../../engine/persistence/save';
import { setCast } from '../../data/cast';
import { CRISES } from '../../data/crises';
import { resolveDrama } from '../../engine/drama';
import { breakAlliance, proposeAlliance } from '../../engine/alliances';

export type ScreenId =
  | 'dashboard' | 'state' | 'economy' | 'budget' | 'population' | 'parliament' | 'government' | 'party' | 'ministry'
  | 'news' | 'polls' | 'projects' | 'laws' | 'crises' | 'map' | 'advisor' | 'career' | 'save' | 'relations' | 'security' | 'chat' | 'promises' | 'foreign' | 'econoffice' | 'guide' | 'achievements';

interface Store {
  game: GameState | null;
  screen: ScreenId;
  reactions: Reaction[];
  meeting: Meeting | null;
  briefingOpen: boolean;
  /** the index of the term summary being shown (see engine/termSummary.ts), or null */
  termSummaryView: number | null;
  openTermSummary: (i: number) => void;
  closeTermSummary: () => void;
  saveStatus: 'idle' | 'saved' | 'failed';
  explainKey: string | null;
  confirm: { title: string; text: string; onYes: () => void } | null;
  debugOpen: boolean;
  ministryView: string | null;
  focusKey: string | null;
  chatWith: string | null;
  openChat: (id: string | null) => void;
  sendChat: (id: string, text: string) => void;
  chatMove: (id: string, move: Move) => void;
  chatAnswer: (id: string, answer: OfferAnswer) => void;
  chatBargain: (id: string, answer: BargainAnswer) => void;
  goTo: (screen: ScreenId, focus?: string) => void;
  clearFocus: () => void;

  newGame: (cfg: NewGameConfig) => void;
  continueGame: () => boolean;
  quitToMenu: () => void;
  wipeSave: () => void;
  setScreen: (s: ScreenId) => void;
  setMinistryView: (id: string | null) => void;
  act: (id: string, params?: Params) => void;
  meetingChoice: (c: MeetingChoice) => void;
  answerInbox: (itemId: string, optionId: string) => void;
  answerDrama: (optionId: string) => void;
  makeAlliance: (partyId: string, kind: 'votes' | 'bloc') => void;
  endAlliance: (partyId: string) => void;
  handleCrisis: (crisisId: string, actionId: string) => void;
  negotiateWith: (partyId: string, action: 'accept' | 'counter' | 'refuse' | 'sweeten', drop?: number, sweetener?: Demand) => void;
  formCoalition: () => void;
  returnMandate: () => void;
  chooseOffer: (offerId: string, action: 'accept' | 'decline' | 'ask', extraIndex?: number, assign?: PortfolioAssignment) => void;
  setRequestFreq: (n: number) => void;
  cabinetBrief: (plan: StrikePlan) => void;
  cabinetPersuade: (memberId: string) => void;
  saveStrikePlan: (plan: StrikePlan) => boolean;
  planHasbara: (plan: StrikePlan) => void;
  deleteStrikePlan: (id: string) => void;
  endTurn: () => void;
  dismissReaction: () => void;
  closeBriefing: () => void;
  explain: (k: string | null) => void;
  ask: (c: Store['confirm']) => void;
  toggleDebug: () => void;
  debugPatch: (fn: (s: GameState) => void) => void;
}

const persist = (g: GameState): 'saved' | 'failed' => (saveGame(g) ? 'saved' : 'failed');

export const useGame = create<Store>((set, get) => ({
  game: null,
  screen: 'dashboard',
  reactions: [],
  meeting: null,
  briefingOpen: false,
  termSummaryView: null,
  openTermSummary: (i) => set({ termSummaryView: i }),
  closeTermSummary: () => {
    const g = get().game;
    if (g?.flags.term_pending) { const s = clone(g); s.flags.term_pending = 0; set({ game: s, termSummaryView: null, saveStatus: persist(s) }); } else set({ termSummaryView: null });
  },
  saveStatus: 'idle',
  explainKey: null,
  confirm: null,
  debugOpen: false,
  ministryView: null,
  focusKey: null,
  goTo: (screen, focus) => { set({ screen, focusKey: focus ?? null }); window.scrollTo?.({ top: 0 }); },
  clearFocus: () => set({ focusKey: null }),

  newGame: (cfg) => {
    const g = createGame(cfg);
    set({ game: g, screen: 'dashboard', reactions: [], meeting: null, briefingOpen: true, saveStatus: persist(g), ministryView: null });
  },
  continueGame: () => {
    const g = loadGame();
    if (!g) return false;
    setCast(g.cast ?? 'real');
    set({ game: g, screen: 'dashboard', reactions: [], meeting: null, briefingOpen: false, saveStatus: 'saved' });
    return true;
  },
  quitToMenu: () => set({ game: null, reactions: [], meeting: null, briefingOpen: false }),
  wipeSave: () => { deleteSave(); set({ saveStatus: 'idle' }); },
  setScreen: (screen) => { set({ screen }); window.scrollTo?.({ top: 0 }); },
  setMinistryView: (ministryView) => set({ ministryView }),
  chatWith: null,
  openChat: (id) => {
    const g = get().game;
    if (id && g) { const s = clone(g); markRead(s, id); set({ game: s, chatWith: id, screen: 'chat' }); } else set({ chatWith: id, screen: 'chat' });
  },
  sendChat: (id, text) => {
    const g = get().game;
    if (!g) return;
    const s = clone(g);
    if (sendChatSmart(s, id, text)) set({ game: s, saveStatus: persist(s) });
  },
  chatMove: (id, move) => {
    const g = get().game;
    if (!g) return;
    const s = clone(g);
    if (playMove(s, id, move)) set({ game: s, saveStatus: persist(s) });
  },
  chatBargain: (id, answer) => {
    const g = get().game;
    if (!g) return;
    const s = clone(g);
    if (answerBargain(s, id, answer)) set({ game: s, saveStatus: persist(s) });
  },
  chatAnswer: (id, answer) => {
    const g = get().game;
    if (!g) return;
    const s = clone(g);
    if (answerOffer(s, id, answer)) set({ game: s, saveStatus: persist(s) });
  },

  act: (id, params = {}) => {
    const g = get().game;
    if (!g) return;
    if (actionNeedsMeeting(g, id, params)) {
      set({ meeting: prepareMeeting(g, id, params) });
      return;
    }
    const r = performAction(g, id, params);
    set((st) => ({ game: r.state, reactions: r.reaction ? [...st.reactions, r.reaction] : st.reactions }));
  },
  meetingChoice: (c) => {
    const { game, meeting } = get();
    if (!game || !meeting) return;
    const r = meetingStep(game, meeting, c);
    set((st) => ({
      game: r.result?.state ?? r.state,
      meeting: r.meeting,
      reactions: r.result?.reaction ? [...st.reactions, r.result.reaction] : st.reactions,
    }));
  },
  answerInbox: (itemId, optionId) => {
    const g = get().game;
    if (!g) return;
    const r = resolveInbox(g, itemId, optionId);
    set((st) => ({ game: r.state, reactions: r.reaction ? [...st.reactions, r.reaction] : st.reactions }));
  },
  answerDrama: (optionId) => {
    const g = get().game;
    if (!g) return;
    const r = resolveDrama(g, optionId);
    set((st) => ({ game: r.state, reactions: r.reaction ? [...st.reactions, r.reaction] : st.reactions }));
  },
  makeAlliance: (partyId, kind) => {
    const g = get().game;
    if (!g) return;
    const r = proposeAlliance(g, partyId, kind);
    set((st) => ({ game: r.state, reactions: [...st.reactions, r.reaction] }));
  },
  endAlliance: (partyId) => {
    const g = get().game;
    if (!g) return;
    const r = breakAlliance(g, partyId);
    set((st) => ({ game: r.state, reactions: [...st.reactions, r.reaction] }));
  },
  handleCrisis: (crisisId, actionId) => {
    const g = get().game;
    if (!g) return;
    const s = clone(g);
    const reaction = resolveCrisis(s, crisisId, actionId);
    set((st) => ({ game: s, reactions: reaction ? [...st.reactions, reaction] : st.reactions }));
  },
  negotiateWith: (partyId, action, drop = -1, sweetener) => {
    const g = get().game;
    if (!g) return;
    const s = clone(g);
    const reaction = negotiate(s, partyId, action, drop, sweetener);
    set((st) => ({ game: s, reactions: [...st.reactions, reaction] }));
  },
  formCoalition: () => {
    const g = get().game;
    if (!g) return;
    const s = clone(g);
    const reaction = finalizeCoalition(s);
    set((st) => ({ game: s, reactions: [...st.reactions, reaction], saveStatus: s.elections.phase === 'none' ? persist(s) : st.saveStatus }));
  },
  chooseOffer: (offerId, action, extraIndex, assign) => {
    const g = get().game;
    if (!g) return;
    const s = clone(g);
    const reaction = answerCoalitionOffer(s, offerId, action, extraIndex, assign);
    set((st) => ({ game: s, reactions: [...st.reactions, reaction], saveStatus: s.elections.phase === 'none' ? persist(s) : st.saveStatus }));
  },
  cabinetBrief: (plan) => {
    const g = get().game;
    if (!g) return;
    const s = clone(g);
    if (briefCabinet(s, plan)) set({ game: s, saveStatus: persist(s) });
  },
  planHasbara: (plan) => {
    const g = get().game;
    if (!g) return;
    const s = clone(g);
    if (planHasbara(s, plan)) set({ game: s, saveStatus: persist(s) });
  },
  saveStrikePlan: (plan) => {
    const g = get().game;
    if (!g) return false;
    const s = clone(g);
    if (!savePlan(s, plan)) return false;
    set({ game: s, saveStatus: persist(s) });
    return true;
  },
  deleteStrikePlan: (id) => {
    const g = get().game;
    if (!g) return;
    const s = clone(g);
    if (deleteSavedPlan(s, id)) set({ game: s, saveStatus: persist(s) });
  },
  cabinetPersuade: (memberId) => {
    const g = get().game;
    if (!g) return;
    const s = clone(g);
    if (persuadeMember(s, memberId)) set({ game: s, saveStatus: persist(s) });
  },
  setRequestFreq: (n) => {
    const g = get().game;
    if (!g) return;
    const s = clone(g);
    s.flags.reqFreq = n;
    set({ game: s, saveStatus: persist(s) });
  },
  returnMandate: () => {
    const g = get().game;
    if (!g) return;
    const s = clone(g);
    abandonMandate(s);
    set({ game: s, saveStatus: persist(s) });
  },
  endTurn: () => {
    const g = get().game;
    if (!g || canAdvance(g)) return;
    const next = advanceTurn(g);
    // simulate → validate (inside advanceTurn) → save → show briefing. On failure the state stays in memory.
    set({ game: next, briefingOpen: true, saveStatus: persist(next), meeting: null });
  },
  dismissReaction: () => set((st) => ({ reactions: st.reactions.slice(1) })),
  closeBriefing: () => set({ briefingOpen: false }),
  explain: (explainKey) => set({ explainKey }),
  ask: (confirm) => set({ confirm }),
  toggleDebug: () => set((st) => ({ debugOpen: !st.debugOpen })),
  debugPatch: (fn) => {
    const g = get().game;
    if (!g) return;
    const s = clone(g);
    fn(s);
    set({ game: s });
  },
}));

// The autosave normally runs at turn end, but a career can also end mid-turn (resignation, a primaries
// challenge in the inbox, …). Save the game-over state the moment it appears, whatever caused it,
// so a refresh can't bring the finished game back.
useGame.subscribe((st, prev) => {
  if (st.game?.gameOver && !prev.game?.gameOver && st.game !== prev.game) {
    useGame.setState({ saveStatus: persist(st.game) });
  }
});

// Anonymous measurement (see shared/telemetry.ts): where the player is, how far he gets, how it ends.
useGame.subscribe((st, prev) => {
  const g = st.game;
  setContext({ screen: st.screen, turn: g?.turn ?? 0, role: g?.player.role ?? '' });
  if (!g) return;
  if (!prev.game) track('game_start', { role: g.player.role, device: device(), lang: getLang() });
  else if (st.screen !== prev.screen) track('screen', { s: st.screen, turn: g.turn, role: g.player.role });
  if (prev.game && g.turn !== prev.game.turn && (g.turn <= 3 || g.turn === 5 || g.turn === 8 || g.turn % 10 === 0)) track('turn', { turn: g.turn, role: g.player.role });
  if (g.gameOver && !prev.game?.gameOver) track('game_end', { reason: g.gameOver.reason, turn: g.gameOver.turn, role: g.player.role });
  if ((g.unlocked?.length ?? 0) > (prev.game?.unlocked?.length ?? 0)) saveAchievements(g.unlocked ?? []);
  if ((g.termSummaries?.length ?? 0) > (prev.game?.termSummaries?.length ?? 0)) { const t = g.termSummaries![g.termSummaries!.length - 1]; track('term', { n: t.n, cg: t.coalition.grade, pg: t.personal.grade }); }
});

export const debugActions = {
  triggerCrisis: (s: GameState) => { const d = CRISES[Math.floor(Math.random() * CRISES.length)]; startCrisis(s, d.id); },
};
