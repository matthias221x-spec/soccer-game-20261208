// Rendering: pitch, players, ball, HUD scoreboard, banners, title and end cards.
// All art is drawn with canvas primitives; no images or external files.
import { AWAY, BALL_R, HOME, PALETTE, PITCH, PLAYER_R } from './config.js';
import { SCREEN_END, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

export const SCREEN_TITLE_C = SCREEN_TITLE;
export const SCREEN_PLAY_C = SCREEN_PLAY;
export const SCREEN_END_C = SCREEN_END;

const W = 1280; const H = 800;
// Pitch rect inside the canvas, below the scoreboard bar.
const PX = 40; const PY = 120; const PW = 1200; const PH = 620;
const SX = PW / PITCH.w; const SY = PH / PITCH.h;

function px(x) { return PX + x * SX; }
function py(y) { return PY + y * SY; }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Mown stripes.
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(PX + (i * PW) / 10, PY, PW / 10, PH);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PX + 2, PY + 2, PW - 4, PH - 4);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PX + PW / 2, PY);
  ctx.lineTo(PX + PW / 2, PY + PH);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PX + PW / 2, PY + PH / 2, 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(PX + PW / 2, PY + PH / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and arcs.
  for (const left of [true, false]) {
    const bx = left ? PX : PX + PW - 150;
    ctx.strokeRect(bx, PY + PH / 2 - 130, 150, 260);
    const sx = left ? PX + 150 : PX + PW - 150;
    ctx.strokeRect(sx - (left ? 0 : 60), PY + PH / 2 - 70, 60, 140);
    ctx.beginPath();
    ctx.arc(left ? PX + 105 : PX + PW - 105, PY + PH / 2, 55, left ? -Math.PI / 3 : Math.PI * 2 / 3, left ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
    // Corner arcs.
    const cx = left ? PX : PX + PW;
    for (const cy of [PY, PY + PH]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Goals: white posts and net, drawn outside the pitch edge.
  for (const left of [true, false]) {
    const gx = left ? PX - PITCH.goalDepth : PX + PW;
    const gy = PY + PH / 2 - (PITCH.goalHalf * SY);
    const gh = PITCH.goalHalf * 2 * SY;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, gy, PITCH.goalDepth, gh);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, gy, PITCH.goalDepth, gh);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx + (i * PITCH.goalDepth) / 4, gy);
      ctx.lineTo(gx + (i * PITCH.goalDepth) / 4, gy + gh);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx, gy + (i * gh) / 6);
      ctx.lineTo(gx + PITCH.goalDepth, gy + (i * gh) / 6);
      ctx.stroke();
    }
  }
}

