// Staged screenshot scenes (?shot=start|attack|goal|results). Each builds a real match with
// the engine, plays/simulates it into the moment, then places every player explicitly so the
// frame is dense and legible — real renders of the game's own code, never composited.
import { createMatch, step, doShoot } from './state.js';

const idle = { mx: 0, my: 0, sprint: false, aim: { x: 100, y: 22.5 } };
function simulate(state, seconds, input = idle) {
  const steps = Math.floor(seconds * 60);
  for (let i = 0; i < steps; i++) step(state, input, 1 / 60);
}
// Place a player with a run pose: position, velocity (drives leg/arm swing + lean), anim phase.
function place(state, team, idx, x, y, vx = 0, vy = 0, anim = 0) {
  const p = state.players.find((q) => q.team === team && q.idx === idx);
  p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.anim = anim;
  const sp = Math.hypot(vx, vy);
  if (sp > 0.5) { p.face = vx / sp; p.faceY = vy / sp; }
  return p;
}

export function stageShot(name, seed = 7) {
  if (name === 'start') {
    // Cover: menu over both teams in formation — harbour + crowd banners clear above the
    // title band, both goals, ball on the centre spot, scorebug + clock, options below.
    const state = createMatch({ mode: 'cup', diffIdx: 1, venueIdx: 0, lengthMin: 4, seed, cupRound: 1 });
    state.phase = 'kickoff'; state.phaseT = 0; state.banner = null; state.t = 3.1;
    state.commentary = ''; state.momentum = 18;
    // Lantern (left, teal) jogging into shape; Rustport (right, rust) mirroring.
    place(state, 0, 0, 4.5, 22.5, 0, 0, 0.4);
    place(state, 0, 1, 17, 14.5, 2.2, 0.6, 1.2); place(state, 0, 2, 17, 30.5, 2.2, -0.6, 3.4);
    place(state, 0, 3, 33, 14, 3.2, 0.8, 2.1); place(state, 0, 4, 35, 31, 3.2, -0.8, 5.0);
    const mate = place(state, 0, 6, 44, 17.5, 1.6, 0.5, 0.9);
    const taker = place(state, 0, 5, 49.1, 22.5, 0, 0, 0.2);
    place(state, 1, 0, 95.5, 22.5, 0, 0, 1.1);
    place(state, 1, 1, 83, 14.5, -2.2, 0.6, 4.2); place(state, 1, 2, 83, 30.5, -2.2, -0.6, 0.7);
    place(state, 1, 3, 67, 14, -3.2, 0.8, 2.8); place(state, 1, 4, 65, 31, -3.2, -0.8, 5.6);
    place(state, 1, 5, 56.5, 15.5, -1.8, 0.7, 1.6); place(state, 1, 6, 56.5, 29.5, -1.8, -0.7, 3.9);
    Object.assign(state.ball, { x: 50, y: 22.5, z: 0, vx: 0, vy: 0, owner: taker, lastTouch: taker });
    state.controlled = taker;
    void mate;
    return { state, screen: 'menu', ui: { mode: 'cup', diffIdx: 1, venueIdx: 0, lengthMin: 4, swapSides: false } };
  }
  if (name === 'attack') {
    // Dense mid-attack: No.9 charging a shot at the edge of the box, two defenders closing,
    // support runners arriving, keeper set, reticle on the top corner, power meter up.
    const state = createMatch({ mode: 'cup', diffIdx: 1, venueIdx: 0, lengthMin: 4, seed, cupRound: 1 });
    simulate(state, 20);
    state.phase = 'play'; state.banner = null; state.t = 41.7;
    state.score = [1, 1]; state.half = 2; state.halfElapsed = state.halfReal * (18.4 / 45); state.clock = 63 * 60 + 24;
    const dir = state.dir[0], mx = (x) => (dir > 0 ? x : 100 - x), mvx = (vx) => dir * vx;
    const striker = place(state, 0, 5, mx(79.5), 20, mvx(6.5), 1.2, 2.4);
    place(state, 0, 6, mx(75), 32.5, mvx(7.5), -1.6, 4.6);   // far-post runner
    place(state, 0, 4, mx(69), 29.5, mvx(8), -0.8, 1.1);     // midfield support
    place(state, 0, 3, mx(65), 12.5, mvx(7), 1.4, 5.3);      // wide outlet
    place(state, 0, 1, mx(52), 19, mvx(4.5), 0.5, 3.2);
    place(state, 0, 2, mx(40), 33, mvx(3.5), -0.5, 0.6);
    place(state, 0, 0, mx(5), 22.5, 0, 0, 0.3);
    place(state, 1, 1, mx(86.5), 15.5, mvx(-5.5), 2.4, 2.9); // closing defender
    place(state, 1, 2, mx(87.5), 27.5, mvx(-5), -2.2, 5.8);  // covering defender
    place(state, 1, 3, mx(73.5), 16.5, mvx(-6.5), 1.8, 0.8); // pressing midfielder
    place(state, 1, 4, mx(71.5), 25.5, mvx(-6), -1.2, 3.7);
    place(state, 1, 5, mx(60), 33.5, mvx(-5.5), -0.6, 4.9);
    place(state, 1, 6, mx(47), 15, mvx(-4), 0.8, 1.9);
    const gk = place(state, 1, 0, mx(96.3), 23.8, 0, 0, 0.5); gk.face = -dir; gk.faceY = 0;
    state.ball.owner = striker; state.ball.lastTouch = striker; state.controlled = striker;
    state.ball.x = striker.x + dir * 1.1; state.ball.y = striker.y + 0.4; state.ball.z = 0;
    state.charging = true; state.charge = 0.68; state.momentum = 46;
    state.commentary = 'Sana Vela drives into the box — the harbour end rises as one!';
    state.commentaryT = 6;
    state.stats[0].shots = 7; state.stats[0].onTarget = 4; state.stats[1].shots = 5; state.stats[1].onTarget = 2;
    state.stats[0].poss = 380; state.stats[1].poss = 300; state.stats[0].passes = 64; state.stats[1].passes = 51;
    return { state, screen: 'match', aimPx: { x: dir > 0 ? 1206 : 74, y: 358 } };
  }
  if (name === 'goal') {
    // Goal celebration: compact banner up top, scorer + team-mates arms-up under confetti,
    // ball in the net, beaten keeper and dejected defenders, crowd bouncing.
    const state = createMatch({ mode: 'cup', diffIdx: 2, venueIdx: 0, lengthMin: 4, seed, oppClub: 3, cupRound: 2 });
    simulate(state, 16);
    state.score = [2, 1]; state.clock = 81 * 60 + 7; state.half = 2; state.t = 58.3;
    state.phase = 'goal'; state.phaseT = 0.4; state.momentum = 82;
    const scorer = place(state, 0, 6, 87, 28.5, 2.5, 0.8, 1.4);
    place(state, 0, 5, 80.5, 22, 5.5, 1.8, 3.1);   // sprinting to celebrate
    place(state, 0, 4, 74, 33.5, 6, -1.4, 5.2);
    place(state, 0, 3, 68, 15, 5, 1.2, 0.7);
    place(state, 0, 1, 38, 15, 3, 0.6, 2.6);
    place(state, 0, 2, 38, 31, 3, -0.6, 4.4);
    place(state, 0, 0, 5, 22.5, 0, 0, 0.9);
    const gk = place(state, 1, 0, 96.5, 18.5, 0, 1.5, 0.2); gk.face = -1; gk.diveT = 0.35;
    place(state, 1, 1, 88, 13.5, -1, 0.4, 1.8);
    place(state, 1, 2, 92.5, 37, -1, -0.4, 3.6);
    place(state, 1, 3, 76, 10.5, -1.5, 0.5, 5.5);
    place(state, 1, 4, 70, 38, -1.5, -0.5, 2.2);
    place(state, 1, 5, 60, 24, -2, 0.3, 4.1);
    place(state, 1, 6, 50, 32, -2, -0.3, 0.5);
    Object.assign(state.ball, { x: 100.7, y: 24.6, z: 0.25, vx: 0, vy: 0, owner: null, lastTouch: scorer });
    state.lastScorer = { name: scorer.name, team: 0, minute: 82 };
    state.controlled = scorer;
    state.banner = { title: 'GOAL!', sub: `${scorer.name} 82' · LAN 2–1 CIN · Harbour Cup Final`, until: state.t + 99 };
    state.commentary = 'GOOOAL — Kit Ambrose finishes, and the lighthouse beam swings in celebration!';
    state.commentaryT = 6;
    state.stats[0].shots = 11; state.stats[0].onTarget = 6; state.stats[1].shots = 8; state.stats[1].onTarget = 3;
    state.stats[0].poss = 520; state.stats[1].poss = 430; state.stats[0].passes = 88; state.stats[1].passes = 74;
    return { state, screen: 'match' };
  }
  // results: Harbour Cup won — champions panel with player of the match, completed ladder,
  // confetti, and the winning team celebrating either side of the panel.
  const state = createMatch({ mode: 'cup', diffIdx: 2, venueIdx: 0, lengthMin: 4, seed, oppClub: 3, cupRound: 2 });
  simulate(state, 12);
  state.score = [2, 1]; state.clock = 90 * 60; state.half = 2; state.phase = 'fulltime'; state.banner = null; state.t = 73.9;
  state.result = { winner: 0, pens: false };
  state.lastScorer = { name: 'Kit Ambrose', team: 0, minute: 82 };
  place(state, 0, 0, 6, 22.5, 0, 0, 0.6);
  place(state, 0, 1, 13, 12, 1.5, 0.8, 2.3); place(state, 0, 2, 13, 33, 1.5, -0.8, 4.7);
  place(state, 0, 3, 87, 12, -1.5, 0.8, 1.5); place(state, 0, 4, 84, 35.5, -1.5, -0.8, 5.4);
  place(state, 0, 5, 91, 15.5, -1, 0.5, 3.3); place(state, 0, 6, 92.5, 26, -1, -0.5, 0.9);
  place(state, 1, 0, 96, 40, 0, 0, 0.4);
  place(state, 1, 1, 20, 40, -1, 0, 1.7); place(state, 1, 2, 80, 40, 1, 0, 3.9);
  place(state, 1, 3, 34, 7, 0, 0.6, 5.1); place(state, 1, 4, 66, 7, 0, 0.6, 2.8);
  place(state, 1, 5, 44, 40, -1, 0, 4.3); place(state, 1, 6, 56, 40, 1, 0, 0.8);
  Object.assign(state.ball, { x: 50, y: 22.5, z: 0, vx: 0, vy: 0, owner: null });
  Object.assign(state.stats[0], { shots: 12, onTarget: 7, passes: 96, passOk: 81, tackles: 14, fouls: 3, corners: 5, saves: 4, poss: 560 });
  Object.assign(state.stats[1], { shots: 9, onTarget: 4, passes: 82, passOk: 66, tackles: 16, fouls: 5, corners: 3, saves: 5, poss: 460 });
  state.commentary = 'Full-time! Lantern Athletic lift the Harbour Cup under the floodlights.';
  state.commentaryT = 99;
  return { state, screen: 'match' };
}
export { doShoot };
