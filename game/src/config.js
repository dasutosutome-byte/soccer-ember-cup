// Ember Cup: every number that tunes the match lives here, so the rules can be
// read (and tweaked) in one place. The canvas is a fixed 1280x800 stage; the
// pitch sits inside it with room at the top for the scoreboard and at the
// bottom for the control hints.

export const VIEW = { width: 1280, height: 800 };

// The pitch rectangle, in canvas pixels. Goals sit on its left and right edges.
export const PITCH = {
  left: 76,
  top: 104,
  right: 1204,
  bottom: 716,
};
PITCH.width = PITCH.right - PITCH.left;
PITCH.height = PITCH.bottom - PITCH.top;
PITCH.centerX = (PITCH.left + PITCH.right) / 2;
PITCH.centerY = (PITCH.top + PITCH.bottom) / 2;

// The goal mouth, centred on each end line.
export const GOAL = { halfHeight: 82, depth: 26 };

export const BALL = { radius: 9, friction: 0.55, maxSpeed: 1050 };

export const PLAYER = {
  radius: 15,
  walkSpeed: 265,
  sprintSpeed: 345,
  accel: 2400,
  kickRange: 36,
  staminaMax: 100,
  sprintDrain: 26, // stamina per second while sprinting
  staminaRegen: 15, // stamina per second while not sprinting
};

// The match rules: first to WIN_GOALS ends it early, otherwise the most goals
// when MATCH_SECONDS runs out wins; a draw goes to golden goal.
export const RULES = {
  matchSeconds: 90,
  winGoals: 3,
  teamSize: 3,
};

// The twist: every completed pass feeds the ball's ember. A full ember makes
// the next shot an ember shot: faster, rising, and harder for the keeper.
export const EMBER = {
  perPass: 0.34,
  decay: 0.05, // ember lost per second while nobody holds a pass together
  shotSpeed: 980,
  shotRise: 150, // visual arc height, pixels
  normalShotSpeed: 720,
  passSpeed: 500,
};

// The two teams. Team 0 (the player) attacks to the right; team 1 to the left.
export const TEAMS = [
  {
    name: 'Embers',
    short: 'EMB',
    kit: '#ff5a1f',
    kitDark: '#c73e08',
    trim: '#ffd23f',
    attack: 1, // +1 means attacking the right-hand goal
  },
  {
    name: 'Ash',
    short: 'ASH',
    kit: '#1f9d8a',
    kitDark: '#0f6a5c',
    trim: '#e8f6f3',
    attack: -1,
  },
];

// Where each role lines up for kick-off, as a fraction of the pitch from the
// team's own goal line (0) to the opponent's (1), and across the pitch (0..1).
export const FORMATION = {
  GK: { along: 0.06, across: 0.5 },
  DF: { along: 0.32, across: 0.5 },
  FW: { along: 0.5, across: 0.5 },
};
// The second and third outfielders spread wide so a pass has somewhere to go.
export const WIDE_SPOTS = [
  { along: 0.38, across: 0.2 },
  { along: 0.38, across: 0.8 },
];

export const COLORS = {
  grassA: '#2f9e44',
  grassB: '#2a8f3c',
  line: 'rgba(255,255,255,0.85)',
  stand: '#1d2733',
  crowd: ['#ffd23f', '#ff5a1f', '#e8f6f3', '#7fb7ff', '#ff8fb2'],
  hud: '#101820',
  hudText: '#f4f7f5',
  ember: '#ff7a00',
  emberHot: '#ffcf3f',
};
