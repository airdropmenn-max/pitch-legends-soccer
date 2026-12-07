// Pitch Legends — every tuning number, colour and team in one place.
// The game renders a fixed 1280x720 logical frame; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** A match lasts two minutes of playing time; the clock pauses for goals and throw-ins. */
export const MATCH_SECONDS = 120;

/** The pitch sits between two crowd stands; goals stand outside its left and right edges. */
export const PITCH = { x: 40, y: 72, width: 1200, height: 576 };
export const PITCH_RIGHT = PITCH.x + PITCH.width;
export const PITCH_BOTTOM = PITCH.y + PITCH.height;
export const PITCH_CENTRE_X = PITCH.x + PITCH.width / 2;
export const PITCH_CENTRE_Y = PITCH.y + PITCH.height / 2;

/** The goal mouth, centred on the pitch's middle line. */
export const GOAL = { mouth: 150, depth: 26, post: 5 };
export const GOAL_TOP = PITCH_CENTRE_Y - GOAL.mouth / 2;
export const GOAL_BOTTOM = PITCH_CENTRE_Y + GOAL.mouth / 2;

/** Two original clubs. Comets attack left-to-right; Falcons right-to-left. */
export const TEAMS = [
  { name: 'COMETS', short: 'COM', colour: '#e63946', trim: '#ffffff', dark: '#8f1d27', attack: 1 },
  { name: 'FALCONS', short: 'FAL', colour: '#2a6fd6', trim: '#ffd166', dark: '#173f7d', attack: -1 },
];

/** Roles in the 1-2-2 formation each side lines up in. */
export const ROLES = ['GK', 'DF', 'DF', 'FW', 'FW'];

export const PLAYER = {
  radius: 13,
  walkSpeed: 215,
  sprintSpeed: 305,
  acceleration: 1900,
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 22,
  exhaustedBelow: 12,
  /** How close a player must be to trap a loose ball. */
  trapRadius: 26,
  /** How close an opponent must be to try a tackle. */
  tackleRadius: 24,
  tackleCooldown: 1.1,
  tackleChance: 0.45,
};

export const BALL = {
  radius: 11,
  /** Rolling friction, px/s^2, while the ball is on the grass. */
  friction: 380,
  passSpeed: 560,
  shotSpeed: 660,
  /** Loft above this at the goal line sails over the bar: no goal, goal kick. */
  barHeight: 26,
  gravity: 520,
  /** A shot's loft peaks between these heights. */
  shotLoftMin: 8,
  shotLoftMax: 34,
};

export const KEEPER = {
  /** Seconds a keeper waits before reacting to a shot. */
  reactionMin: 0.10,
  reactionMax: 0.26,
  diveSpeed: 600,
  /** How far off his line a keeper may stray while the ball is near. */
  patrol: 46,
};

export const BALL_BOY = { speed: 390, pickupPause: 0.45 };

export const CROWD = { rowsTop: 3, rowsBottom: 3, dotGap: 17 };

export const PALETTE = {
  grassA: '#3f9e4d',
  grassB: '#379147',
  line: 'rgba(255,255,255,0.92)',
  stand: '#232838',
  standEdge: '#171b28',
  crowd: ['#f2c94c', '#e63946', '#ffffff', '#2a6fd6', '#ff8c42', '#9b5de5'],
  net: 'rgba(255,255,255,0.85)',
  post: '#f4f6f8',
  panel: 'rgba(12,16,28,0.88)',
  panelEdge: '#ffffff',
  text: '#f4f6f8',
  muted: '#aab3c5',
  accent: '#ffd166',
  ball: '#f8f9fa',
  shadow: 'rgba(0,0,0,0.30)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'pitch-legends.best';
