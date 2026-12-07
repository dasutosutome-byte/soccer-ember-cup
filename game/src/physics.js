// The physics step: players run, the ball rolls, bodies collide. Nothing here
// knows about teams or the score — it only moves circles on the pitch and
// bounces the ball off the lines and the goal frames.

import { BALL, GOAL, PITCH, PLAYER } from './config.js';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** Push two overlapping circles apart so players never stand inside each other. */
export function separateBodies(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = PLAYER.radius * 2;
  if (dist === 0 || dist >= min) return;
  const push = (min - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
}

/**
 * Run one player toward a direction at the given speed, with acceleration and
 * a hard clamp to the pitch (players may step into the goal mouth to chase a
 * loose ball, but never past the goal line).
 */
export function stepPlayer(player, dirX, dirY, speed, dt) {
  const targetVx = dirX * speed;
  const targetVy = dirY * speed;
  const rate = Math.min(1, (PLAYER.accel * dt) / Math.max(1, speed));
  player.vx += (targetVx - player.vx) * rate;
  player.vy += (targetVy - player.vy) * rate;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const pad = PLAYER.radius;
  player.x = clamp(player.x, PITCH.left - GOAL.depth + pad, PITCH.right + GOAL.depth - pad);
  player.y = clamp(player.y, PITCH.top + pad, PITCH.bottom - pad);
}

/**
 * Roll the ball one step. It slows with friction, bounces off the touchlines
 * and the goal lines outside the mouth, and reports 'goal-left' / 'goal-right'
 * when it crosses a line inside the mouth. The caller resets after a goal.
 */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const drag = Math.exp(-BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // The ball's rise after an ember shot: it climbs, then settles back down.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  const inMouth = Math.abs(ball.y - PITCH.centerY) < GOAL.halfHeight - BALL.radius;
  if (!inMouth) {
    if (ball.x < PITCH.left + BALL.radius) {
      ball.x = PITCH.left + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.55;
    } else if (ball.x > PITCH.right - BALL.radius) {
      ball.x = PITCH.right - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
  }
  if (ball.y < PITCH.top + BALL.radius) {
    ball.y = PITCH.top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.55;
  } else if (ball.y > PITCH.bottom - BALL.radius) {
    ball.y = PITCH.bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }

  // A goal is the ball crossing a line inside the mouth, net and all.
  if (inMouth && ball.x < PITCH.left - GOAL.depth) return 'goal-left';
  if (inMouth && ball.x > PITCH.right + GOAL.depth) return 'goal-right';
  return null;
}

/**
 * A player meeting the ball: the ball is nudged along with the dribble, and
 * the player is slowed a touch, so running through the ball feels like
 * trapping it rather than passing through it.
 */
export function dribbleContact(player, ball) {
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const dist = Math.hypot(dx, dy);
  const min = PLAYER.radius + BALL.radius;
  if (dist >= min || dist === 0) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = player.x + nx * min;
  ball.y = player.y + ny * min;
  const push = 1.15;
  ball.vx = player.vx * push + nx * 40;
  ball.vy = player.vy * push + ny * 40;
  return true;
}

/** Distance between two points on the pitch. */
export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
