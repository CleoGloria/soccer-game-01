// Team AI: formation shape that breathes with the ball, pressing, marking, support runs,
// goalkeeper positioning. Returns a target point + speed factor for one player; the engine
// (state.js) owns ball actions (pass / shoot / tackle) so rules live in one place.
import { PITCH } from './config.js';
import { clamp, dist, predictBall } from './physics.js';

// Home spot mirrored for the team attacking right->left, shifted toward the ball (team shape).
export function shapeSpot(state, p) {
  const dir = state.dir[p.team]; // +1 attacks +x, -1 attacks -x
  const hx = dir > 0 ? p.hx : PITCH.w - p.hx;
  const lineShift = p.team === 0 && state.tactic ? state.tactic.line * dir : 0; // tactic: high line or sit in
  const ballPull = (state.ball.x - PITCH.w / 2) * (p.role === 'GK' ? 0.04 : p.role === 'DEF' ? 0.22 : 0.3) + lineShift;
  const widthPull = (state.ball.y - PITCH.h / 2) * 0.18;
  return { x: clamp(hx + ballPull, 2, 98), y: clamp(p.hy + widthPull, 3, 42) };
}

export function aiTarget(state, p) {
  const ball = state.ball, owner = ball.owner;
  const myBall = owner && owner.team === p.team;
  const theirBall = owner && owner.team !== p.team;
  const dir = state.dir[p.team];
  const goalX = dir > 0 ? PITCH.w : 0, ownGoalX = dir > 0 ? 0 : PITCH.w;

  if (p.role === 'GK') {
    if (owner === p) return { x: ownGoalX + dir * 6, y: PITCH.h / 2, speed: 0.5 }; // walk out to distribute
    // Track ball height across the mouth, step out when the ball is far, dive handled by engine.
    const threat = clamp(1 - Math.abs(ball.x - ownGoalX) / 42, 0, 1);
    return { x: ownGoalX + dir * (1.6 + threat * 2.6), y: clamp(PITCH.h / 2 + (ball.y - PITCH.h / 2) * (0.35 + threat * 0.45), PITCH.h / 2 - 5.4, PITCH.h / 2 + 5.4), speed: 1 };
  }
  if (owner === p) { // AI carrier: drive at goal, veer away from the nearest presser
    let tx = goalX, ty = PITCH.h / 2 + (p.y - PITCH.h / 2) * 0.35;
    const presser = nearestOpponent(state, p);
    if (presser && dist(presser, p) < 7) ty += (p.y < presser.y ? -7 : 7);
    return { x: tx, y: clamp(ty, 3, 42), speed: 0.92, carrier: true };
  }
  if (!owner) { // loose ball: nearest two per team chase the predicted spot, rest hold shape
    const mates = state.players.filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, b) => dist(a, ball) - dist(b, ball));
    if (mates.indexOf(p) < 2 && ball.z < 1.4) { const t = predictBall(ball, 0.35); return { x: t.x, y: t.y, speed: 1, chase: true }; }
    const s = shapeSpot(state, p); return { ...s, speed: 0.72 };
  }
  if (theirBall) {
    const mates = state.players.filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, b) => dist(a, owner) - dist(b, owner));
    const rank = mates.indexOf(p);
    const press = state.diff.press * (p.team === 0 && state.tactic ? state.tactic.press : 1); // High Press hunts in packs
    if (rank === 0) return { x: owner.x, y: owner.y, speed: 1, press: true };            // hunt the carrier
    if (rank === 1 && press > 0.8) { // second man cuts the inside lane toward goal
      return { x: (owner.x + ownGoalX) / 2 + dir * -2, y: (owner.y + PITCH.h / 2) / 2, speed: 0.95 };
    }
    // Mark the nearest opponent goal-side, else hold shape.
    const mark = nearestOpponent(state, p);
    if (mark && mark.role !== 'GK' && dist(mark, p) < 17) {
      return { x: mark.x - dir * 2.2, y: mark.y + (PITCH.h / 2 - mark.y) * 0.12, speed: 0.9 };
    }
    const s = shapeSpot(state, p); return { ...s, speed: 0.78 };
  }
  if (myBall) { // support: forwards make runs beyond, mids offer angles, defs hold
    const s = shapeSpot(state, p);
    if (p.role === 'FWD') return { x: clamp(Math.max(s.x, owner.x + dir * 13) * (dir > 0 ? 1 : 1), 4, 96), y: clamp(p.hy + (owner.y - PITCH.h / 2) * 0.25, 4, 41), speed: 0.95 };
    if (p.role === 'MID') return { x: clamp(s.x + dir * 5, 4, 96), y: clamp(p.hy + (owner.y < PITCH.h / 2 ? 6 : -6) * 0.4, 4, 41), speed: 0.85 };
    return { ...s, speed: 0.65 };
  }
  const s = shapeSpot(state, p); return { ...s, speed: 0.7 };
}

export function nearestOpponent(state, p) {
  let best = null, bd = 1e9;
  for (const q of state.players) if (q.team !== p.team) { const d = dist(q, p); if (d < bd) { bd = d; best = q; } }
  return best;
}
export function nearestMate(state, p, excludeGK = true) {
  let best = null, bd = 1e9;
  for (const q of state.players) if (q.team === p.team && q !== p && (!excludeGK || q.role !== 'GK')) { const d = dist(q, p); if (d < bd) { bd = d; best = q; } }
  return best;
}
