// One fighter's body and state machine: position, facing, health, walking, jumping,
// blocking, attacking, being stunned, and falling. It knows nothing about rounds or
// drawing; combat.js decides when a strike lands, match.js decides when a round ends.
import { AIR_LIGHT, FIELD, GRAVITY, MAX_HEALTH } from './config.js';
import { pressFresh } from './input.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_HITSTUN = 'hitstun';
export const STATE_BLOCKSTUN = 'blockstun';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

export function createFighter(def, startX, facing) {
  const fighter = {
    def,
    x: startX,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    health: MAX_HEALTH,
    ghostHealth: MAX_HEALTH,
    state: STATE_IDLE,
    stateFrame: 0,
    move: null,
    moveFrame: 0,
    hasHit: false,
    airborne: false,
    airAttackDone: false,
    flash: 0,
    walkPhase: 0,
    koAngle: 0,
  };

  function reset(x, face) {
    fighter.x = x;
    fighter.y = FIELD.groundY;
    fighter.vx = 0;
    fighter.vy = 0;
    fighter.facing = face;
    fighter.health = MAX_HEALTH;
    fighter.ghostHealth = MAX_HEALTH;
    fighter.state = STATE_IDLE;
    fighter.stateFrame = 0;
    fighter.move = null;
    fighter.moveFrame = 0;
    fighter.hasHit = false;
    fighter.airborne = false;
    fighter.airAttackDone = false;
    fighter.flash = 0;
    fighter.koAngle = 0;
  }

  function setState(next) {
    fighter.state = next;
    fighter.stateFrame = 0;
  }

  /** The attack the fighter is throwing right now, or null. Air attacks ride on the jump. */
  function currentAttack() {
    if (fighter.state === STATE_ATTACK && fighter.move) return fighter.move;
    if (fighter.airborne && fighter.airAttackDone && fighter.vy > 0) return AIR_LIGHT;
    return null;
  }

  /** Which phase of its move the fighter is in: 'startup', 'active', 'recovery' or null. */
  function attackPhase() {
    if (fighter.state !== STATE_ATTACK || !fighter.move) return null;
    const f = fighter.moveFrame;
    if (f < fighter.move.startup) return 'startup';
    if (f < fighter.move.startup + fighter.move.active) return 'active';
    return 'recovery';
  }

  function startMove(move) {
    fighter.move = move;
    fighter.moveFrame = 0;
    fighter.hasHit = false;
    setState(STATE_ATTACK);
    if (move.slide) {
      fighter.vx = fighter.facing * (move.slide / move.active);
    } else {
      fighter.vx = 0;
    }
  }

  function busy() {
    return fighter.state === STATE_ATTACK
      || fighter.state === STATE_HITSTUN
      || fighter.state === STATE_BLOCKSTUN
      || fighter.state === STATE_KO
      || fighter.state === STATE_WIN;
  }

  /**
   * Advance one frame. `input` is this fighter's pad, `foe` the opponent (for facing),
   * `frame` the match clock used by the input buffer.
   */
  function update(input, foe, frame) {
    fighter.stateFrame += 1;
    if (fighter.flash > 0) fighter.flash -= 1;
    if (fighter.ghostHealth > fighter.health) {
      fighter.ghostHealth = Math.max(fighter.health, fighter.ghostHealth - 0.45);
    }

    if (fighter.state === STATE_KO) {
      fighter.koAngle = Math.min(1.45, fighter.koAngle + 0.09);
      fighter.vx *= 0.86;
      fighter.x += fighter.vx;
      clampX();
      return;
    }
    if (fighter.state === STATE_WIN) return;

    // Always face the opponent while free to act; attacks lock facing.
    if (!busy() && !fighter.airborne) {
      fighter.facing = foe.x >= fighter.x ? 1 : -1;
    }

    if (fighter.state === STATE_HITSTUN || fighter.state === STATE_BLOCKSTUN) {
      const stun = fighter.state === STATE_HITSTUN ? fighter.stunLeft : fighter.stunLeft;
      fighter.stunLeft -= 1;
      fighter.x += fighter.vx;
      fighter.vx *= 0.82;
      applyGravity();
      clampX();
      if (fighter.stunLeft <= 0) setState(fighter.airborne ? STATE_JUMP : STATE_IDLE);
      return;
    }

    if (fighter.state === STATE_ATTACK) {
      fighter.moveFrame += 1;
      const total = fighter.move.startup + fighter.move.active + fighter.move.recovery;
      if (fighter.move.slide && attackPhase() === 'active') {
        fighter.x += fighter.vx;
      } else if (fighter.move.slide) {
        fighter.vx = 0;
      }
      clampX();
      if (fighter.moveFrame >= total) {
        fighter.move = null;
        fighter.vx = 0;
        setState(STATE_IDLE);
      }
      return;
    }

    if (fighter.airborne) {
      if (pressFresh(input.lightAt, frame) && !fighter.airAttackDone) {
        fighter.airAttackDone = true;
        input.lightAt = -Infinity;
      }
      fighter.x += fighter.vx;
      applyGravity();
      clampX();
      if (!fighter.airborne) {
        // Just landed: a few frames of landing recovery after an air attack.
        fighter.stunLeft = fighter.airAttackDone ? AIR_LIGHT.landingRecovery : 0;
        fighter.airAttackDone = false;
        if (fighter.stunLeft > 0) setState(STATE_BLOCKSTUN);
        else setState(STATE_IDLE);
      }
      return;
    }

    // Grounded and free: read the pad.
    if (pressFresh(input.specialAt, frame)) { input.specialAt = -Infinity; startMove(fighter.def.moves.special); return; }
    if (pressFresh(input.heavyAt, frame)) { input.heavyAt = -Infinity; startMove(fighter.def.moves.heavy); return; }
    if (pressFresh(input.lightAt, frame)) { input.lightAt = -Infinity; startMove(fighter.def.moves.light); return; }

    if (input.block) {
      setState(STATE_BLOCK);
      fighter.vx = 0;
      return;
    }
    if (input.jump || pressFresh(input.jumpAt, frame)) {
      input.jumpAt = -Infinity;
      fighter.airborne = true;
      fighter.vy = -fighter.def.jumpSpeed;
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      fighter.vx = dir * fighter.def.walkSpeed * 0.92;
      setState(STATE_JUMP);
      return;
    }
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0) {
      fighter.x += dir * fighter.def.walkSpeed;
      fighter.walkPhase += 0.22;
      setState(STATE_WALK);
    } else {
      setState(STATE_IDLE);
    }
    clampX();
  }

  function applyGravity() {
    fighter.y += fighter.vy;
    fighter.vy += GRAVITY;
    if (fighter.y >= FIELD.groundY) {
      fighter.y = FIELD.groundY;
      fighter.vy = 0;
      fighter.airborne = false;
    }
  }

  function clampX() {
    const half = fighter.def.width / 2;
    fighter.x = Math.min(FIELD.rightWall - half, Math.max(FIELD.leftWall + half, fighter.x));
  }

  /** Take a landed strike. Returns 'ko' when health runs out. */
  function takeHit(damage, stunFrames, knockback, blocked) {
    fighter.health = Math.max(0, fighter.health - damage);
    fighter.flash = 5;
    fighter.stunLeft = stunFrames;
    fighter.vx = knockback;
    if (fighter.health <= 0) {
      setState(STATE_KO);
      fighter.vy = -3.2;
      fighter.airborne = false;
      return 'ko';
    }
    setState(blocked ? STATE_BLOCKSTUN : STATE_HITSTUN);
    return 'hit';
  }

  return { fighter, reset, update, currentAttack, attackPhase, takeHit, setState };
}
