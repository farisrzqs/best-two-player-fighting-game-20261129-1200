// Drawing only: match state in, pixels out. The 960x540 rooftop is scaled to fit
// the window and centred. Fighters are layered vector shapes drawn from code —
// BARA short and wide with bull horns and big gloves, KILAT tall and thin with a
// flying scarf — over a dusk night-market rooftop: gradient sky, far skyline,
// string lights, a water tank and a floor with a faint sheen. Health bars carry
// a white ghost that drains after the real bar, so damage reads at a glance.
import { FIELD, FONT, FONT_DISPLAY, MAX_HEALTH, PALETTE, ROUNDS_TO_WIN } from './config.js';
import { STATE_ATTACK, STATE_BLOCK, STATE_BLOCKSTUN, STATE_HITSTUN, STATE_JUMP, STATE_KO, STATE_WALK, STATE_WIN } from './fighter.js';
import { PHASE_MATCH_END, PHASE_ROUND_END } from './match.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Title menu rows in logical coordinates; main.js uses the same boxes for clicks. */
export const TITLE_MENU = [
  { id: 'mode1p', label: '1 PEMAIN vs AI', x: 330, y: 310, w: 300, h: 40 },
  { id: 'mode2p', label: '2 PEMAIN (1 KEYBOARD)', x: 330, y: 356, w: 300, h: 40 },
  { id: 'modeDemo', label: 'DEMO AI vs AI', x: 330, y: 402, w: 300, h: 40 },
];
export const DIFF_MENU = [
  { id: 'santai', label: 'SANTAI', x: 300, y: 468, w: 110, h: 32 },
  { id: 'normal', label: 'NORMAL', x: 425, y: 468, w: 110, h: 32 },
  { id: 'ganas', label: 'GANAS', x: 550, y: 468, w: 110, h: 32 },
];
export const OVER_MENU = [
  { id: 'rematch', label: 'REMATCH', x: 330, y: 360, w: 300, h: 42 },
  { id: 'menu', label: 'MENU UTAMA', x: 330, y: 410, w: 300, h: 42 },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let skyline = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  function buildSkyline() {
    // Fixed far skyline: window lights and roof shapes, drawn once offscreen.
    skyline = document.createElement('canvas');
    skyline.width = FIELD.width;
    skyline.height = 300;
    const c = skyline.getContext('2d');
    c.fillStyle = PALETTE.skyline;
    const roofs = [40, 120, 210, 300, 410, 520, 640, 740, 840];
    const heights = [150, 110, 180, 130, 200, 120, 170, 105, 145];
    for (let i = 0; i < roofs.length; i += 1) {
      const w = 86;
      const h = heights[i];
      c.fillRect(roofs[i], 300 - h, w, h);
      c.fillRect(roofs[i] + 18, 300 - h - 14, 22, 14);
    }
    c.fillStyle = '#ffd97a';
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 90; i += 1) {
      c.globalAlpha = 0.35 + rnd() * 0.6;
      c.fillRect(20 + rnd() * 920, 140 + rnd() * 150, 5, 7);
    }
    c.globalAlpha = 1;
  }

  function drawStage(camX, time) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Low sun disc behind the skyline.
    ctx.fillStyle = PALETTE.sun;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(480 - camX * 0.2, 330, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    if (!skyline) buildSkyline();
    ctx.drawImage(skyline, -camX * 0.35, FIELD.groundY - 300);

    // String lights across the rooftop, swaying gently.
    ctx.strokeStyle = 'rgba(20,16,34,0.8)';
    ctx.lineWidth = 2;
    for (const wireY of [86, 128]) {
      ctx.beginPath();
      ctx.moveTo(-10, wireY);
      ctx.quadraticCurveTo(480, wireY + 46, 970, wireY - 6);
      ctx.stroke();
      for (let i = 0; i <= 14; i += 1) {
        const t = i / 14;
        const x = -10 + t * 980;
        const y = wireY + Math.sin(t * Math.PI) * 34 - t * 6 + Math.sin(time * 0.02 + i) * 1.5;
        ctx.fillStyle = PALETTE.lamp;
        ctx.globalAlpha = 0.75 + 0.25 * Math.sin(time * 0.05 + i * 1.7);
        ctx.beginPath();
        ctx.arc(x, y + 7, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Water tank silhouette on the right, antenna on the left.
    ctx.fillStyle = PALETTE.tank;
    ctx.fillRect(806 - camX * 0.5, 238, 96, 92);
    ctx.beginPath();
    ctx.moveTo(798 - camX * 0.5, 238);
    ctx.lineTo(854 - camX * 0.5, 204);
    ctx.lineTo(910 - camX * 0.5, 238);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(820 - camX * 0.5, 330, 8, 60);
    ctx.fillRect(880 - camX * 0.5, 330, 8, 60);
    ctx.fillRect(96 - camX * 0.5, 250, 6, 140);
    ctx.fillRect(72 - camX * 0.5, 266, 54, 5);
    ctx.fillRect(80 - camX * 0.5, 288, 38, 5);

    // Rooftop floor with a wet sheen and the market stalls' glow below the edge.
    ctx.fillStyle = PALETTE.roof;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    const sheen = ctx.createLinearGradient(0, FIELD.groundY, 0, FIELD.height);
    sheen.addColorStop(0, 'rgba(255,180,110,0.20)');
    sheen.addColorStop(1, 'rgba(255,180,110,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.roofEdge;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 5);
    ctx.fillStyle = 'rgba(255,217,122,0.5)';
    for (let x = 30; x < FIELD.width; x += 64) ctx.fillRect(x, FIELD.groundY + 34, 26, 3);
  }

  function drawShadow(f) {
    const heightAbove = FIELD.groundY - f.y;
    const scale = Math.max(0.45, 1 - heightAbove / 340);
    ctx.fillStyle = 'rgba(10,8,20,0.4)';
    ctx.beginPath();
    ctx.ellipse(f.x, FIELD.groundY + 8, f.def.width * 0.62 * scale, 8 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFighter(f, time) {
    const c = f.def.colors;
    const isBara = f.def.name === 'BARA';
    ctx.save();
    ctx.translate(f.x, f.y);
    if (f.state === STATE_KO) ctx.rotate(-f.facing * f.koAngle);
    ctx.scale(f.facing, 1);

    // Squash and stretch: crouch on startup, stretch on the strike.
    let squash = 1;
    if (f.state === STATE_ATTACK && f.move) {
      if (f.moveFrame < f.move.startup) squash = 0.92;
      else if (f.moveFrame < f.move.startup + f.move.active) squash = 1.06;
    }
    if (f.state === STATE_HITSTUN) squash = 0.94;
    const bob = f.state === STATE_WALK ? Math.abs(Math.sin(f.walkPhase)) * 3
      : Math.sin(time * 0.06 + (isBara ? 0 : 2)) * 1.6;
    ctx.translate(0, -bob);
    ctx.scale(1, squash);

    const h = f.def.height;
    const w = f.def.width;
    const hipY = -h * 0.42;
    const shoulderY = -h * 0.78;
    const headY = -h * 0.92;
    const flash = f.flash > 0;

    // Legs: walk cycle swings them; kicks throw one leg out.
    const kicking = f.state === STATE_ATTACK && f.move && !isBara
      && f.moveFrame >= f.move.startup && f.moveFrame < f.move.startup + f.move.active;
    const legSwing = f.state === STATE_WALK ? Math.sin(f.walkPhase) * 12 : 0;
    ctx.strokeStyle = c.pants;
    ctx.lineWidth = isBara ? 13 : 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, hipY);
    ctx.lineTo(-8 - legSwing, -4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, hipY);
    if (kicking) ctx.lineTo(w * 0.5 + 44, hipY - 6);
    else if (f.state === STATE_JUMP) ctx.lineTo(14, -h * 0.2);
    else ctx.lineTo(8 + legSwing, -4);
    ctx.stroke();
    // Feet / shoes.
    ctx.fillStyle = c.dark;
    ctx.fillRect(-14 - legSwing, -6, 14, 6);
    if (!kicking) ctx.fillRect(2 + legSwing, -6, 14, 6);

    // Torso: BARA a wide barrel, KILAT a slim column.
    ctx.fillStyle = flash ? '#ffffff' : c.main;
    roundRect(ctx, -w / 2, shoulderY, w, hipY - shoulderY + 10, isBara ? 14 : 9);
    ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : c.dark;
    ctx.fillRect(-w / 2, hipY - 2, w, 8);

    // Arms: guard pose, jab extension, heavy wind-up, block cross, win raise.
    const punching = f.state === STATE_ATTACK && f.move && isBara
      && f.moveFrame >= f.move.startup && f.moveFrame < f.move.startup + f.move.active;
    const winding = f.state === STATE_ATTACK && f.move && f.moveFrame < f.move.startup;
    ctx.strokeStyle = flash ? '#ffffff' : c.skin;
    ctx.lineWidth = isBara ? 11 : 8;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 4, shoulderY + 8);
    if (f.state === STATE_WIN) ctx.lineTo(-w / 2 - 10, shoulderY - 26);
    else if (f.state === STATE_BLOCK || f.state === STATE_BLOCKSTUN) ctx.lineTo(w * 0.28, shoulderY + 16);
    else ctx.lineTo(-w / 2 - 4, shoulderY + 26);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w / 2 - 4, shoulderY + 8);
    if (punching) ctx.lineTo(w / 2 + 46, shoulderY + 12);
    else if (f.state === STATE_WIN) ctx.lineTo(w / 2 + 10, shoulderY - 26);
    else if (winding) ctx.lineTo(w / 2 - 16, shoulderY - 10);
    else if (f.state === STATE_BLOCK || f.state === STATE_BLOCKSTUN) ctx.lineTo(w * 0.3, shoulderY + 26);
    else ctx.lineTo(w / 2 + 8, shoulderY + 24);
    ctx.stroke();
    // Gloves.
    ctx.fillStyle = flash ? '#ffffff' : c.glove;
    const gloveR = isBara ? 10 : 7;
    ctx.beginPath();
    ctx.arc(w / 2 + (punching ? 48 : 8), shoulderY + (f.state === STATE_WIN ? -28 : 24), gloveR, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-w / 2 - 4, shoulderY + (f.state === STATE_WIN ? -28 : 26), gloveR, 0, Math.PI * 2);
    ctx.fill();

    // Head: BARA gets bull horns and a headband; KILAT a head wrap and long scarf.
    ctx.fillStyle = flash ? '#ffffff' : c.skin;
    ctx.beginPath();
    ctx.arc(2, headY, isBara ? 15 : 12, 0, Math.PI * 2);
    ctx.fill();
    if (isBara) {
      ctx.strokeStyle = '#f3e5c3';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-10, headY - 8);
      ctx.quadraticCurveTo(-20, headY - 18, -14, headY - 24);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(14, headY - 8);
      ctx.quadraticCurveTo(24, headY - 18, 18, headY - 24);
      ctx.stroke();
      ctx.fillStyle = c.accent;
      ctx.fillRect(-13, headY - 10, 30, 6);
      ctx.fillRect(-16, headY - 8, 5, 16);
    } else {
      ctx.fillStyle = c.accent;
      ctx.fillRect(-10, headY - 12, 24, 7);
      // Scarf tails flying behind.
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-8, headY + 2);
      ctx.quadraticCurveTo(-30, headY + 10 + Math.sin(time * 0.12) * 4, -44, headY + 22 + Math.sin(time * 0.09) * 6);
      ctx.stroke();
    }
    // Eye: a determined dot, X when knocked out.
    ctx.fillStyle = '#221a2e';
    if (f.state === STATE_KO) {
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText('×', 6, headY + 3);
    } else {
      ctx.beginPath();
      ctx.arc(8, headY, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Block shield arc.
    if (f.state === STATE_BLOCK || f.state === STATE_BLOCKSTUN) {
      ctx.strokeStyle = 'rgba(160,230,255,0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(w * 0.2, -h * 0.55, h * 0.42, -1.1, 1.1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSparks(sparks) {
    for (const s of sparks) {
      const t = s.age / 16;
      const r = (s.big ? 44 : 28) * (0.5 + t);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = s.kind === 'block' ? '#a0e6ff' : '#ffe45e';
      ctx.lineWidth = s.big ? 7 : 4;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + t * 1.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, (s.big ? 9 : 6) * (1 - t * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawHealthBar(x, y, w, f, flip, color) {
    ctx.fillStyle = PALETTE.healthBack;
    roundRect(ctx, x - 3, y - 3, w + 6, 24, 6);
    ctx.fill();
    const ghostW = (f.ghostHealth / MAX_HEALTH) * w;
    const realW = (f.health / MAX_HEALTH) * w;
    ctx.fillStyle = PALETTE.healthGhost;
    ctx.fillRect(flip ? x + w - ghostW : x, y, ghostW, 18);
    ctx.fillStyle = f.health <= 25 ? '#ff5040' : PALETTE.health;
    ctx.fillRect(flip ? x + w - realW : x, y, realW, 18);
    ctx.fillStyle = color;
    ctx.fillRect(flip ? x + w - 5 : x, y, 5, 18);
  }

  function drawHud(state) {
    drawHealthBar(28, 22, 368, state.p1, false, PALETTE.p1);
    drawHealthBar(564, 22, 368, state.p2, true, PALETTE.p2);
    ctx.textBaseline = 'alphabetic';
    ctx.font = `bold 20px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.p1;
    ctx.textAlign = 'left';
    ctx.fillText('BARA', 30, 68);
    ctx.fillStyle = PALETTE.p2;
    ctx.textAlign = 'right';
    ctx.fillText('KILAT', 930, 68);
    // Round pips.
    for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
      ctx.fillStyle = i < state.wins[0] ? PALETTE.p1 : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(120 + i * 22, 60, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < state.wins[1] ? PALETTE.p2 : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(840 - i * 22, 60, 7, 0, Math.PI * 2); ctx.fill();
    }
    // Clock.
    const seconds = Math.max(0, Math.ceil(state.clock / 60));
    ctx.font = `bold 44px ${FONT_DISPLAY}`;
    ctx.fillStyle = seconds <= 10 ? '#ff5040' : PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(String(seconds), 480, 62);
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`RONDE ${state.round}`, 480, 82);
  }

  function drawAnnouncement(state) {
    if (!state.announcement) return;
    const age = state.announcementAge;
    const scale = age < 8 ? 0.6 + (age / 8) * 0.55 : 1.15 - Math.min(0.15, (age - 8) * 0.01);
    ctx.save();
    ctx.translate(480, 210);
    ctx.scale(scale, scale);
    ctx.font = `bold 64px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#221a2e';
    ctx.strokeText(state.announcement, 0, 0);
    ctx.fillStyle = state.announcement === 'K.O.!' ? '#ff5040' : '#ffe45e';
    ctx.fillText(state.announcement, 0, 0);
    ctx.restore();
  }

  function drawButton(rect, active) {
    ctx.fillStyle = active ? '#ffd23e' : PALETTE.panel;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    ctx.strokeStyle = active ? '#fff6e8' : 'rgba(255,246,232,0.4)';
    ctx.lineWidth = 2;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.stroke();
    ctx.font = `bold ${rect.h > 36 ? 19 : 15}px ${FONT}`;
    ctx.fillStyle = active ? '#221a2e' : PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(rect.label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 6);
  }

  function drawTitle(state, ui, time) {
    // Fighters pose on the roof behind the menu.
    drawShadow(state.p1);
    drawShadow(state.p2);
    drawFighter(state.p1, time);
    drawFighter(state.p2, time);
    ctx.fillStyle = 'rgba(16,12,28,0.45)';
    ctx.fillRect(0, 0, FIELD.width, 300);
    ctx.textAlign = 'center';
    ctx.font = `bold 58px ${FONT_DISPLAY}`;
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#221a2e';
    ctx.strokeText('ATAP PASAR MALAM', 480, 108);
    const grad = ctx.createLinearGradient(0, 60, 0, 115);
    grad.addColorStop(0, '#ffe45e');
    grad.addColorStop(1, '#ff6b4a');
    ctx.fillStyle = grad;
    ctx.fillText('ATAP PASAR MALAM', 480, 108);
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('BARA si Banteng Pasar  vs  KILAT si Kaki Petir — duel di atap pasar malam!', 480, 140);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Menang 2 ronde. Blok menahan serangan (kena chip kecil). Serangan berat yang meleset dihukum!', 480, 166);
    ctx.fillText('P1: A/D gerak · W lompat · S blok · F ringan · G berat · H spesial    |    P2: ←/→ · ↑ · ↓ · , . /', 480, 192);
    ctx.fillText('Esc/P jeda · M bisu · klik menu dengan mouse', 480, 216);
    for (const rect of TITLE_MENU) drawButton(rect, ui.mode === rect.id);
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('KESULITAN AI:', 480, 460);
    for (const rect of DIFF_MENU) drawButton(rect, ui.difficulty === rect.id);
  }

  function drawPanel(title, lines, prompt) {
    ctx.fillStyle = 'rgba(16,12,28,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 250, 150, 460, 240, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,246,232,0.35)';
    ctx.lineWidth = 2;
    roundRect(ctx, 250, 150, 460, 240, 16);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `bold 40px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(title, 480, 212);
    ctx.font = `17px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    lines.forEach((line, i) => ctx.fillText(line, 480, 252 + i * 28));
    if (prompt) {
      ctx.font = `bold 17px ${FONT}`;
      ctx.fillStyle = '#ffe45e';
      ctx.fillText(prompt, 480, 360);
    }
  }

  function draw(state, screen, ui) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#14101f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Deterministic shake from the frame number, so screenshot scenes repeat exactly.
    const shakeSeed = Math.sin(state.frame * 127.1) * 43758.5453;
    const shakeFrac = shakeSeed - Math.floor(shakeSeed);
    const shakeX = state.shake > 0 ? (shakeFrac * 2 - 1) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.sin(state.frame * 311.7) * 0.5) * state.shake * 0.6 : 0;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);

    const camX = ((state.p1.x + state.p2.x) / 2 - 480) * 0.08;
    drawStage(camX, state.frame);

    if (screen === SCREEN_TITLE) {
      drawTitle(state, ui, state.frame);
      return;
    }

    drawShadow(state.p1);
    drawShadow(state.p2);
    drawFighter(state.p1, state.frame);
    drawFighter(state.p2, state.frame);
    drawSparks(state.sparks);
    drawHud(state);
    if (state.phase !== PHASE_MATCH_END) drawAnnouncement(state);
    if (ui.demo) {
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillStyle = '#ffe45e';
      ctx.textAlign = 'center';
      ctx.fillText('— DEMO AI vs AI · tekan tombol apa pun untuk kembali —', 480, 110);
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('JEDA', ['Pertandingan berhenti sebentar.'], 'Tekan Esc / P untuk lanjut');
    } else if (screen === SCREEN_OVER || state.phase === PHASE_MATCH_END) {
      const winnerName = state.matchWinner === 0 ? 'BARA' : 'KILAT';
      drawPanel(`${winnerName} MENANG!`, [
        `Skor ronde: BARA ${state.wins[0]} — ${state.wins[1]} KILAT`,
        state.matchWinner === 0 ? 'Banteng Pasar menguasai atap malam ini.' : 'Kaki Petir menyambar bersih malam ini.',
      ], '');
      for (const rect of OVER_MENU) drawButton(rect, ui.overChoice === rect.id);
    } else if (state.phase === PHASE_ROUND_END && state.roundWinner >= 0) {
      ctx.font = `bold 22px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText(`${state.roundWinner === 0 ? 'BARA' : 'KILAT'} mengambil ronde ${state.round}!`, 480, 268);
    }
    if (ui.muted) {
      ctx.font = `bold 14px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.textAlign = 'right';
      ctx.fillText('BISU (M)', 930, 108);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
