// Match engine: rules, actions, set pieces, clock, stats, shootout. Pure logic, no DOM —
// the same module is driven by the browser (main.js), screenshot scenes (shots.js) and the
// headless logic tests. Input arrives as a plain object; sound/commentary leave as events.
import { PITCH, FORMATION, CLUBS, DIFFICULTIES, VENUES } from './config.js';
import { clamp, dist, len, norm, stepBall } from './physics.js';
import { aiTarget, nearestOpponent } from './ai.js';
import { pickLine } from './commentary.js';
import { tacticByIndex, applyTacticShape, playerAttributes, paceSpeedFactor, staminaDrainFactor, bestPassOptions } from './tactics.js';

export function makeRng(seed = 1) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function createMatch(opts = {}) {
  const mode = opts.mode || 'quick'; // quick | cup | pens
  const diff = DIFFICULTIES[opts.diffIdx ?? 1];
  const venue = VENUES[opts.venueIdx ?? 0];
  const clubIdx = [opts.playerClub ?? 0, opts.oppClub ?? 1];
  const clubs = [CLUBS[clubIdx[0]], CLUBS[clubIdx[1]]];
  const tactic = tacticByIndex(opts.tacticIdx ?? 0);
  const lengthMin = opts.lengthMin ?? 4;
  const state = {
    mode, diff, diffIdx: opts.diffIdx ?? 1, venue, venueIdx: opts.venueIdx ?? 0, clubs,
    cupRound: opts.cupRound ?? 0, lengthMin, seed: opts.seed ?? 7, rng: makeRng(opts.seed ?? 7),
    phase: mode === 'pens' ? 'shootout' : 'kickoff', phaseT: 0, t: 0,
    half: 1, halfReal: (lengthMin * 60) / 2, halfElapsed: 0, clock: 0, golden: false, goldenT: 0,
    dir: [opts.swapSides ? -1 : 1, opts.swapSides ? 1 : -1],
    score: [0, 0], players: [], ball: null, controlled: null, charge: 0, charging: false,
    stats: [freshStats(), freshStats()], momentum: 0, commentary: '', commentaryT: 0,
    banner: null, events: [], setpiece: null, lastScorer: null, kickoffTeam: 0,
    paused: false, help: false, muted: false, result: null, pens: null, wind: venue.wind,
    possTeam: -1, switchCooldown: 0, playGrace: 0, clubIdx, tactic, tacticIdx: opts.tacticIdx ?? 0,
    season: opts.season || null, scorers: [], bench: [[], []], subsLeft: [3, 3], subsMade: [[], []],
    replayFrames: [], goalReplay: null, showReplay: true, replayAcc: 0, gust: 1,
  };
  for (let team = 0; team < 2; team++) {
    FORMATION.forEach((f, i) => {
      const [name, num] = clubs[team].players[i];
      const attr = playerAttributes(clubIdx[team], i, f.role);
      state.players.push({
        team, idx: i, role: f.role, name, num, hx: f.hx, hy: f.hy, x: 50, y: 22.5, vx: 0, vy: 0,
        face: state.dir[team], faceY: 0, stamina: 100, anim: state.rng() * 6, think: state.rng() * 0.4,
        slideT: 0, stumbleT: 0, diveT: 0, cards: 0, tackleCd: 0, attr, rating: attr.rating,
        speedBase: { GK: 9.6, DEF: 10.7, MID: 11.3, FWD: 11.9 }[f.role] * paceSpeedFactor(attr),
      });
    });
  }
  for (let team = 0; team < 2; team++) // three named substitutes per club, fresh legs on the bench
    state.bench[team] = clubs[team].players.slice(7).map(([name, num], j) => {
      const attr = playerAttributes(clubIdx[team], 7 + j, ['MID', 'FWD', 'DEF'][j]);
      return { name, num, attr, rating: attr.rating, used: false };
    });
  applyTacticShape(state.players, 0, tactic); // your chosen formation; opponents keep 2-2-2
  state.ball = { x: 50, y: 22.5, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, roll: 0, owner: null, lastTouch: null, receiver: null, shotBy: null, passFrom: null };
  resetPositions(state, 0);
  say(state, 'kickoff');
  banner(state, mode === 'cup' ? 'HARBOUR CUP' : mode === 'season' ? 'HARBOUR LEAGUE' : 'MOONHARBOUR DERBY', `${clubs[0].name} v ${clubs[1].name} · ${tactic.name} · ${venue.name}`, 2.2);
  if (mode === 'pens') startShootout(state, true);
  return state;
}
function freshStats() { return { shots: 0, onTarget: 0, passes: 0, passOk: 0, tackles: 0, fouls: 0, corners: 0, poss: 0, saves: 0 }; }
export function say(state, kind, vars) { state.commentary = pickLine(state.rng, kind, vars); state.commentaryT = 6; }
export function banner(state, title, sub, dur = 2.4) { state.banner = { title, sub, until: state.t + dur }; }
function emit(state, type) { state.events.push(type); }

