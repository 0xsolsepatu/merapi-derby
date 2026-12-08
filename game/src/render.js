// Merapi Derby: everything the eye sees, painted on one canvas. Night match
// under floodlights: striped pitch, stands full of crowd dots, goals with nets,
// a scoreboard bar, and the title / paused / full-time overlays.
import { CENTRE, GOAL, PITCH, TEAMS, VIEW } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CROWD_COLORS = ['#f2c14e', '#e86a92', '#7dd7ff', '#ffffff', '#ff9d5c', '#b8e986', '#d9a7ff', '#8ecae6'];
const STRIPES = ['#46b04c', '#3d9c44'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  // The crowd is fixed for the session: one seeded shuffle of dots, so every
  // frame and every screenshot shows the same stands.
  const crowd = [];
  const rng = createRandom(20261207);
  for (let i = 0; i < 1150; i += 1) {
    const x = 8 + rng() * (VIEW.width - 16);
    const y = 8 + rng() * (VIEW.height - 16);
    const onPitch = x > PITCH.x - 14 && x < PITCH.x + PITCH.width + 14 && y > PITCH.y - 14 && y < PITCH.y + PITCH.height + 14;
    const onHud = y < 78 && x > 320 && x < 960;
    if (onPitch || onHud) continue;
    crowd.push({ x, y, c: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)], s: 2 + rng() * 2 });
  }

  function drawStands() {
    ctx.fillStyle = '#10182b';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const dot of crowd) {
      ctx.fillStyle = dot.c;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(dot.x, dot.y, dot.s, dot.s);
    }
    ctx.globalAlpha = 1;
    for (const [lx, ly] of [[70, 46], [1210, 46], [70, 754], [1210, 754]]) {
      const g = ctx.createRadialGradient(lx, ly, 8, lx, ly, 190);
      g.addColorStop(0, 'rgba(255,255,230,0.20)');
      g.addColorStop(1, 'rgba(255,255,230,0)');
      ctx.fillStyle = g;
      ctx.fillRect(lx - 190, ly - 190, 380, 380);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('MERAPI DERBY', 24, 30);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillText('five-a-side under the lights', 24, 52);
  }

  function drawPitch() {
    const { x, y, width: w, height: h } = PITCH;
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = STRIPES[i % 2];
      ctx.fillRect(x + (i * w) / 10, y, w / 10, h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.beginPath();
    ctx.moveTo(CENTRE.x, y);
    ctx.lineTo(CENTRE.x, y + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(side === 0 ? x : x + w - 150, CENTRE.y - 130, 150, 260);
      ctx.strokeRect(side === 0 ? x : x + w - 62, CENTRE.y - 78, 62, 156);
      ctx.beginPath();
      ctx.arc(gx + dir * 104, CENTRE.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(gx + dir * 150, CENTRE.y, 62, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0, a1] of [
      [x, y, 0, Math.PI / 2],
      [x + w, y, Math.PI / 2, Math.PI],
      [x + w, y + h, Math.PI, (Math.PI * 3) / 2],
      [x, y + h, (Math.PI * 3) / 2, Math.PI * 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, a0, a1);
      ctx.stroke();
    }
    // Goals: white frame and a net, outside the pitch on each end.
    for (const side of [0, 1]) {
      const gx = side === 0 ? x - GOAL.depth : x + w;
      const gy = CENTRE.y - GOAL.mouth / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(gx, gy, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(gx, gy, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx, gy + (i * GOAL.mouth) / 5);
        ctx.lineTo(gx + GOAL.depth, gy + (i * GOAL.mouth) / 5);
        ctx.stroke();
      }
      for (let i = 1; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx + (i * GOAL.depth) / 3, gy);
        ctx.lineTo(gx + (i * GOAL.depth) / 3, gy + GOAL.mouth);
        ctx.stroke();
      }
    }
  }

  function drawBall(state) {
    const b = state.ball;
    for (let i = 0; i < b.trail.length; i += 1) {
      const t = b.trail[i];
      ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / b.trail.length) * 0.13})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(b.x + 3, b.y + 5, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(b.x - 2, b.y - 1, 1.6, 0, Math.PI * 2);
    ctx.arc(b.x + 2.5, b.y + 2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayers(state) {
    for (const p of state.players) {
      const team = TEAMS[p.team];
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(p.x + 3, p.y + 6, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (p.controlled) {
        // A ground ring under the controlled player's feet, so the human can
        // find their player at a glance in a goalmouth scramble.
        ctx.strokeStyle = '#ffd23e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 7, 18, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = team.color;
      ctx.strokeStyle = p.controlled ? '#ffffff' : team.dark;
      ctx.lineWidth = p.controlled ? 3 : 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (p.role === 'GK') {
        ctx.fillStyle = team.trim;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(p.num), p.x, p.y + 0.5);
      }
      if (p.controlled) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 24);
        ctx.lineTo(p.x - 6, p.y - 33);
        ctx.lineTo(p.x + 6, p.y - 33);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawHud(state) {
    ctx.textBaseline = 'middle';
    // Scoreboard bar.
    roundRect(ctx, 390, 16, 500, 48, 10);
    ctx.fillStyle = 'rgba(8,12,24,0.88)';
    ctx.fill();
    ctx.fillStyle = TEAMS[0].color;
    ctx.fillRect(390, 16, 150, 48);
    ctx.fillStyle = TEAMS[1].color;
    ctx.fillRect(740, 16, 150, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(TEAMS[0].short, 465, 41);
    ctx.fillText(TEAMS[1].short, 815, 41);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${state.score[0]}  -  ${state.score[1]}`, 640, 41);
    // Clock pill.
    roundRect(ctx, 906, 16, 92, 48, 10);
    ctx.fillStyle = 'rgba(8,12,24,0.88)';
    ctx.fill();
    ctx.fillStyle = state.clock <= 15 && state.phase === 'play' ? '#ff5c5c' : '#ffffff';
    ctx.font = 'bold 22px system-ui, monospace';
    ctx.fillText(fmtClock(state.clock), 952, 41);
    // Controls hint.
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('WASD / arrows move · Space shoot · Click pass · Shift sprint · P pause · R restart · M sound', 1256, 786);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(6,10,20,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(title, VIEW.width / 2, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    let y = 372;
    for (const line of lines) {
      ctx.fillText(line, VIEW.width / 2, y);
      y += 34;
    }
  }

  function draw(state, screen, best) {
    drawStands();
    drawPitch();
    drawBall(state);
    drawPlayers(state);
    drawHud(state);
    if (state.phase === 'kickoff' && screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('KICK OFF', VIEW.width / 2, 170);
    }
    if (state.banner !== null && screen === SCREEN_PLAY) {
      const team = TEAMS[state.banner.team];
      ctx.fillStyle = team.color;
      ctx.font = 'bold 84px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.banner.text, VIEW.width / 2, 350);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText(`${team.name}  ${state.score[0]} - ${state.score[1]}`, VIEW.width / 2, 402);
    }
    if (screen === SCREEN_TITLE) {
      overlay('MERAPI DERBY', [
        'Volcanoes vs Monsoon — five-a-side under the lights',
        'Move with WASD or the arrow keys. Space shoots toward goal,',
        'click anywhere to pass there, Shift sprints. First whistle in 2:00 —',
        'most goals wins. Press Enter or click to kick off.',
        best > 0 ? `Best match so far: ${best} Volcanoes goal${best === 1 ? '' : 's'}.` : 'No match played yet on this browser.',
      ], '#ffd23e');
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or Enter to keep playing.', 'R restarts the match.'], '#ffffff');
    } else if (screen === SCREEN_OVER) {
      const [h, a] = state.score;
      const result = h > a ? 'MERAPI WIN!' : h < a ? 'MONSOON WIN!' : 'DRAW';
      const accent = h > a ? TEAMS[0].color : h < a ? TEAMS[1].color : '#ffffff';
      overlay('FULL TIME', [
        `${TEAMS[0].name}  ${h} - ${a}  ${TEAMS[1].name}`,
        result,
        'Press R to play again.',
      ], accent);
    }
  }

  return { draw };
}
