// The match referee: rounds, the 60-second clock, announcements and who wins.
// Best of three rounds — first to two. A knockout or the higher health bar when
// time runs out takes the round. Hitstop freezes the fighters for a few frames
// while sparks keep flying, which is what makes a landed heavy feel heavy.
import { FIGHTERS, ROUND_SECONDS, ROUNDS_TO_WIN } from './config.js';
import { createFighter, STATE_KO, STATE_WIN } from './fighter.js';
import { resolveCombat, separate, EVENT_KO, EVENT_HIT } from './combat.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_FRAMES = 95;
const ROUND_END_FRAMES = 150;

export function createMatch() {
  const p1 = createFighter(FIGHTERS.bara, 300, 1);
  const p2 = createFighter(FIGHTERS.kilat, 660, -1);
  const state = {
    p1: p1.fighter,
    p2: p2.fighter,
    round: 1,
    wins: [0, 0],
    clock: ROUND_SECONDS * 60,
    phase: PHASE_INTRO,
    phaseFrame: 0,
    hitstop: 0,
    shake: 0,
    sparks: [],
    announcement: '',
    announcementAge: 0,
    roundWinner: -1,
    matchWinner: -1,
    frame: 0,
    lastEvents: 0,
  };

  function announce(text) {
    state.announcement = text;
    state.announcementAge = 0;
  }

  function startRound() {
    p1.reset(300, 1);
    p2.reset(660, -1);
    state.clock = ROUND_SECONDS * 60;
    state.phase = PHASE_INTRO;
    state.phaseFrame = 0;
    state.hitstop = 0;
    state.sparks.length = 0;
    state.roundWinner = -1;
    announce(`RONDE ${state.round}`);
  }

  function resetMatch() {
    state.round = 1;
    state.wins = [0, 0];
    state.matchWinner = -1;
    startRound();
  }

  function endRound(winner, byKo) {
    state.roundWinner = winner;
    if (winner >= 0) state.wins[winner] += 1;
    const loser = winner === 0 ? p2 : p1;
    const champ = winner === 0 ? p1 : p2;
    if (byKo) {
      loser.fighter.state = STATE_KO;
      announce('K.O.!');
    } else {
      announce('WAKTU HABIS!');
    }
    if (winner >= 0 && champ.fighter.state !== STATE_KO) champ.setState(STATE_WIN);
    state.phase = PHASE_ROUND_END;
    state.phaseFrame = 0;
    if (winner >= 0 && state.wins[winner] >= ROUNDS_TO_WIN) {
      state.matchWinner = winner;
    }
  }

  /**
   * Advance the whole match one frame with both pads. Returns event flags so the
   * caller can play sounds without the referee knowing about audio.
   */
  function update(pad1, pad2) {
    state.frame += 1;
    state.phaseFrame += 1;
    state.announcementAge += 1;
    for (const spark of state.sparks) spark.age += 1;
    state.sparks = state.sparks.filter((s) => s.age < 16);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 0.35);
    state.lastEvents = 0;

    if (state.phase === PHASE_INTRO) {
      if (state.phaseFrame === 55) announce('FIGHT!');
      if (state.phaseFrame >= INTRO_FRAMES) {
        state.phase = PHASE_FIGHT;
        state.phaseFrame = 0;
      }
      return 0;
    }

    if (state.phase === PHASE_ROUND_END) {
      // Let the loser finish falling while the announcement holds.
      p1.update(pad1, state.p2, state.frame);
      p2.update(pad2, state.p1, state.frame);
      if (state.phaseFrame >= ROUND_END_FRAMES) {
        if (state.matchWinner >= 0) {
          state.phase = PHASE_MATCH_END;
          state.phaseFrame = 0;
          announce(state.matchWinner === 0 ? 'BARA MENANG!' : 'KILAT MENANG!');
        } else {
          state.round += 1;
          startRound();
        }
      }
      return 0;
    }

    if (state.phase === PHASE_MATCH_END) return 0;

    // PHASE_FIGHT — the FIGHT! announcement clears itself shortly after the start.
    if (state.announcementAge > 45) state.announcement = '';
    if (state.hitstop > 0) {
      state.hitstop -= 1;
      return 0;
    }
    state.clock -= 1;

    p1.update(pad1, state.p2, state.frame);
    p2.update(pad2, state.p1, state.frame);
    separate(p1, p2);

    const { events, hitstop } = resolveCombat(p1, p2, state.sparks);
    state.lastEvents = events;
    if (hitstop > 0) state.hitstop = hitstop;
    if (events & EVENT_HIT) {
      const heavy = state.sparks.some((s) => s.big && s.age === 0);
      if (heavy) state.shake = 4;
    }

    if (events & EVENT_KO || state.p1.health <= 0 || state.p2.health <= 0) {
      const winner = state.p1.health <= 0 && state.p2.health <= 0 ? -1
        : state.p1.health <= 0 ? 1 : 0;
      endRound(winner, true);
    } else if (state.clock <= 0) {
      const winner = state.p1.health === state.p2.health ? -1
        : state.p1.health > state.p2.health ? 0 : 1;
      endRound(winner, false);
    }
    return events;
  }

  resetMatch();
  return { state, update, resetMatch, startRound, announce };
}