export function resetPositions(state, kickoffTeam) {
  state.kickoffTeam = kickoffTeam;
  for (const p of state.players) {
    const d = state.dir[p.team];
    p.x = d > 0 ? p.hx : PITCH.w - p.hx; p.y = p.hy; p.vx = 0; p.vy = 0; p.face = d; p.faceY = 0; p.slideT = 0;
  }
  const taker = state.players.find((p) => p.team === kickoffTeam && p.idx === 5);
  const mate = state.players.find((p) => p.team === kickoffTeam && p.idx === 6);
  taker.x = 50 - state.dir[kickoffTeam] * 0.8; taker.y = 22.5;
  mate.x = 50 - state.dir[kickoffTeam] * 3; mate.y = 19;
  Object.assign(state.ball, { x: 50, y: 22.5, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: taker, lastTouch: taker, receiver: null, shotBy: null, passFrom: null });
  state.possTeam = kickoffTeam;
  pickControlled(state, true);
}
function pickControlled(state, force = false) {
  const owner = state.ball.owner;
  if (owner && owner.team === 0) { state.controlled = owner; return; }
  if (!force && state.controlled && state.controlled.team === 0 && state.controlled.role !== 'GK' && (!owner || owner.team === 1) && state.switchCooldown > 0) return;
  let best = null, bd = 1e9;
  for (const p of state.players) if (p.team === 0 && p.role !== 'GK') { const d = dist(p, state.ball); if (d < bd) { bd = d; best = p; } }
  state.controlled = best;
}
export function switchPlayer(state) {
  const cands = state.players.filter((p) => p.team === 0 && p.role !== 'GK' && p !== state.controlled)
    .sort((a, b) => dist(a, state.ball) - dist(b, state.ball));
  if (cands[0]) { state.controlled = cands[0]; state.switchCooldown = 1.2; }
}

// ---------- ball actions (also called directly by tests) ----------
export function doPass(state, p, aim, kind = 'ground') {
  const ball = state.ball; if (ball.owner !== p) return false;
  let target = null, tx, ty;
  if (kind === 'through') { tx = clamp(aim.x, 2, 98); ty = clamp(aim.y, 2, 43); }
  else { // best-aligned team-mate toward the aim direction
    target = bestPassOptions(state.players, p, aim)[0]?.player || null;
    if (!target) return false;
    const lead = kind === 'lob' ? 0.25 : 0.45;
    tx = target.x + target.vx * lead; ty = target.y + target.vy * lead;
  }
  const d = Math.max(2, Math.hypot(tx - p.x, ty - p.y));
  const speed = (kind === 'lob' ? clamp(13 + d * 0.55, 16, 30) : kind === 'through' ? clamp(15 + d * 0.75, 18, 34) : clamp(14 + d * 0.85, 17, 36)) * (0.92 + p.attr.pass * 0.0016);
  const n = norm(tx - p.x, ty - p.y);
  ball.owner = null; ball.receiver = target; ball.passFrom = p; ball.lastTouch = p; ball.shotBy = null;
  ball.x = p.x + n.x * 1.1; ball.y = p.y + n.y * 1.1;
  ball.vx = n.x * speed; ball.vy = n.y * speed;
  ball.vz = kind === 'lob' ? clamp(4 + d * 0.22, 5, 10) : 0; ball.z = kind === 'lob' ? 0.2 : 0; ball.spin = 0;
  p.face = n.x; p.faceY = n.y;
  state.stats[p.team].passes++;
  if (kind === 'through') say(state, 'through', { name: p.name });
  if (kind === 'lob') say(state, 'lob', { name: p.name });
  emit(state, 'kick');
  return true;
}

export function doShoot(state, p, power, aim) {
  const ball = state.ball; if (ball.owner !== p) return false;
  const goalX = state.dir[p.team] > 0 ? PITCH.w : 0;
  let tx = aim ? aim.x : goalX, ty = aim ? aim.y : PITCH.h / 2 + (p.y < 22.5 ? 3.4 : -3.4);
  if (Math.abs(tx - goalX) > 6) tx = goalX; // shots are aimed at the goal mouth, mouse picks the corner
  ty = clamp(ty, PITCH.h / 2 - 7.5, PITCH.h / 2 + 7.5);
  const n = norm(tx - p.x, ty - p.y);
  const speed = (23 + power * 27) * (0.9 + p.attr.shoot * 0.002); // shooting attribute = shot pace
  ball.owner = null; ball.receiver = null; ball.passFrom = null; ball.lastTouch = p; ball.shotBy = p;
  ball.x = p.x + n.x * 1.1; ball.y = p.y + n.y * 1.1;
  ball.vx = n.x * speed; ball.vy = n.y * speed;
  ball.vz = power > 0.84 ? (power - 0.84) * 34 : power * 2.2; // overcharge skies it
  ball.z = 0.15; ball.spin = clamp(p.vy * 0.06 + (state.rng() - 0.5) * 0.5, -1, 1);
  p.face = n.x; p.faceY = n.y;
  const st = state.stats[p.team]; st.shots++;
  if (Math.abs(ty - PITCH.h / 2) < PITCH.goalHalf && power <= 0.9) st.onTarget++;
  state.momentum = clamp(state.momentum + (p.team === 0 ? 14 : -14), -100, 100);
  emit(state, 'kick'); emit(state, 'crowd');
  return true;
}

