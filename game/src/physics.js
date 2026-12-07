// Ball physics + small vector helpers. Pure functions, unit-tested headlessly.
import { PITCH } from './config.js';
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const len = (x, y) => Math.hypot(x, y) || 0.0001;
export const norm = (x, y) => { const l = len(x, y); return { x: x / l, y: y / l }; };
export const lerp = (a, b, t) => a + (b - a) * t;

// Step a loose ball: grass friction, venue wind, spin curve, height/gravity, post bounces.
// Returns 'post' if it struck a post this step (for sound + commentary).
export function stepBall(ball, dt, wind = 0) {
  let event = null;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= 26 * dt; ball.z += ball.vz * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = Math.abs(ball.vz) > 3 ? -ball.vz * 0.42 : 0; }
  }
  const airDrag = ball.z > 0.4 ? 0.12 : 0.85; // rolling friction bites harder than air
  const damp = Math.exp(-airDrag * dt);
  ball.vx *= damp; ball.vy *= damp;
  if (ball.spin) { // Magnus curve on charged shots
    const sp = len(ball.vx, ball.vy);
    ball.vx += (-ball.vy / sp) * ball.spin * dt * 6;
    ball.vy += (ball.vx / sp) * ball.spin * dt * 6;
    ball.spin *= Math.exp(-1.4 * dt);
  }
  if (wind) ball.vy += wind * dt * (ball.z > 0.3 ? 1.6 : 0.35); // Storm Pier gusts push the ball sideways
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  ball.roll += len(ball.vx, ball.vy) * dt;
  // Goal posts: four circles at the mouths. Bounce with energy loss.
  for (const gx of [0, PITCH.w]) for (const gy of [PITCH.h / 2 - PITCH.goalHalf, PITCH.h / 2 + PITCH.goalHalf]) {
    const dx = ball.x - gx, dy = ball.y - gy, d = Math.hypot(dx, dy);
    if (d < 0.55 && ball.z < 2.6) {
      const n = norm(dx, dy), dot = ball.vx * n.x + ball.vy * n.y;
      if (dot < 0) { ball.vx -= 1.72 * dot * n.x; ball.vy -= 1.72 * dot * n.y; ball.x = gx + n.x * 0.56; ball.y = gy + n.y * 0.56; event = 'post'; }
    }
  }
  if (len(ball.vx, ball.vy) < 0.25 && ball.z === 0) { ball.vx = 0; ball.vy = 0; }
  return event;
}

// Where will a moving ball be in t seconds (for AI interception / receiver runs)?
export function predictBall(ball, t) {
  const damp = Math.exp(-0.85 * t);
  const k = (1 - damp) / 0.85;
  return { x: ball.x + ball.vx * k, y: ball.y + ball.vy * k };
}
