// Ball physics: fixed-substep integration, circle vs segment/circle
// collision with per-surface restitution, active bumper and slingshot kicks,
// flipper capsules whose contact-point velocity launches the ball, and
// sensor detection (lanes, targets, spinner, ramp entrance, drain) reported
// as events for the rules module.
import { BALL, GRAVITY } from './config.js';
import { circleSegmentHit, clamp } from './geometry.js';
import { flipperTip, surfaceVelocity } from './flippers.js';

export const EV = {
  BUMPER: 'bumper', SLING: 'sling', LANE: 'lane', TARGET: 'target',
  SPINNER: 'spinner', RAMP: 'ramp', DRAIN: 'drain', WALL: 'wall', LAUNCHED: 'launched',
};

export function createBall(x, y) {
  return { x, y, vx: 0, vy: 0, active: false, onRamp: false, rampD: 0, trail: [] };
}

function collideSegments(ball, segs, events, activeKick) {
  for (const s of segs) {
    const hit = circleSegmentHit(ball.x, ball.y, BALL.radius, s.x1, s.y1, s.x2, s.y2);
    if (!hit) continue;
    ball.x += hit.nx * hit.depth;
    ball.y += hit.ny * hit.depth;
    const dot = ball.vx * hit.nx + ball.vy * hit.ny;
    if (dot < 0) {
      const rest = s.rest;
      ball.vx -= (1 + rest) * dot * hit.nx;
      ball.vy -= (1 + rest) * dot * hit.ny;
      if (s.kind === 'sling') {
        ball.vx += hit.nx * activeKick;
        ball.vy += hit.ny * activeKick - 60;
        events.push({ type: EV.SLING, id: s.id });
      } else if (s.kind === 'target') {
        events.push({ type: EV.TARGET, id: Number(s.id) });
      } else if (dot < -260) {
        events.push({ type: EV.WALL });
      }
    }
  }
}

function collideCircles(ball, circles, events) {
  for (const c of circles) {
    const dx = ball.x - c.x;
    const dy = ball.y - c.y;
    const rr = BALL.radius + c.r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr || d2 === 0) continue;
    const d = Math.sqrt(d2);
    const nx = dx / d;
    const ny = dy / d;
    ball.x = c.x + nx * rr;
    ball.y = c.y + ny * rr;
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      if (c.kind === 'bumper') {
        // Active pop: reflect, then add a healthy kick along the normal.
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx += nx * 430;
        ball.vy += ny * 430;
        events.push({ type: EV.BUMPER, id: c.id });
      } else {
        ball.vx -= 1.55 * dot * nx;
        ball.vy -= 1.55 * dot * ny;
      }
    }
  }
}

function collideFlipper(ball, f, events) {
  const tip = flipperTip(f);
  const hit = circleSegmentHit(ball.x, ball.y, BALL.radius + f.radius - 4, f.x, f.y, tip.x, tip.y);
  if (!hit) return;
  ball.x += hit.nx * hit.depth;
  ball.y += hit.ny * hit.depth;
  const sv = surfaceVelocity(f, hit.px, hit.py);
  const rvx = ball.vx - sv.vx;
  const rvy = ball.vy - sv.vy;
  const dot = rvx * hit.nx + rvy * hit.ny;
  if (dot < 0) {
    const rest = 0.32;
    ball.vx = sv.vx + rvx - (1 + rest) * dot * hit.nx;
    ball.vy = sv.vy + rvy - (1 + rest) * dot * hit.ny;
    // A snapping flipper adds its bite: strong upward drive near the tip.
    if (f.angularVel !== 0) {
      const along = clamp(((hit.px - f.x) * Math.cos(f.angle) + (hit.py - f.y) * Math.sin(f.angle)) / f.length, 0, 1);
      ball.vx += hit.nx * 120 * along;
      ball.vy += hit.ny * 120 * along;
    }
  }
}

/**
 * Advance the ball one substep. `world` = {table, flippers:[l,r], sensors state}.
 * Returns events through the `events` array (reused by the caller).
 */
export function stepBall(ball, table, flippers, dt, events, sensorState) {
  if (!ball.active) return;
  if (ball.onRamp) {
    ball.rampD += 620 * dt;
    return;
  }
  ball.vy += GRAVITY * dt;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  collideSegments(ball, table.walls, events, 380);
  collideSegments(ball, table.slingSegs, events, 380);
  collideSegments(ball, table.targetSegs, events, 380);
  collideCircles(ball, table.posts, events);
  collideCircles(ball, table.bumpers, events);
  for (const f of flippers) collideFlipper(ball, f, events);

  // Sensors: lanes (with per-lane cooldown so one pass scores once).
  for (const lane of table.lanes) {
    const key = `lane${lane.id}`;
    if (sensorState[key] > 0) sensorState[key] -= dt;
    const dx = ball.x - lane.x;
    const dy = ball.y - lane.y;
    if (dx * dx + dy * dy < lane.r * lane.r && (sensorState[key] || 0) <= 0) {
      sensorState[key] = 1.2;
      events.push({ type: EV.LANE, id: lane.id });
    }
  }
  // Spinner at the right orbit entrance.
  if (sensorState.spinCd > 0) sensorState.spinCd -= dt;
  const sdx = ball.x - table.spinner.x;
  const sdy = ball.y - table.spinner.y;
  if (sdx * sdx + sdy * sdy < (table.spinner.r + 14) ** 2 && (sensorState.spinCd || 0) <= 0) {
    sensorState.spinCd = 0.45;
    events.push({ type: EV.SPINNER });
  }
  // Ramp entrance: a ball arriving up the left wall enters the conch ramp.
  if (sensorState.rampCd > 0) sensorState.rampCd -= dt;
  const rdx = ball.x - table.rampEntrance.x;
  const rdy = ball.y - table.rampEntrance.y;
  if (rdx * rdx + rdy * rdy < table.rampEntrance.r ** 2 && ball.vy < -120 && (sensorState.rampCd || 0) <= 0) {
    sensorState.rampCd = 2;
    events.push({ type: EV.RAMP });
  }
  if (ball.y > table.drainY) events.push({ type: EV.DRAIN, x: ball.x });
}
