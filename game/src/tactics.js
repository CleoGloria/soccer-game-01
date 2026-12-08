// Tactics: three selectable formations with pressing styles, per-player attributes
// (pace / shooting / passing / tackling / stamina) that genuinely feed the engine,
// and the pass-vision ranking behind the on-pitch passing lanes. Pure logic, no DOM.

// Each tactic: formation shape (home spot per squad index, attacking left->right),
// how hard the team presses, and how high the defensive line sits (shape shift).
export const TACTICS = [
  { id: 'press', name: '2-2-2 High Press', short: '2-2-2 PRESS', press: 1.35, line: 5,
    spots: [[3.5, 22.5], [20, 13], [20, 32], [38, 11], [40, 34], [57, 16], [57, 29]] },
  { id: 'attack', name: '1-2-3 All-Out Attack', short: '1-2-3 ATTACK', press: 1.12, line: 8,
    spots: [[3.5, 22.5], [19, 22.5], [36, 13], [36, 32], [55, 8], [60, 19], [55, 37]] },
  { id: 'possession', name: '2-3-1 Possession', short: '2-3-1 KEEP BALL', press: 0.78, line: -2,
    spots: [[3.5, 22.5], [19, 13], [19, 32], [35, 9], [40, 22.5], [35, 36], [58, 22.5]] },
];
export function tacticByIndex(i) { return TACTICS[((i % TACTICS.length) + TACTICS.length) % TACTICS.length]; }

// Move a team's home spots to a tactic's shape; the AI shape/pressing reads hx/hy.
export function applyTacticShape(players, team, tactic) {
  for (const p of players) if (p.team === team) { p.hx = tactic.spots[p.idx][0]; p.hy = tactic.spots[p.idx][1]; }
}

// Deterministic attributes per named player (same player, same numbers every match).
// Role-weighted: forwards shoot, defenders tackle, midfielders pass, keepers react.
export function playerAttributes(clubIdx, idx, role) {
  let h = (clubIdx + 1) * 7919 + (idx + 3) * 104729;
  const roll = () => { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296; };
  const base = { GK: 66, DEF: 68, MID: 70, FWD: 70 }[role] || 68;
  const attr = {
    pace: Math.round(base + roll() * 20 - 6 + (role === 'FWD' ? 5 : role === 'GK' ? -8 : 2)),
    shoot: Math.round(base + roll() * 20 - 8 + (role === 'FWD' ? 11 : role === 'MID' ? 3 : -9)),
    pass: Math.round(base + roll() * 20 - 6 + (role === 'MID' ? 9 : role === 'DEF' ? 1 : 0)),
    tackle: Math.round(base + roll() * 20 - 8 + (role === 'DEF' ? 11 : role === 'MID' ? 4 : -7)),
    stamina: Math.round(base + roll() * 20 - 5),
  };
  for (const k of Object.keys(attr)) attr[k] = Math.max(52, Math.min(94, attr[k]));
  attr.rating = Math.round((attr.pace + attr.shoot + attr.pass + attr.tackle + attr.stamina) / 5);
  return attr;
}
export function paceSpeedFactor(attr) { return 0.88 + attr.pace * 0.0022; }
export function staminaDrainFactor(attr) { return 1.28 - attr.stamina * 0.005; }

// Rank the carrier's passing options toward the aim: alignment first, then distance,
// forwards favoured. doPass plays the top option; the renderer draws the top two lanes.
export function bestPassOptions(players, carrier, aim) {
  const ax = aim.x - carrier.x, ay = aim.y - carrier.y, al = Math.hypot(ax, ay) || 1;
  return players
    .filter((q) => q.team === carrier.team && q !== carrier)
    .map((q) => {
      const d = Math.hypot(q.x - carrier.x, q.y - carrier.y) || 1;
      const align = ((q.x - carrier.x) / d) * (ax / al) + ((q.y - carrier.y) / d) * (ay / al);
      return { player: q, score: align * 30 - d * 0.35 + (q.role === 'FWD' ? 2 : 0), dist: d };
    })
    .sort((a, b) => b.score - a.score);
}
