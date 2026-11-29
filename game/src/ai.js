// The computer opponent. It writes the same virtual pad a human's keyboard writes,
// so it plays by identical rules: same moves, same stun, same buffer. Its brain is a
// distance-band state machine with a reaction delay — far it walks in or jumps in,
// mid it pokes with its longest move, close it mixes light attacks, blocks and
// retreats. It blocks likely strikes, punishes whiffed heavies, and sometimes
// anti-airs a jump-in. A seeded generator makes AI matches repeatable for testing.
import { emptyInput } from './input.js';
import { STATE_ATTACK, STATE_KO } from './fighter.js';

/** Small seeded generator (mulberry32): the same seed gives the same match. */
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBrain(random, difficulty) {
  const pad = emptyInput();
  let plan = 'approach';
  let planUntil = 0;
  let seenFoeAttackAt = -Infinity;

  function clearPad() {
    pad.left = false; pad.right = false; pad.jump = false; pad.block = false;
  }

  /**
   * Fill the virtual pad for this frame. `me` and `foe` are fighter objects,
   * `frame` the match clock. Returns the pad to hand to the fighter update.
   */
  function think(me, foe, frame) {
    clearPad();
    if (me.state === STATE_KO || foe.state === STATE_KO) return pad;

    const dist = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 'right' : 'left';
    const away = foe.x > me.x ? 'left' : 'right';
    const myReach = me.def.moves.light.reach;
    const foeReach = foe.def.moves.heavy.reach;

    // Notice the foe starting a strike, but only react after the difficulty delay.
    if (foe.state === STATE_ATTACK && foe.moveFrame === 0) seenFoeAttackAt = frame;
    const foeThreatens = foe.state === STATE_ATTACK
      && frame - seenFoeAttackAt >= difficulty.reaction
      && dist < foeReach + 30;

    // Punish a whiffed heavy: foe stuck in recovery inside our reach.
    const foeWhiffed = foe.state === STATE_ATTACK && foe.move
      && foe.moveFrame >= foe.move.startup + foe.move.active
      && dist < myReach + 26;

    if (frame >= planUntil) {
      const roll = random();
      if (dist > 340) plan = roll < 0.22 ? 'jumpin' : 'approach';
      else if (dist > myReach + 40) plan = roll < difficulty.aggression ? 'poke' : 'approach';
      else plan = roll < 0.5 ? 'press' : roll < 0.72 ? 'guard' : 'retreat';
      planUntil = frame + 18 + Math.floor(random() * 22);
    }

    if (foeThreatens && random() < difficulty.blockChance) {
      pad.block = true;
      return pad;
    }
    if (foe.airborne && dist < 150 && random() < 0.4) {
      pad.lightAt = frame;
      return pad;
    }
    if (foeWhiffed) {
      pad.heavyAt = frame;
      planUntil = frame + 30;
      return pad;
    }

    switch (plan) {
      case 'approach':
        pad[toward] = true;
        break;
      case 'jumpin':
        pad[toward] = true;
        pad.jump = true;
        if (me.airborne && dist < 170) pad.lightAt = frame;
        break;
      case 'poke':
        if (dist > myReach + 6) pad[toward] = true;
        else pad.lightAt = frame;
        break;
      case 'press':
        if (dist > myReach + 4) pad[toward] = true;
        else if (random() < 0.62) pad.lightAt = frame;
        else if (random() < 0.4) pad.heavyAt = frame;
        else pad.specialAt = frame;
        break;
      case 'guard':
        pad.block = true;
        break;
      case 'retreat':
        pad[away] = true;
        break;
      default:
        pad[toward] = true;
    }
    return pad;
  }

  return { think };
}
