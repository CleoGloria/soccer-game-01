// Harbour League season: a six-matchday league for the four harbour clubs. You play
// Lantern Athletic home and away against every rival; the other fixture each matchday
// is simulated, the table and top-scorers chart update, and the season persists in
// localStorage between visits. Pure logic — storage lives in main.js.
import { CLUBS } from './config.js';

// Matchday fixtures: your opponent, plus the other two clubs playing each other.
export const SEASON_FIXTURES = [
  { opp: 1, other: [2, 3] }, { opp: 2, other: [1, 3] }, { opp: 3, other: [1, 2] },
  { opp: 3, other: [2, 1] }, { opp: 2, other: [3, 1] }, { opp: 1, other: [3, 2] },
];
export function createLeagueSeason() {
  return { round: 0, champion: null, results: [], scorers: {},
    table: CLUBS.map((c, club) => ({ club, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 })) };
}
export function seasonComplete(season) { return season.round >= SEASON_FIXTURES.length; }
export function seasonFixtureLabel(season) {
  if (seasonComplete(season)) return 'League season complete';
  const f = SEASON_FIXTURES[season.round];
  return `Matchday ${season.round + 1} of 6 · v ${CLUBS[f.opp].name}`;
}
export function leagueTableSorted(season) {
  return [...season.table].sort((a, b) =>
    b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.club - b.club);
}
export function topScorersList(season, n = 5) {
  return Object.entries(season.scorers)
    .map(([key, goals]) => { const [club, name] = key.split('|'); return { club: Number(club), name, goals }; })
    .sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name)).slice(0, n);
}
function applyResult(season, home, away, hg, ag) {
  const H = season.table[home], A = season.table[away];
  H.p++; A.p++; H.gf += hg; H.ga += ag; A.gf += ag; A.ga += hg;
  if (hg > ag) { H.w++; A.l++; H.pts += 3; } else if (ag > hg) { A.w++; H.l++; A.pts += 3; }
  else { H.d++; A.d++; H.pts++; A.pts++; }
  season.results.push({ home, away, hg, ag });
}
function creditScorer(season, club, name) {
  const key = `${club}|${name}`; season.scorers[key] = (season.scorers[key] || 0) + 1;
}
function simulatedGoals(rng) { const r = rng(); return r < 0.24 ? 0 : r < 0.58 ? 1 : r < 0.84 ? 2 : r < 0.96 ? 3 : 4; }
function simulateOtherFixture(season, home, away, rng) {
  const hg = simulatedGoals(rng), ag = simulatedGoals(rng);
  const scorersOf = (club, goals) => {
    const pool = [5, 6, 3, 4, 5, 6]; // forwards and midfielders get the goals
    for (let i = 0; i < goals; i++) creditScorer(season, club, CLUBS[club].players[pool[Math.floor(rng() * pool.length)]][0]);
  };
  scorersOf(home, hg); scorersOf(away, ag);
  applyResult(season, home, away, hg, ag);
  return { home, away, hg, ag };
}
// Record your match (real score + real scorers from the engine), simulate the other
// fixture, advance the matchday, and crown the champion after matchday six.
export function recordLeagueMatchday(season, yourGoals, oppGoals, matchScorers, rng = Math.random) {
  if (seasonComplete(season)) return null;
  const f = SEASON_FIXTURES[season.round];
  for (const s of matchScorers) creditScorer(season, s.club, s.name);
  applyResult(season, 0, f.opp, yourGoals, oppGoals);
  const other = simulateOtherFixture(season, f.other[0], f.other[1], rng);
  season.round++;
  if (seasonComplete(season)) season.champion = leagueTableSorted(season)[0].club;
  return { opp: f.opp, other, champion: season.champion };
}
export function serializeSeason(season) { return JSON.stringify(season); }
export function deserializeSeason(text) {
  try {
    const s = JSON.parse(text);
    if (!s || !Array.isArray(s.table) || s.table.length !== CLUBS.length || typeof s.round !== 'number') return null;
    if (!s.scorers || typeof s.scorers !== 'object' || !Array.isArray(s.results)) return null;
    return s;
  } catch { return null; }
}
