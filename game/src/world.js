// Merapi Derby: the match itself. Five a side, top-down, one ball. The human
// drives one Volcanoes player (the nearest to the ball, switching as play
// moves); every other player, and the human's player when `human` is null,
// is driven by the same small steering AI. A step is one fixed 1/60 s tick.
import {
  AI,
  BALL,
  CENTRE,
  GOAL,
  GOAL_BANNER,
  KICKOFF_PAUSE,
  MATCH_SECONDS,
  PITCH,
  PLAYER_R,
  BALL_R,
  SPEED,
  STEP,
  TEAMS,
} from './config.js';
import { range } from './random.js';

export const EVENT_NONE = 0;

/** Formation spots as fractions of the pitch, home attacking +x. */
const FORMATION = [
  { role: 'GK', num: 1, fx: 0.04, fy: 0.5 },
  { role: 'DEF', num: 2, fx: 0.22, fy: 0.27 },
  { role: 'DEF', num: 3, fx: 0.22, fy: 0.73 },
  { role: 'MID', num: 4, fx: 0.43, fy: 0.5 },
  { role: 'FWD', num: 5, fx: 0.61, fy: 0.5 },
];

function spot(team, slot) {
  const f = FORMATION[slot];
  const fx = team === 0 ? f.fx : 1 - f.fx;
  return {
    role: f.role,
    num: f.num,
    x: PITCH.x + fx * PITCH.width,
    y: PITCH.y + f.fy * PITCH.height,
  };
}

