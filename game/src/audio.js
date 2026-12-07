// Small sounds, synthesised with WebAudio — no audio files, nothing fetched.
// The context is created on the first user gesture; until then the game is
// silent, which is also how the headless screenshot runs stay quiet.

let audio = null;

function ensureAudio() {
  if (audio) return audio;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio = new Ctx();
  } catch {
    audio = null;
  }
  return audio;
}

/** Unlock audio from a user gesture (call from keydown / mousedown). */
export function unlockAudio() {
  const ctx = ensureAudio();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone(freqFrom, freqTo, seconds, type, gainValue) {
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), ctx.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  } catch {
    // Sound is garnish; a failure here must never stop the game.
  }
}

function cheerNoise(seconds) {
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  } catch {
    // As above: never let sound break the game.
  }
}

/** Play the sound for one of the match's named events. */
export function playEvent(name) {
  if (name === 'kick') tone(180, 70, 0.09, 'sine', 0.25);
  else if (name === 'pass') tone(520, 640, 0.07, 'triangle', 0.12);
  else if (name === 'ember-shot') {
    tone(300, 900, 0.22, 'sawtooth', 0.16);
    tone(140, 60, 0.18, 'sine', 0.3);
  } else if (name === 'goal') {
    cheerNoise(1.4);
    tone(660, 660, 0.16, 'square', 0.1);
    setTimeout(() => tone(880, 880, 0.2, 'square', 0.1), 160);
  } else if (name === 'whistle') {
    tone(2200, 2200, 0.16, 'square', 0.08);
    setTimeout(() => tone(2200, 2200, 0.3, 'square', 0.08), 200);
  }
}
