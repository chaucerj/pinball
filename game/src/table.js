// The static layout of the Coral Reef table, in table-local coordinates
// (0..560 wide, 0..800 tall). Everything the physics collides with and the
// renderer draws comes from here, so the two can never disagree.
import { BALL } from './config.js';

function seg(x1, y1, x2, y2, kind, rest, id) {
  return { x1, y1, x2, y2, kind, rest, id: id || '' };
}

/** Polyline arc approximating the top orbit: centre (280,292), radius 272. */
function topArc() {
  const out = [];
  const cx = 280;
  const cy = 292;
  const r = 272;
  const steps = 18;
  for (let i = 0; i < steps; i += 1) {
    const a1 = Math.PI + (Math.PI * i) / steps;
    const a2 = Math.PI + (Math.PI * (i + 1)) / steps;
    out.push(seg(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, cx + Math.cos(a2) * r, cy + Math.sin(a2) * r, 'wall', 0.35));
  }
  return out;
}

/** The conch-shell spiral the ball rides on the ramp: a shrinking spiral over the left side. */
function buildRampPath() {
  const pts = [];
  pts.push({ x: 44, y: 268 });
  pts.push({ x: 40, y: 210 });
  const cx = 150;
  const cy = 205;
  const turns = 1.6;
  const steps = 42;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const a = -Math.PI / 2 + t * turns * Math.PI * 2;
    const r = 118 - t * 74;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.82 });
  }
  pts.push({ x: 128, y: 330 });
  pts.push({ x: 138, y: 470 });
  pts.push({ x: 140, y: 648 });
  // Precompute cumulative lengths so the ride can run at constant speed.
  let total = 0;
  for (let i = 1; i < pts.length; i += 1) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    pts[i].d = total;
  }
  pts[0].d = 0;
  return { pts, total };
}

/** Point at distance d along the ramp path. */
export function rampPoint(path, d) {
  const pts = path.pts;
  if (d <= 0) return pts[0];
  for (let i = 1; i < pts.length; i += 1) {
    if (pts[i].d >= d) {
      const span = pts[i].d - pts[i - 1].d || 1;
      const t = (d - pts[i - 1].d) / span;
      return {
        x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t,
        y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t,
      };
    }
  }
  return pts[pts.length - 1];
}

export function buildTable() {
  const walls = [
    ...topArc(),
    seg(8, 292, 8, 596, 'wall', 0.35), // left wall
    seg(552, 292, 552, 742, 'wall', 0.35), // right wall (shooter lane outer)
    seg(516, 348, 516, 700, 'wall', 0.35), // shooter lane divider
    seg(8, 596, 120, 672, 'wall', 0.35), // left funnel (ends early: the outlane gap below it drains)
    seg(516, 596, 440, 672, 'wall', 0.35), // right funnel (same outlane gap)
    seg(168, 694, 196, 706, 'wall', 0.3), // left flipper approach (inlane landing)
    seg(392, 694, 364, 706, 'wall', 0.3), // right flipper approach
    seg(516, 742, 552, 742, 'wall', 0.2), // plunger floor of the shooter lane
  ];
  // Lane guides under the top lanes and beside the inlanes.
  const guides = [
    seg(140, 596, 140, 650, 'wall', 0.4),
    seg(420, 596, 420, 650, 'wall', 0.4),
    seg(212, 128, 206, 196, 'wall', 0.4),
    seg(348, 128, 354, 196, 'wall', 0.4),
  ];
  const posts = [
    { x: 140, y: 596, r: 9, kind: 'post' },
    { x: 420, y: 596, r: 9, kind: 'post' },
    { x: 168, y: 694, r: 8, kind: 'post' },
    { x: 392, y: 694, r: 8, kind: 'post' },
    { x: 44, y: 268, r: 10, kind: 'post' }, // ramp entrance post
    { x: 498, y: 268, r: 10, kind: 'post' }, // spinner post
  ];
  const bumpers = [
    { id: 0, x: 196, y: 330, r: 33, kind: 'bumper' },
    { id: 1, x: 302, y: 258, r: 33, kind: 'bumper' },
    { id: 2, x: 408, y: 338, r: 33, kind: 'bumper' },
  ];
  // Slingshots: triangles just above the flippers; the long face is live.
  const slings = [
    { id: 'L', pts: [{ x: 168, y: 588 }, { x: 222, y: 540 }, { x: 222, y: 606 }], face: [0, 1] },
    { id: 'R', pts: [{ x: 392, y: 588 }, { x: 338, y: 540 }, { x: 338, y: 606 }], face: [0, 1] },
  ];
  const slingSegs = [];
  for (const s of slings) {
    for (let i = 0; i < 3; i += 1) {
      const a = s.pts[i];
      const b = s.pts[(i + 1) % 3];
      const live = (i === s.face[0] && (i + 1) % 3 === s.face[1]) || (i === 0 && s.face[1] === 1 && i !== 2);
      slingSegs.push(seg(a.x, a.y, b.x, b.y, live && i === 0 ? 'sling' : 'wall', 0.45, s.id));
    }
  }
  // S-E-A rollover lanes under the top arc.
  const lanes = [
    { id: 0, letter: 'S', x: 168, y: 176, r: 20 },
    { id: 1, letter: 'E', x: 280, y: 158, r: 20 },
    { id: 2, letter: 'A', x: 392, y: 176, r: 20 },
  ];
  // C-O-R-A-L seashell standup targets: three on the left wall, two on the lane divider.
  const targets = [
    { id: 0, letter: 'C', x1: 14, y1: 386, x2: 42, y2: 386, cx: 28, cy: 386 },
    { id: 1, letter: 'O', x1: 14, y1: 452, x2: 42, y2: 452, cx: 28, cy: 452 },
    { id: 2, letter: 'R', x1: 14, y1: 518, x2: 42, y2: 518, cx: 28, cy: 518 },
    { id: 3, letter: 'A', x1: 488, y1: 430, x2: 510, y2: 430, cx: 499, cy: 430 },
    { id: 4, letter: 'L', x1: 488, y1: 500, x2: 510, y2: 500, cx: 499, cy: 500 },
  ];
  const targetSegs = targets.map((t) => seg(t.x1, t.y1, t.x2, t.y2, 'target', 0.5, String(t.id)));
  const spinner = { x: 492, y: 300, r: 16 };
  const rampEntrance = { x: 46, y: 300, r: 30 };
  const ramp = buildRampPath();
  return {
    walls: [...walls, ...guides],
    posts,
    bumpers,
    slings,
    slingSegs,
    lanes,
    targets,
    targetSegs,
    spinner,
    rampEntrance,
    ramp,
    flippers: { left: { x: 202, y: 712 }, right: { x: 358, y: 712 } },
    plunger: { x: 534, y: 726, laneTop: 348 },
    drainY: 792,
    ballStart: { x: 534, y: 726 },
    ballRadius: BALL.radius,
  };
}
