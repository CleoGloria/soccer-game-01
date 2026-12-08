// Boot + game loop + screen flow (menu -> match -> full-time -> next cup tie / menu).
// Fixed-timestep simulation (60 Hz) with an accumulator; rendering every animation frame.
import { VIEW, CUP_LADDER } from './config.js';
import { TACTICS } from './tactics.js';
import { createLeagueSeason, recordLeagueMatchday, serializeSeason, deserializeSeason, seasonComplete, SEASON_FIXTURES } from './season.js';
import { createMatch, step } from './state.js';
import { draw, menuButtons, fulltimeButtons } from './render.js';
import { createInput } from './input.js';
import { initAudio, playEvent, setMuted } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const SEASON_KEY = 'moonharbour-league-season-v1';
function loadSeason() {
  try { return deserializeSeason(localStorage.getItem(SEASON_KEY)) || createLeagueSeason(); }
  catch { return createLeagueSeason(); }
}
function saveSeason() { try { localStorage.setItem(SEASON_KEY, serializeSeason(ui.season)); } catch { /* private mode */ } }
const ui = { mode: 'season', diffIdx: 1, venueIdx: 0, lengthMin: 4, swapSides: false, cupRound: 0,
  tacticIdx: 0, season: loadSeason() };
void TACTICS;
let screen = 'menu';
let state = previewMatch();
let aimPx = null;

function nextOpponent() {
  if (ui.mode === 'cup') return CUP_LADDER[ui.cupRound].club;
  if (ui.mode === 'season') return SEASON_FIXTURES[Math.min(5, ui.season.round)].opp;
  return 1;
}
function previewMatch() {
  // The menu backdrop is a real derby in formation, gently idling.
  const s = createMatch({ mode: ui.mode === 'pens' ? 'quick' : ui.mode, diffIdx: ui.diffIdx, venueIdx: ui.venueIdx,
    lengthMin: ui.lengthMin, seed: 7, swapSides: ui.swapSides, tacticIdx: ui.tacticIdx, season: ui.season,
    oppClub: nextOpponent(), cupRound: ui.cupRound });
  s.phase = 'kickoff'; s.phaseT = 0; s.banner = null; s.commentary = '';
  return s;
}
function startMatch() {
  const cup = ui.mode === 'cup';
  if (ui.mode === 'season' && seasonComplete(ui.season)) { ui.season = createLeagueSeason(); saveSeason(); }
  state = createMatch({ mode: ui.mode, diffIdx: cup ? CUP_LADDER[ui.cupRound].diff : ui.diffIdx,
    venueIdx: ui.venueIdx, lengthMin: ui.lengthMin, seed: (Date.now() % 100000) + 1,
    swapSides: ui.swapSides, tacticIdx: ui.tacticIdx, season: ui.season,
    oppClub: nextOpponent(), cupRound: ui.cupRound });
  state.seasonRecorded = false;
  screen = 'match';
  document.getElementById('status').textContent = `${state.clubs[0].name} versus ${state.clubs[1].name}. Kick off.`;
}
function toMenu() { screen = 'menu'; state = previewMatch(); }

