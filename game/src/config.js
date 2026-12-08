// MOONHARBOUR DERBY — data: clubs, squads, venues, difficulties, pitch geometry.
// Everything fictional and invented for this game; no commercial names or art.

// Logical pitch units (a 7-a-side harbour pitch). x: 0..100 goal to goal, y: 0..45 touchline to touchline.
export const PITCH = { w: 100, h: 45, goalHalf: 4.6, boxDepth: 13, boxHalf: 11.5, sixDepth: 5, sixHalf: 7, penSpot: 8.5, circle: 7.5 };
export const VIEW = { w: 1280, h: 720, pitchX: 72, pitchY: 148, pitchW: 1136, pitchH: 500 };
export const sx = (x) => VIEW.pitchX + (x / PITCH.w) * VIEW.pitchW;
export const sy = (y) => VIEW.pitchY + (y / PITCH.h) * VIEW.pitchH;
export const ux = (px) => ((px - VIEW.pitchX) / VIEW.pitchW) * PITCH.w;
export const uy = (py) => ((py - VIEW.pitchY) / VIEW.pitchH) * PITCH.h;

// Formation: GK, 2 DEF, 2 MID, 2 FWD. hx/hy = home spot attacking left->right.
export const FORMATION = [
  { role: 'GK', hx: 3.5, hy: 22.5 }, { role: 'DEF', hx: 20, hy: 13 }, { role: 'DEF', hx: 20, hy: 32 },
  { role: 'MID', hx: 38, hy: 11 }, { role: 'MID', hx: 40, hy: 34 },
  { role: 'FWD', hx: 57, hy: 16 }, { role: 'FWD', hx: 57, hy: 29 },
];

export const CLUBS = [
  { id: 'lantern', name: 'Lantern Athletic', short: 'LAN', shirt: '#0e7c86', shirt2: '#0a5a63', trim: '#f2c14e', shorts: '#083f47', socks: '#f2c14e', skin: ['#f2c49b', '#c98a5e', '#8a5a3b', '#f7d7b5', '#a96f47', '#e8b088', '#6e452a'],
    players: [['Ivo Marlow', 1], ['Petra Quill', 4], ['Tomas Rey', 5], ['Mina Solace', 7], ['Jude Harrow', 8], ['Sana Vela', 9], ['Kit Ambrose', 11], ['Rosa Fenwick', 14], ['Alfie Marr', 16], ['Nia Corso', 18]] },
  { id: 'rustport', name: 'Rustport Rovers', short: 'RUS', shirt: '#b34a2e', shirt2: '#8f3820', trim: '#f4e3c2', shorts: '#f4e3c2', socks: '#b34a2e', skin: ['#c98a5e', '#f2c49b', '#6e452a', '#e8b088', '#8a5a3b', '#f7d7b5', '#a96f47'],
    players: [['Bram Tolliver', 1], ['Ada Kestrel', 3], ['Rurik Dane', 6], ['Lena Marsh', 7], ['Owen Pargeter', 10], ['Iris Fenwick', 9], ['Hugo Slade', 11], ['Pavel Orin', 14], ['Marta Keel', 15], ['Jonas Rook', 17]] },
  { id: 'gullwing', name: 'Gullwing Town', short: 'GUL', shirt: '#e8e4da', shirt2: '#c9c2b2', trim: '#33526e', shorts: '#33526e', socks: '#e8e4da', skin: ['#f7d7b5', '#a96f47', '#f2c49b', '#8a5a3b', '#e8b088', '#c98a5e', '#f2c49b'],
    players: [['Nils Auber', 1], ['Cora Bisset', 2], ['Emil Voss', 5], ['Tara Lind', 6], ['Felix Orme', 8], ['June Carrick', 9], ['Silas Wren', 10], ['Elsa Brandt', 13], ['Theo Lark', 16], ['Mira Solt', 19]] },
  { id: 'cinder', name: 'Cinderwick FC', short: 'CIN', shirt: '#3a3f4a', shirt2: '#262a33', trim: '#e2703a', shorts: '#1c1f26', socks: '#e2703a', skin: ['#8a5a3b', '#f2c49b', '#c98a5e', '#6e452a', '#f7d7b5', '#a96f47', '#e8b088'],
    players: [['Vera Holt', 1], ['Dario Penn', 4], ['Moss Ellery', 5], ['Ruth Calloway', 7], ['Ilya Brandt', 8], ['Noor Sayegh', 9], ['Cas Thorne', 11], ['Oskar Vane', 14], ['Lena Pyke', 16], ['Dario Fen', 18]] },
];

