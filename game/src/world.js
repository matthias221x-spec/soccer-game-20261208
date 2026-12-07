// World: state, fixed-step rules, AI, goals, kickoffs and the match clock.
// No DOM here, so the same file runs in Node for headless tests.
import {
  AWAY, BALL_FRICTION, BALL_R, DRIBBLE_OFFSET, FORMATION, GK_SPEED, HOME,
  MATCH_SECONDS, PASS_SPEED, PITCH, PLAYER_R, PLAYER_SPEED, SHOT_SPEED, STEP,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_END = 'end';
export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_WHISTLE = 4;

const GOAL_TOP = PITCH.h / 2 - PITCH.goalHalf;
const GOAL_BOT = PITCH.h / 2 + PITCH.goalHalf;

function makePlayer(team, idx, x, y) {
  return {
    team, idx, role: FORMATION[idx].role, number: idx + 1,
    x, y, vx: 0, vy: 0, hasBall: false, shootCooldown: 0, clearTimer: 0,
  };
}

function kickoffPositions() {
  const players = [];
  for (let i = 0; i < 5; i += 1) {
    const f = FORMATION[i];
    players.push(makePlayer('home', i, f.x, f.y));
    players.push(makePlayer('away', i, PITCH.w - f.x, f.y));
  }
  return players;
}

export function freshState() {
  return {
    screen: SCREEN_TITLE,
    players: kickoffPositions(),
    ball: { x: PITCH.w / 2, y: PITCH.h / 2, vx: 0, vy: 0, owner: null },
    score: { home: 0, away: 0 },
    timeLeft: MATCH_SECONDS,
    clock: 0, // seconds since kickoff, for banners
    goalTimer: 0,
    lastScorer: null, // 'home' | 'away'
    controlled: 6, // players[] index of the home FW who kicks off (array interleaves teams)
    message: '',
    messageTimer: 0,
    kickoffTimer: 0,
    looseTimer: 0, // seconds since the ball last had an owner (keeper reaction)
    events: 0,
  };
}

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.state = freshState();
    this.reset();
  }

  reset() {
    this.state = freshState();
  }

  startMatch() {
    this.kickoff('home');
  }

  /** Place both teams for a kickoff; `team` kicks off (has the ball at centre). */
  kickoff(team) {
    const s = this.state;
    s.players = kickoffPositions();
    s.ball = { x: PITCH.w / 2, y: PITCH.h / 2, vx: 0, vy: 0, owner: null };
    const fw = s.players.find((p) => p.team === team && p.role === 'FW');
    fw.x = PITCH.w / 2 - (team === 'home' ? 26 : -26);
    fw.y = PITCH.h / 2;
    fw.hasBall = true;
    s.ball.owner = fw;
    s.ball.x = fw.x; s.ball.y = fw.y;
    s.controlled = s.players.findIndex((p) => p.team === 'home' && p.role === 'FW' && p.idx === 3);
    s.kickoffTimer = 0.9;
    s.message = team === 'home' ? 'HARBOUR LIGHTS KICK OFF' : 'GULL ROCK KICK OFF';
    s.messageTimer = 0.9;
    s.screen = SCREEN_PLAY;
  }

  controlledPlayer() {
    return this.state.players[this.state.controlled];
  }

  /** Auto-switch control to the home outfield player nearest the ball. */
  autoSwitch() {
    const s = this.state;
    let best = -1; let bestD = Infinity;
    for (let i = 0; i < s.players.length; i += 1) {
      const p = s.players[i];
      if (p.team !== 'home' || p.role === 'GK') continue;
      const d = (p.x - s.ball.x) ** 2 + (p.y - s.ball.y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best >= 0) s.controlled = best;
  }

  nearestToBall(team, exclude) {
    const s = this.state;
    let best = null; let bestD = Infinity;
    for (const p of s.players) {
      if (p.team !== team || p === exclude) continue;
      const d = (p.x - s.ball.x) ** 2 + (p.y - s.ball.y) ** 2;
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  goalCentre(team) {
    // The goal the team attacks.
    return team === 'home' ? { x: PITCH.w, y: PITCH.h / 2 } : { x: 0, y: PITCH.h / 2 };
  }

  ownGoalCentre(team) {
    return team === 'home' ? { x: 0, y: PITCH.h / 2 } : { x: PITCH.w, y: PITCH.h / 2 };
  }

  /** Shoot the ball from `p` toward (tx, ty) with the given speed. */
  shoot(p, tx, ty, speed) {
    const s = this.state;
    const dx = tx - p.x; const dy = ty - p.y;
    const len = Math.hypot(dx, dy) || 1;
    s.ball.vx = (dx / len) * speed;
    s.ball.vy = (dy / len) * speed;
    s.ball.x = p.x + (dx / len) * (PLAYER_R + BALL_R + 2);
    s.ball.y = p.y + (dy / len) * (PLAYER_R + BALL_R + 2);
    s.ball.owner = null;
    p.hasBall = false;
    p.shootCooldown = 0.7;
    return true;
  }

  /** AI steering for one player. Returns {dx, dy, shoot, tx, ty, speed}. */
  aiMove(p) {
    const s = this.state;
    const attack = this.goalCentre(p.team);
    const ownGoal = this.ownGoalCentre(p.team);
    const out = { dx: 0, dy: 0, shoot: false, tx: attack.x, ty: attack.y, speed: SHOT_SPEED };

    if (p.role === 'GK') {
      // Track the ball along the goal line; rush out when it is close.
      const ballD = Math.hypot(s.ball.x - p.x, s.ball.y - p.y);
      if (p.hasBall) {
        // Clear upfield after a short hold.
        p.clearTimer += STEP;
        if (p.clearTimer > 0.5) {
          out.shoot = true;
          out.tx = p.team === 'home' ? PITCH.w * 0.7 : PITCH.w * 0.3;
          out.ty = s.ball.y < PITCH.h / 2 ? PITCH.h * 0.25 : PITCH.h * 0.75;
          out.speed = PASS_SPEED;
          p.clearTimer = 0;
        }
        return out;
      }
      p.clearTimer = 0;
      // A loose, slow ball near the goal is the keeper's to collect — without
      // this, blocked shots sat 30px in front of goal until an attacker
      // mopped up the rebound.
      if (!s.ball.owner && Math.hypot(s.ball.vx, s.ball.vy) < 300 && ballD < 170) {
        return this.seek(p, s.ball.x, s.ball.y);
      }
      if (ballD < 130 && s.ball.owner && s.ball.owner.team !== p.team) {
        return this.seek(p, s.ball.x, s.ball.y);
      }
      const gx = ownGoal.x + (p.team === 'home' ? 26 : -26);
      // Track where the ball is going, not where it is: project a loose ball
      // flying at this goal onto the goal line, so the keeper can cut out
      // diagonal shots instead of standing where the ball used to be.
      let gy = s.ball.y;
      if (!s.ball.owner) {
        // A keeper reacts, he does not teleport: for the first 0.12s of a
        // shot he holds his line, so a well-placed shot beats him.
        const toward = p.team === 'home' ? s.ball.vx < -40 : s.ball.vx > 40;
        if (toward && s.looseTimer > 0.12) {
          const t = (ownGoal.x - s.ball.x) / s.ball.vx;
          if (t > 0 && t < 1.5) gy = s.ball.y + s.ball.vy * t;
        }
      }
      gy = Math.max(GOAL_TOP + 20, Math.min(GOAL_BOT - 20, gy));
      return this.seek(p, gx, gy);
    }

    if (p.hasBall) {
      const distGoal = Math.hypot(attack.x - p.x, attack.y - p.y);
      if (distGoal < 300 && p.shootCooldown <= 0) {
        // Aim for the far corner from the keeper, with a little error so
        // some shots miss the mouth entirely instead of every shot scoring.
        const gk = s.players.find((q) => q.team !== p.team && q.role === 'GK');
        const aimY = gk && gk.y > PITCH.h / 2 ? GOAL_TOP + 10 : GOAL_BOT - 10;
        const err = Math.sin(s.clock * 1.7 + p.idx * 1.3) * 22;
        out.shoot = true; out.tx = attack.x; out.ty = aimY + err; out.speed = SHOT_SPEED;
        return out;
      }
      // Dribble toward goal, veering away from the nearest opponent.
      const opp = this.nearestToBall(p.team === 'home' ? 'away' : 'home');
      let tx = attack.x; let ty = attack.y;
      if (opp) {
        const d = Math.hypot(opp.x - p.x, opp.y - p.y);
        if (d < 90) ty += (p.y < PITCH.h / 2 ? -1 : 1) * 120;
      }
      return this.seek(p, tx, ty);
    }

    const chaser = this.nearestToBall(p.team);
    if (chaser === p) return this.seek(p, s.ball.x, s.ball.y);
    // Hold a shifted formation spot.
    const f = FORMATION[p.idx];
    const homeX = p.team === 'home' ? f.x : PITCH.w - f.x;
    const shift = (s.ball.x - PITCH.w / 2) * 0.35;
    const tx = Math.max(40, Math.min(PITCH.w - 40, homeX + shift));
    const ty = Math.max(40, Math.min(PITCH.h - 40, f.y + (s.ball.y - PITCH.h / 2) * 0.25));
    return this.seek(p, tx, ty);
  }

  seek(p, tx, ty) {
    const dx = tx - p.x; const dy = ty - p.y;
    const len = Math.hypot(dx, dy);
    if (len < 6) return { dx: 0, dy: 0, shoot: false, tx, ty, speed: SHOT_SPEED };
    return { dx: dx / len, dy: dy / len, shoot: false, tx, ty, speed: SHOT_SPEED };
  }

  movePlayer(p, dx, dy, dt) {
    const speed = p.role === 'GK' ? GK_SPEED : PLAYER_SPEED;
    const len = Math.hypot(dx, dy);
    if (len > 0.01) {
      p.vx = (dx / len) * speed; p.vy = (dy / len) * speed;
    } else {
      p.vx = 0; p.vy = 0;
    }
    p.x = Math.max(PLAYER_R, Math.min(PITCH.w - PLAYER_R, p.x + p.vx * dt));
    p.y = Math.max(PLAYER_R, Math.min(PITCH.h - PLAYER_R, p.y + p.vy * dt));
    if (p.shootCooldown > 0) p.shootCooldown -= dt;
  }

  /** A loose ball sticks to the nearest player who touches it (a tackle / trap). */
  resolveBallPickup() {
    const s = this.state;
    if (s.ball.owner) return;
    const speed = Math.hypot(s.ball.vx, s.ball.vy);
    if (speed > 300) return; // too hot to trap
    let best = null; let bestD = Infinity;
    for (const p of s.players) {
      const d = Math.hypot(p.x - s.ball.x, p.y - s.ball.y);
      if (d < PLAYER_R + BALL_R + 4 && d < bestD) { bestD = d; best = p; }
    }
    if (best) {
      best.hasBall = true;
      s.ball.owner = best;
      s.ball.vx = 0; s.ball.vy = 0;
    }
  }

  /** Step the world. `input` drives the controlled player: {dx, dy, shoot, tx, ty, speed}.
   *  `autopilot` (shots only) also drives the controlled player with AI. Returns event flags. */
  step(dt, input, autopilot = false) {
    const s = this.state;
    let events = 0;
    if (s.screen === SCREEN_TITLE || s.screen === SCREEN_END) return 0;
    if (s.screen === SCREEN_GOAL) {
      s.goalTimer -= dt;
      if (s.goalTimer <= 0) this.kickoff(s.lastScorer === 'home' ? 'away' : 'home');
      return 0;
    }
    if (s.kickoffTimer > 0) {
      s.kickoffTimer -= dt;
      if (s.messageTimer > 0) s.messageTimer -= dt;
      return 0;
    }
    if (s.messageTimer > 0) s.messageTimer -= dt;

    s.clock += dt;
    s.timeLeft -= dt;
    if (s.ball.owner) s.looseTimer = 0; else s.looseTimer += dt;

    // Move every player: human input for the controlled one, AI for the rest.
    for (let i = 0; i < s.players.length; i += 1) {
      const p = s.players[i];
      let mv;
      if (i === s.controlled) {
        mv = autopilot ? this.aiMove(p) : input;
      } else {
        mv = this.aiMove(p);
      }
      if (mv && mv.shoot && p.hasBall && p.shootCooldown <= 0) {
        this.shoot(p, mv.tx, mv.ty, mv.speed || SHOT_SPEED);
      } else if (mv) {
        this.movePlayer(p, mv.dx || 0, mv.dy || 0, dt);
      }
    }

    // Ball follows its owner (dribble), or flies free.
    if (s.ball.owner) {
      const o = s.ball.owner;
      const dirx = o.vx; const diry = o.vy;
      const len = Math.hypot(dirx, diry);
      const ox = len > 1 ? (dirx / len) * DRIBBLE_OFFSET : DRIBBLE_OFFSET;
      const oy = len > 1 ? (diry / len) * DRIBBLE_OFFSET : 0;
      s.ball.x = Math.max(BALL_R, Math.min(PITCH.w - BALL_R, o.x + ox));
      s.ball.y = Math.max(BALL_R, Math.min(PITCH.h - BALL_R, o.y + oy));
      // A defender touching the ball steals it. The keeper is protected
      // while holding the ball — he collects it to clear, not to be robbed
      // on the spot.
      for (const q of s.players) {
        if (q.team === o.team || q === o || o.role === 'GK') continue;
        if (Math.hypot(q.x - s.ball.x, q.y - s.ball.y) < PLAYER_R + BALL_R + 2) {
          o.hasBall = false;
          q.hasBall = true;
          s.ball.owner = q;
          break;
        }
      }
    } else {
      s.ball.x += s.ball.vx * dt;
      s.ball.y += s.ball.vy * dt;
      const f = BALL_FRICTION ** (dt * 60);
      s.ball.vx *= f; s.ball.vy *= f;
      if (Math.hypot(s.ball.vx, s.ball.vy) < 8) { s.ball.vx = 0; s.ball.vy = 0; }
      // Walls: bounce everywhere except inside a goal mouth, where a goal counts.
      if (s.ball.y - BALL_R < 0) { s.ball.y = BALL_R; s.ball.vy = Math.abs(s.ball.vy) * 0.7; }
      if (s.ball.y + BALL_R > PITCH.h) { s.ball.y = PITCH.h - BALL_R; s.ball.vy = -Math.abs(s.ball.vy) * 0.7; }
      // A fast ball is blocked, not trapped: a player in its path deflects it
      // (the keeper gets a slightly longer reach). Without this, every shot
      // on target scored and matches ended 19-19.
      const ballSpeed = Math.hypot(s.ball.vx, s.ball.vy);
      if (ballSpeed > 300) {
        for (const p of s.players) {
          const reach = PLAYER_R + BALL_R + (p.role === 'GK' ? 12 : 0);
          const dx = s.ball.x - p.x; const dy = s.ball.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < reach && d > 0.01) {
            const nx = dx / d; const ny = dy / d;
            const dot = s.ball.vx * nx + s.ball.vy * ny;
            if (dot < 0) {
              s.ball.vx = (s.ball.vx - 2 * dot * nx) * 0.35;
              s.ball.vy = (s.ball.vy - 2 * dot * ny) * 0.35;
              s.ball.x = p.x + nx * (reach + 1);
              s.ball.y = p.y + ny * (reach + 1);
            }
            break;
          }
        }
      }
      if (s.ball.x - BALL_R < 0) {
        if (s.ball.y > GOAL_TOP && s.ball.y < GOAL_BOT) {
          return this.goal('away');
        }
        s.ball.x = BALL_R; s.ball.vx = Math.abs(s.ball.vx) * 0.7;
      }
      if (s.ball.x + BALL_R > PITCH.w) {
        if (s.ball.y > GOAL_TOP && s.ball.y < GOAL_BOT) {
          return this.goal('home');
        }
        s.ball.x = PITCH.w - BALL_R; s.ball.vx = -Math.abs(s.ball.vx) * 0.7;
      }
      this.resolveBallPickup();
    }

    this.autoSwitch();

    if (s.timeLeft <= 0) {
      s.timeLeft = 0;
      s.screen = SCREEN_END;
      s.message = '';
      events |= EVENT_OVER | EVENT_WHISTLE;
    }
    return events;
  }

  goal(team) {
    const s = this.state;
    s.score[team] += 1;
    s.lastScorer = team;
    s.screen = SCREEN_GOAL;
    s.goalTimer = 2.2;
    s.message = team === 'home' ? 'GOAL! HARBOUR LIGHTS SCORE!' : 'GOAL! GULL ROCK SCORE!';
    s.messageTimer = 2.2;
    return EVENT_GOAL;
  }

  result() {
    const s = this.state;
    if (s.score.home > s.score.away) return 'win';
    if (s.score.home < s.score.away) return 'lose';
    return 'draw';
  }
}
