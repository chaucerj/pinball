// Coral Reef Pinball — every dimension, colour and tuning number in one place.
// The canvas is a fixed 1280x800 stage: a left backglass panel, the portrait
// table in the middle (560x800, drawn 1:1) and a right LED score panel.

export const STAGE = { width: 1280, height: 800 };
export const TABLE = { x: 340, y: 0, width: 560, height: 800 };

export const BALL = { radius: 11, maxSpeed: 1600 };
export const GRAVITY = 1450; // px/s^2 in table space: the ball has weight
export const SUBSTEP = 1 / 240; // fixed physics substep (240 Hz)
export const FRAME_STEP = 1 / 60;

export const FLIPPER = {
  length: 62,
  radius: 13,
  restDeg: 32, // resting angle below horizontal, mirrored per side
  upDeg: -28, // snapped-up angle
  snapSeconds: 0.055, // rest -> up in about 55 ms
  fallSeconds: 0.16,
};

export const PLUNGER = { minPower: 620, maxPower: 1560, chargeSeconds: 0.9 };

export const SCORE = {
  bumper: 100,
  sling: 50,
  lane: 300,
  skillShot: 5000,
  target: 250,
  spinner: 100,
  ramp: 1500,
  rampJackpot: 10000,
  rampsForJackpot: 3,
  bonusPerShell: 100,
  bonusPerRollover: 250,
  frenzySeconds: 30,
};

export const BALLS_PER_GAME = 3;
export const MAX_MULTIPLIER = 5;
export const DEFAULT_HIGH = 50000;
export const BEST_KEY = 'coral-reef-pinball.best';

export const PALETTE = {
  roomDeep: '#04182b',
  roomGlow: '#0a3552',
  panel: '#07273d',
  panelEdge: '#0e4a66',
  sand: '#c9a86a',
  sandDark: '#a8854e',
  waterTop: '#0d5a74',
  waterDeep: '#06283f',
  coralPink: '#ff6f91',
  coralOrange: '#ff9f5a',
  coralPurple: '#b388ff',
  teal: '#2ee6c8',
  pearl: '#f6f1e7',
  led: '#ffb347',
  ledRed: '#ff5d5d',
  text: '#eaf7ff',
  muted: '#7fb3c8',
  wall: '#0f6f8f',
  wallEdge: '#35c4e8',
  rubber: '#ffd166',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const LED_FONT = '"Courier New", ui-monospace, monospace';
