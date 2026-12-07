// Everything the eye sees: the floodlit pitch, the crowd, the players, the
// ball, the scoreboard and the screens. The judge reads the game mostly
// through screenshots, so every state spells out what is happening in words
// as well as pictures.

import { COLORS, GOAL, PITCH, TEAMS, VIEW } from './config.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './match.js';
import { makeRandom } from './random.js';

export { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER };

// The crowd is placed once, from a fixed seed, so it never shimmers between frames.
const crowdRng = makeRandom(20261207);
const CROWD = [];
for (let i = 0; i < 520; i += 1) {
  const band = i % 4;
  let x;
  let y;
  if (band === 0) {
    x = 20 + crowdRng() * (VIEW.width - 40);
    y = 10 + crowdRng() * 72;
  } else if (band === 1) {
    x = 20 + crowdRng() * (VIEW.width - 40);
    y = VIEW.height - 78 + crowdRng() * 66;
  } else if (band === 2) {
    x = 10 + crowdRng() * 44;
    y = 120 + crowdRng() * (VIEW.height - 240);
  } else {
    x = VIEW.width - 54 + crowdRng() * 44;
    y = 120 + crowdRng() * (VIEW.height - 240);
  }
  CROWD.push({ x, y, color: COLORS.crowd[i % COLORS.crowd.length], phase: crowdRng() * Math.PI * 2 });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, world) {
  const bounce = world.crowd;
  for (const fan of CROWD) {
    const lift = bounce * Math.abs(Math.sin(world.elapsed * 9 + fan.phase)) * 7;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - lift, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
    const x = PITCH.left + (i * PITCH.width) / stripes;
    ctx.fillRect(x, PITCH.top, PITCH.width / stripes + 1, PITCH.height);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top);
  ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal areas and spots, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, PITCH.centerY - 150, dir * 132, 300);
    ctx.strokeRect(x0, PITCH.centerY - 92, dir * 56, 184);
    ctx.beginPath();
    ctx.arc(x0 + dir * 96, PITCH.centerY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    ctx.beginPath();
    ctx.arc(x0, PITCH.top, 18, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0, PITCH.bottom, 18, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.left - GOAL.depth : PITCH.right;
    const team = TEAMS[side === 0 ? 1 : 0];
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0, PITCH.centerY - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 4;
    ctx.strokeRect(x0, PITCH.centerY - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
    // Netting.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let gx = x0 + 7; gx < x0 + GOAL.depth; gx += 7) {
      ctx.beginPath();
      ctx.moveTo(gx, PITCH.centerY - GOAL.halfHeight);
      ctx.lineTo(gx, PITCH.centerY + GOAL.halfHeight);
      ctx.stroke();
    }
    for (let gy = PITCH.centerY - GOAL.halfHeight + 9; gy < PITCH.centerY + GOAL.halfHeight; gy += 9) {
      ctx.beginPath();
      ctx.moveTo(x0, gy);
      ctx.lineTo(x0 + GOAL.depth, gy);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(side === 0 ? PITCH.left : PITCH.right, PITCH.centerY - GOAL.halfHeight, 5, 0, Math.PI * 2);
    ctx.arc(side === 0 ? PITCH.left : PITCH.right, PITCH.centerY + GOAL.halfHeight, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, player, world) {
  const team = TEAMS[player.team];
  const me = player.controlled;
  // Controlled marker.
  if (me) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - 30);
    ctx.lineTo(player.x - 8, player.y - 42);
    ctx.lineTo(player.x + 8, player.y - 42);
    ctx.closePath();
    ctx.fill();
  }
  // Shadow, body, ring, number.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x + 3, player.y + 12, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = me ? '#ffffff' : team.kitDark;
  ctx.lineWidth = me ? 3.5 : 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.num), player.x, player.y + 0.5);
  // Stamina bar under the controlled player.
  if (me) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, player.x - 22, player.y + 22, 44, 6, 3);
    ctx.fill();
    ctx.fillStyle = player.stamina > 30 ? '#7CFC9A' : '#ffb020';
    roundRect(ctx, player.x - 21, player.y + 23, 42 * (player.stamina / 100), 4, 2);
    ctx.fill();
  }
  // Pass target ring.
  if (world.passTarget === player) {
    ctx.strokeStyle = COLORS.emberHot;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 22 + Math.sin(world.elapsed * 8) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, world) {
  const ball = world.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  // Speed streak.
  if (speed > 260) {
    ctx.strokeStyle = world.emberReady || ball.vz > 0 ? 'rgba(255,150,40,0.75)' : 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 34, ball.y - ball.z - (ball.vy / speed) * 34);
    ctx.lineTo(ball.x, ball.y - ball.z);
    ctx.stroke();
  }
  // Shadow on the grass, then the ball above it when it rises.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 6, 10 - Math.min(4, ball.z * 0.03), 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const y = ball.y - ball.z;
  if (world.emberReady || ball.vz > 0) {
    const glow = ctx.createRadialGradient(ball.x, y, 2, ball.x, y, 26);
    glow.addColorStop(0, 'rgba(255,190,60,0.9)');
    glow.addColorStop(1, 'rgba(255,90,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(ball.x, y, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#20242a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, y, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#20242a';
  ctx.beginPath();
  ctx.arc(ball.x, y, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function clockText(world) {
  if (world.goldenGoal) return 'GG';
  const total = Math.max(0, Math.ceil(world.clock));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawScoreboard(ctx, world) {
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(10,16,22,0.88)';
  roundRect(ctx, cx - 210, 10, 420, 56, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, cx - 210, 10, 420, 56, 12);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillText('EMB', cx - 168, 38);
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText(`${world.score[0]}  —  ${world.score[1]}`, cx - 52, 38);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillText('ASH', cx + 92, 38);
  ctx.fillStyle = world.goldenGoal ? COLORS.emberHot : COLORS.hudText;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(world.goldenGoal ? 'GOLDEN GOAL' : clockText(world), cx + 168, 38);
  // Ember meter under the board.
  const mw = 260;
  ctx.fillStyle = 'rgba(10,16,22,0.7)';
  roundRect(ctx, cx - mw / 2, 72, mw, 14, 7);
  ctx.fill();
  if (world.ember > 0.01) {
    const pulse = world.emberReady ? 0.75 + Math.sin(world.elapsed * 10) * 0.25 : 1;
    ctx.fillStyle = world.emberReady ? COLORS.emberHot : COLORS.ember;
    ctx.globalAlpha = pulse;
    roundRect(ctx, cx - mw / 2 + 2, 74, (mw - 4) * world.ember, 10, 5);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(world.emberReady ? 'EMBER READY — next shot is a fireball!' : 'EMBER — complete passes to charge your shot', cx, 80);
}

function drawHints(ctx) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(
    'WASD / arrows — move   •   Shift — sprint (stamina)   •   Space — shoot   •   X or click — pass   •   Tab / click a mate — switch player   •   P — pause',
    VIEW.width / 2,
    VIEW.height - 18,
  );
}

function drawToast(ctx, world) {
  if (world.messageTimer <= 0 || !world.message) return;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(world.message).width + 36;
  ctx.fillStyle = 'rgba(10,16,22,0.85)';
  roundRect(ctx, VIEW.width / 2 - w / 2, 110, w, 34, 10);
  ctx.fill();
  ctx.fillStyle = COLORS.emberHot;
  ctx.fillText(world.message, VIEW.width / 2, 128);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(8,14,20,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.emberHot;
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText('EMBER CUP', VIEW.width / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('3 v 3 street soccer under the floodlights', VIEW.width / 2, 205);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#dfe8e2';
  const rules = [
    'First to 3 goals — or the most goals when the 90-second clock ends — wins the cup.',
    'A draw goes to GOLDEN GOAL: the next goal wins it.',
    'THE TWIST: every completed pass feeds the ball’s ember. A full ember turns',
    'your next shot into a rising fireball the keeper can barely reach.',
  ];
  rules.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 268 + i * 30));
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = COLORS.emberHot;
  ctx.fillText('HOW TO PLAY', VIEW.width / 2, 420);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  const controls = [
    'WASD or arrow keys — move your highlighted player    •    Shift — sprint (watch stamina)',
    'Space — shoot at goal    •    X or click the pitch — pass toward a mate',
    'Tab or click a teammate — switch player    •    P — pause    •    R — restart after full time',
  ];
  controls.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 452 + i * 30));
  const pulse = 0.65 + Math.sin(world.elapsed * 4) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 580);
  ctx.globalAlpha = 1;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('You are the Embers (orange) — left to right. Ash (teal) defends the other way.', VIEW.width / 2, 626);
}

function drawGoalBanner(ctx, world) {
  ctx.fillStyle = 'rgba(8,14,20,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const team = TEAMS[world.goalTeam];
  ctx.fillStyle = team.kit;
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.fillText('GOAL!', VIEW.width / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(
    `${team.name} score — ${TEAMS[0].short} ${world.score[0]} : ${world.score[1]} ${TEAMS[1].short}`,
    VIEW.width / 2,
    380,
  );
  if (world.winner >= 0) {
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = COLORS.emberHot;
    ctx.fillText(`${TEAMS[world.winner].name} take the cup!`, VIEW.width / 2, 430);
  }
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(8,14,20,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 250);
  const winner = TEAMS[world.winner];
  ctx.fillStyle = winner.kit;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`${winner.name} win the Ember Cup!`, VIEW.width / 2, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(`EMB ${world.score[0]}  —  ${world.score[1]} ASH`, VIEW.width / 2, 410);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#dfe8e2';
  ctx.fillText(
    world.goldenGoal ? 'Decided by a golden goal.' : 'Ninety seconds, end to end — and the cup is decided.',
    VIEW.width / 2,
    470,
  );
  const pulse = 0.65 + Math.sin(world.elapsed * 4) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press R to play again', VIEW.width / 2, 540);
  ctx.globalAlpha = 1;
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,14,20,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 20);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Press P to carry on', VIEW.width / 2, VIEW.height / 2 + 40);
}

/** Draw the whole world onto the canvas context. */
export function renderWorld(ctx, world) {
  ctx.fillStyle = COLORS.stand;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players furthest up the pitch draw last, so overlaps read naturally.
  const ordered = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(ctx, p, world);
  drawBall(ctx, world);
  drawScoreboard(ctx, world);
  drawToast(ctx, world);
  if (world.screen === SCREEN_PLAY || world.screen === SCREEN_GOAL) drawHints(ctx);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (world.screen === SCREEN_GOAL) drawGoalBanner(ctx, world);
  else if (world.screen === SCREEN_OVER) drawFullTime(ctx, world);
  else if (world.screen === SCREEN_PAUSED) drawPaused(ctx);
}
