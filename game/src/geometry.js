// Vector helpers and the two collision tests the physics needs:
// circle vs segment (walls, targets, flippers) and circle vs circle (bumpers, posts).

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist2(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

/** Closest point on segment (x1,y1)-(x2,y2) to point (px,py), written into out {x,y,t}. */
export function closestOnSegment(px, py, x1, y1, x2, y2, out) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = clamp(t, 0, 1);
  out.x = x1 + dx * t;
  out.y = y1 + dy * t;
  out.t = t;
  return out;
}

/**
 * If circle (cx,cy,r) overlaps the segment, return penetration info
 * {nx, ny, depth, px, py} with the normal pointing from segment to circle centre.
 */
export function circleSegmentHit(cx, cy, r, x1, y1, x2, y2) {
  const p = closestOnSegment(cx, cy, x1, y1, x2, y2, { x: 0, y: 0, t: 0 });
  const dx = cx - p.x;
  const dy = cy - p.y;
  const d2 = dx * dx + dy * dy;
  if (d2 > r * r) return null;
  const d = Math.sqrt(d2);
  if (d < 0.0001) {
    // Centre sits on the segment: push out along the segment's left normal.
    const sx = x2 - x1;
    const sy = y2 - y1;
    const sl = Math.hypot(sx, sy) || 1;
    return { nx: -sy / sl, ny: sx / sl, depth: r, px: p.x, py: p.y };
  }
  return { nx: dx / d, ny: dy / d, depth: r - d, px: p.x, py: p.y };
}

/** Reflect velocity (vx,vy) off a surface with the given unit normal and restitution. */
export function reflect(vx, vy, nx, ny, restitution) {
  const dot = vx * nx + vy * ny;
  if (dot >= 0) return { vx, vy, approaching: false };
  const k = (1 + restitution) * dot;
  return { vx: vx - k * nx, vy: vy - k * ny, approaching: true };
}
