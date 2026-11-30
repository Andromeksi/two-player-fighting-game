// config.js — constants, palette, fighter definitions and controls for Ember Clash.
// One clear job: every number the rest of the game shares lives here.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 618;
export const STAGE_LEFT = 70;
export const STAGE_RIGHT = 1210;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const GRAVITY = 0.9;
export const WALK_SPEED = 4.2;
export const JUMP_SPEED = -15.5;
export const FIGHTER_W = 92;
export const FIGHTER_H = 205;

export const PALETTE = {
  skyTop: '#171233',
  skyMid: '#2a1a4e',
  skyLow: '#4a2358',
  sun: '#ff9a3d',
  sunCore: '#ffd27f',
  floorTop: '#3a2b5c',
  floorLine: '#ff7a1a',
  floorDark: '#241a3d',
  hudBg: '#10101e',
  hudFrame: '#f5e9d0',
  text: '#f5e9d0',
  textDim: '#b9a8d9',
  p1: '#ff7a1a',
  p1Dark: '#b93a00',
  p1Light: '#ffb347',
  p2: '#17c2c2',
  p2Dark: '#076a8a',
  p2Light: '#7ff0e0',
  spark: '#ffe066',
  damage: '#ffffff',
  ko: '#ff2e4d',
};

// Moves: startup / active / recovery in frames (60fps), reach in px, damage,
// knockback in px/frame, hit-stop in frames, meter gained on hit.
export const MOVES = {
  punch: { startup: 4, active: 4, recovery: 8, reach: 96, damage: 5, knock: 3, hitStop: 4, meter: 8 },
  kick: { startup: 8, active: 5, recovery: 14, reach: 132, damage: 9, knock: 5, hitStop: 6, meter: 10 },
  special: { startup: 12, active: 6, recovery: 20, reach: 112, damage: 14, knock: 9, hitStop: 9, meter: 0, cost: 50, launch: -11 },
};

// Per-fighter flavour: same move set, different reach/power — the match-up.
export const FIGHTERS = {
  koba: {
    name: 'KOBA',
    title: 'Ember Brawler',
    color: PALETTE.p1,
    dark: PALETTE.p1Dark,
    light: PALETTE.p1Light,
    bulk: 1.18, // silhouette width multiplier
    walk: 4.0,
    moves: {
      punch: { ...MOVES.punch },
      kick: { ...MOVES.kick, damage: 10, reach: 124 },
      special: { ...MOVES.special, name: 'Ember Uppercut' },
    },
  },
  sira: {
    name: 'SIRA',
    title: 'Storm Striker',
    color: PALETTE.p2,
    dark: PALETTE.p2Dark,
    light: PALETTE.p2Light,
    bulk: 0.92,
    walk: 4.6,
    moves: {
      punch: { ...MOVES.punch, reach: 104 },
      kick: { ...MOVES.kick, damage: 8, reach: 146 },
      special: { ...MOVES.special, name: 'Storm Lunge' },
    },
  },
};

export const CONTROLS = {
  p1: {
    label: 'PLAYER 1',
    left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
    punch: 'KeyF', kick: 'KeyG', special: 'KeyH',
    hint: 'A/D move · W jump · S block · F punch · G kick · H special',
  },
  p2: {
    label: 'PLAYER 2',
    left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
    punch: 'KeyK', kick: 'KeyL', special: 'KeyP',
    hint: '←/→ move · ↑ jump · ↓ block · K punch · L kick · P special',
  },
};
