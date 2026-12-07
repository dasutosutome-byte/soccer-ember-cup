// The brains for every player the human is not driving: teammates holding a
// shape and offering for a pass, opponents pressing the ball, and keepers
// guarding their line. One function per role, all reading the same world.

import { FORMATION, GOAL, PITCH, PLAYER, TEAMS, WIDE_SPOTS } from './config.js';
import { distance } from './physics.js';
import { chance, range } from './random.js';

/** The goal a team attacks (the far end from its own line). */
export function attackGoalX(team) {
  return TEAMS[team].attack > 0 ? PITCH.right : PITCH.left;
}

/** The goal a team defends. */
export function ownGoalX(team) {
  return TEAMS[team].attack > 0 ? PITCH.left : PITCH.right;
}

/** The nearest player of a team to a point. */
export function nearestPlayer(players, team, point) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.team !== team) continue;
    const d = distance(p, point);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** Which side of the pitch the ball is on, as a fraction 0 (own goal) to 1. */
function ballAlong(team, ball) {
  const along = (ball.x - PITCH.left) / PITCH.width;
  return TEAMS[team].attack > 0 ? along : 1 - along;
}

/**
 * Where a player should stand when the ball is elsewhere: their formation
 * spot, shifted up the pitch as the ball advances, so the team keeps its
 * shape instead of chasing as a pack.
 */
export function formationSpot(player, ball) {
  const team = player.team;
  const dir = TEAMS[team].attack;
  const base = FORMATION[player.role];
  const wide = player.role === 'DF' ? WIDE_SPOTS[player.num % WIDE_SPOTS.length] : null;
  const spot = wide ?? base;
  const shift = (ballAlong(team, ball) - 0.5) * PITCH.width * 0.35;
  const x = PITCH.left + (dir > 0 ? spot.along * PITCH.width : (1 - spot.along) * PITCH.width) + dir * shift;
  const y = PITCH.top + spot.across * PITCH.height;
  return { x, y };
}

/**
 * A keeper's spot: on the line between the posts, sliding across to cover the
 * ball's angle, and rushing out a little when a shot is coming in fast.
 */
export function keeperSpot(player, ball) {
  const goalX = ownGoalX(player.team);
  const dir = TEAMS[player.team].attack;
  const cover = (ball.y - PITCH.centerY) * 0.45;
  let x = goalX + dir * 34;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const incoming = ballSpeed > 420 && Math.sign(ball.vx) === dir;
  if (incoming) x += dir * 26;
  return { x, y: PITCH.centerY + cover };
}

/**
 * Decide where an AI player runs this tick. Returns a move vector and whether
 * the player should shoot (only the closest attacker to a loose ball does).
 * `world` carries players, ball and the seeded rng.
 */
export function decideMove(player, world) {
  const { ball, players, rng } = world;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const toBall = { x: ball.x - player.x, y: ball.y - player.y };
  const distBall = Math.hypot(toBall.x, toBall.y);
  // Who presses the ball: the nearest outfielder. The keeper only counts as
  // "closest" when the ball is right in front of their own goal — otherwise a
  // keeper standing near the ball would leave it pinned between bodies while
  // the outfielders hold their shape and nobody ever clears it.
  const outfield = players.filter((p) => p.team === player.team && p.role !== 'GK');
  const closestOutfield = nearestPlayer(outfield, player.team, ball) === player;
  const ballNearOwnGoal = Math.abs(ball.x - ownGoalX(player.team)) < 240;
  const closest = player.role === 'GK' ? ballNearOwnGoal : closestOutfield;

  // The keeper never leaves the box unless the ball is dead in front of them.
  if (player.role === 'GK') {
    // Step out and claim a loose ball in front of the goal, instead of
    // watching it sit against the line while an attacker leans on it.
    if (closest && distBall < 90) {
      if (distBall < PLAYER.kickRange + 6) return { x: 0, y: 0, shoot: true, passTo: null };
      return { x: toBall.x / distBall, y: toBall.y / distBall, shoot: false, passTo: null };
    }
    const spot = keeperSpot(player, ball);
    const dx = spot.x - player.x;
    const dy = spot.y - player.y;
    const d = Math.hypot(dx, dy);
    // A ball at the keeper's feet gets cleared upfield, never sat on.
    if (closest && distBall < PLAYER.kickRange + 6) return { x: 0, y: 0, shoot: true, passTo: null };
    if (d < 4) return { x: 0, y: 0, shoot: false, passTo: null };
    return { x: dx / d, y: dy / d, shoot: false, passTo: null };
  }

  // Closest player presses the ball; everyone else holds the shape.
  let target;
  if (closest) {
    // Run at where the ball will be, not where it is, when it is moving.
    const lead = Math.min(0.35, distBall / Math.max(1, ballSpeed));
    target = { x: ball.x + ball.vx * lead, y: ball.y + ball.vy * lead };
  } else if (player.team === 0 && world.possession === 0) {
    // A teammate of the player offers for a pass: drift into space ahead.
    const spot = formationSpot(player, ball);
    target = { x: spot.x + TEAMS[0].attack * 40, y: spot.y };
  } else {
    target = formationSpot(player, ball);
  }
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) return { x: 0, y: 0, shoot: false, passTo: null };

  // The closest attacker with the ball at their feet shoots when in range of
  // the goal; anywhere else, they look for a forward pass instead of booting
  // it long — a clearance every touch turns the match into ping-pong and no
  // attack ever gets built. Both are returned, not acted on: the match loop
  // paces kicks with a short cooldown so a player dribbles first.
  const along = ballAlong(player.team, ball);
  const goalDist = Math.abs(attackGoalX(player.team) - ball.x);
  const shoot =
    closest &&
    distBall < PLAYER.kickRange + 6 &&
    along > 0.62 &&
    goalDist < 430 &&
    chance(rng, 0.65);
  let passTo = null;
  if (!shoot && closest && distBall < PLAYER.kickRange + 6 && along <= 0.62) {
    const target = pickPassTarget(player, world);
    if (target && (target.x - player.x) * TEAMS[player.team].attack > 40) passTo = target;
  }
  return { x: dx / d, y: dy / d, shoot, passTo };
}

/**
 * Pick the best teammate to pass to: the one furthest up the pitch who is
 * also reasonably open (no opponent within 60px), preferring a forward run.
 */
export function pickPassTarget(passer, world) {
  const { players, ball } = world;
  const dir = TEAMS[passer.team].attack;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of players) {
    if (mate.team !== passer.team || mate === passer) continue;
    const forward = (mate.x - passer.x) * dir;
    let nearestFoe = Infinity;
    for (const foe of players) {
      if (foe.team === passer.team) continue;
      nearestFoe = Math.min(nearestFoe, distance(mate, foe));
    }
    const score = forward * 1.4 + Math.min(120, nearestFoe) - distance(mate, ball) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** A little wobble so AI shots do not all hit the same spot. */
export function shotSpread(rng) {
  return range(rng, -GOAL.halfHeight * 0.55, GOAL.halfHeight * 0.55);
}
