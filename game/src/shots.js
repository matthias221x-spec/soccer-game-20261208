// Screenshot scenes behind ?shot=start|play|goal|end. Each plays the real rules
// forward from a fresh world for a fixed number of steps, with the controlled
// player driven by the same AI as the rest, so every frame is what a real match
// looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER, SCREEN_END, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const GOAL_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 400;
const IDLE = { dx: 0, dy: 0, shoot: false, tx: 0, ty: 0, speed: 580 };

/** Run the world forward; the controlled player is AI-driven (autopilot). */
function runFor(world, seconds, stopAt) {
  let events = 0;
  for (let i = 0; i < seconds / STEP; i += 1) {
    events = world.step(STEP, IDLE, true);
    if (stopAt && (events & stopAt)) break;
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: kickoff, title card. play: mid-match. goal: frozen on a goal banner.
 * end: full-time card.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    world.startMatch();
    runFor(world, START_SECONDS, 0);
    world.state.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  world.startMatch();
  if (name === 'play') {
    runFor(world, PLAY_SECONDS, 0);
    // A goal banner can freeze the frame mid-celebration; play on until the
    // match is live again so the shot shows open play.
    for (let i = 0; i < 5 && world.state.screen !== SCREEN_PLAY; i += 1) runFor(world, 3, 0);
    return { screen: world.state.screen };
  }
  if (name === 'goal') {
    const events = runFor(world, GOAL_LIMIT_SECONDS, EVENT_GOAL);
    if (events & EVENT_GOAL) return { screen: SCREEN_GOAL };
    // Fallback: keep playing until a goal comes; the match is long enough.
    runFor(world, GOAL_LIMIT_SECONDS, EVENT_GOAL);
    return { screen: world.state.screen === SCREEN_GOAL ? SCREEN_GOAL : SCREEN_PLAY };
  }
  // end: play the whole match through to the whistle.
  runFor(world, END_LIMIT_SECONDS, EVENT_OVER);
  return { screen: world.state.screen === SCREEN_END ? SCREEN_END : SCREEN_PLAY };
}
