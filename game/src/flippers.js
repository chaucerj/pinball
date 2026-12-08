// The two flippers: pivot capsules that snap up in ~55 ms when pressed.
// Collision uses the contact point's surface velocity, so a rising flipper
// launches the ball while a resting flipper simply lets it roll off.
import { FLIPPER } from './config.js';
import { clamp } from './geometry.js';

const DEG = Math.PI / 180;

/**
 * A flipper pivots at (x, y). side -1 = left (points right, sweeps up),
 * side +1 = right (points left). Angle is measured so 0 = horizontal.
 */
export function createFlipper(x, y, side) {
  return {
    x, y, side,
    length: FLIPPER.length,
    radius: FLIPPER.radius,
    rest: FLIPPER.restDeg * DEG * 1, // left flipper rests angled down-right
    up: -FLIPPER.upDeg * DEG * -1,
    angle: 0,
    angularVel: 0,
    pressed: false,
  };
}

/** Reset both angle conventions: left rest +32deg (tip low), up -28deg (tip high). */
export function initFlipper(f) {
  f.rest = f.side < 0 ? FLIPPER.restDeg * DEG : Math.PI - FLIPPER.restDeg * DEG;
  f.up = f.side < 0 ? FLIPPER.upDeg * DEG : Math.PI - FLIPPER.upDeg * DEG;
  f.angle = f.rest;
  f.angularVel = 0;
  return f;
}

/** The flipper's tip (far end of the capsule centre line). */
export function flipperTip(f) {
  return { x: f.x + Math.cos(f.angle) * f.length, y: f.y + Math.sin(f.angle) * f.length };
}

/** Advance the flipper toward its pressed/released target angle. */
export function stepFlipper(f, dt) {
  const target = f.pressed ? f.up : f.rest;
  const span = f.pressed ? FLIPPER.snapSeconds : FLIPPER.fallSeconds;
  const rate = (f.rest - f.up) / span; // signed magnitude handled below
  const dir = Math.sign(target - f.angle);
  const speed = Math.abs(rate);
  const prev = f.angle;
  let next = f.angle + dir * speed * dt;
  if ((dir > 0 && next > target) || (dir < 0 && next < target)) next = target;
  f.angle = next;
  f.angularVel = dt > 0 ? (next - prev) / dt : 0;
  return f;
}

/** Surface velocity at a point on the flipper: omega x r from the pivot. */
export function surfaceVelocity(f, px, py) {
  const rx = px - f.x;
  const ry = py - f.y;
  return { vx: -f.angularVel * ry, vy: f.angularVel * rx };
}

/** How far the flipper has travelled from rest toward up, 0..1 (for render squash). */
export function flipperLift(f) {
  const total = f.rest - f.up;
  if (total === 0) return 0;
  return clamp((f.rest - f.angle) / total, 0, 1);
}
