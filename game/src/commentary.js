// Commentary ticker lines, picked by match event. {name}/{team} are filled by the engine.
export const LINES = {
  kickoff: ['Under the floodlights at Moonharbour — we are under way!', 'The harbour derby begins, gulls scattering over the stands.', 'Whistle blows. Two harbour clubs, one very loud pier.'],
  goal: ['GOAL! {name} buries it for {team}! The pier erupts!', 'IT IS IN! {name} sends the harbour end into delirium!', 'GOOOAL — {name} finishes, and the lighthouse beam swings in celebration!'],
  save: ['What a save! The keeper read {name} all the way!', 'Denied! Strong wrists keep {team} out!', 'The keeper flies across and palms it away!'],
  miss: ['{name} drags it wide — the gulls duck for cover.', 'Over the bar! {name} holds their head.', 'So close from {name}, inches past the post.'],
  post: ['OFF THE POST! The whole pier gasps!', 'Woodwork! {name} cannot believe it.'],
  tackle: ['Crunching tackle from {name} — ball won cleanly.', '{name} steps in and nips it away.'],
  foul: ['Whistle. {name} goes in too hard — free kick.', 'That slide was late from {name}. The referee reaches for a card.'],
  corner: ['Corner to {team}. The big defenders lumber forward.', 'Deflected behind — corner, {team}.'],
  throwin: ['Throw-in to {team} by the fish-market side.', 'Out of play. {team} to throw.'],
  goalkick: ['Goal kick. The keeper takes a breath and a long look.', 'Behind for a goal kick to {team}.'],
  through: ['Lovely through ball from {name}!', '{name} splits the defence with that pass!'],
  lob: ['{name} floats a cross toward the far post…', 'Lofted in by {name} — heads rising!'],
  halftime: ['Half-time at the harbour. Tea, tactics, and tide tables.', 'The whistle for the break. Sides switch under the lights.'],
  fulltime: ['Full-time! The harbour has its answer.', 'That is the final whistle at Moonharbour.'],
  golden: ['Level at full-time — GOLDEN GOAL. Next goal wins it!', 'Extra time, golden goal. One moment decides the derby.'],
  pens: ['Penalties. Twelve yards of pure harbour nerves.', 'A shootout to settle it. Keepers, pick your corner.'],
  press: ['{team} press high, hunting in packs.', 'No time on the ball — {team} are swarming.'],
  counter: ['{team} break at pace — numbers forward!', 'Counter-attack! {team} pour forward.'],
  sub: ['Fresh legs! {name} comes on to stretch tired defenders.', 'Substitution — {name} jogs on to a harbour roar.'],
  tactic: ['{team} change shape — the bench is waving them into new positions!', 'Tactical switch from {team}; the press steps up a gear.'],
  season: ['League points on the line tonight at Moonharbour!', 'Every matchday counts in the Harbour League.'], 
};
export function pickLine(rng, kind, vars = {}) {
  const pool = LINES[kind] || LINES.kickoff;
  let s = pool[Math.floor(rng() * pool.length) % pool.length];
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(v);
  return s;
}
