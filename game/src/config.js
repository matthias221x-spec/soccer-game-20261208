// Harbour Lights vs Gull Rock Rovers — tuning, palette, pitch geometry.
// A 5-a-side top-down soccer game. World coordinates: pitch 1200 x 620.
export const PITCH = { w: 1200, h: 620, goalHalf: 95, goalDepth: 30 };
export const MATCH_SECONDS = 120;
export const STEP = 1 / 60;

export const HOME = {
  name: 'Harbour Lights',
  short: 'HAR',
  shirt: '#0ea5a5',
  trim: '#e8f6f3',
  shorts: '#083344',
  attackX: PITCH.w, // attacks the right-hand goal
};
export const AWAY = {
  name: 'Gull Rock Rovers',
  short: 'GUL',
  shirt: '#e0653a',
  trim: '#fff7ed',
  shorts: '#431407',
  attackX: 0, // attacks the left-hand goal
};

export const PLAYER_R = 14;
export const BALL_R = 7;
export const PLAYER_SPEED = 235;
export const GK_SPEED = 200;
export const SHOT_SPEED = 580;
export const PASS_SPEED = 420;
export const BALL_FRICTION = 0.982; // per-step retained factor at 60fps: a 620 shot still travels ~550px
export const DRIBBLE_OFFSET = 20;

export const PALETTE = {
  grassA: '#3f9e4d',
  grassB: '#379245',
  line: 'rgba(255,255,255,0.9)',
  hudBg: '#0b2233',
  hudText: '#f8fafc',
  accent: '#fbbf24',
  banner: '#fbbf24',
};

/** Kickoff formation: [x, y] per role, home side (attacks right). Away mirrors x. */
export const FORMATION = [
  { role: 'GK', x: 55, y: 310 },
  { role: 'DF', x: 300, y: 170 },
  { role: 'DF', x: 300, y: 450 },
  { role: 'FW', x: 540, y: 230 },
  { role: 'FW', x: 540, y: 390 },
];