function goalCentre(team) {
  // The goal `team` attacks.
  const x = TEAMS[team].attack === 1 ? PITCH.x + PITCH.width : PITCH.x;
  return { x, y: CENTRE.y };
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function createWorld(random) {
  const state = {
    players: [],
    ball: { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, trail: [] },
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: 'kickoff',
    kickoffT: KICKOFF_PAUSE,
    bannerT: 0,
    banner: null,
    controlled: 4,
    lastTouch: -1,
    goals: [],
  };

  function resetPositions(kickoffTeam) {
    state.players = [];
    for (let team = 0; team < 2; team += 1) {
      for (let slot = 0; slot < FORMATION.length; slot += 1) {
        const s = spot(team, slot);
        state.players.push({
          team,
          role: s.role,
          num: s.num,
          x: s.x,
          y: s.y,
          vx: 0,
          vy: 0,
          homeX: s.x,
          homeY: s.y,
          kickCd: 0,
          controlled: false,
        });
      }
    }
    state.ball.x = CENTRE.x + range(random, -8, 8);
    state.ball.y = CENTRE.y + range(random, -8, 8);
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.trail = [];
    // The team that conceded kicks off: its forward starts on the ball.
    const fwd = state.players.find((p) => p.team === kickoffTeam && p.role === 'FWD');
    if (fwd !== undefined) {
      fwd.x = CENTRE.x - TEAMS[kickoffTeam].attack * 26;
      fwd.y = CENTRE.y;
    }
    state.controlled = state.players.findIndex((p) => p.team === 0 && p.role === 'FWD');
    state.players[state.controlled].controlled = true;
    state.lastTouch = -1;
  }

  function reset() {
    state.score = [0, 0];
    state.clock = MATCH_SECONDS;
    state.phase = 'kickoff';
    state.kickoffT = KICKOFF_PAUSE;
    state.bannerT = 0;
    state.banner = null;
    state.goals = [];
    resetPositions(0);
  }

  function nearestToBall(team, excludeGk) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== team) continue;
      if (excludeGk && p.role === 'GK') continue;
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return { player: best, dist: bestD };
  }

  function maybeSwitchControl() {
    const current = state.players[state.controlled];
    const { player, dist: d } = nearestToBall(0, true);
    if (player === null || player === current) return;
    const curD = dist(current.x, current.y, state.ball.x, state.ball.y);
    if (d + 40 < curD) {
      current.controlled = false;
      player.controlled = true;
      state.controlled = state.players.indexOf(player);
    }
  }

  // Where an AI player wants to be, and how fast, this tick.
  function aiDrive(p, dt) {
    const ball = state.ball;
    const myGoal = goalCentre(1 - p.team); // the goal I defend
    const oppGoal = goalCentre(p.team);
    const { player: chaser } = nearestToBall(p.team, true);
    let tx;
    let ty;
    let speed = SPEED.ai;
    if (p.role === 'GK') {
      const ballNear = dist(ball.x, ball.y, myGoal.x, myGoal.y) < 150;
      tx = myGoal.x + (TEAMS[p.team].attack === 1 ? -30 : 30);
      ty = clamp(ball.y, CENTRE.y - 62, CENTRE.y + 62);
      if (ballNear) {
        tx = ball.x;
        ty = ball.y;
        speed = SPEED.goalkeeper + 20;
      } else {
        speed = SPEED.goalkeeper;
      }
    } else if (chaser === p) {
      // Chase the ball and push it toward the goal I attack. If I am on the
      // goal side of the ball, first get behind it; once behind it, run
      // through it, so the ball rolls goalward instead of into a wall.
      const gd = dist(ball.x, ball.y, oppGoal.x, oppGoal.y);
      const gx = (oppGoal.x - ball.x) / (gd || 1);
      const gy = (oppGoal.y - ball.y) / (gd || 1);
      const side = (p.x - ball.x) * gx + (p.y - ball.y) * gy;
      if (side > 0) {
        tx = ball.x - gx * 24;
        ty = ball.y - gy * 24;
      } else {
        tx = ball.x + gx * 26 + ball.vx * 0.08;
        ty = ball.y + gy * 26 + ball.vy * 0.08;
      }
      speed = SPEED.ai + 6;
    } else {
      // Hold shape, shifted a quarter of the way toward the ball.
      tx = p.homeX + (ball.x - p.homeX) * 0.22;
      ty = p.homeY + (ball.y - p.homeY) * 0.28;
      // Defenders never cross the halfway line chasing a lost cause.
      if (p.role === 'DEF') {
        tx = p.team === 0 ? Math.min(tx, CENTRE.x + 60) : Math.max(tx, CENTRE.x - 60);
      }
    }
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) return { vx: 0, vy: 0, wantShoot: false, aim: null };
    const s = Math.min(speed, (d / dt) * 0.5);
    let wantShoot = false;
    let aim = null;
    if (chaser === p && p.role !== 'GK') {
      const gd = dist(ball.x, ball.y, oppGoal.x, oppGoal.y);
      if (gd < AI.shootRange && dist(p.x, p.y, ball.x, ball.y) < 26) {
        wantShoot = true;
        aim = { x: oppGoal.x, y: CENTRE.y + range(random, -58, 58) };
      }
    }
    return { vx: (dx / d) * s, vy: (dy / d) * s, wantShoot, aim };
  }

  function kick(p, target, power) {
    const dx = target.x - state.ball.x;
    const dy = target.y - state.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d;
    const ny = dy / d;
    state.ball.vx = nx * power;
    state.ball.vy = ny * power;
    // Put the ball clear of the kicker's feet, or the same tick's contact
    // handling would dribble it back and cancel the kick.
    state.ball.x = p.x + nx * (PLAYER_R + BALL_R + 2);
    state.ball.y = p.y + ny * (PLAYER_R + BALL_R + 2);
    p.kickCd = 0.4;
    state.lastTouch = p.team;
    return true;
  }

  function stepBall(dt) {
    const b = state.ball;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const damp = Math.pow(BALL.damping, dt);
    b.vx *= damp;
    b.vy *= damp;
    if (Math.hypot(b.vx, b.vy) > BALL.maxSpeed) {
      const s = BALL.maxSpeed / Math.hypot(b.vx, b.vy);
      b.vx *= s;
      b.vy *= s;
    }
    // Goals first: inside the mouth, the line is open.
    if (b.x - BALL_R < PITCH.x && Math.abs(b.y - CENTRE.y) < GOAL.mouth / 2) return 1;
    if (b.x + BALL_R > PITCH.x + PITCH.width && Math.abs(b.y - CENTRE.y) < GOAL.mouth / 2) return 0;
    // Otherwise the boards bounce.
    if (b.y - BALL_R < PITCH.y) {
      b.y = PITCH.y + BALL_R;
      b.vy = Math.abs(b.vy) * BALL.wallBounce;
    } else if (b.y + BALL_R > PITCH.y + PITCH.height) {
      b.y = PITCH.y + PITCH.height - BALL_R;
      b.vy = -Math.abs(b.vy) * BALL.wallBounce;
    }
    if (b.x - BALL_R < PITCH.x) {
      b.x = PITCH.x + BALL_R;
      b.vx = Math.abs(b.vx) * BALL.wallBounce;
    } else if (b.x + BALL_R > PITCH.x + PITCH.width) {
      b.x = PITCH.x + PITCH.width - BALL_R;
      b.vx = -Math.abs(b.vx) * BALL.wallBounce;
    }
    return -1;
  }

  function stepPlayers(dt, human) {
    const b = state.ball;
    // A ball kicked this tick is already flying: no other touch this tick
    // may dribble it back and cancel the kick.
    let kickedThisTick = false;
    // Players act in a fresh random order each tick: when two players reach
    // the ball in the same tick, neither team systematically gets the last
    // touch on it.
    const order = state.players.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (const index of order) {
      const p = state.players[index];
      p.kickCd = Math.max(0, p.kickCd - dt);
      let vx = 0;
      let vy = 0;
      let kicked = false;
      if (state.phase === 'play') {
        if (p.controlled && human !== null) {
          const s = SPEED.human * (human.sprint ? SPEED.sprint : 1);
          vx = human.mx * s;
          vy = human.my * s;
        } else {
          const drive = aiDrive(p, dt);
          vx = drive.vx;
          vy = drive.vy;
          if (drive.wantShoot && p.kickCd <= 0 && dist(p.x, p.y, b.x, b.y) < 26) {
            kick(p, drive.aim, BALL.shootPower * range(random, 0.9, 1));
            kicked = true;
            kickedThisTick = true;
          }
        }
      }
      p.vx = vx;
      p.vy = vy;
      // Players may step a little past the line to get behind a ball pinned
      // on the boards; the ball itself never leaves the pitch.
      p.x = clamp(p.x + vx * dt, PITCH.x + PLAYER_R - 24, PITCH.x + PITCH.width - PLAYER_R + 24);
      p.y = clamp(p.y + vy * dt, PITCH.y + PLAYER_R - 24, PITCH.y + PITCH.height - PLAYER_R + 24);

      // Touching the ball dribbles it; a deliberate kick shoots or passes.
      // A player who kicked this tick already placed the ball clear, and a
      // ball kicked by anyone this tick is already flying.
      const d = dist(p.x, p.y, b.x, b.y);
      if (!kicked && !kickedThisTick && d < PLAYER_R + BALL_R + 1) {
        let nx = (b.x - p.x) / (d || 1);
        let ny = (b.y - p.y) / (d || 1);
        if (d < 0.001) {
          nx = TEAMS[p.team].attack;
          ny = 0;
        }
        b.x = p.x + nx * (PLAYER_R + BALL_R + 1);
        b.y = p.y + ny * (PLAYER_R + BALL_R + 1);
        const push = Math.max(60, Math.hypot(vx, vy) * 1.15);
        b.vx = vx * 1.15 + nx * 60;
        b.vy = vy * 1.15 + ny * 60;
        if (Math.hypot(b.vx, b.vy) < push) {
          const s = push / (Math.hypot(b.vx, b.vy) || 1);
          b.vx *= s;
          b.vy *= s;
        }
        state.lastTouch = p.team;
        if (p.controlled && human !== null) {
          if (human.shoot && p.kickCd <= 0) {
            const goal = goalCentre(0);
            const aim = human.aimFresh
              ? { x: human.aimX, y: human.aimY }
              : { x: goal.x, y: CENTRE.y + (human.my || 0) * 55 };
            kick(p, aim, BALL.shootPower);
            kickedThisTick = true;
          } else if (human.pass !== null && human.pass !== undefined && p.kickCd <= 0) {
            kick(p, human.pass, BALL.passPower);
            kickedThisTick = true;
          }
        }
      }
    }
  }

  function step(dt, human) {
    const events = { goal: -1, over: false, kick: false };
    if (state.phase === 'kickoff') {
      state.kickoffT -= dt;
      if (state.kickoffT <= 0) state.phase = 'play';
      return events;
    }
    if (state.phase === 'goal') {
      state.bannerT -= dt;
      for (const p of state.players) {
        p.vx *= 0.9;
        p.vy *= 0.9;
      }
      state.ball.vx *= 0.94;
      state.ball.vy *= 0.94;
      if (state.bannerT <= 0) {
        state.banner = null;
        resetPositions(1 - state.goals[state.goals.length - 1].team);
        state.phase = 'kickoff';
        state.kickoffT = KICKOFF_PAUSE;
      }
      return events;
    }
    if (state.phase === 'fulltime') return events;

    // Play.
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'fulltime';
      events.over = true;
      return events;
    }
    maybeSwitchControl();
    const beforeVx = state.ball.vx;
    const beforeVy = state.ball.vy;
    stepPlayers(dt, human);
    const scored = stepBall(dt);
    if (Math.hypot(state.ball.vx, state.ball.vy) - Math.hypot(beforeVx, beforeVy) > 240) events.kick = true;
    state.ball.trail.push({ x: state.ball.x, y: state.ball.y });
    if (state.ball.trail.length > 9) state.ball.trail.shift();
    if (scored >= 0) {
      state.score[scored] += 1;
      state.goals.push({ team: scored, clock: state.clock });
      state.phase = 'goal';
      state.bannerT = GOAL_BANNER;
      state.banner = { team: scored, text: 'GOAL!' };
      events.goal = scored;
    }
    return events;
  }

  reset();
  return { state, reset, step, goalCentre, STEP };
}
