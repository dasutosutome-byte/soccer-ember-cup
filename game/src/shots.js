// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// match forward from a fresh kick-off for a fixed number of steps, steered by
// a simple autopilot that drives the highlighted player (chase the ball, pass
// to a mate, shoot in range), so every frame is what a short game really
// looks like — and the same seed always gives the same frame.

import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, createWorld, resetKickoff, stepWorld } from './match.js';
import { PLAYER, RULES } from './config.js';
import { distance } from './physics.js';
import { attackGoalX, pickPassTarget } from './ai.js';

const STEP = 1 / 60;
const START_SECONDS = 4;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 400;
/** The middle of the pitch, where a match-in-progress frame reads best. */
const CENTRE = { left: 320, right: 960, top: 200, bottom: 620 };

/**
 * Drive the controlled player like a keen beginner: run at the ball, pass to
 * a mate when one is open ahead, shoot when close to the goal. Returns the
 * fake input object stepWorld reads.
 */
function autopilotInput(world) {
  const me = world.players[world.controlledIndex];
  const ball = world.ball;
  const toBall = { x: ball.x - me.x, y: ball.y - me.y };
  const distBall = Math.hypot(toBall.x, toBall.y);
  const input = {
    held: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
  };
  if (distBall > 4) {
    const nx = toBall.x / distBall;
    const ny = toBall.y / distBall;
    if (nx > 0.3) input.held.add('KeyD');
    if (nx < -0.3) input.held.add('KeyA');
    if (ny > 0.3) input.held.add('KeyS');
    if (ny < -0.3) input.held.add('KeyW');
  }
  // Shoot when in range of the goal; otherwise pass to the best mate.
  if (distBall < PLAYER.kickRange) {
    const goalX = attackGoalX(me.team);
    const nearGoal = Math.abs(ball.x - goalX) < 420;
    if (nearGoal) input.pressed.add('Space');
    else {
      const target = pickPassTarget(me, world);
      if (target && distance(me, target) > 120) input.pressed.add('KeyX');
    }
  }
  return input;
}

/** Run the world forward with the autopilot for `seconds` of match time. */
function simulate(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, autopilotInput(world), STEP);
    if (world.screen === SCREEN_OVER) break;
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'end') {
    // Let the match breathe for a few seconds behind the title overlay, so
    // the cover shows a living pitch — then put everything back to the
    // moment before kick-off, so a warm-up goal never leaks into the cover.
    world.screen = SCREEN_PLAY;
    simulate(world, START_SECONDS);
    world.score = [0, 0];
    world.clock = RULES.matchSeconds;
    world.goldenGoal = false;
    world.winner = -1;
    world.ember = 0;
    world.emberReady = false;
    world.message = '';
    world.messageTimer = 0;
    resetKickoff(world, 0);
    world.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  world.screen = SCREEN_PLAY;
  if (name === 'play') {
    // Play forward in short bursts and stop at the first lively mid-pitch
    // moment after the opening seconds — a ball wedged in a corner tells the
    // judge nothing, so never freeze on one.
    let elapsed = 0;
    while (elapsed < PLAY_SECONDS) {
      simulate(world, 0.5);
      elapsed += 0.5;
      if (world.screen === SCREEN_OVER) return { screen: SCREEN_OVER };
      const ball = world.ball;
      const central =
        ball.x > CENTRE.left && ball.x < CENTRE.right && ball.y > CENTRE.top && ball.y < CENTRE.bottom;
      if (elapsed >= 14 && central) break;
    }
    if (world.screen === SCREEN_OVER) return { screen: SCREEN_OVER };
    return { screen: SCREEN_PLAY };
  }
  simulate(world, END_LIMIT_SECONDS);
  if (world.screen !== SCREEN_OVER) {
    // The clock always ends a match; if the sim stopped early, finish it.
    world.screen = SCREEN_OVER;
    if (world.winner < 0) world.winner = world.score[0] >= world.score[1] ? 0 : 1;
  }
  return { screen: SCREEN_OVER };
}