function drawPlayer(ctx, p, controlled) {
  const x = px(p.x); const y = py(p.y);
  const team = p.team === 'home' ? HOME : AWAY;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 5, PLAYER_R + 2, PLAYER_R * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (controlled) {
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, PLAYER_R + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.moveTo(x, y - PLAYER_R - 16);
    ctx.lineTo(x - 7, y - PLAYER_R - 26);
    ctx.lineTo(x + 7, y - PLAYER_R - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Shirt, head, number.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(x, y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, PLAYER_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f5d0a9';
  ctx.beginPath();
  ctx.arc(x, y - 3, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), x, y + 7);
  if (p.role === 'GK') {
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText('GK', x, y - PLAYER_R - 8);
  }
}

function drawBall(ctx, ball) {
  const x = px(ball.x); const y = py(ball.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 4, BALL_R + 1, BALL_R * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, BALL_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(x, y, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function clockText(timeLeft) {
  const t = Math.max(0, Math.ceil(timeLeft));
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

function drawHUD(ctx, state) {
  ctx.fillStyle = PALETTE.hudBg;
  ctx.fillRect(0, 0, W, 96);
  ctx.fillStyle = PALETTE.accent;
  ctx.fillRect(0, 96, W, 4);
  ctx.textBaseline = 'middle';
  // Home (left).
  ctx.fillStyle = HOME.shirt;
  roundRect(ctx, 40, 22, 300, 52, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(HOME.name, 56, 49);
  // Away (right).
  ctx.fillStyle = AWAY.shirt;
  roundRect(ctx, W - 340, 22, 300, 52, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(AWAY.name, W - 56, 49);
  // Score + clock (centre).
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score.home}  -  ${state.score.away}`, W / 2, 40);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = state.timeLeft <= 10 && state.screen === SCREEN_PLAY ? '#f87171' : '#e2e8f0';
  ctx.fillText(clockText(state.timeLeft), W / 2, 74);
}

function banner(ctx, text, sub) {
  ctx.fillStyle = 'rgba(11,34,51,0.82)';
  ctx.fillRect(0, 300, W, 130);
  ctx.fillStyle = PALETTE.banner;
  ctx.font = 'bold 56px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, 350);
  if (sub) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = '22px sans-serif';
    ctx.fillText(sub, W / 2, 398);
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,20,32,0.78)';
  ctx.fillRect(0, 100, W, 600);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HARBOUR LIGHTS', W / 2, 230);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('vs  GULL ROCK ROVERS', W / 2, 285);
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('A 5-a-side derby under the harbour floodlights. Two minutes, one winner.', W / 2, 340);
  ctx.fillText('You play Harbour Lights (teal). The ring marks your player — it switches', W / 2, 375);
  ctx.fillText('to the teammate nearest the ball. Chase it, dribble, and shoot!', W / 2, 405);
  ctx.fillStyle = PALETTE.accent;
  roundRect(ctx, W / 2 - 170, 460, 340, 64, 12);
  ctx.fill();
  ctx.fillStyle = '#0b2233';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('KICK OFF  —  ENTER', W / 2, 493);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '17px sans-serif';
  ctx.fillText('WASD / arrows to move  •  SPACE to shoot at goal  •  CLICK to shoot at a spot', W / 2, 570);
  ctx.fillText('A draw is a draw. Play again and settle it.', W / 2, 600);
}

function drawEnd(ctx, state) {
  const result = state.score.home > state.score.away ? 'win' : state.score.home < state.score.away ? 'lose' : 'draw';
  const title = result === 'win' ? 'FULL TIME — HARBOUR LIGHTS WIN!' : result === 'lose' ? 'FULL TIME — GULL ROCK WIN' : 'FULL TIME — A DRAW';
  const sub = result === 'win'
    ? 'The harbour erupts. The derby is yours.'
    : result === 'lose'
      ? 'Gull Rock take the derby. Demand a rematch.'
      : 'Honours even under the floodlights. Run it back.';
  ctx.fillStyle = 'rgba(6,20,32,0.8)';
  ctx.fillRect(0, 100, W, 600);
  ctx.fillStyle = result === 'win' ? PALETTE.accent : '#f8fafc';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, W / 2, 250);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(`${HOME.short}  ${state.score.home}  –  ${state.score.away}  ${AWAY.short}`, W / 2, 330);
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(sub, W / 2, 395);
  ctx.fillStyle = PALETTE.accent;
  roundRect(ctx, W / 2 - 170, 450, 340, 64, 12);
  ctx.fill();
  ctx.fillStyle = '#0b2233';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('PLAY AGAIN  —  R', W / 2, 483);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '17px sans-serif';
  ctx.fillText('Press R or ENTER to run it back.', W / 2, 560);
}

export function draw(ctx, state) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0b2233';
  ctx.fillRect(0, 0, W, H);
  drawHUD(ctx, state);
  drawPitch(ctx);
  // Crowd dots beyond the touchlines.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for (let i = 0; i < 60; i += 1) {
    const x = 52 + ((i * 197) % 1176);
    const y = i % 2 === 0 ? 106 : 752;
    ctx.fillRect(x, y, 3, 3);
  }
  for (const p of state.players) drawPlayer(ctx, p, state.players.indexOf(p) === state.controlled && state.screen !== SCREEN_TITLE);
  drawBall(ctx, state.ball);
  if (state.screen === SCREEN_TITLE) drawTitle(ctx, state);
  else if (state.screen === SCREEN_GOAL && state.messageTimer > 0) banner(ctx, 'GOAL!', state.message);
  else if (state.screen === SCREEN_PLAY && state.messageTimer > 0) banner(ctx, state.message, '');
  else if (state.screen === SCREEN_END) drawEnd(ctx, state);
  if (state.screen === SCREEN_PLAY && state.kickoffTimer > 0) {
    ctx.fillStyle = 'rgba(11,34,51,0.6)';
    ctx.fillRect(0, 340, W, 60);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Get ready…', W / 2, 371);
  }
  // Controls hint, centred on the clear strip below the pitch.
  ctx.fillStyle = '#94a3b8';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Move: WASD / arrows   •   Shoot: SPACE (towards goal) or CLICK a spot   •   P pause   •   M mute', W / 2, 776);
}
