// Game rules and state: attract / serve / play / ramp ride / bonus count /
// game over, scoring, the S-E-A multiplier, C-O-R-A-L targets, FEEDING
// FRENZY, the PEARL SAVE, extra balls and the end-of-ball bonus.
import { BALLS_PER_GAME, MAX_MULTIPLIER, PLUNGER, SCORE } from './config.js';
import { EV } from './physics.js';
import { rampPoint } from './table.js';

export const PHASE = {
  ATTRACT: 'attract', SERVE: 'serve', PLAY: 'play',
  BONUS: 'bonus', OVER: 'over',
};

export function createGame(table, rng) {
  const s = {
    phase: PHASE.ATTRACT,
    score: 0,
    ballNumber: 1,
    ballsLeft: BALLS_PER_GAME,
    multiplier: 1,
    lanesLit: [false, false, false],
    targetsLit: [false, false, false, false, false],
    shellsHit: 0,
    rolloversHit: 0,
    rampCount: 0,
    coralClears: 0,
    frenzy: 0, // seconds left, 0 = off
    pearlArmed: true,
    skillLane: 1,
    skillLive: false,
    plungerCharge: 0,
    charging: false,
    bonusTotal: 0,
    bonusTimer: 0,
    message: 'INSERT COIN - PRESS ENTER',
    messageTimer: 0,
    flash: { bumper: [-1, -1, -1], sling: 0, target: -1, pearl: 0, spinner: 0 },
    spinAngle: 0,
    time: 0,
    extraBallPending: false,
    lastBonus: 0,
  };

  function say(text, seconds) {
    s.message = text;
    s.messageTimer = seconds || 2.2;
  }

  function points(base) {
    return base * s.multiplier * (s.frenzy > 0 ? 2 : 1);
  }

  function addScore(base, usePoints) {
    s.score += usePoints === false ? base : points(base);
  }

  function serveBall(ball) {
    ball.x = table.ballStart.x;
    ball.y = table.ballStart.y;
    ball.vx = 0;
    ball.vy = 0;
    ball.active = true;
    ball.onRamp = false;
    ball.trail.length = 0;
    s.phase = PHASE.SERVE;
    s.pearlArmed = true;
    s.skillLane = Math.floor(rng() * 3);
    s.skillLive = true;
    s.plungerCharge = 0;
    say(`BALL ${s.ballNumber} - SKILL LANE ${'SEA'[s.skillLane]}!`, 2.4);
  }

  function startGame(ball) {
    s.score = 0;
    s.ballNumber = 1;
    s.ballsLeft = BALLS_PER_GAME;
    s.multiplier = 1;
    s.lanesLit = [false, false, false];
    s.targetsLit = [false, false, false, false, false];
    s.shellsHit = 0;
    s.rolloversHit = 0;
    s.rampCount = 0;
    s.coralClears = 0;
    s.frenzy = 0;
    s.extraBallPending = false;
    s.lastBonus = 0;
    serveBall(ball);
  }

  function launch(ball, power) {
    ball.vy = -(PLUNGER.minPower + (PLUNGER.maxPower - PLUNGER.minPower) * power);
    ball.vx = 0;
    s.phase = PHASE.PLAY;
    return EV.LAUNCHED;
  }

  function completeSea(audio) {
    s.lanesLit = [false, false, false];
    if (s.multiplier < MAX_MULTIPLIER) {
      s.multiplier += 1;
      say(`SEA COMPLETE - BONUS x${s.multiplier}!`, 2.4);
    } else {
      addScore(1000, false);
      say('SEA COMPLETE - 1,000!', 2.2);
    }
    if (audio) audio.lane();
  }

  function completeCoral(ball, audio) {
    s.coralClears += 1;
    s.targetsLit = [false, false, false, false, false];
    if (s.coralClears >= 2 && !s.extraBallPending) {
      s.extraBallPending = true;
      say('CORAL AGAIN - EXTRA BALL LIT!', 2.6);
    } else {
      s.frenzy = SCORE.frenzySeconds;
      say('FEEDING FRENZY! ALL POINTS x2!', 3);
      if (audio) audio.frenzy();
    }
  }

  function endBall(ball, audio) {
    ball.active = false;
    const bonus = (s.shellsHit * SCORE.bonusPerShell + s.rolloversHit * SCORE.bonusPerRollover) * s.multiplier;
    s.bonusTotal = bonus;
    s.lastBonus = bonus;
    s.bonusTimer = 1.6;
    s.phase = PHASE.BONUS;
    say(`END OF BALL BONUS ${bonus.toLocaleString('en-US')}`, 1.6);
    if (audio) audio.bonus();
  }

  function finishBonus(ball, audio) {
    s.score += s.bonusTotal;
    s.bonusTotal = 0;
    s.shellsHit = 0;
    s.rolloversHit = 0;
    if (s.extraBallPending) {
      s.extraBallPending = false;
      say('EXTRA BALL!', 2);
      serveBall(ball);
      return;
    }
    s.ballsLeft -= 1;
    if (s.ballsLeft <= 0) {
      s.phase = PHASE.OVER;
      say('GAME OVER', 4);
      if (audio) audio.gameOver();
    } else {
      s.ballNumber += 1;
      serveBall(ball);
    }
  }

  function handleDrain(ball, x, audio) {
    // PEARL SAVE: the first left-outlane drain of each ball is saved.
    if (x < 150 && s.pearlArmed) {
      s.pearlArmed = false;
      s.flash.pearl = 1;
      say('PEARL SAVE!', 2.2);
      ball.x = table.ballStart.x;
      ball.y = table.ballStart.y;
      ball.vx = 0;
      ball.vy = 0;
      ball.onRamp = false;
      s.phase = PHASE.SERVE;
      s.plungerCharge = 0;
      if (audio) audio.lane();
      return;
    }
    if (audio) audio.drain();
    endBall(ball, audio);
  }

  function handleRampDone(ball, audio) {
    ball.onRamp = false;
    const exit = { x: 140, y: 640 };
    ball.x = exit.x;
    ball.y = exit.y;
    ball.vx = 30;
    ball.vy = 130;
    s.rampCount += 1;
    if (s.rampCount % SCORE.rampsForJackpot === 0) {
      addScore(SCORE.rampJackpot, false);
      say('PEARL JACKPOT 10,000!', 2.6);
    } else {
      addScore(SCORE.ramp);
      say(`RAMP BONUS ${SCORE.ramp.toLocaleString('en-US')}!`, 2);
    }
    if (audio) audio.ramp();
  }

  /** Consume one physics event. */
  function onEvent(ev, ball, audio) {
    if (s.phase !== PHASE.PLAY) return;
    switch (ev.type) {
      case EV.BUMPER:
        addScore(SCORE.bumper);
        s.flash.bumper[ev.id] = 1;
        if (audio) audio.bumper();
        break;
      case EV.SLING:
        addScore(SCORE.sling);
        s.flash.sling = 1;
        if (audio) audio.sling();
        break;
      case EV.TARGET: {
        if (!s.targetsLit[ev.id]) {
          s.targetsLit[ev.id] = true;
          s.shellsHit += 1;
          addScore(SCORE.target);
          s.flash.target = ev.id;
          if (audio) audio.target();
          if (s.targetsLit.every(Boolean)) completeCoral(ball, audio);
          else say(`SHELL ${'CORAL'[ev.id]} LIT - ${points(SCORE.target)}`, 1.4);
        } else {
          addScore(50);
        }
        break;
      }
      case EV.LANE: {
        s.rolloversHit += 1;
        if (s.skillLive) {
          s.skillLive = false;
          if (ev.id === s.skillLane) {
            addScore(SCORE.skillShot, false);
            say('SKILL SHOT! 5,000!', 2.4);
          }
        }
        if (!s.lanesLit[ev.id]) {
          s.lanesLit[ev.id] = true;
          addScore(SCORE.lane);
          if (audio) audio.lane();
          if (s.lanesLit.every(Boolean)) completeSea(audio);
          else say(`LANE ${'SEA'[ev.id]} - ${points(SCORE.lane)}`, 1.2);
        } else {
          addScore(50);
        }
        break;
      }
      case EV.SPINNER:
        addScore(SCORE.spinner);
        s.flash.spinner = 1;
        s.spinAngle += 2.4;
        if (audio) audio.spinner();
        break;
      case EV.RAMP:
        ball.onRamp = true;
        ball.rampD = 0;
        if (audio) audio.spinner();
        say('CONCH RAMP!', 1.4);
        break;
      case EV.DRAIN:
        handleDrain(ball, ev.x, audio);
        break;
      default:
        break;
    }
  }

  /** Per-frame rule timers: frenzy countdown, marquee, flashes, ramp ride, bonus. */
  function update(dt, ball, audio) {
    s.time += dt;
    if (s.messageTimer > 0) s.messageTimer -= dt;
    if (s.frenzy > 0) s.frenzy = Math.max(0, s.frenzy - dt);
    for (let i = 0; i < 3; i += 1) if (s.flash.bumper[i] > 0) s.flash.bumper[i] = Math.max(0, s.flash.bumper[i] - dt * 3);
    if (s.flash.sling > 0) s.flash.sling = Math.max(0, s.flash.sling - dt * 3);
    if (s.flash.pearl > 0) s.flash.pearl = Math.max(0, s.flash.pearl - dt * 1.5);
    if (s.flash.spinner > 0) s.flash.spinner = Math.max(0, s.flash.spinner - dt * 2);
    s.spinAngle *= Math.pow(0.4, dt);
    if (ball.onRamp) {
      const p = rampPoint(table.ramp, ball.rampD);
      ball.x = p.x;
      ball.y = p.y;
      if (ball.rampD >= table.ramp.total) handleRampDone(ball, audio);
    }
    if (s.phase === PHASE.BONUS) {
      s.bonusTimer -= dt;
      if (s.bonusTimer <= 0) finishBonus(ball, audio);
    }
    if (s.phase === PHASE.ATTRACT && s.messageTimer <= 0) {
      say('PRESS ENTER TO DIVE IN', 2.6);
    }
  }

  return { state: s, startGame, serveBall, launch, onEvent, update, say };
}
