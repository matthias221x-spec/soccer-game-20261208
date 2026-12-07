// Input: keyboard (WASD / arrows, Space shoot, P pause, M mute, Enter / R start)
// and mouse (click a spot to shoot the ball there when your player has it).
import { PITCH } from './config.js';

const PX = 40; const PY = 120; const PW = 1200; const PH = 620;

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.click = null; // {x, y} in pitch coords, consumed by main
    this.onStart = null;
    this.onPause = null;
    this.onMute = null;
    this.onRestart = null;
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      const cx = ((e.clientX - r.left) / r.width) * 1280;
      const cy = ((e.clientY - r.top) / r.height) * 800;
      if (cx >= PX && cx <= PX + PW && cy >= PY && cy <= PY + PH) {
        this.click = { x: ((cx - PX) / PW) * PITCH.w, y: ((cy - PY) / PH) * PITCH.h };
      }
    });
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      if (e.key === 'Enter' && this.onStart) this.onStart();
      if ((e.key === 'r' || e.key === 'R') && this.onRestart) this.onRestart();
      if ((e.key === 'p' || e.key === 'P') && this.onPause) this.onPause();
      if ((e.key === 'm' || e.key === 'M') && this.onMute) this.onMute();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    });
  }

  /** Movement + shoot intent for the controlled player, in world coords. */
  read(shootTarget) {
    const k = this.keys;
    let dx = 0; let dy = 0;
    if (k.has('a') || k.has('ArrowLeft')) dx -= 1;
    if (k.has('d') || k.has('ArrowRight')) dx += 1;
    if (k.has('w') || k.has('ArrowUp')) dy -= 1;
    if (k.has('s') || k.has('ArrowDown')) dy += 1;
    const out = { dx, dy, shoot: false, tx: shootTarget.x, ty: shootTarget.y, speed: 580 };
    if (this.click) {
      out.shoot = true; out.tx = this.click.x; out.ty = this.click.y; out.speed = 420;
      this.click = null;
    } else if (k.has(' ')) {
      out.shoot = true;
    }
    return out;
  }
}