export function doTackle(state, p, slide = false) {
  const ball = state.ball, owner = ball.owner;
  if (!owner || owner.team === p.team || p.slideT > 0 || p.tackleCd > 0) return false;
  p.tackleCd = 1.15;
  const d = dist(p, owner), range = slide ? 3.4 : 2.3;
  state.stats[p.team].tackles++;
  if (slide) { const n = norm(owner.x - p.x, owner.y - p.y); p.vx = n.x * 15; p.vy = n.y * 15; p.slideT = 0.55; }
  if (d > range) { if (!slide) p.stumbleT = 0.25; return false; }
  const fromBehind = (owner.face * (p.x - owner.x) + owner.faceY * (p.y - owner.y)) < -0.4;
  const foulChance = slide ? (fromBehind ? 0.55 : 0.3) : (fromBehind ? 0.14 : 0.04);
  if (state.rng() < foulChance) { giveFoul(state, p, owner); return true; }
  const winChance = clamp((slide ? 0.78 : 0.66) + (p.attr.tackle - 70) * 0.003, 0.45, 0.9);
  if (state.rng() < winChance) {
    ball.owner = p; ball.lastTouch = p; ball.shotBy = null; ball.receiver = null;
    owner.stumbleT = 0.45; say(state, 'tackle', { name: p.name }); emit(state, 'tackle');
    state.momentum = clamp(state.momentum + (p.team === 0 ? 8 : -8), -100, 100);
    if (p.team === 0) state.controlled = p;
    return true;
  }
  p.stumbleT = slide ? 0.8 : 0.4; emit(state, 'tackle');
  return false;
}

function giveFoul(state, offender, victim) {
  state.stats[offender.team].fouls++;
  if (state.rng() < 0.45) offender.cards++;
  say(state, 'foul', { name: offender.name }); emit(state, 'whistle');
  banner(state, offender.cards ? 'FOUL · YELLOW CARD' : 'FOUL', `${offender.name} — free kick to ${state.clubs[victim.team].name}`, 1.8);
  startSetpiece(state, 'freekick', victim.team, clamp(victim.x, 3, 97), clamp(victim.y, 3, 42));
}

export function startSetpiece(state, kind, team, x, y) {
  state.phase = 'setpiece'; state.phaseT = 0;
  state.setpiece = { kind, team, x, y };
  const ball = state.ball;
  Object.assign(ball, { x, y, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, receiver: null, shotBy: null, passFrom: null });
  let taker;
  if (kind === 'goalkick') taker = state.players.find((p) => p.team === team && p.role === 'GK');
  else taker = state.players.filter((p) => p.team === team && p.role !== 'GK').sort((a, b) => dist(a, ball) - dist(b, ball))[0];
  state.setpiece.taker = taker;
  taker.x = x - state.dir[team] * 1.4; taker.y = y; taker.vx = 0; taker.vy = 0;
  ball.owner = taker; ball.lastTouch = taker;
  for (const p of state.players) if (p.team !== team && dist(p, ball) < 6.5) { // retreat for the restart
    const n = norm(p.x - x, p.y - y); p.x = clamp(x + n.x * 6.5, 1, 99); p.y = clamp(y + n.y * 6.5, 1, 44);
  }
  if (kind === 'corner') { state.stats[team].corners++; say(state, 'corner', { team: state.clubs[team].short }); }
  if (kind === 'throwin') say(state, 'throwin', { team: state.clubs[team].short });
  if (kind === 'goalkick') say(state, 'goalkick', { team: state.clubs[team].short });
  const label = { throwin: 'THROW-IN', corner: 'CORNER', goalkick: 'GOAL KICK', freekick: 'FREE KICK' }[kind];
  banner(state, label, `${state.clubs[team].name} ball${team === 0 ? ' — press J to take it' : ''}`, 1.6);
  if (team === 0) state.controlled = taker;
  emit(state, 'whistle');
}
function deliverSetpiece(state) {
  const sp = state.setpiece, taker = sp.taker, d = state.dir[sp.team];
  state.phase = 'play'; state.setpiece = null;
  if (sp.kind === 'corner') { doPass(state, taker, { x: d > 0 ? 94 : 6, y: 22.5 }, 'lob'); return; }
  if (sp.kind === 'goalkick') { doPass(state, taker, { x: 50, y: 22.5 + (state.rng() - 0.5) * 16 }, 'lob'); return; }
  if (sp.kind === 'freekick' && Math.abs(taker.x - (d > 0 ? 100 : 0)) < 27) {
    doShoot(state, taker, 0.55 + state.rng() * 0.25, { x: d > 0 ? 100 : 0, y: 22.5 + (state.rng() < 0.5 ? -3.6 : 3.6) }); return;
  }
  doPass(state, taker, { x: taker.x + d * 14, y: 22.5 }, 'ground');
}

