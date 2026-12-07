// The match itself: the state machine (title, play, goal banner, full time),
// kick-offs, goals, the clock, the ember charge and stamina. It owns the
// world object that physics, AI and rendering all read.

import {
  BALL,
  EMBER,
  FORMATION,
  GOAL,
  PITCH,
  PLAYER,
  RULES,
  TEAMS,
} from './config.js';
import { attackGoalX, decideMove, nearestPlayer, ownGoalX, pickPassTarget, shotSpread } from './ai.js';
import { dribbleContact, distance, separateBodies, stepBall, stepPlayer } from './physics.js';
import { makeRandom } from './random.js';
import { isHeld, moveVector, wasPressed } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSED = 'paused';

const GOAL_BANNER_SECONDS = 2.6;

function makePlayer(team, role, num) {
  return {
    team,
    role,
    num,
    x: PITCH.centerX,
    y: PITCH.centerY,
    vx: 0,
    vy: 0,
    stamina: PLAYER.staminaMax,
    controlled: false,
    flash: 0,
    kickCooldown: 0,
  };
}

/** A fresh world for a match, seeded so replays stage identically. */
export function createWorld(seed) {
  const world = {
    rng: makeRandom(seed),
    players: [],
    ball: { x: PITCH.centerX, y: PITCH.centerY, vx: 0, vy: 0, z: 0, vz: 0 },
    score: [0, 0],
    clock: RULES.matchSeconds,
    screen: SCREEN_TITLE,
    pausedFrom: SCREEN_PLAY,
    goalTimer: 0,
    goalTeam: 0,
    winner: -1,
    goldenGoal: false,
    ember: 0,
    emberReady: false,
    possession: 0,
    kickoffTeam: 0,
    passTarget: null,
    passFrom: null,
    crowd: 0.2,
    message: '',
    messageTimer: 0,
    events: [],
    controlledIndex: 2,
    elapsed: 0,
  };
  for (let team = 0; team < 2; team += 1) {
    world.players.push(makePlayer(team, 'GK', 1));
    world.players.push(makePlayer(team, 'DF', 4));
    world.players.push(makePlayer(team, 'FW', 9));
  }
  resetKickoff(world, 0);
  world.players[2].controlled = true; // the player's forward starts on the ball
  return world;
}

/** Line everyone up and put the ball on the spot for `team` to kick off. */
export function resetKickoff(world, team) {
  world.kickoffTeam = team;
  for (const p of world.players) {
    const dir = TEAMS[p.team].attack;
    const spot = FORMATION[p.role];
    p.x = PITCH.left + (dir > 0 ? spot.along * PITCH.width : (1 - spot.along) * PITCH.width);
    p.y = PITCH.top + spot.across * PITCH.height;
    p.vx = 0;
    p.vy = 0;
  }
  const kicker = world.players.find((p) => p.team === team && p.role === 'FW');
  kicker.x = PITCH.centerX - TEAMS[team].attack * 30;
  kicker.y = PITCH.centerY;
  world.ball.x = PITCH.centerX;
  world.ball.y = PITCH.centerY;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.passTarget = null;
  world.passFrom = null;
  world.controlledIndex = world.players.indexOf(kicker);
  for (const p of world.players) p.controlled = p === kicker;
}

/** The player the human is driving right now. */
export function controlledPlayer(world) {
  return world.players[world.controlledIndex];
}

/** Hand control to another teammate (Tab, or clicking them on the pitch). */
export function switchControl(world, player) {
  for (const p of world.players) p.controlled = false;
  player.controlled = true;
  world.controlledIndex = world.players.indexOf(player);
}

/** Aim a shot at the goal a team attacks, spread across the mouth. */
function shootAtGoal(world, shooter) {
  const goalX = attackGoalX(shooter.team);
  const targetY = PITCH.centerY + shotSpread(world.rng);
  const dx = goalX - world.ball.x;
  const dy = targetY - world.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const emberShot = world.ember >= 1;
  const speed = emberShot ? EMBER.shotSpeed : EMBER.normalShotSpeed;
  world.ball.vx = (dx / d) * speed;
  world.ball.vy = (dy / d) * speed;
  if (emberShot) {
    world.ball.vz = EMBER.shotRise;
    world.ember = 0;
    world.emberReady = false;
    world.events.push('ember-shot');
  } else {
    world.events.push('kick');
  }
  world.passTarget = null;
  world.possession = shooter.team;
}

