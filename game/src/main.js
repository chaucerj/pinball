// Boot and the game loop for Coral Reef Pinball. Physics runs in fixed
// 240 Hz substeps inside each 60 Hz frame, so flippers snap and the ball
// keeps its weight at any display rate. With ?shot=<scene>&seed=N the page
// stages one deterministic frame instead of running the loop, draws it
// synchronously and renames the document title to 'shot-ready'.
import { BEST_KEY, DEFAULT_HIGH, FRAME_STEP, PLUNGER, SUBSTEP } from './config.js';
import { createRandom } from './random.js';
import { buildTable } from './table.js';
import { createBall, stepBall } from './physics.js';
import { createFlipper, initFlipper, stepFlipper } from './flippers.js';
import { createGame, PHASE } from './rules.js';
import { createAudio } from './audio.js';
import { ACT, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261208;

const canvas = document.getElementById('game');
const status = document.getElementById('status');

function readHigh() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '', 10) || DEFAULT_HIGH;
  } catch {
    return DEFAULT_HIGH;
  }
}

function saveHigh(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private windows: the high score then lasts for this visit only.
  }
}

/** One whole game world: table, ball, flippers, rules — everything a frame needs. */
export function createWorld(seedValue) {
  const rng = createRandom(seedValue);
  const table = buildTable();
  const ball = createBall(table.ballStart.x, table.ballStart.y);
  ball.active = true;
  const flippers = [
    initFlipper(createFlipper(table.flippers.left.x, table.flippers.left.y, -1)),
    initFlipper(createFlipper(table.flippers.right.x, table.flippers.right.y, 1)),
  ];
  const game = createGame(table, rng);
  return { rng, table, ball, flippers, game, sensorState: {}, events: [] };
}

/** Advance the world one 60 Hz frame of game time, draining physics events into the rules. */
export function advance(world, inputState, audio, dt) {
  const { table, ball, flippers, game } = world;
  const s = game.state;
  flippers[0].pressed = !!inputState.left;
  flippers[1].pressed = !!inputState.right;
  const steps = Math.max(1, Math.round(dt / SUBSTEP));
  const sub = dt / steps;
  for (let i = 0; i < steps; i += 1) {
    for (const f of flippers) stepFlipper(f, sub);
    world.events.length = 0;
    stepBall(ball, table, flippers, sub, world.events, world.sensorState);
    for (const ev of world.events) game.onEvent(ev, ball, audio);
  }
  // Plunger: hold to charge, release to launch while the ball is served.
  if (s.phase === PHASE.SERVE) {
    if (inputState.plunger) {
      s.charging = true;
      s.plungerCharge = Math.min(1, s.plungerCharge + dt / PLUNGER.chargeSeconds);
    } else if (s.charging) {
      s.charging = false;
      game.launch(ball, s.plungerCharge);
      s.plungerCharge = 0;
      if (audio) audio.launch();
    }
    ball.x = table.ballStart.x;
    ball.y = table.ballStart.y - s.plungerCharge * 0;
    ball.vx = 0;
    ball.vy = 0;
  }
  // Ball trail for the renderer.
  if (ball.active && !ball.onRamp) {
    ball.trail.unshift({ x: ball.x, y: ball.y });
    if (ball.trail.length > 5) ball.trail.pop();
  } else if (ball.onRamp) {
    ball.trail.length = 0;
  }
  game.update(dt, ball, audio);
}

function runShot(name) {
  const world = createWorld(seed);
  const renderer = createRenderer(canvas);
  const view = stageShot(name, world);
  view.highScore = readHigh();
  renderer.draw(view);
  document.title = 'shot-ready';
}

function runGame() {
  const world = createWorld(seed);
  const renderer = createRenderer(canvas);
  const input = createInput(canvas);
  const audio = createAudio();
  let high = readHigh();
  let paused = false;
  let accumulator = 0;
  let last = performance.now();
  let wasOver = false;

  function announce(msg) {
    status.textContent = msg;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, 0.25);
    last = now;
    const actions = input.takeActions();
    if (actions) audio.unlock();
    if (actions & ACT.MUTE) audio.toggleMute();
    if (actions & ACT.PAUSE && (world.game.state.phase === PHASE.PLAY || world.game.state.phase === PHASE.SERVE)) paused = !paused;
    if (actions & ACT.START) {
      const phase = world.game.state.phase;
      if (phase === PHASE.ATTRACT || phase === PHASE.OVER) {
        world.game.startGame(world.ball);
        paused = false;
        announce('Game started. Hold Down to charge the plunger, release to launch.');
      }
    }
    // Audible flipper clicks follow the keys, not the physics.
    if (input.state.left || input.state.right) {
      if (!frame.flipperHeld) audio.flipper();
      frame.flipperHeld = true;
    } else frame.flipperHeld = false;

    while (accumulator >= FRAME_STEP) {
      accumulator -= FRAME_STEP;
      if (!paused) advance(world, input.state, audio, FRAME_STEP);
    }
    const s = world.game.state;
    if (s.phase === PHASE.OVER && !wasOver) {
      wasOver = true;
      if (s.score > high) {
        high = s.score;
        saveHigh(high);
      }
      announce(`Game over. Final score ${s.score}. High score ${high}.`);
    }
    if (s.phase !== PHASE.OVER) wasOver = false;
    renderer.draw({
      state: { ...s, highScore: high, paused },
      table: world.table,
      ball: world.ball,
      flippers: world.flippers,
      input: { muted: audio.muted },
    });
  }
  announce('Coral Reef Pinball. Press Enter to start.');
  requestAnimationFrame(frame);
}

if (shotName) runShot(shotName);
else runGame();