// ---------- goals, boundaries, clock ----------
function goalScored(state, team) {
  state.score[team]++;
  const scorer = state.ball.lastTouch && state.ball.lastTouch.team === team ? state.ball.lastTouch : state.players.find((p) => p.team === team && p.idx === 5);
  state.lastScorer = { name: scorer.name, team, minute: Math.max(1, Math.floor(state.clock / 60)) };
  state.scorers.push({ name: scorer.name, club: state.clubIdx[team], team });
  state.goalReplay = state.replayFrames.slice(-110); state.showReplay = true;
  say(state, 'goal', { name: scorer.name, team: state.clubs[team].name });
  banner(state, 'GOAL!', `${scorer.name} ${state.lastScorer.minute}' · ${state.clubs[0].short} ${state.score[0]}–${state.score[1]} ${state.clubs[1].short}`, 3);
  state.momentum = clamp(state.momentum + (team === 0 ? 45 : -45), -100, 100);
  emit(state, 'goal'); emit(state, 'whistle');
  state.phase = 'goal'; state.phaseT = 0; state.ball.owner = null; state.ball.vx *= 0.3; state.ball.vy *= 0.3;
}
function checkBoundaries(state) {
  const ball = state.ball; if (ball.owner) return;
  const inMouth = Math.abs(ball.y - PITCH.h / 2) < PITCH.goalHalf;
  if ((ball.x <= 0 || ball.x >= PITCH.w)) {
    const defendingTeam = ball.x <= 0 ? (state.dir[0] > 0 ? 0 : 1) : (state.dir[0] > 0 ? 1 : 0);
    if (inMouth && ball.z < 2.45) { goalScored(state, 1 - defendingTeam); return; }
    if (inMouth && ball.z >= 2.45 && state.ball.shotBy) say(state, 'miss', { name: state.ball.shotBy.name });
    const lastTeam = ball.lastTouch ? ball.lastTouch.team : 1 - defendingTeam;
    const gx = ball.x <= 0 ? 1.2 : PITCH.w - 1.2;
    if (lastTeam === defendingTeam) startSetpiece(state, 'corner', 1 - defendingTeam, gx, ball.y < PITCH.h / 2 ? 1.2 : PITCH.h - 1.2);
    else startSetpiece(state, 'goalkick', defendingTeam, ball.x <= 0 ? 6 : PITCH.w - 6, PITCH.h / 2);
    return;
  }
  if (ball.y <= 0 || ball.y >= PITCH.h) {
    const team = ball.lastTouch ? 1 - ball.lastTouch.team : 0;
    startSetpiece(state, 'throwin', team, clamp(ball.x, 2, 98), ball.y <= 0 ? 0.8 : PITCH.h - 0.8);
  }
}
function endHalfOrMatch(state) {
  if (state.half === 1) {
    state.half = 2; state.halfElapsed = 0; state.dir = [-state.dir[0], -state.dir[1]];
    say(state, 'halftime'); banner(state, 'HALF-TIME', `${state.clubs[0].short} ${state.score[0]}–${state.score[1]} ${state.clubs[1].short} · sides switch`, 3);
    emit(state, 'whistle'); state.phase = 'halftime'; state.phaseT = 0;
    for (const p of state.players) p.stamina = clamp(p.stamina + 35, 0, 100);
    if (state.players.some((p) => p.team === 1 && p.role !== 'GK' && p.stamina < 58)) makeSubstitution(state, 1);
    return;
  }
  if (state.score[0] === state.score[1] && state.mode === 'cup' && !state.golden) {
    state.golden = true; state.goldenT = 0; say(state, 'golden');
    banner(state, 'GOLDEN GOAL', 'Next goal wins the tie · 1 minute, then penalties', 3);
    emit(state, 'whistle'); resetPositions(state, state.rng() < 0.5 ? 0 : 1);
    state.phase = 'kickoff'; state.phaseT = 0; return;
  }
  finishMatch(state);
}
function finishMatch(state, pensWinner = null) {
  state.phase = 'fulltime'; state.phaseT = 0;
  const winner = pensWinner !== null ? pensWinner : state.score[0] > state.score[1] ? 0 : state.score[1] > state.score[0] ? 1 : -1;
  state.result = { winner, pens: pensWinner !== null };
  say(state, 'fulltime'); emit(state, 'whistle'); emit(state, 'crowd');
  const verdict = winner === -1 ? 'Honours even at the harbour' : `${state.clubs[winner].name} take it`;
  banner(state, 'FULL-TIME', `${state.clubs[0].short} ${state.score[0]}–${state.score[1]} ${state.clubs[1].short}${pensWinner !== null ? ' · on penalties' : ''} · ${verdict}`, 9999);
}