/** Pass toward a point: the ball travels there and the ember grows on receipt. */
function passBall(world, passer, targetX, targetY) {
  const dx = targetX - world.ball.x;
  const dy = targetY - world.ball.y;
  const d = Math.hypot(dx, dy);
  if (d < 8) return;
  world.ball.vx = (dx / d) * EMBER.passSpeed;
  world.ball.vy = (dy / d) * EMBER.passSpeed;
  world.passFrom = passer;
  world.passTarget = nearestPlayer(world.players, passer.team, { x: targetX, y: targetY });
  world.events.push('kick');
  world.possession = passer.team;
}

/** A goal has just been scored by `team`: banner, crowd, and the aftermath. */
function onGoal(world, team) {
  world.score[team] += 1;
  world.goalTeam = team;
  world.crowd = 1;
  world.events.push('goal');
  world.ember = 0;
  world.emberReady = false;
  const winsNow = world.score[team] >= RULES.winGoals || world.goldenGoal;
  if (winsNow) {
    world.winner = team;
    world.screen = SCREEN_GOAL;
    world.goalTimer = GOAL_BANNER_SECONDS;
  } else {
    world.screen = SCREEN_GOAL;
    world.goalTimer = GOAL_BANNER_SECONDS;
  }
}

/** Full time: a winner, or golden goal when the scores are level. */
function onFullTime(world) {
  if (world.score[0] === world.score[1]) {
    world.goldenGoal = true;
    world.clock = 0;
    world.message = 'GOLDEN GOAL — next goal wins it!';
    world.messageTimer = 3;
    world.events.push('whistle');
    return;
  }
  world.winner = world.score[0] > world.score[1] ? 0 : 1;
  world.screen = SCREEN_OVER;
  world.events.push('whistle');
}