const MODES = ['season', 'cup', 'quick', 'pens'];
function handleMenuButton(id) {
  if (id === 'play') { initAudio(); startMatch(); return; }
  if (id === 'cycle:mode') { ui.mode = MODES[(MODES.indexOf(ui.mode) + 1) % MODES.length]; if (ui.mode === 'cup') ui.cupRound = 0; }
  if (id === 'cycle:tactic') ui.tacticIdx = (ui.tacticIdx + 1) % TACTICS.length;
  if (id === 'cycle:diff') ui.diffIdx = (ui.diffIdx + 1) % 3;
  if (id === 'cycle:venue') ui.venueIdx = (ui.venueIdx + 1) % 3;
  if (id === 'cycle:len') ui.lengthMin = ui.lengthMin === 2 ? 4 : ui.lengthMin === 4 ? 6 : 2;
  if (id === 'swap') ui.swapSides = !ui.swapSides;
  state = previewMatch();
}
const input = createInput(canvas, {
  onGesture: () => initAudio(),
  onClick: (p) => {
    aimPx = p;
    if (screen === 'menu') {
      const b = menuButtons(ui).find((btn) => p.x >= btn.x && p.x <= btn.x + btn.w && p.y >= btn.y && p.y <= btn.y + btn.h);
      if (b) { handleMenuButton(b.id); return true; }
      return false;
    }
    if (state.phase === 'fulltime') {
      const b = fulltimeButtons(state).find((btn) => p.x >= btn.x && p.x <= btn.x + btn.w && p.y >= btn.y && p.y <= btn.y + btn.h);
      if (b) {
        if (b.id === 'again') { if (ui.mode === 'cup' && state.result.winner !== 0) ui.cupRound = 0;
          if (ui.mode === 'season' && seasonComplete(ui.season)) { ui.season = createLeagueSeason(); saveSeason(); }
          startMatch(); }
        if (b.id === 'next') { if (ui.mode === 'cup') ui.cupRound = Math.min(2, ui.cupRound + 1); startMatch(); }
        if (b.id === 'menu') { ui.cupRound = 0; toMenu(); }
        return true;
      }
    }
    return false;
  },
  onKey: (k) => {
    if (k === 'm') { state.muted = !state.muted; setMuted(state.muted); }
    if (k === 'h') state.help = !state.help;
    if (screen === 'menu') {
      if (k === 'enter') { initAudio(); startMatch(); }
      if (k === '1') handleMenuButton('cycle:mode');
      if (k === '2') handleMenuButton('cycle:tactic');
      if (k === '3') handleMenuButton('cycle:diff');
      if (k === '4') handleMenuButton('cycle:venue');
      if (k === '5') handleMenuButton('cycle:len');
      if (k === '6') handleMenuButton('swap');
      return;
    }
    if (k === 'p' || k === 'escape') state.paused = !state.paused;
    if (k === 'r') startMatch();
  },
});
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  aimPx = { x: ((e.clientX - r.left) / r.width) * VIEW.w, y: ((e.clientY - r.top) / r.height) * VIEW.h };
});

if (shot) {
  const staged = stageShot(shot, Number(params.get('seed') || 7));
  state = staged.state; screen = staged.screen;
  if (staged.ui) Object.assign(ui, staged.ui);
  aimPx = staged.aimPx || null;
  draw(ctx, state, { ...ui, screen, aimPx });
  // keep redrawing the frozen scene (crowd/lighthouse animate; simulation does not advance)
  const freeze = () => { state.t += 1 / 60; draw(ctx, state, { ...ui, screen, aimPx }); requestAnimationFrame(freeze); };
  requestAnimationFrame(freeze);
} else {
  let last = performance.now(), acc = 0;
  const frame = (now) => {
    acc += Math.min(0.1, (now - last) / 1000); last = now;
    input.poll();
    while (acc >= 1 / 60) {
      if (screen === 'match') {
        step(state, input, 1 / 60);
        for (const ev of state.events.splice(0)) playEvent(ev);
        if (state.mode === 'season' && state.phase === 'fulltime' && !state.seasonRecorded) {
          state.seasonRecorded = true; // record the result, simulate the other fixture, save
          recordLeagueMatchday(ui.season, state.score[0], state.score[1], state.scorers);
          saveSeason();
        }
      } else { state.t += 1 / 60; } // menu backdrop idles (gulls, beam, crowd)
      input.clearEdges();
      acc -= 1 / 60;
    }
    draw(ctx, state, { ...ui, screen, aimPx });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
// Exposed for the headless play test (read-only handle on the live match).
window.__derby = { get state() { return state; }, get screen() { return screen; }, startMatch, ui };
