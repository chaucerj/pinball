// Deterministic ?shot= staging for the four screenshots. Each scene builds
// a fresh seeded world and plays the real physics and rules forward with a
// scripted autopilot, then freezes on a frame the renderer draws as-is —
// the screenshots are honest renders of the game itself.
import { DEFAULT_HIGH, FRAME_STEP, SUBSTEP } from './config.js';
import { createRandom } from './random.js';
import { createBall, stepBall } from './physics.js';
import { createFlipper, initFlipper, stepFlipper } from './flippers.js';
import { createGame, PHASE } from './rules.js';

const NO_AUDIO = null;

/** One 60 Hz frame of the real simulation with the given flipper holds. */
function simFrame(world, left, right) {
  const { table, ball, flippers, game } = world;
  flippers[0].pressed = left;
  flippers[1].pressed = right;
  const steps = Math.round(FRAME_STEP / SUBSTEP);
  for (let i = 0; i < steps; i += 1) {
    for (const f of flippers) stepFlipper(f, SUBSTEP);
    world.events.length = 0;
    stepBall(ball, table, flippers, SUBSTEP, world.events, world.sensorState);
    for (const ev of world.events) game.onEvent(ev, ball, NO_AUDIO);
  }
  if (ball.active && !ball.onRamp) {
    ball.trail.unshift({ x: ball.x, y: ball.y });
    if (ball.trail.length > 5) ball.trail.pop();
  } else ball.trail.length = 0;
  game.update(FRAME_STEP, ball, NO_AUDIO);
}

/** A decent autopilot: flip when the ball drops toward that flipper. */
function autopilot(world) {
  const b = world.ball;
  if (!b.active || b.onRamp) return [false, false];
  const near = b.vy > 60 && b.y > 596 && b.y < 730;
  return [near && b.x < 300, near && b.x >= 300];
}

function playFrames(world, frames, pilot) {
  for (let i = 0; i < frames; i += 1) {
    const [l, r] = pilot ? autopilot(world) : [false, false];
    simFrame(world, l, r);
  }
}

function launchAndPlay(world, power, frames, pilot) {
  world.game.startGame(world.ball);
  world.game.launch(world.ball, power);
  playFrames(world, frames, pilot);
}

function view(world) {
  const s = world.game.state;
  return {
    state: { ...s, highScore: Math.max(DEFAULT_HIGH, s.score), paused: false },
    table: world.table,
    ball: world.ball,
    flippers: world.flippers,
    input: { muted: false },
  };
}

function stageCover(world) {
  // Attract mode: lamps chase, the ball waits in the shooter lane.
  world.ball.active = true;
  world.ball.x = world.table.ballStart.x;
  world.ball.y = world.table.ballStart.y;
  playFrames(world, 90, false);
  world.game.say('PRESS ENTER TO DIVE IN', 99);
  return view(world);
}

/** A scratch world on the same table, for the action scene's first pass. */
function makeScratch(table) {
  const ball = createBall(table.ballStart.x, table.ballStart.y);
  ball.active = true;
  return {
    table,
    ball,
    flippers: [
      initFlipper(createFlipper(table.flippers.left.x, table.flippers.left.y, -1)),
      initFlipper(createFlipper(table.flippers.right.x, table.flippers.right.y, 1)),
    ],
    game: createGame(table, createRandom(7)),
    sensorState: {},
    events: [],
  };
}

function stageAction(world) {
  // Two passes over the same deterministic game: the first finds the frame
  // where the ball passes closest to the heart of the jellyfish cluster,
  // the second replays the real world to exactly that frame and freezes.
  const CENTRE = { x: 302, y: 292 };
  const scratch = makeScratch(world.table);
  scratch.game.startGame(scratch.ball);
  scratch.game.launch(scratch.ball, 0.92);
  let bestFrame = 60 * 6;
  let bestDist = Infinity;
  const FRAMES = 60 * 24;
  for (let i = 0; i < FRAMES; i += 1) {
    if (scratch.game.state.phase === PHASE.SERVE) scratch.game.launch(scratch.ball, 0.9);
    const [l, r] = autopilot(scratch);
    simFrame(scratch, l, r);
    const b = scratch.ball;
    if (i > 200 && b.active && !b.onRamp && scratch.game.state.score >= 300) {
      const d = Math.hypot(b.x - CENTRE.x, b.y - CENTRE.y);
      if (d < bestDist) {
        bestDist = d;
        bestFrame = i;
      }
    }
    if (scratch.game.state.phase === PHASE.OVER) break;
  }
  world.game.startGame(world.ball);
  world.game.launch(world.ball, 0.92);
  for (let i = 0; i <= bestFrame; i += 1) {
    if (world.game.state.phase === PHASE.SERVE) world.game.launch(world.ball, 0.9);
    const [l, r] = autopilot(world);
    simFrame(world, l, r);
  }
  world.game.state.flash.bumper[1] = 1;
  world.game.say('JELLYFISH JAM!', 99);
  return view(world);
}

function stageRamp(world) {
  // Earn a real score first (autopilot play, re-serving after drains), then
  // send the ball up the left wall through the real ramp entrance and
  // freeze it mid-spiral on the conch shell.
  world.game.startGame(world.ball);
  world.game.launch(world.ball, 0.92);
  for (let i = 0; i < 60 * 25; i += 1) {
    const s = world.game.state;
    if (s.phase === PHASE.SERVE) world.game.launch(world.ball, 0.92);
    if (s.phase === PHASE.OVER) world.game.startGame(world.ball);
    const [l, r] = autopilot(world);
    simFrame(world, l, r);
    if (world.game.state.score >= 2500 && world.game.state.phase === PHASE.PLAY && !world.ball.onRamp) break;
  }
  const b = world.ball;
  if (world.game.state.phase !== PHASE.PLAY) {
    world.game.startGame(world.ball);
    world.game.launch(world.ball, 0.92);
    playFrames(world, 30, true);
  }
  b.active = true;
  b.onRamp = false;
  b.x = world.table.rampEntrance.x;
  b.y = world.table.rampEntrance.y + 26;
  b.vx = -10;
  b.vy = -430;
  world.sensorState.rampCd = 0;
  for (let i = 0; i < 60 * 3; i += 1) {
    simFrame(world, false, false);
    if (b.onRamp && b.rampD > 470) break;
  }
  world.game.say('RAMP BONUS 1,500!', 99);
  return view(world);
}

function stageEnd(world) {
  // Play badly on purpose: full-power launches, no flipper work, so all
  // three balls drain and the game ends with a real played score.
  world.game.startGame(world.ball);
  for (let guard = 0; guard < 60 * 180; guard += 1) {
    const s = world.game.state;
    if (s.phase === PHASE.OVER) break;
    if (s.phase === PHASE.SERVE) world.game.launch(world.ball, 0.95);
    simFrame(world, false, false);
  }
  world.game.say('GAME OVER', 99);
  return view(world);
}

/** Stage the named scene in `world` and return the renderer's view of it. */
export function stageShot(name, world) {
  switch (name) {
    case 'action': return stageAction(world);
    case 'ramp': return stageRamp(world);
    case 'end': return stageEnd(world);
    default: return stageCover(world);
  }
}
