// Rendering: one 1280x800 canvas holding the deep-sea room, the left
// backglass, the portrait table and the right LED panel. Everything is
// drawn with canvas paths — no images, no fonts to load.
import { LED_FONT, FONT, PALETTE as C, STAGE, TABLE } from './config.js';
import { flipperTip } from './flippers.js';

const DECOR = (() => {
  // Deterministic reef decoration: bubbles, seaweed, coral tufts, fish.
  let seed = 1234567;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const bubbles = [];
  for (let i = 0; i < 46; i += 1) bubbles.push({ x: 16 + rnd() * 528, y: rnd() * 780, r: 2 + rnd() * 5, s: 8 + rnd() * 20 });
  const weeds = [];
  for (let i = 0; i < 12; i += 1) weeds.push({ x: 18 + rnd() * 520, h: 40 + rnd() * 70, lean: rnd() * 16 - 8 });
  const corals = [];
  for (let i = 0; i < 10; i += 1) corals.push({ x: 20 + rnd() * 500, y: 700 + rnd() * 60, s: 10 + rnd() * 16, hue: i % 3 });
  const fish = [];
  for (let i = 0; i < 6; i += 1) fish.push({ x: 40 + rnd() * 460, y: 90 + rnd() * 560, s: 8 + rnd() * 8, dir: i % 2 ? 1 : -1 });
  return { bubbles, weeds, corals, fish };
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, font, bold) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${font || FONT}`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawRoom(state) {
    const g = ctx.createLinearGradient(0, 0, 0, STAGE.height);
    g.addColorStop(0, C.roomGlow);
    g.addColorStop(1, C.roomDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, STAGE.width, STAGE.height);
    // Light rays from the surface.
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = '#bfefff';
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      const x = 120 + i * 300;
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 60, 0);
      ctx.lineTo(x + 150, 800);
      ctx.lineTo(x + 40, 800);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBackglass(state) {
    ctx.fillStyle = C.panel;
    roundRect(ctx, 14, 14, 312, 772, 18);
    ctx.fill();
    ctx.strokeStyle = C.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, 'CORAL REEF', 170, 62, 40, C.coralPink, 'center', FONT, true);
    text(ctx, 'P I N B A L L', 170, 102, 24, C.teal, 'center', FONT, true);
    // A big jellyfish medallion.
    const pulse = 1 + Math.sin(state.time * 2) * 0.04;
    ctx.save();
    ctx.translate(170, 190);
    ctx.scale(pulse, pulse);
    const jg = ctx.createRadialGradient(0, -10, 4, 0, 0, 62);
    jg.addColorStop(0, '#ffd7ef');
    jg.addColorStop(0.6, '#ff8fc7');
    jg.addColorStop(1, 'rgba(255,110,180,0.25)');
    ctx.fillStyle = jg;
    ctx.beginPath();
    ctx.arc(0, 0, 58, Math.PI, 0);
    ctx.quadraticCurveTo(58, 26, 34, 30);
    ctx.quadraticCurveTo(16, 40, 0, 30);
    ctx.quadraticCurveTo(-16, 40, -34, 30);
    ctx.quadraticCurveTo(-58, 26, -58, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,160,210,0.8)';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 20, 32);
      ctx.bezierCurveTo(i * 20 - 8, 58, i * 20 + 8, 82, i * 20, 108 + Math.sin(state.time * 3 + i) * 5);
      ctx.stroke();
    }
    ctx.restore();
    text(ctx, 'HIGH SCORE', 170, 348, 17, C.muted, 'center');
    text(ctx, state.highScore.toLocaleString('en-US'), 170, 380, 34, C.led, 'center', LED_FONT, true);
    // The reef rules card.
    const rules = [
      'HOW TO SCORE',
      'S-E-A lanes raise the bonus X',
      'C-O-R-A-L shells start',
      'FEEDING FRENZY (all x2)',
      'Conch ramp: 1,500 - 3rd is',
      'the PEARL JACKPOT 10,000',
      'Skill shot lane: 5,000',
      'Left outlane: PEARL SAVE',
      'CORAL twice: EXTRA BALL',
    ];
    let y = 442;
    for (let i = 0; i < rules.length; i += 1) {
      text(ctx, rules[i], 170, y, i === 0 ? 18 : 16.5, i === 0 ? C.teal : C.text, 'center', FONT, i === 0);
      y += 30;
    }
    text(ctx, '3 BALLS - GOOD LUCK, DIVER', 170, 742, 15, C.muted, 'center');
  }

  function drawLedPanel(state, input) {
    ctx.fillStyle = C.panel;
    roundRect(ctx, 954, 14, 312, 772, 18);
    ctx.fill();
    ctx.strokeStyle = C.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, 'SCORE', 1110, 52, 18, C.muted, 'center');
    ctx.fillStyle = '#02141f';
    roundRect(ctx, 974, 68, 272, 58, 8);
    ctx.fill();
    text(ctx, state.score.toLocaleString('en-US'), 1242, 99, 36, C.led, 'right', LED_FONT, true);
    text(ctx, `BALL ${Math.min(state.ballNumber, 3)} OF 3`, 982, 152, 17, C.text, 'left', LED_FONT, true);
    text(ctx, `LEFT ${state.ballsLeft}`, 1238, 152, 17, C.text, 'right', LED_FONT, true);
    // Multiplier lamps.
    text(ctx, 'BONUS MULTIPLIER', 1110, 196, 16, C.muted, 'center');
    for (let i = 0; i < 5; i += 1) {
      const x = 1006 + i * 52;
      const lit = state.multiplier >= i + 1;
      ctx.beginPath();
      ctx.arc(x, 232, 19, 0, Math.PI * 2);
      ctx.fillStyle = lit ? C.led : '#17384a';
      ctx.fill();
      ctx.strokeStyle = C.panelEdge;
      ctx.stroke();
      text(ctx, `x${i + 1}`, x, 233, 16, lit ? '#40260a' : C.muted, 'center', LED_FONT, true);
    }
    // S-E-A and C-O-R-A-L lamp rows.
    text(ctx, 'S E A', 1110, 282, 16, C.muted, 'center');
    'SEA'.split('').forEach((ch, i) => {
      const x = 1052 + i * 58;
      const lit = state.lanesLit[i] || state.phase === 'attract';
      ctx.beginPath();
      ctx.arc(x, 314, 20, 0, Math.PI * 2);
      ctx.fillStyle = lit ? C.teal : '#17384a';
      ctx.fill();
      text(ctx, ch, x, 315, 18, lit ? '#05322a' : C.muted, 'center', FONT, true);
    });
    text(ctx, 'C O R A L', 1110, 356, 16, C.muted, 'center');
    'CORAL'.split('').forEach((ch, i) => {
      const x = 1002 + i * 54;
      const lit = state.targetsLit[i];
      ctx.beginPath();
      ctx.arc(x, 388, 20, 0, Math.PI * 2);
      ctx.fillStyle = lit ? C.coralPink : '#17384a';
      ctx.fill();
      text(ctx, ch, x, 389, 18, lit ? '#3d0a1e' : C.muted, 'center', FONT, true);
    });
    // Pearl save + frenzy lamps.
    ctx.beginPath();
    ctx.arc(1030, 442, 17, 0, Math.PI * 2);
    ctx.fillStyle = state.pearlArmed ? C.pearl : '#17384a';
    ctx.fill();
    text(ctx, 'PEARL SAVE', 1058, 442, 16, state.pearlArmed ? C.pearl : C.muted, 'left', FONT, true);
    ctx.beginPath();
    ctx.arc(1030, 480, 17, 0, Math.PI * 2);
    ctx.fillStyle = state.frenzy > 0 ? C.coralOrange : '#17384a';
    ctx.fill();
    text(ctx, state.frenzy > 0 ? `FRENZY ${Math.ceil(state.frenzy)}s x2` : 'FEEDING FRENZY', 1058, 480, 16, state.frenzy > 0 ? C.coralOrange : C.muted, 'left', FONT, true);
    // Marquee.
    ctx.fillStyle = '#02141f';
    roundRect(ctx, 974, 508, 272, 76, 8);
    ctx.fill();
    const msg = state.message || '';
    ctx.save();
    ctx.beginPath();
    ctx.rect(982, 512, 256, 68);
    ctx.clip();
    text(ctx, msg, 1110, 546, msg.length > 22 ? 15.5 : msg.length > 16 ? 18 : 20, C.ledRed, 'center', LED_FONT, true);
    ctx.restore();
    // Controls card.
    const lines = [
      'CONTROLS',
      'Z / Left  - left flipper',
      '/ / Right - right flipper',
      'S / Down  - hold plunger',
      'Enter - start / restart',
      'P pause    M mute',
      'Mouse: hold a table half',
    ];
    let y = 624;
    for (let i = 0; i < lines.length; i += 1) {
      text(ctx, lines[i], 1110, y, i === 0 ? 17 : 15.5, i === 0 ? C.teal : C.text, 'center', FONT, i === 0);
      y += 25;
    }
    if (input && input.muted) text(ctx, 'SOUND OFF', 1110, 772 - 14, 14, C.ledRed, 'center');
  }

  function drawPlayfield(state, table, ball, flippers) {
    ctx.save();
    ctx.translate(TABLE.x, TABLE.y);
    // Cabinet frame.
    ctx.fillStyle = '#0b3d55';
    roundRect(ctx, -8, 6, 576, 788, 26);
    ctx.fill();
    const wg = ctx.createLinearGradient(0, 0, 0, 800);
    wg.addColorStop(0, C.waterTop);
    wg.addColorStop(0.55, '#084a68');
    wg.addColorStop(1, C.waterDeep);
    ctx.fillStyle = wg;
    roundRect(ctx, 0, 12, 560, 776, 22);
    ctx.fill();
    ctx.save();
    roundRect(ctx, 0, 12, 560, 776, 22);
    ctx.clip();
    // Sand floor.
    ctx.fillStyle = C.sand;
    ctx.beginPath();
    ctx.moveTo(0, 742);
    ctx.quadraticCurveTo(180, 716, 360, 740);
    ctx.quadraticCurveTo(480, 754, 560, 736);
    ctx.lineTo(560, 788);
    ctx.lineTo(0, 788);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = C.sandDark;
    for (const c of DECOR.corals) {
      ctx.beginPath();
      ctx.ellipse(c.x, 758, c.s * 1.6, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Seaweed and coral tufts on the floor.
    for (const w of DECOR.weeds) {
      ctx.strokeStyle = '#1f9d74';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w.x, 756);
      ctx.quadraticCurveTo(w.x + w.lean, 756 - w.h * 0.6, w.x + w.lean * 1.6, 756 - w.h);
      ctx.stroke();
    }
    const coralCols = [C.coralPink, C.coralOrange, C.coralPurple];
    for (const c of DECOR.corals) {
      ctx.strokeStyle = coralCols[c.hue];
      ctx.lineWidth = 5;
      for (let b = -1; b <= 1; b += 1) {
        ctx.beginPath();
        ctx.moveTo(c.x, 756);
        ctx.quadraticCurveTo(c.x + b * c.s * 0.7, 756 - c.s * 0.7, c.x + b * c.s, 756 - c.s * 1.2);
        ctx.stroke();
      }
    }
    // Bubbles drifting up.
    for (const b of DECOR.bubbles) {
      const y = (b.y - state.time * b.s) % 780;
      ctx.beginPath();
      ctx.arc(b.x, y < 20 ? y + 760 : y, b.r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(190,240,255,0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    // Fish silhouettes.
    ctx.fillStyle = 'rgba(20,60,80,0.5)';
    for (const f of DECOR.fish) {
      const fx = f.x + Math.sin(state.time * 0.4 + f.y) * 14;
      ctx.beginPath();
      ctx.ellipse(fx, f.y, f.s * 1.5, f.s * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(fx - f.dir * f.s * 1.4, f.y);
      ctx.lineTo(fx - f.dir * f.s * 2.2, f.y - f.s * 0.6);
      ctx.lineTo(fx - f.dir * f.s * 2.2, f.y + f.s * 0.6);
      ctx.closePath();
      ctx.fill();
    }
    drawRamp(table, state);
    drawWalls(table);
    drawLanes(state, table);
    drawTargets(state, table);
    drawSlings(state, table);
    drawBumpers(state, table);
    drawSpinner(state, table);
    text(ctx, 'PEARL', 66, 700, 13, state.pearlArmed ? C.pearl : C.muted, 'center', FONT, true);
    text(ctx, 'SAVE', 66, 718, 13, state.pearlArmed ? C.pearl : C.muted, 'center', FONT, true);
    text(ctx, 'DRAIN', 494, 706, 12, C.muted, 'center', FONT, true);
    drawPlunger(state, table);
    for (const f of flippers) drawFlipper(f);
    if (ball.active) drawBall(ball);
    ctx.restore();
    ctx.restore();
  }

  function drawWalls(table) {
    ctx.lineCap = 'round';
    for (const s of table.walls) {
      ctx.strokeStyle = C.wall;
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      ctx.strokeStyle = C.wallEdge;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    for (const p of table.posts) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = C.rubber;
      ctx.fill();
      ctx.strokeStyle = '#8a6a1f';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawLanes(state, table) {
    table.lanes.forEach((lane, i) => {
      const lit = state.lanesLit[i];
      const skill = state.skillLive && state.skillLane === i && Math.sin(state.time * 9) > -0.2;
      ctx.save();
      if (lit || skill) {
        ctx.shadowColor = skill ? '#ffe97a' : C.teal;
        ctx.shadowBlur = 22;
      }
      ctx.beginPath();
      ctx.arc(lane.x, lane.y, lane.r + 5, 0, Math.PI * 2);
      ctx.fillStyle = skill ? '#fff3b0' : lit ? C.teal : 'rgba(10,50,70,0.75)';
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = C.wallEdge;
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, lane.letter, lane.x, lane.y + 1, 22, skill || lit ? '#05322a' : C.text, 'center', FONT, true);
    });
    text(ctx, `BONUS x${state.multiplier}`, 280, 108, 20, C.led, 'center', LED_FONT, true);
  }

  function drawTargets(state, table) {
    table.targets.forEach((t, i) => {
      const lit = state.targetsLit[i];
      const cx = t.cx + (t.x1 < 100 ? 6 : -6);
      // Shell: a fan of arcs.
      ctx.save();
      ctx.translate(cx, t.cy);
      if (lit) {
        ctx.shadowColor = C.coralPink;
        ctx.shadowBlur = 20;
      }
      ctx.fillStyle = lit ? C.coralPink : '#e8dcc3';
      ctx.strokeStyle = lit ? '#ffd7e6' : '#9a8a68';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let k = -2; k <= 2; k += 1) {
        ctx.beginPath();
        ctx.moveTo(0, 12);
        ctx.lineTo(k * 6, -12);
        ctx.stroke();
      }
      ctx.restore();
      text(ctx, t.letter, cx, t.cy + 30, 15, lit ? C.coralPink : C.muted, 'center', FONT, true);
    });
  }

  function drawSlings(state, table) {
    for (const s of table.slings) {
      ctx.beginPath();
      ctx.moveTo(s.pts[0].x, s.pts[0].y);
      ctx.lineTo(s.pts[1].x, s.pts[1].y);
      ctx.lineTo(s.pts[2].x, s.pts[2].y);
      ctx.closePath();
      ctx.fillStyle = state.flash.sling > 0 ? '#ffe08a' : '#d9b45b';
      ctx.fill();
      ctx.strokeStyle = '#7a5c14';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  function drawBumpers(state, table) {
    table.bumpers.forEach((b, i) => {
      const flash = state.flash.bumper[i];
      const pulse = 1 + flash * 0.16 + Math.sin(state.time * 2.4 + i * 2) * 0.02;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(pulse, pulse);
      const cols = [['#ffd7ef', '#ff6fb4'], ['#ffe3c2', '#ff9f5a'], ['#d9ccff', '#9a6bff']][i];
      const g = ctx.createRadialGradient(-8, -12, 4, 0, 0, b.r + 8);
      g.addColorStop(0, flash > 0.25 ? '#ffffff' : cols[0]);
      g.addColorStop(0.65, cols[1]);
      g.addColorStop(1, 'rgba(30,20,60,0.15)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, Math.PI, 0);
      ctx.quadraticCurveTo(b.r, 14, b.r * 0.6, 16);
      ctx.quadraticCurveTo(b.r * 0.3, 24, 0, 16);
      ctx.quadraticCurveTo(-b.r * 0.3, 24, -b.r * 0.6, 16);
      ctx.quadraticCurveTo(-b.r, 14, -b.r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      for (let t = -2; t <= 2; t += 1) {
        ctx.beginPath();
        ctx.moveTo(t * 11, 17);
        ctx.bezierCurveTo(t * 11 - 5, 30, t * 11 + 5, 38, t * 11 + Math.sin(state.time * 4 + t + i) * 3, 50);
        ctx.stroke();
      }
      ctx.restore();
      text(ctx, '100', b.x, b.y - 6, 15, '#30122b', 'center', LED_FONT, true);
    });
  }

  function drawSpinner(state, table) {
    const sp = table.spinner;
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(state.spinAngle + state.time * (state.flash.spinner > 0 ? 9 : 0.6));
    ctx.fillStyle = C.pearl;
    ctx.fillRect(-3, -17, 6, 34);
    ctx.fillRect(-17, -3, 34, 6);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = C.coralOrange;
    ctx.fill();
    text(ctx, 'SPIN', sp.x, sp.y + 34, 13, C.muted, 'center', FONT, true);
  }

  function drawRamp(table, state) {
    const pts = table.ramp.pts;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const pass of [0, 1]) {
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y + 7) : ctx.lineTo(p.x, p.y + 7)));
      ctx.strokeStyle = pass === 0 ? 'rgba(3,20,30,0.35)' : '#ffb37a';
      ctx.lineWidth = pass === 0 ? 21 : 17;
      ctx.stroke();
      if (pass === 1) {
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y + 7) : ctx.lineTo(p.x, p.y + 7)));
        ctx.strokeStyle = '#ff8f5e';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    }
    text(ctx, 'CONCH RAMP', 238, 452, 16, '#ffd9bd', 'center', FONT, true);
    text(ctx, `${state.rampCount || 0} RAMPS`, 238, 474, 13, C.muted, 'center', LED_FONT, true);
  }

  function drawPlunger(state, table) {
    const charge = state.plungerCharge || 0;
    ctx.fillStyle = '#0a2e42';
    ctx.fillRect(520, 700, 28, 52);
    const springTop = 706 + charge * 26;
    ctx.strokeStyle = C.pearl;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 6; i += 1) {
      const y = springTop + i * 6;
      const x = 534 + (i % 2 ? 7 : -7);
      if (i === 0) ctx.moveTo(534, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = C.coralPink;
    roundRect(ctx, 524, springTop - 12, 20, 10, 4);
    ctx.fill();
    text(ctx, 'PLUNGER', 534, 770, 11, C.muted, 'center');
  }

  function drawFlipper(f) {
    const tip = flipperTip(f);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#08384f';
    ctx.lineWidth = f.radius * 2 + 5;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.strokeStyle = '#fdf6d8';
    ctx.lineWidth = f.radius * 2;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.strokeStyle = C.coralPink;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(f.x, f.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#08384f';
    ctx.fill();
  }

  function drawBall(ball) {
    for (let i = 0; i < ball.trail.length; i += 1) {
      const t = ball.trail[i];
      ctx.beginPath();
      ctx.arc(t.x, t.y, 4 + i, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(200,240,255,0.10)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(ball.x + 3, ball.y + 5, 11, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(2,16,24,0.35)';
    ctx.fill();
    const g = ctx.createRadialGradient(ball.x - 4, ball.y - 5, 2, ball.x, ball.y, 12);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#ffe9f4');
    g.addColorStop(1, '#c9a0b8');
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,50,70,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawOverlays(state) {
    ctx.save();
    ctx.translate(TABLE.x, TABLE.y);
    if (state.phase === 'attract') {
      ctx.fillStyle = 'rgba(2,18,28,0.45)';
      ctx.fillRect(0, 300, 560, 150);
      text(ctx, 'CORAL REEF PINBALL', 280, 352, 38, C.coralPink, 'center', FONT, true);
      text(ctx, 'PRESS ENTER TO DIVE IN', 280, 398, 20, C.pearl, 'center', FONT, true);
    }
    if (state.phase === 'over') {
      ctx.fillStyle = 'rgba(2,18,28,0.62)';
      roundRect(ctx, 60, 268, 440, 220, 16);
      ctx.fill();
      ctx.strokeStyle = C.coralPink;
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, 'GAME OVER', 280, 322, 40, C.coralPink, 'center', FONT, true);
      text(ctx, `FINAL SCORE  ${state.score.toLocaleString('en-US')}`, 280, 372, 24, C.led, 'center', LED_FONT, true);
      text(ctx, `HIGH SCORE  ${state.highScore.toLocaleString('en-US')}`, 280, 410, 20, C.text, 'center', LED_FONT, true);
      text(ctx, 'PRESS ENTER TO PLAY AGAIN', 280, 452, 17, C.pearl, 'center');
    }
    if (state.phase === 'bonus') {
      ctx.fillStyle = 'rgba(2,18,28,0.5)';
      roundRect(ctx, 110, 330, 340, 110, 14);
      ctx.fill();
      text(ctx, 'END OF BALL BONUS', 280, 368, 24, C.teal, 'center', FONT, true);
      text(ctx, `+ ${state.bonusTotal.toLocaleString('en-US')}`, 280, 406, 28, C.led, 'center', LED_FONT, true);
    }
    if (state.paused) {
      ctx.fillStyle = 'rgba(2,18,28,0.55)';
      ctx.fillRect(0, 330, 560, 120);
      text(ctx, 'PAUSED', 280, 392, 36, C.pearl, 'center', FONT, true);
    }
    ctx.restore();
  }

  function draw(view) {
    const { state, table, ball, flippers, input } = view;
    drawRoom(state);
    drawBackglass(state);
    drawLedPanel(state, input);
    drawPlayfield(state, table, ball, flippers);
    drawOverlays(state);
  }

  return { ctx, draw, drawRoom, drawBackglass, drawLedPanel, roundRect, text };
}
