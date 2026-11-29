// Boot and the one loop: pads are read every frame, the match advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. Screens: title (mode + difficulty menu), fight, paused,
// and the match-end panel. Leave the title alone for 8 seconds and an AI-vs-AI
// demo takes the roof until any key or click brings the menu back.
//
// ?seed=N fixes the AI. ?shot=title|fight|heavy|ko (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { DIFFICULTIES, STEP } from './config.js';
import { createBrain, createRandom } from './ai.js';
import { createMatch, PHASE_MATCH_END } from './match.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput, emptyInput } from './input.js';
import { createRenderer, DIFF_MENU, OVER_MENU, SCREEN_FIGHT, SCREEN_OVER, SCREEN_PAUSED, SCREEN_TITLE, TITLE_MENU } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { EVENT_BLOCK, EVENT_HIT, EVENT_KO } from './combat.js';

const MAX_FRAME = 0.25;
const DEMO_IDLE_FRAMES = 480;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = createMatch();
const renderer = createRenderer(canvas);
const audio = createAudio();

const ui = { mode: 'mode1p', difficulty: 'normal', overChoice: 'rematch', demo: false, muted: false };

// Exposed for play-test tooling: the live match state, read-only by convention.
window.__atap = { match, ui };

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, match, seed);
  ui.demo = scene.demo;
  let painted = 0;
  function paint() {
    renderer.draw(match.state, scene.screen, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let mode = '1p';
  let brain1 = null;
  let brain2 = null;
  let idleFrames = 0;
  let accumulator = 0;
  let last = performance.now();
  let prevJump = false;
  let prevBlock = false;

  function makeBrains() {
    const diff = DIFFICULTIES[ui.difficulty];
    brain1 = createBrain(createRandom(seed), diff);
    brain2 = createBrain(createRandom(seed + 101), diff);
  }

  function startMatch(nextMode) {
    mode = nextMode;
    ui.demo = nextMode === 'demo';
    makeBrains();
    match.resetMatch();
    screen = SCREEN_FIGHT;
    idleFrames = 0;
    announce(mode === '2p' ? 'Dua pemain. Ronde 1. Bertarung!' : 'Ronde 1. Bertarung!');
  }

  function backToTitle() {
    screen = SCREEN_TITLE;
    ui.demo = false;
    idleFrames = 0;
    match.resetMatch();
    announce('ATAP PASAR MALAM. Pilih mode untuk mulai.');
  }

  function hitRect(rect, click) {
    return click && click.x >= rect.x && click.x <= rect.x + rect.w
      && click.y >= rect.y && click.y <= rect.y + rect.h;
  }

  function handleTitle(click, actions) {
    for (const rect of TITLE_MENU) {
      if (hitRect(rect, click)) {
        ui.mode = rect.id;
        audio.ensure();
        audio.play('click');
        startMatch(rect.id === 'mode1p' ? '1p' : rect.id === 'mode2p' ? '2p' : 'demo');
        return;
      }
    }
    for (const rect of DIFF_MENU) {
      if (hitRect(rect, click)) {
        ui.difficulty = rect.id;
        audio.ensure();
        audio.play('click');
        return;
      }
    }
    // W/S cycle the highlighted mode; Space starts it.
    const jumpNow = input.p1.jump;
    const blockNow = input.p1.block;
    const order = TITLE_MENU.map((r) => r.id);
    let idx = order.indexOf(ui.mode);
    if (jumpNow && !prevJump) idx = (idx + order.length - 1) % order.length;
    if (blockNow && !prevBlock) idx = (idx + 1) % order.length;
    ui.mode = order[idx];
    prevJump = jumpNow;
    prevBlock = blockNow;
    if (actions & ACTION_CONFIRM) {
      startMatch(ui.mode === 'mode1p' ? '1p' : ui.mode === 'mode2p' ? '2p' : 'demo');
    }
  }

  function handleOver(click, actions) {
    for (const rect of OVER_MENU) {
      if (hitRect(rect, click)) {
        audio.play('click');
        if (rect.id === 'rematch') startMatch(mode);
        else backToTitle();
        return;
      }
    }
    if (actions & ACTION_CONFIRM) {
      if (ui.overChoice === 'rematch') startMatch(mode);
      else backToTitle();
    }
  }

  function padsForFrame() {
    const s = match.state;
    if (mode === '1p') return [input.p1, brain2.think(s.p2, s.p1, s.frame)];
    if (mode === '2p') return [input.p1, input.p2];
    return [brain1.think(s.p1, s.p2, s.frame), brain2.think(s.p2, s.p1, s.frame)];
  }

  function playSounds(events) {
    const s = match.state;
    if (events & EVENT_KO) audio.play('bell');
    else if (events & EVENT_HIT) audio.play(s.sparks.some((sp) => sp.big) ? 'heavy' : 'hit');
    else if (events & EVENT_BLOCK) audio.play('block');
    for (const f of [s.p1, s.p2]) {
      if (f.state === 'attack' && f.moveFrame === 1) audio.play('whoosh');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions & ACTION_MUTE) {
      audio.ensure();
      ui.muted = audio.toggleMute();
    }
    if (click || actions) audio.ensure();

    if (screen === SCREEN_TITLE) {
      idleFrames += 1;
      if (click || actions) idleFrames = 0;
      handleTitle(click, actions);
      if (screen === SCREEN_TITLE && idleFrames > DEMO_IDLE_FRAMES) startMatch('demo');
      if (screen === SCREEN_TITLE) {
        // Fighters breathe behind the menu; the clock stands still. The input
        // clock ticks with the match clock so buffered presses stay in sync.
        input.tick();
        match.update(emptyInput(), emptyInput());
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_FIGHT;
        announce('Lanjut bertarung.');
      }
    } else if (screen === SCREEN_OVER) {
      handleOver(click, actions);
    } else if (screen === SCREEN_FIGHT) {
      if (ui.demo && (click || actions || input.p1.left || input.p1.right)) {
        backToTitle();
      } else if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Jeda.');
      } else {
        while (accumulator >= STEP && screen === SCREEN_FIGHT) {
          input.tick();
          const [pad1, pad2] = padsForFrame();
          const events = match.update(pad1, pad2);
          playSounds(events);
          accumulator -= STEP;
          if (match.state.phase === PHASE_MATCH_END && !ui.demo) {
            screen = SCREEN_OVER;
            announce(`${match.state.matchWinner === 0 ? 'BARA' : 'KILAT'} memenangkan pertandingan.`);
          } else if (match.state.phase === PHASE_MATCH_END && ui.demo) {
            match.resetMatch();
          }
        }
      }
    }
    if (screen !== SCREEN_FIGHT) accumulator = 0;
    audio.updateMusic(screen === SCREEN_FIGHT);
    renderer.draw(match.state, screen, ui);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_FIGHT && !ui.demo) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('ATAP PASAR MALAM. Pilih mode untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
