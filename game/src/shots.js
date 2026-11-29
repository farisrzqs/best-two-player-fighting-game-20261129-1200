// The screenshot scenes behind ?shot=title|fight|heavy|ko&seed=N. Each one plays the
// real rules forward from a fresh match — seeded AI trades blows, then a scripted
// strike is thrown — so the frame is what a real match looks like and the same seed
// always gives the same frame. Nothing is drawn by hand here; render.js paints it.
import { DIFFICULTIES } from './config.js';
import { emptyInput } from './input.js';
import { createBrain, createRandom } from './ai.js';
import { SCREEN_FIGHT, SCREEN_TITLE } from './render.js';

function runAi(match, frames, seed) {
  const brain1 = createBrain(createRandom(seed), DIFFICULTIES.normal);
  const brain2 = createBrain(createRandom(seed + 101), DIFFICULTIES.normal);
  for (let i = 0; i < frames; i += 1) {
    const s = match.state;
    match.update(brain1.think(s.p1, s.p2, s.frame), brain2.think(s.p2, s.p1, s.frame));
    if (s.phase === 'matchEnd') break;
  }
}

function idle(match, frames) {
  const pad = emptyInput();
  for (let i = 0; i < frames; i += 1) match.update(pad, pad);
}

/** Put a fighter back on its feet, free to act, so a scripted strike can start cleanly. */
function settle(f, x, facing) {
  f.x = x;
  f.y = 462;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.state = 'idle';
  f.stateFrame = 0;
  f.move = null;
  f.moveFrame = 0;
  f.hasHit = false;
  f.airborne = false;
  f.airAttackDone = false;
  f.stunLeft = 0;
  f.flash = 0;
}

/** Throw one scripted strike from `side` and stop the moment its spark appears. */
function scriptedStrike(match, side, button) {
  const s = match.state;
  const pad1 = emptyInput();
  const pad2 = emptyInput();
  const pad = side === 0 ? pad1 : pad2;
  pad[button] = s.frame;
  for (let i = 0; i < 90; i += 1) {
    match.update(pad1, pad2);
    if (s.sparks.length > 0 && s.sparks[0].age <= 2) return;
  }
}

/**
 * Set `match` to the named scene and return the screen to draw over it.
 * title: the menu over both fighters posing. fight: mid-trade with a fresh spark.
 * heavy: a heavy strike landing with knockback. ko: the knockout announcement.
 */
export function stageShot(name, match, seed) {
  match.resetMatch();
  const s = match.state;

  if (name === 'title') {
    idle(match, 30);
    // Pose wide of the menu column so both silhouettes read at a glance.
    s.p1.x = 176;
    s.p2.x = 784;
    return { screen: SCREEN_TITLE, demo: false };
  }

  if (name === 'fight') {
    runAi(match, 520, seed);
    if (s.phase !== 'fight') { match.resetMatch(); idle(match, 96); }
    settle(s.p1, 438, 1);
    settle(s.p2, 522, -1);
    s.clock = 37 * 60;
    s.p1.health = 72;
    s.p2.health = 58;
    s.p1.ghostHealth = 83;
    s.p2.ghostHealth = 71;
    s.announcement = '';
    scriptedStrike(match, 0, 'lightAt');
    return { screen: SCREEN_FIGHT, demo: false };
  }

  if (name === 'heavy') {
    runAi(match, 380, seed);
    if (s.phase !== 'fight') { match.resetMatch(); idle(match, 96); }
    settle(s.p1, 430, 1);
    settle(s.p2, 510, -1);
    s.clock = 44 * 60;
    s.p1.health = 81;
    s.p2.health = 64;
    s.p1.ghostHealth = 89;
    s.p2.ghostHealth = 78;
    s.announcement = '';
    scriptedStrike(match, 0, 'heavyAt');
    return { screen: SCREEN_FIGHT, demo: false };
  }

  if (name === 'ko') {
    idle(match, 96);
    s.round = 2;
    s.wins = [1, 0];
    s.p1.health = 68;
    s.p1.ghostHealth = 76;
    s.p2.health = 6;
    s.p2.ghostHealth = 18;
    settle(s.p1, 446, 1);
    settle(s.p2, 528, -1);
    s.p1.health = 68;
    s.p2.health = 6;
    scriptedStrike(match, 0, 'lightAt');
    idle(match, 26);
    return { screen: SCREEN_FIGHT, demo: false };
  }

  idle(match, 30);
  return { screen: SCREEN_TITLE, demo: false };
}
