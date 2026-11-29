// ATAP PASAR MALAM — every tuning number in one place. The rooftop stage is a fixed
// 960x540 logical field; the renderer scales it to the window, so no rule below
// depends on the screen size. All frame counts are at 60 updates per second.

export const FIELD = { width: 960, height: 540, groundY: 462, leftWall: 36, rightWall: 924 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const MAX_HEALTH = 100;
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
/** A press is remembered this many frames, so an input lands the moment the fighter can act. */
export const INPUT_BUFFER_FRAMES = 6;

export const GRAVITY = 0.62;
export const CHIP_SHARE = 0.1;

/**
 * The two fighters and their frame data. BARA is short and wide: heavy fists at short
 * range, big damage, slow feet. KILAT is tall and thin: long kicks that poke from far
 * away, quick feet, smaller damage. `startup/active/recovery` are frames; `reach` is
 * pixels from the fighter's centre; `stun` is [hitstun, blockstun] in frames.
 */
export const FIGHTERS = {
  bara: {
    name: 'BARA',
    title: 'Si Banteng Pasar',
    width: 66,
    height: 118,
    walkSpeed: 3.0,
    jumpSpeed: 11.2,
    colors: {
      skin: '#c98a5e',
      main: '#d8432f',
      dark: '#8f2a1d',
      accent: '#ffb02e',
      pants: '#3a2b4a',
      glove: '#f5d76e',
    },
    moves: {
      light: { label: 'Jab Bara', startup: 6, active: 4, recovery: 10, damage: 6, reach: 70, stun: [12, 8], knockback: 3.2, hitstop: 3 },
      heavy: { label: 'Pukulan Pasar', startup: 16, active: 5, recovery: 22, damage: 14, reach: 80, stun: [20, 12], knockback: 7.5, hitstop: 6 },
      special: { label: 'Seruduk Bahu', startup: 12, active: 14, recovery: 20, damage: 11, reach: 62, stun: [16, 14], knockback: 6.0, hitstop: 5, slide: 260 },
    },
  },
  kilat: {
    name: 'KILAT',
    title: 'Si Kaki Petir',
    width: 48,
    height: 148,
    walkSpeed: 4.3,
    jumpSpeed: 12.6,
    colors: {
      skin: '#a9714b',
      main: '#12a594',
      dark: '#0b6e63',
      accent: '#ffe45e',
      pants: '#173a4d',
      glove: '#e8f6f3',
    },
    moves: {
      light: { label: 'Tendang Lurus', startup: 9, active: 4, recovery: 12, damage: 7, reach: 110, stun: [12, 8], knockback: 3.0, hitstop: 3 },
      heavy: { label: 'Putaran Petir', startup: 20, active: 6, recovery: 26, damage: 16, reach: 120, stun: [22, 12], knockback: 7.0, hitstop: 6 },
      special: { label: 'Tendangan Kilat', startup: 8, active: 10, recovery: 12, damage: 8, reach: 96, stun: [13, 10], knockback: 4.2, hitstop: 4, slide: 200 },
    },
  },
};

/** The shared jumping light attack: active while falling, short landing recovery. */
export const AIR_LIGHT = { label: 'Serangan Udara', damage: 5, reach: 78, stun: [10, 7], knockback: 2.6, hitstop: 3, landingRecovery: 4 };

/** AI difficulty knobs: reaction delay in frames, block chance, and how often it presses. */
export const DIFFICULTIES = {
  santai: { label: 'Santai', reaction: 20, blockChance: 0.25, aggression: 0.35 },
  normal: { label: 'Normal', reaction: 16, blockChance: 0.5, aggression: 0.6 },
  ganas: { label: 'Ganas', reaction: 12, blockChance: 0.75, aggression: 0.85 },
};

export const PALETTE = {
  skyTop: '#1c2340',
  skyMid: '#4a2f52',
  skyLow: '#c85a3a',
  sun: '#ffb347',
  skyline: '#232038',
  roofFar: '#2e2a44',
  roof: '#3d3654',
  roofEdge: '#574d78',
  lamp: '#ffd97a',
  tank: '#2a2742',
  text: '#fff6e8',
  muted: '#cbb9d9',
  panel: 'rgba(24, 18, 38, 0.88)',
  health: '#ffd23e',
  healthGhost: '#ffffff',
  healthBack: '#241d33',
  p1: '#ff6b4a',
  p2: '#2ee6c8',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = '"Arial Black", "Trebuchet MS", system-ui, sans-serif';
