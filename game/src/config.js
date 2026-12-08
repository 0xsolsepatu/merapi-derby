// Merapi Derby: the numbers the whole game agrees on. Pitch coordinates are the
// world: x grows toward the Volcanoes' goal (right), y grows downward.
export const VIEW = { width: 1280, height: 800 };
export const PITCH = { x: 140, y: 100, width: 1000, height: 600 };
export const GOAL = { mouth: 150, depth: 26 };
export const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;
export const PLAYER_R = 13;
export const BALL_R = 7;
export const KICKOFF_PAUSE = 1.0;
export const GOAL_BANNER = 2.2;
export const BEST_KEY = 'merapi-derby-best-goals';

export const TEAMS = [
  {
    name: 'MERAPI VOLCANOES',
    short: 'MERAPI',
    color: '#e8491d',
    dark: '#a92f10',
    trim: '#ffd23e',
    attack: 1, // shoots toward +x
  },
  {
    name: 'JAKARTA MONSOON',
    short: 'MONSOON',
    color: '#1d7ae8',
    dark: '#0f4d99',
    trim: '#7dd7ff',
    attack: -1, // shoots toward -x
  },
];

// Speeds are pitch units per second.
export const SPEED = {
  human: 205,
  ai: 178,
  goalkeeper: 152,
  sprint: 1.35,
};
export const BALL = {
  maxSpeed: 560,
  damping: 0.42, // velocity kept after one second of rolling
  wallBounce: 0.62,
  shootPower: 530,
  passPower: 390,
  dribblePush: 150,
};
export const AI = {
  shootRange: 380,
  shootAimError: 26,
  chaseRadius: 9999,
};
