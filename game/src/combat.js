// Strike resolution: when an active attack reaches the opponent, this decides hit or
// block, damage (chip damage through a block), stun, knockback, hitstop and the spark
// the renderer draws. Pushback into a corner transfers to the attacker, so a cornered
// fighter is never pushed through the wall.
import { CHIP_SHARE, FIELD } from './config.js';
import { STATE_BLOCK, STATE_KO } from './fighter.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;

/** The rectangle a fighter's body occupies (x is the centre, y the feet). */
export function bodyBox(f) {
  return {
    left: f.x - f.def.width / 2,
    right: f.x + f.def.width / 2,
    top: f.y - f.def.height,
    bottom: f.y,
  };
}

/** The rectangle an active strike covers in front of the attacker. */
export function strikeBox(f, move) {
  const tip = f.x + f.facing * move.reach;
  const root = f.x + f.facing * (f.def.width / 4);
  const midY = f.y - f.def.height * 0.62;
  return {
    left: Math.min(root, tip),
    right: Math.max(root, tip),
    top: midY - 26,
    bottom: midY + 26,
  };
}

function overlaps(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/**
 * Resolve one frame of fighting between two fighter controllers. Returns an event
 * bitmask plus the hitstop frames the match should freeze for and any spark to draw.
 */
export function resolveCombat(a, b, sparks) {
  let events = EVENT_NONE;
  let hitstop = 0;

  function tryStrike(attacker, defender) {
    const atk = attacker.fighter;
    const def = defender.fighter;
    if (atk.hasHit || def.state === STATE_KO) return;
    const move = attacker.currentAttack();
    if (!move) return;
    const phase = attacker.attackPhase();
    const airStrike = atk.airborne && atk.airAttackDone && atk.vy > 0;
    if (phase !== 'active' && !airStrike) return;
    if (!overlaps(strikeBox(atk, move), bodyBox(def))) return;

    atk.hasHit = true;
    const blocked = def.state === STATE_BLOCK && !def.airborne;
    const sparkX = def.x - atk.facing * (def.def.width / 2);
    const sparkY = def.y - def.def.height * 0.62;

    if (blocked) {
      const chip = Math.max(1, Math.round(move.damage * CHIP_SHARE));
      const push = atk.facing * (move.knockback * 0.55);
      const before = def.x;
      def.x += push;
      const half = def.def.width / 2;
      def.x = Math.min(FIELD.rightWall - half, Math.max(FIELD.leftWall + half, def.x));
      // Cornered: whatever push the wall refused goes back into the attacker.
      atk.x -= push - (def.x - before);
      const result = defender.takeHit(chip, move.stun[1], 0, true);
      sparks.push({ x: sparkX, y: sparkY, kind: 'block', age: 0, big: false });
      hitstop = Math.max(hitstop, 2);
      events |= EVENT_BLOCK;
      if (result === 'ko') events |= EVENT_KO;
    } else {
      const knock = atk.facing * move.knockback;
      const result = defender.takeHit(move.damage, move.stun[0], knock, false);
      sparks.push({ x: sparkX, y: sparkY, kind: 'hit', age: 0, big: move.damage >= 11 });
      hitstop = Math.max(hitstop, move.hitstop);
      events |= EVENT_HIT;
      if (result === 'ko') events |= EVENT_KO;
    }
  }

  tryStrike(a, b);
  tryStrike(b, a);
  return { events, hitstop };
}

/** Keep the two bodies from standing inside each other. */
export function separate(a, b) {
  const fa = a.fighter;
  const fb = b.fighter;
  if (fa.state === STATE_KO || fb.state === STATE_KO) return;
  const minGap = (fa.def.width + fb.def.width) / 2 - 6;
  const gap = fb.x - fa.x;
  if (Math.abs(gap) >= minGap) return;
  const push = (minGap - Math.abs(gap)) / 2;
  const dir = gap >= 0 ? 1 : -1;
  fa.x -= dir * push;
  fb.x += dir * push;
  for (const f of [fa, fb]) {
    const half = f.def.width / 2;
    f.x = Math.min(FIELD.rightWall - half, Math.max(FIELD.leftWall + half, f.x));
  }
}