/** One tick of the match. `input` is the keyboard/mouse state (may be null). */
export function stepWorld(world, input, dt) {
  world.elapsed += dt;
  if (world.messageTimer > 0) world.messageTimer -= dt;
  if (world.crowd > 0.15) world.crowd = Math.max(0.15, world.crowd - dt * 0.25);

  if (world.screen === SCREEN_TITLE) {
    if (input && (wasPressed(input, 'start') || input.mouse.clicked)) {
      world.screen = SCREEN_PLAY;
      world.events.push('whistle');
    }
    return;
  }

  if (world.screen === SCREEN_OVER) {
    if (input && wasPressed(input, 'restart')) {
      const seed = Math.floor(world.rng() * 1e9);
      const fresh = createWorld(seed);
      Object.assign(world, fresh);
      world.screen = SCREEN_PLAY;
    }
    return;
  }

  if (world.screen === SCREEN_PAUSED) {
    if (input && (wasPressed(input, 'pause') || wasPressed(input, 'start'))) {
      world.screen = world.pausedFrom;
    }
    return;
  }

  if (world.screen === SCREEN_GOAL) {
    world.goalTimer -= dt;
    if (world.goalTimer <= 0) {
      if (world.winner >= 0) {
        world.screen = SCREEN_OVER;
      } else {
        resetKickoff(world, 1 - world.goalTeam);
        world.screen = SCREEN_PLAY;
      }
    }
    return;
  }

  // SCREEN_PLAY from here on.
  if (input && wasPressed(input, 'pause')) {
    world.pausedFrom = SCREEN_PLAY;
    world.screen = SCREEN_PAUSED;
    return;
  }

  if (!world.goldenGoal) {
    world.clock -= dt;
    if (world.clock <= 0) {
      world.clock = 0;
      onFullTime(world);
      if (world.screen !== SCREEN_PLAY) return;
    }
  }

  const me = controlledPlayer(world);
  const ball = world.ball;

  // --- the human's player -------------------------------------------------
  const move = input ? moveVector(input) : { x: 0, y: 0 };
  const sprinting = input && isHeld(input, 'sprint') && me.stamina > 1 && (move.x !== 0 || move.y !== 0);
  const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  if (sprinting) me.stamina = Math.max(0, me.stamina - PLAYER.sprintDrain * dt);
  else me.stamina = Math.min(PLAYER.staminaMax, me.stamina + PLAYER.staminaRegen * dt);
  stepPlayer(me, move.x, move.y, speed, dt);

  // --- everyone else ------------------------------------------------------
  for (const p of world.players) {
    if (p === me) continue;
    if (p.kickCooldown > 0) p.kickCooldown -= dt;
    const decision = decideMove(p, world);
    const pSpeed = p.role === 'GK' ? PLAYER.walkSpeed * 1.05 : PLAYER.walkSpeed * 0.92;
    stepPlayer(p, decision.x, decision.y, pSpeed, dt);
    // Kicks are paced: a short cooldown after each one, so a player who has
    // just shot or passed dribbles for a moment instead of booting it again.
    if (p.kickCooldown <= 0 && distance(p, ball) < PLAYER.kickRange + 6) {
      if (decision.shoot) {
        shootAtGoal(world, p);
        p.kickCooldown = 0.35;
      } else if (decision.passTo) {
        passBall(world, p, decision.passTo.x, decision.passTo.y);
        p.kickCooldown = 0.35;
      }
    }
  }

  // Bodies never overlap.
  for (let i = 0; i < world.players.length; i += 1) {
    for (let j = i + 1; j < world.players.length; j += 1) {
      separateBodies(world.players[i], world.players[j]);
    }
  }

  // --- the ball -----------------------------------------------------------
  for (const p of world.players) {
    if (dribbleContact(p, ball)) {
      world.possession = p.team;
      // A pass arriving at its target feeds the ember.
      if (world.passTarget === p && world.passFrom && world.passFrom.team === p.team) {
        world.ember = Math.min(1, world.ember + EMBER.perPass);
        if (world.ember >= 1) world.emberReady = true;
        world.message = world.ember >= 1 ? 'EMBER READY — shoot!' : 'Pass complete — ember grows';
        world.messageTimer = 1.4;
        world.events.push('pass');
        world.passTarget = null;
        world.passFrom = null;
      }
    }
  }
  const goal = stepBall(ball, dt);
  if (goal === 'goal-left') onGoal(world, 1);
  else if (goal === 'goal-right') onGoal(world, 0);
  if (world.screen !== SCREEN_PLAY) return;

  // The ember fades while the ball is loose and nobody is linking passes.
  if (!world.passTarget && world.ember > 0) {
    world.ember = Math.max(0, world.ember - EMBER.decay * dt);
    if (world.ember < 1) world.emberReady = false;
  }

  // --- the human's kicks --------------------------------------------------
  if (!input) return;
  const nearBall = distance(me, ball) < PLAYER.kickRange;
  if (nearBall && wasPressed(input, 'shoot')) shootAtGoal(world, me);
  if (nearBall && wasPressed(input, 'pass')) {
    const target = pickPassTarget(me, world);
    if (target) passBall(world, me, target.x, target.y);
  }
  if (wasPressed(input, 'switchPlayer')) {
    // Tab cycles to the nearest outfield mate — the keeper stays on the line.
    const mates = world.players.filter((p) => p.team === 0 && p.role !== 'GK');
    const next = nearestPlayer(mates, 0, ball);
    if (next && next !== me) switchControl(world, next);
  }
  if (input.mouse.clicked) {
    const { clickX, clickY } = input.mouse;
    const clickedMate = world.players.find(
      (p) => p.team === 0 && distance(p, { x: clickX, y: clickY }) < 30,
    );
    if (clickedMate && clickedMate !== me) {
      switchControl(world, clickedMate);
    } else if (nearBall) {
      passBall(world, me, clickX, clickY);
    }
  }

  // When the other team wins the ball, control jumps to the nearest outfield
  // defender — never the keeper, who stays on the line.
  const mates = world.players.filter((p) => p.team === 0 && p.role !== 'GK');
  const nearestMate = nearestPlayer(mates, 0, ball);
  if (world.possession === 1 && nearestMate && nearestMate !== me && distance(me, ball) > 190) {
    switchControl(world, nearestMate);
  }
}