// ---------- substitutions, tactics, goal replay ----------
// Bring on a fresh named substitute for the most tired outfielder (3 per match).
export function makeSubstitution(state, team = 0) {
  if (state.subsLeft[team] <= 0 || state.phase === 'fulltime' || state.phase === 'shootout') return null;
  const sub = state.bench[team].find((b) => !b.used);
  const tired = state.players.filter((p) => p.team === team && p.role !== 'GK' && state.ball.owner !== p)
    .sort((a, b) => a.stamina - b.stamina)[0];
  if (!sub || !tired) return null;
  const off = { name: tired.name, num: tired.num };
  sub.used = true; state.subsLeft[team]--;
  tired.name = sub.name; tired.num = sub.num; tired.attr = sub.attr; tired.rating = sub.rating;
  tired.stamina = 100; tired.cards = 0;
  tired.speedBase = { GK: 9.6, DEF: 10.7, MID: 11.3, FWD: 11.9 }[tired.role] * paceSpeedFactor(sub.attr);
  const record = { off: off.name, on: sub.name, minute: Math.max(1, Math.floor(state.clock / 60)) };
  state.subsMade[team].push(record);
  if (team === 0) { say(state, 'sub', { name: sub.name }); banner(state, 'SUBSTITUTION', `${sub.name} on for ${off.name} · ${state.subsLeft[0]} left`, 1.8); }
  emit(state, 'whistle');
  return record;
}
// Cycle your formation + pressing style mid-match (menu choice is the starting tactic).
export function cycleTactic(state) {
  state.tacticIdx = (state.tacticIdx + 1) % 3;
  state.tactic = tacticByIndex(state.tacticIdx);
  applyTacticShape(state.players, 0, state.tactic);
  say(state, 'tactic', { team: state.clubs[0].short });
  banner(state, `TACTIC: ${state.tactic.name.toUpperCase()}`, 'Formation and pressing changed — shape up!', 1.8);
  return state.tactic;
}
// The recorded build-up to the last goal, looped for the replay inset.
export function goalReplayFrame(state) {
  const frames = state.goalReplay;
  if (!frames || !frames.length) return null;
  return frames[Math.floor(state.t * 20) % frames.length];
}
function recordReplayFrame(state, dt) {
  state.replayAcc += dt;
  if (state.replayAcc < 0.05) return;
  state.replayAcc = 0;
  state.replayFrames.push({ bx: state.ball.x, by: state.ball.y, bz: state.ball.z,
    ps: state.players.map((p) => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, p.team]) });
  if (state.replayFrames.length > 170) state.replayFrames.shift(); // last ~8.5 seconds
}

// ---------- penalty shootout ----------
export function startShootout(state, practice = false) {
  state.phase = 'shootout'; state.phaseT = 0;
  state.pens = { practice, round: 1, turn: 0, score: [0, 0], taken: [0, 0], stage: 'aim', stageT: 0, target: null, dive: 0, outcome: '', history: [[], []] };
  say(state, 'pens'); banner(state, 'PENALTY SHOOTOUT', practice ? 'Best of five · aim with the mouse, hold Space for power' : 'Best of five to settle the tie', 2.6);
  setupPen(state);
}
function setupPen(state) {
  const pens = state.pens;
  const taker = state.players.filter((p) => p.team === pens.turn && p.role !== 'GK')[pens.taken[pens.turn] % 6];
  const gk = state.players.find((p) => p.team === 1 - pens.turn && p.role === 'GK');
  for (const p of state.players) { p.x = 30 + (p.idx % 3) * 4; p.y = 6 + p.idx * 2.2; p.vx = 0; p.vy = 0; }
  taker.x = PITCH.w - PITCH.penSpot - 2.2; taker.y = PITCH.h / 2; taker.face = 1; taker.faceY = 0;
  gk.x = PITCH.w - 1.2; gk.y = PITCH.h / 2; gk.face = -1;
  pens.taker = taker; pens.gk = gk; pens.stage = 'aim'; pens.stageT = 0; pens.outcome = ''; pens.dive = 0;
  Object.assign(state.ball, { x: PITCH.w - PITCH.penSpot, y: PITCH.h / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: taker, shotBy: null });
  state.controlled = pens.turn === 0 ? taker : gk;
}
function takePen(state, targetY, power) {
  const pens = state.pens;
  pens.target = { y: targetY, z: power * 2.6 };
  pens.dive = pens.turn === 0 ? [-1, 0, 1][Math.floor(state.rng() * 3)] : pens.dive; // AI keeper guesses
  const ball = state.ball, n = norm(PITCH.w - ball.x, targetY - ball.y);
  const speed = 26 + power * 16;
  ball.vx = n.x * speed; ball.vy = n.y * speed; ball.vz = power > 0.88 ? 6 : power * 2.4; ball.z = 0.1; ball.shotBy = pens.taker;
  pens.stage = 'flight'; pens.stageT = 0; emit(state, 'kick');
}
function resolvePen(state) {
  const pens = state.pens, ball = state.ball;
  const onTarget = Math.abs(pens.target.y - PITCH.h / 2) < PITCH.goalHalf && pens.target.z < 2.45;
  const diveY = PITCH.h / 2 + pens.dive * 3.6;
  const saved = onTarget && Math.abs(pens.target.y - diveY) < 1.55 && pens.target.z < 1.9;
  const scored = onTarget && !saved;
  pens.taken[pens.turn]++; pens.history[pens.turn].push(scored ? 1 : 0);
  if (scored) { pens.score[pens.turn]++; pens.outcome = `SCORED — ${pens.taker.name}`; emit(state, 'goal'); }
  else if (saved) { pens.outcome = `SAVED by ${pens.gk.name}!`; emit(state, 'save'); ball.vx = -8; ball.vy = (ball.y < 22.5 ? -9 : 9); }
  else { pens.outcome = `MISSED — ${pens.taker.name} puts it ${pens.target.z >= 2.45 ? 'over' : 'wide'}`; emit(state, 'crowd'); }
  banner(state, pens.outcome, `Shootout ${state.clubs[0].short} ${pens.score[0]}–${pens.score[1]} ${state.clubs[1].short} · round ${pens.round}`, 1.7);
  pens.stage = 'result'; pens.stageT = 0;
}
function pensWinner(state) {
  const [a, b] = state.pens.score, [ta, tb] = state.pens.taken;
  if (ta <= 5 && tb <= 5) { if (a > b + (5 - tb)) return 0; if (b > a + (5 - ta)) return 1; if (ta === 5 && tb === 5 && a !== b) return a > b ? 0 : 1; return null; }
  if (ta === tb && a !== b) return a > b ? 0 : 1;
  return null;
}
function stepShootout(state, input, dt) {
  const pens = state.pens; pens.stageT += dt;
  const ball = state.ball;
  if (pens.stage === 'aim') {
    if (pens.turn === 0) { // player shoots: release Space / click, mouse picks the corner
      if (input.shootReleased || input.pass) takePen(state, clamp(input.aim.y, 15, 30), clamp(state.charge || 0.55, 0.2, 1));
      state.charge = input.shootHeld ? clamp(state.charge + dt * 0.9, 0, 1) : 0;
    } else { // AI shoots after a breath; player keeper dives toward the mouse side
      if (input.pass || input.shootReleased) pens.dive = input.aim.y < PITCH.h / 2 - 1 ? -1 : input.aim.y > PITCH.h / 2 + 1 ? 1 : 0;
      if (pens.stageT > 1.5) {
        const corner = state.rng() < 0.5 ? -1 : 1;
        const err = (state.rng() - 0.5) * state.diff.shotErr * 1.1;
        takePen(state, PITCH.h / 2 + corner * (2.6 + state.rng() * 1.7) + err, 0.45 + state.rng() * 0.45);
      }
    }
  } else if (pens.stage === 'flight') {
    stepBall(ball, dt, 0);
    pens.gk.y += clamp((PITCH.h / 2 + pens.dive * 3.6) - pens.gk.y, -dt * 13, dt * 13);
    pens.gk.diveT = 0.5;
    if (ball.x >= PITCH.w - 0.4 || pens.stageT > 1.1) resolvePen(state);
  } else if (pens.stage === 'result') {
    stepBall(ball, dt, 0);
    if (pens.stageT > 1.8) {
      const w = pensWinner(state);
      if (w !== null) { if (pens.practice) { state.score = [...pens.score]; } finishMatch(state, w); return; }
      pens.turn = 1 - pens.turn;
      if (pens.turn === 0) pens.round++;
      setupPen(state);
    }
  }
}

