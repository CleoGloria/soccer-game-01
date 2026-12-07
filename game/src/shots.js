// Staged screenshot scenes (?shot=start|attack|goal|results). Each builds a real match with
// the engine, plays/simulates it into the moment, and freezes a representative frame —
// real renders of the game's own code, never composited.
import { createMatch, step, doShoot } from './state.js';

const idle = { mx: 0, my: 0, sprint: false, aim: { x: 100, y: 22.5 } };
function simulate(state, seconds, input = idle) {
  const steps = Math.floor(seconds * 60);
  for (let i = 0; i < steps; i++) step(state, input, 1 / 60);
}

export function stageShot(name, seed = 7) {
  if (name === 'start') {
    // Cover: menu over a live derby in formation — full pitch, both goals, both teams,
    // ball on the centre spot, scorebug + clock, title and controls.
    const state = createMatch({ mode: 'cup', diffIdx: 1, venueIdx: 0, lengthMin: 4, seed, cupRound: 1 });
    state.phase = 'kickoff'; state.phaseT = 0; state.banner = null;
    state.commentary = ''; state.momentum = 18;
    return { state, screen: 'menu', ui: { mode: 'cup', diffIdx: 1, venueIdx: 0, lengthMin: 4, swapSides: false } };
  }
  if (name === 'attack') {
    // Mid-attack: Lantern's No.9 charging a shot, power meter up, commentary reacting.
    const state = createMatch({ mode: 'cup', diffIdx: 1, venueIdx: 0, lengthMin: 4, seed, cupRound: 1 });
    simulate(state, 20);
    state.phase = 'play'; state.banner = null;
    state.score = [1, 1]; state.half = 2; state.halfElapsed = state.halfReal * (18.4 / 45); state.clock = 63 * 60 + 24;
    const striker = state.players.find((p) => p.team === 0 && p.idx === 5);
    const dir = state.dir[0];
    striker.x = dir > 0 ? 80 : 20; striker.y = 19; striker.vx = dir * 6; striker.vy = 1.5; striker.face = dir; striker.faceY = 0.2;
    state.ball.owner = striker; state.ball.lastTouch = striker; state.controlled = striker;
    const spots = [[0, 4, 68, 30], [0, 6, 74, 31], [0, 3, 62, 12], [1, 1, 88, 15], [1, 2, 89, 29], [1, 3, 76, 10], [1, 5, 70, 24]];
    for (const [team, idx, x, y] of spots) { const p = state.players.find((q) => q.team === team && q.idx === idx);
      p.x = dir > 0 ? x : 100 - x; p.y = y; }
    state.charging = true; state.charge = 0.68; state.momentum = 42;
    state.commentary = 'Sana Vela drives into the box — the harbour end rises as one!';
    state.commentaryT = 6;
    state.stats[0].shots = 7; state.stats[0].onTarget = 4; state.stats[1].shots = 5; state.stats[1].onTarget = 2;
    state.stats[0].poss = 380; state.stats[1].poss = 300; state.stats[0].passes = 64; state.stats[1].passes = 51;
    simulate(state, 0.05);
    state.charging = true; state.charge = 0.68;
    return { state, screen: 'match', aimPx: { x: dir > 0 ? 1196 : 84, y: 302 } };
  }
  if (name === 'goal') {
    // Goal celebration: banner, scorer, crowd bouncing, momentum swung, stats live.
    const state = createMatch({ mode: 'cup', diffIdx: 2, venueIdx: 0, lengthMin: 4, seed, oppClub: 3, cupRound: 2 });
    simulate(state, 16);
    state.score = [2, 1]; state.clock = 81 * 60 + 7; state.half = 2;
    const scorer = state.players.find((p) => p.team === 0 && p.idx === 6);
    scorer.x = 90; scorer.y = 27; scorer.vx = 3; scorer.face = 1;
    state.ball.x = 99.2; state.ball.y = 25.4; state.ball.owner = null; state.ball.lastTouch = scorer;
    state.phase = 'goal'; state.phaseT = 0.4; state.momentum = 78;
    state.lastScorer = { name: scorer.name, team: 0, minute: 82 };
    state.controlled = scorer;
    const spread = [[0,3,58,12],[0,4,66,33],[0,5,78,17],[0,1,34,14],[0,2,34,32],[1,3,72,9],[1,4,80,36],[1,5,64,24],[1,6,52,30],[1,1,88,14],[1,2,90,33]];
    for (const [team, idx, x, y] of spread) { const p = state.players.find((q) => q.team === team && q.idx === idx); p.x = x; p.y = y; p.vx = 0; p.vy = 0; }
    state.banner = { title: 'GOAL!', sub: `${scorer.name} 82' · LAN 2–1 CIN · Harbour Cup Final`, until: state.t + 99 };
    state.commentary = 'GOOOAL — Kit Ambrose finishes, and the lighthouse beam swings in celebration!';
    state.commentaryT = 6;
    state.stats[0].shots = 11; state.stats[0].onTarget = 6; state.stats[1].shots = 8; state.stats[1].onTarget = 3;
    state.stats[0].poss = 520; state.stats[1].poss = 430; state.stats[0].passes = 88; state.stats[1].passes = 74;
    return { state, screen: 'match' };
  }
  // results: Harbour Cup won — full-time stats, trophy, completed ladder.
  const state = createMatch({ mode: 'cup', diffIdx: 2, venueIdx: 0, lengthMin: 4, seed, oppClub: 3, cupRound: 2 });
  simulate(state, 12);
  state.score = [2, 1]; state.clock = 90 * 60; state.half = 2; state.phase = 'fulltime'; state.banner = null;
  state.result = { winner: 0, pens: false };
  state.lastScorer = { name: 'Kit Ambrose', team: 0, minute: 82 };
  Object.assign(state.stats[0], { shots: 12, onTarget: 7, passes: 96, passOk: 81, tackles: 14, fouls: 3, corners: 5, saves: 4, poss: 560 });
  Object.assign(state.stats[1], { shots: 9, onTarget: 4, passes: 82, passOk: 66, tackles: 16, fouls: 5, corners: 3, saves: 5, poss: 460 });
  state.commentary = 'Full-time! Lantern Athletic lift the Harbour Cup under the floodlights.';
  state.commentaryT = 99;
  return { state, screen: 'match' };
}
export { doShoot };