// Harbour Cup ladder: three opponents, rising difficulty (index into DIFFICULTIES).
export const CUP_LADDER = [
  { club: 2, diff: 0, label: 'Quarter-final · Gullwing Town' },
  { club: 1, diff: 1, label: 'Semi-final · Rustport Rovers' },
  { club: 3, diff: 2, label: 'THE FINAL · Cinderwick FC' },
];

export const DIFFICULTIES = [
  { id: 'friendly', name: 'Harbour Friendly', aiSpeed: 0.82, reaction: 0.55, shotErr: 5.2, press: 0.7, passSpeed: 24 },
  { id: 'derby', name: 'Derby Day', aiSpeed: 0.95, reaction: 0.32, shotErr: 3.4, press: 1.0, passSpeed: 28 },
  { id: 'cupfinal', name: 'Cup Final', aiSpeed: 1.05, reaction: 0.18, shotErr: 2.1, press: 1.25, passSpeed: 32 },
];

export const VENUES = [
  { id: 'night', name: 'Moonharbour Night', sky: ['#0b1e3a', '#16355e'], sea: '#0d2c47', grassA: '#2e7d46', grassB: '#359152', line: 'rgba(255,255,255,.92)', stand: '#1d2f4d', crowd: ['#f2c14e', '#e8e4da', '#7fb6c9', '#b34a2e', '#f4e3c2'], wind: 0, rain: 0, flood: true },
  { id: 'dawn', name: 'Dawn Docks', sky: ['#f2a65e', '#f7d08a'], sea: '#7fb0b8', grassA: '#3d9957', grassB: '#46a862', line: 'rgba(255,255,255,.95)', stand: '#6e4a3a', crowd: ['#fff3d6', '#b34a2e', '#33526e', '#f2c14e', '#e8e4da'], wind: 0.6, rain: 0, flood: false },
  { id: 'storm', name: 'Storm Pier', sky: ['#2c3644', '#46566a'], sea: '#24384a', grassA: '#276b3e', grassB: '#2d7a47', line: 'rgba(255,255,255,.9)', stand: '#232c38', crowd: ['#d8dde2', '#f2c14e', '#7fb6c9', '#e2703a', '#f4e3c2'], wind: 2.6, rain: 1, flood: true },
];

export const SPONSORS = ['PILCHARD & SONS', 'MOONHARBOUR FERRY', 'GULLWING TEA', 'TIDE TABLE ALE', 'LANTERN OIL Co.', 'RUSTPORT CRANES', 'HARBOUR BAKERY', 'NET & NEEDLE'];

export const MATCH_LENGTHS = [2, 4, 6]; // real minutes for the whole match; clock shows 90'
export const CONTROLS = [
  ['WASD / Arrows', 'Move'], ['Shift', 'Sprint (stamina)'], ['Mouse', 'Aim pass / shot'],
  ['J / Left click', 'Pass · tackle / press'], ['K', 'Through ball · slide tackle'],
  ['Hold Space / Right click', 'Charge shot, release to fire'], ['L', 'Lob / cross'],
  ['Tab / Q / click mate', 'Switch player'], ['B', 'Substitute most-tired player (3 per match)'],
  ['T', 'Change tactic / formation'], ['V', 'Toggle goal replay'], ['P / Esc', 'Pause'], ['H', 'Help'], ['M', 'Mute'], ['R', 'Restart match'],
];