// ---------- per-frame step ----------
const EMPTY = { mx: 0, my: 0, sprint: false, aim: { x: 100, y: 22.5 } };
export function step(state, input = EMPTY, dt = 1 / 60) {
  state.t += dt; state.phaseT += dt;
  if (state.commentaryT > 0) state.commentaryT -= dt;
  state.switchCooldown = Math.max(0, state.switchCooldown - dt);
  state.playGrace = Math.max(0, (state.playGrace || 0) - dt);
  if (state.paused) return;
  if (state.phase === 'shootout') { stepShootout(state, input, dt); animate(state, dt); return; }
  if (state.phase === 'fulltime') { animate(state, dt); return; }
  if (state.phase === 'goal') { stepBall(state.ball, dt, state.wind); animate(state, dt);
    if (state.phaseT > 3) { if (state.golden) finishMatch(state); else { resetPositions(state, 1 - state.lastScorer.team); state.phase = 'kickoff'; state.phaseT = 0; } } return; }
  if (state.phase === 'halftime') { animate(state, dt);
    if (state.phaseT > 3) { resetPositions(state, 1); state.phase = 'kickoff'; state.phaseT = 0; say(state, 'kickoff'); } return; }
  if (state.phase === 'kickoff') { movePlayers(state, input, dt, true); animate(state, dt);
    if (state.phaseT > 1.3) { state.phase = 'play'; state.playGrace = 1.6; emit(state, 'whistle'); } return; }
  if (state.phase === 'setpiece') {
    movePlayers(state, input, dt, true); animate(state, dt);
    const sp = state.setpiece;
    if (sp && ((sp.team === 0 && input.pass) || state.phaseT > (sp.team === 0 ? 3.2 : 1.5))) deliverSetpiece(state);
    return;
  }
  // live play
  state.gust = state.venue.rain ? 0.65 + 0.65 * (0.5 + 0.5 * Math.sin(state.t * 0.7)) : 1;
  state.wind = state.venue.wind * state.gust; // Storm Pier gusts genuinely bend the ball
  recordReplayFrame(state, dt);
  state.halfElapsed += dt;
  if (state.golden) { state.goldenT += dt; state.clock = 90 * 60 + state.goldenT * 10;
    if (state.goldenT > 60) { say(state, 'pens'); startShootout(state); return; } }
  else state.clock = (state.half - 1) * 45 * 60 + (state.halfElapsed / state.halfReal) * 45 * 60;
  if (!state.golden && state.halfElapsed >= state.halfReal) { endHalfOrMatch(state); return; }
  if (state.ball.owner) state.stats[state.ball.owner.team].poss += dt;
  state.momentum *= Math.exp(-0.05 * dt);
  handlePlayerInput(state, input, dt);
  aiDecisions(state, dt);
  movePlayers(state, input, dt, false);
  updateBall(state, dt);
  animate(state, dt);
  if (state.phase === 'play') checkBoundaries(state);
}
function animate(state, dt) {
  for (const p of state.players) {
    const sp = len(p.vx, p.vy);
    p.anim += dt * (2 + sp * 1.15);
    p.tackleCd = Math.max(0, (p.tackleCd || 0) - dt);
    p.slideT = Math.max(0, p.slideT - dt); p.stumbleT = Math.max(0, p.stumbleT - dt); p.diveT = Math.max(0, p.diveT - dt);
    const sprinting = sp > p.speedBase * 1.08;
    p.stamina = clamp(p.stamina + (sprinting ? -13 * staminaDrainFactor(p.attr) : sp > 6 ? -2.5 : 7.5) * dt, 4, 100);
  }
}
function handlePlayerInput(state, input, dt) {
  const ball = state.ball, me = state.controlled;
  if (input.switch) switchPlayer(state);
  if (input.sub) makeSubstitution(state, 0);
  if (input.tactic) cycleTactic(state);
  if (input.replay) state.showReplay = !state.showReplay;
  if (input.clickMate) { const q = state.players.find((p) => p.team === 0 && p.role !== 'GK' && dist(p, input.clickMate) < 2.4); if (q) { state.controlled = q; state.switchCooldown = 1.2; } }
  if (!me) return;
  if (ball.owner === me) {
    if (input.pass) doPass(state, me, input.aim, 'ground');
    else if (input.through) doPass(state, me, input.aim, 'through');
    else if (input.lob) doPass(state, me, input.aim, 'lob');
    if (input.shootHeld) { state.charging = true; state.charge = clamp(state.charge + dt * 1.15, 0, 1); }
    if (input.shootReleased && state.charging) { doShoot(state, me, Math.max(0.18, state.charge), input.aim); state.charge = 0; state.charging = false; }
  } else {
    state.charge = 0; state.charging = false;
    if (input.pass) doTackle(state, me, false);
    else if (input.through) doTackle(state, me, true);
  }
}
function aiDecisions(state, dt) {
  const ball = state.ball;
  for (const p of state.players) {
    if (p === state.controlled && p.team === 0) continue;
    p.think -= dt; if (p.think > 0) continue;
    p.think = (p.team === 1 ? state.diff.reaction : 0.3) * (0.7 + state.rng() * 0.6);
    if (ball.owner === p) {
      const goalX = state.dir[p.team] > 0 ? PITCH.w : 0;
      const dGoal = Math.hypot(goalX - p.x, PITCH.h / 2 - p.y);
      const presser = nearestOpponent(state, p), dPress = presser ? dist(presser, p) : 99;
      if (p.role === 'GK') { doPass(state, p, { x: 50, y: 12 + state.rng() * 21 }, 'lob'); continue; }
      const shootRange = p.team === 1 ? 25 : 23;
      if (dGoal < shootRange && state.rng() < 0.75) {
        const err = p.team === 1 ? state.diff.shotErr : 3.2;
        doShoot(state, p, 0.45 + state.rng() * 0.4, { x: goalX, y: PITCH.h / 2 + (state.rng() < 0.5 ? -3.5 : 3.5) + (state.rng() - 0.5) * err });
      } else if (dPress < 5.5 || state.rng() < 0.16) {
        const kind = state.rng() < 0.22 ? 'through' : state.rng() < 0.14 ? 'lob' : 'ground';
        doPass(state, p, { x: p.x + state.dir[p.team] * 16, y: clamp(p.y + (state.rng() - 0.5) * 18, 4, 41) }, kind);
      }
    } else if (ball.owner && ball.owner.team !== p.team && dist(p, ball.owner) < 2.15 && p.role !== 'GK' && state.playGrace <= 0) {
      if (state.rng() < 0.8) doTackle(state, p, state.rng() < 0.16);
    }
  }
}
function movePlayers(state, input, dt, frozen) {
  const ball = state.ball;
  for (const p of state.players) {
    let tx = null, ty = null, speedF = 0.75;
    const isMe = p === state.controlled && p.team === 0 && !frozen;
    if (isMe && (input.mx || input.my)) {
      const n = norm(input.mx, input.my);
      const tired = p.stamina < 25 ? 0.78 : 1;
      const max = p.speedBase * (input.sprint && p.stamina > 6 ? 1.34 : 1) * tired * (ball.owner === p ? 0.94 : 1);
      p.vx += (n.x * max - p.vx) * Math.min(1, dt * 9);
      p.vy += (n.y * max - p.vy) * Math.min(1, dt * 9);
      p.face = n.x; p.faceY = n.y;
    } else if (!isMe) {
      const t = aiTarget(state, p); tx = t.x; ty = t.y; speedF = t.speed;
      const teamF = p.team === 1 ? state.diff.aiSpeed : 0.97;
      const tired = p.stamina < 25 ? 0.8 : 1;
      const max = p.speedBase * speedF * teamF * tired * (ball.owner === p ? 0.93 : 1) * (p.stumbleT > 0 ? 0.35 : 1);
      const d = Math.hypot(tx - p.x, ty - p.y);
      const want = d < 0.6 ? { x: 0, y: 0 } : norm(tx - p.x, ty - p.y);
      const ease = clamp(d / 4, 0.25, 1);
      p.vx += (want.x * max * ease - p.vx) * Math.min(1, dt * 6);
      p.vy += (want.y * max * ease - p.vy) * Math.min(1, dt * 6);
      if (len(p.vx, p.vy) > 1.2) { const n = norm(p.vx, p.vy); p.face = n.x; p.faceY = n.y; }
      else if (ball.owner !== p) { const n = norm(ball.x - p.x, ball.y - p.y); p.face = n.x; p.faceY = n.y; }
    } else { p.vx *= Math.exp(-8 * dt); p.vy *= Math.exp(-8 * dt); }
    if (p.slideT > 0) { p.vx *= Math.exp(-3.2 * dt); p.vy *= Math.exp(-3.2 * dt); }
    p.x = clamp(p.x + p.vx * dt, -1.5, PITCH.w + 1.5);
    p.y = clamp(p.y + p.vy * dt, -1, PITCH.h + 1);
  }
  // gentle separation so bodies never stack
  for (let i = 0; i < state.players.length; i++) for (let j = i + 1; j < state.players.length; j++) {
    const a = state.players[i], b = state.players[j], d = dist(a, b);
    if (d > 0.01 && d < 1.15) { const n = norm(b.x - a.x, b.y - a.y), push = (1.15 - d) * 0.4;
      a.x -= n.x * push; a.y -= n.y * push; b.x += n.x * push; b.y += n.y * push; }
  }
}
function updateBall(state, dt) {
  const ball = state.ball;
  if (ball.owner) {
    const o = ball.owner, touch = len(o.vx, o.vy) > o.speedBase * 1.1 ? 1.55 : 1.05;
    ball.x = clamp(o.x + o.face * touch, -0.5, PITCH.w + 0.5);
    ball.y = clamp(o.y + o.faceY * touch, 0.2, PITCH.h - 0.2);
    ball.z = 0; ball.vx = o.vx; ball.vy = o.vy; ball.roll += len(o.vx, o.vy) * dt;
    return;
  }
  const ev = stepBall(ball, dt, state.wind);
  if (ev === 'post') { emit(state, 'post'); if (ball.shotBy) say(state, 'post', { name: ball.shotBy.name }); ball.shotBy = null; }
  const speed = len(ball.vx, ball.vy);
  // goalkeeper saves: a shot heading at his goal within reach is caught or parried
  for (const gk of state.players) {
    if (gk.role !== 'GK' || !ball.shotBy || ball.shotBy.team === gk.team) continue;
    const ownGoalX = state.dir[gk.team] > 0 ? 0 : PITCH.w;
    const headingIn = ownGoalX === 0 ? ball.vx < -4 : ball.vx > 4;
    if (!headingIn || Math.abs(ball.x - ownGoalX) > 17) continue;
    const tHit = Math.abs((gk.x - ball.x) / (ball.vx || 1));
    const yAt = ball.y + ball.vy * tHit;
    if (Math.abs(yAt - gk.y) > 2.4 && dist(gk, ball) > 3) { gk.diveT = 0.45; gk.vy += clamp(yAt - gk.y, -1, 1) * 22 * dt * 8; }
    if (dist(gk, ball) < 1.75 && ball.z < 2.3) {
      state.stats[gk.team].saves++; say(state, 'save', { name: ball.shotBy.name, team: state.clubs[ball.shotBy.team].short });
      emit(state, 'save'); emit(state, 'crowd'); gk.diveT = 0.6;
      if (speed < 31) { ball.owner = gk; ball.lastTouch = gk; ball.shotBy = null; ball.vx = ball.vy = 0; gk.think = 1.1; }
      else { ball.vx = -ball.vx * 0.32; ball.vy = (ball.y < 22.5 ? -1 : 1) * (7 + state.rng() * 5); ball.lastTouch = gk; ball.shotBy = null; }
      return;
    }
  }
  // control / interception of a loose ball
  if (ball.z < 1.35) {
    let best = null, bd = 1e9;
    for (const p of state.players) { const d = dist(p, ball); if (d < bd) { bd = d; best = p; } }
    const reach = best === ball.receiver ? 1.25 : 0.95;
    if (best && bd < reach) {
      if (speed > 33 && best.role !== 'GK') { // a driven shot deflects off a body
        ball.vx *= -0.25; ball.vy += (state.rng() - 0.5) * 12; ball.lastTouch = best; ball.shotBy = null; emit(state, 'tackle'); return;
      }
      if (ball.passFrom && best.team === ball.passFrom.team && best !== ball.passFrom) state.stats[best.team].passOk++;
      ball.owner = best; ball.lastTouch = best; ball.receiver = null; ball.passFrom = null; ball.shotBy = null;
      ball.vx = ball.vy = 0; best.think = Math.max(best.think, 0.25);
      if (best.team !== state.possTeam) { state.possTeam = best.team; if (best.team === 0) pickControlled(state, true); else pickControlled(state); }
      else if (best.team === 0) state.controlled = best;
    }
  }
}
export function clockText(state) {
  const s = Math.floor(state.clock);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
export function possessionPct(state) {
  const [a, b] = [state.stats[0].poss, state.stats[1].poss];
  if (a + b < 0.1) return [50, 50];
  const pa = Math.round((a / (a + b)) * 100); return [pa, 100 - pa];
}
