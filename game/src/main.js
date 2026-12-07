// Ember Cup: the loop that ties the match to the page. It reads ?shot= and
// &seed= from the URL (used by the screenshots, and harmless in normal play),
// runs the match at a fixed step, draws every frame, and plays the sounds the
// match raises. The game never fetches anything: every file it loads lives
// under game/.

import { VIEW } from './config.js';
import { createInput, endFrame } from './input.js';
import { SCREEN_OVER, SCREEN_PLAY, createWorld, stepWorld } from './match.js';
import { renderWorld } from './render.js';
import { stageShot } from './shots.js';
import { playEvent, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '7', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 7;
const shot = params.get('shot');

const world = createWorld(seed);
const input = createInput(canvas);

if (shot) {
  // A staged screenshot: play the real match forward, then hold the frame.
  stageShot(shot, world);
} else {
  window.addEventListener('keydown', unlockAudio, { once: true });
  canvas.addEventListener('mousedown', unlockAudio, { once: true });
}

const status = document.getElementById('status');
function announce() {
  if (!status) return;
  const clock = world.goldenGoal ? 'golden goal' : `${Math.max(0, Math.ceil(world.clock))} seconds left`;
  status.textContent =
    world.screen === SCREEN_OVER
      ? `Full time. Embers ${world.score[0]}, Ash ${world.score[1]}.`
      : `Embers ${world.score[0]}, Ash ${world.score[1]}, ${clock}.`;
}

const STEP = 1 / 60;
let last = performance.now();
let accumulator = 0;
let lastAnnounce = 0;

function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!shot) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      stepWorld(world, input, STEP);
      for (const event of world.events) playEvent(event);
      world.events.length = 0;
      endFrame(input);
      accumulator -= STEP;
    }
  } else {
    // Staged frames still tick the clock's display so banners pulse.
    world.elapsed += elapsed;
  }
  renderWorld(ctx, world);
  if (now - lastAnnounce > 4000) {
    lastAnnounce = now;
    announce();
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
