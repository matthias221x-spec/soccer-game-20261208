// Boot + fixed-step loop. ?shot=start|play|goal|end stages a deterministic
// screenshot scene instead of the title screen; otherwise the game waits for
// ENTER / a click on KICK OFF.
import { PITCH, STEP } from './config.js';
import { World, EVENT_GOAL, EVENT_OVER, SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { draw } from './render.js';
import { Input } from './input.js';
import { Sounds } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const world = new World(1);
const input = new Input(canvas);
const sounds = new Sounds();
let paused = false;
let last = performance.now();
let acc = 0;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
window.__world = world; // test hook: lets a play-test read the live state
window.__input = input; // test hook: lets a play-test read the live keys
if (shot) {
  const staged = stageShot(shot, world);
  world.state.screen = staged.screen;
  draw(ctx, world.state);
  window.__shotReady = true;
} else {
  input.onStart = () => {
    sounds.ensure();
    sounds.click();
    if (world.state.screen === SCREEN_TITLE) world.startMatch();
    else if (world.state.screen === SCREEN_END) { world.reset(); world.startMatch(); }
  };
  input.onRestart = () => {
    if (world.state.screen === SCREEN_END) { world.reset(); world.startMatch(); }
  };
  input.onPause = () => { paused = !paused; };
  input.onMute = () => { sounds.toggleMute(); };
  canvas.addEventListener('click', () => {
    if (world.state.screen === SCREEN_TITLE) {
      sounds.ensure();
      sounds.click();
      world.startMatch();
    }
  });

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (paused) return;
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      const target = { x: PITCH.w, y: PITCH.h / 2 };
      const events = world.step(STEP, input.read(target), false);
      if (events & EVENT_GOAL) sounds.goal();
      if (events & EVENT_OVER) sounds.whistle(3);
    }
    draw(ctx, world.state);
    const s = world.state;
    const mm = String(Math.floor(Math.max(0, s.timeLeft) / 60)).padStart(2, '0');
    const ss = String(Math.max(0, Math.ceil(s.timeLeft)) % 60).padStart(2, '0');
    status.textContent = `Harbour Lights ${s.score.home}, Gull Rock Rovers ${s.score.away}, ${mm}:${ss} left.`;
  }
  draw(ctx, world.state);
  requestAnimationFrame(frame);
  window.__shotReady = true;
}
