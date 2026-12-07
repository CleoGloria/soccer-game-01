// Canvas rendering: floodlit harbour backdrop (lighthouse, boats, cranes, crowd, banners),
// striped pitch with both goals, animated players, and the full broadcast HUD.
// All art is code — no images, no fonts beyond system stacks.
import { VIEW, PITCH, sx, sy, SPONSORS, DIFFICULTIES, VENUES, CUP_LADDER, CONTROLS } from './config.js';
import { clockText, possessionPct } from './state.js';
import { clamp } from './physics.js';

const FONT = '"Avenir Next","Segoe UI",system-ui,sans-serif';
const crowdDots = (() => { let s = 42; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  return Array.from({ length: 900 }, () => ({ x: r(), y: r(), c: Math.floor(r() * 5), bob: r() * 6.28 })); })();
const grassSpeck = (() => { let s = 99; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  return Array.from({ length: 500 }, () => ({ x: r(), y: r() })); })();

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(ctx, s, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color; ctx.fillText(s, x, y);
}

export function draw(ctx, state, ui) {
  const v = state.venue;
  drawBackdrop(ctx, state, v);
  drawPitch(ctx, state, v);
  drawBoards(ctx, state);
  // players sorted by y so lower ones overlap naturally; ball among them by its y
  const drawables = [...state.players.map((p) => ({ y: p.y, p })), { y: state.ball.y, ball: true }].sort((a, b) => a.y - b.y);
  for (const d of drawables) { if (d.ball) drawBall(ctx, state); else drawPlayer(ctx, state, d.p); }
  if (v.rain) drawRain(ctx, state);
  drawHUD(ctx, state, ui);
  if (state.banner && state.t < state.banner.until && ui.screen === 'match') drawBanner(ctx, state);
  if (ui.screen === 'menu') drawMenu(ctx, state, ui);
  if (state.phase === 'fulltime' && ui.screen === 'match') drawFulltime(ctx, state, ui);
  if (state.paused) overlayPanel(ctx, 'PAUSED', 'P / Esc to resume · R restart · M mute');
  if (state.help) drawHelp(ctx);
}

function drawBackdrop(ctx, state, v) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.pitchY);
  g.addColorStop(0, v.sky[0]); g.addColorStop(1, v.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.pitchY);
  // moon + stars (night/storm) or low sun (dawn)
  if (v.id === 'dawn') { ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(1130, 92, 26, 0, 7); ctx.fill(); }
  else {
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < 70; i++) { const d = crowdDots[i]; ctx.fillRect(d.x * VIEW.w, 62 + d.y * 44, 2, 2); }
    ctx.fillStyle = '#f6ecd2'; ctx.beginPath(); ctx.arc(1146, 88, 21, 0, 7); ctx.fill();
    ctx.fillStyle = v.sky[0]; ctx.beginPath(); ctx.arc(1156, 82, 18, 0, 7); ctx.fill();
  }
  // sea strip with boat + crane silhouettes
  ctx.fillStyle = v.sea; ctx.fillRect(0, 104, VIEW.w, 16);
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  boat(ctx, 210 + Math.sin(state.t * 0.3) * 6, 112, 1); boat(ctx, 980, 110, -0.8);
  crane(ctx, 420, 118); crane(ctx, 760, 118);
  // lighthouse with sweeping beam, left
  const lx = 52, ly = 118;
  if (v.flood) { const a = Math.sin(state.t * 0.45) * 0.26 - 0.04;
    const bg = ctx.createLinearGradient(lx, ly - 52, lx + Math.cos(a) * 520, ly - 52 + Math.sin(a) * 160);
    bg.addColorStop(0, 'rgba(255,240,190,.20)'); bg.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(lx, ly - 52);
    ctx.lineTo(lx + Math.cos(a - 0.07) * 430, ly - 52 + Math.sin(a - 0.07) * 430);
    ctx.lineTo(lx + Math.cos(a + 0.07) * 430, ly - 52 + Math.sin(a + 0.07) * 430); ctx.closePath(); ctx.fill(); }
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#e8e4da' : '#b34a2e'; ctx.fillRect(lx - 8 + i, ly - 14 - i * 11, 16 - i * 2, 11); }
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(lx - 5, ly - 62, 10, 9);
  ctx.fillStyle = '#22304a'; ctx.fillRect(lx - 7, ly - 67, 14, 5);
  // gulls
  ctx.strokeStyle = 'rgba(240,244,248,.85)'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) { const gx = ((state.t * 14 + i * 270) % 1400) - 60, gy = 74 + Math.sin(state.t * 1.3 + i * 2) * 7 + i * 4;
    const flap = Math.sin(state.t * 7 + i) * 4;
    ctx.beginPath(); ctx.moveTo(gx - 8, gy + flap); ctx.quadraticCurveTo(gx, gy - 3, gx, gy); ctx.quadraticCurveTo(gx, gy - 3, gx + 8, gy + flap); ctx.stroke(); }
  // stands: crowd band + banners
  ctx.fillStyle = v.stand; ctx.fillRect(0, 120, VIEW.w, 28);
  for (const d of crowdDots) {
    ctx.fillStyle = v.crowd[d.c];
    const bounce = state.phase === 'goal' ? Math.abs(Math.sin(state.t * 9 + d.bob)) * 3 : Math.sin(state.t * 2 + d.bob) * 0.7;
    ctx.fillRect(8 + d.x * (VIEW.w - 16), 123 + d.y * 20 - bounce, 3.4, 3.4);
  }
  bannerStrip(ctx, 300, 'COME ON LANTERN', '#0e7c86', '#f2c14e');
  bannerStrip(ctx, 700, 'RUSTPORT TIL WE DIE', '#b34a2e', '#f4e3c2');
  bannerStrip(ctx, 1030, 'HARBOUR CUP', '#22304a', '#ffffff');
  // floodlight pylons + glow
  if (v.flood) for (const fx of [86, VIEW.w - 86]) {
    const glow = ctx.createRadialGradient(fx, 70, 4, fx, 70, 145);
    glow.addColorStop(0, 'rgba(255,246,210,.34)'); glow.addColorStop(1, 'rgba(255,246,210,0)');
    ctx.fillStyle = glow; ctx.fillRect(fx - 145, 0, 290, 215);
    ctx.fillStyle = '#2a3444'; ctx.fillRect(fx - 2, 66, 4, 56);
    ctx.fillStyle = '#fff6d2'; for (let i = 0; i < 4; i++) ctx.fillRect(fx - 13 + i * 7, 56, 5.5, 7);
  }
}
function boat(ctx, x, y, s) { ctx.save(); ctx.translate(x, y); ctx.scale(s, 1);
  ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(34, 0); ctx.lineTo(24, 8); ctx.lineTo(-24, 8); ctx.closePath(); ctx.fill();
  ctx.fillRect(-2, -22, 3, 22); ctx.beginPath(); ctx.moveTo(1, -22); ctx.lineTo(1, -2); ctx.lineTo(18, -2); ctx.closePath(); ctx.fill(); ctx.restore(); }
function crane(ctx, x, y) { ctx.fillRect(x, y - 34, 4, 34); ctx.fillRect(x, y - 36, 52, 4); ctx.fillRect(x + 44, y - 32, 2, 14); ctx.fillRect(x + 38, y - 18, 14, 8); }
function bannerStrip(ctx, x, label, bg, fg) { ctx.fillStyle = bg; rr(ctx, x - 86, 121, 172, 15, 3); ctx.fill(); text(ctx, label, x, 129, 10.5, fg, 'center', 800); }

function drawPitch(ctx, state, v) {
  const { pitchX: px, pitchY: py, pitchW: pw, pitchH: ph } = VIEW;
  // apron + mowing stripes
  ctx.fillStyle = '#1e5c33'; ctx.fillRect(px - 34, py - 6, pw + 68, ph + 12);
  for (let i = 0; i < 10; i++) { ctx.fillStyle = i % 2 ? v.grassA : v.grassB; ctx.fillRect(px + (pw / 10) * i, py, pw / 10 + 1, ph); }
  ctx.fillStyle = 'rgba(255,255,255,.05)';
  for (const d of grassSpeck) ctx.fillRect(px + d.x * pw, py + d.y * ph, 3, 1.6);
  if (v.flood) { const g = ctx.createRadialGradient(640, 398, 120, 640, 398, 720);
    g.addColorStop(0, 'rgba(255,250,220,.10)'); g.addColorStop(1, 'rgba(0,0,20,.16)'); ctx.fillStyle = g; ctx.fillRect(px - 34, py - 6, pw + 68, ph + 12); }
  // lines
  ctx.strokeStyle = v.line; ctx.lineWidth = 2.6;
  ctx.strokeRect(px, py, pw, ph);
  line(ctx, sx(50), py, sx(50), py + ph);
  ctx.beginPath(); ctx.ellipse(sx(50), sy(22.5), PITCH.circle * (pw / 100), PITCH.circle * (ph / 45), 0, 0, 7); ctx.stroke();
  ctx.fillStyle = v.line; ctx.beginPath(); ctx.arc(sx(50), sy(22.5), 3.4, 0, 7); ctx.fill();
  for (const side of [0, 1]) {
    const gx = side === 0 ? px : px + pw, dirn = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dirn * PITCH.boxDepth * pw / 100), sy(22.5 - PITCH.boxHalf), PITCH.boxDepth * pw / 100, PITCH.boxHalf * 2 * ph / 45);
    ctx.strokeRect(Math.min(gx, gx + dirn * PITCH.sixDepth * pw / 100), sy(22.5 - PITCH.sixHalf), PITCH.sixDepth * pw / 100, PITCH.sixHalf * 2 * ph / 45);
    ctx.beginPath(); ctx.arc(gx + dirn * PITCH.penSpot * pw / 100, sy(22.5), 3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(gx + dirn * PITCH.penSpot * pw / 100, sy(22.5), 7 * pw / 100, 7 * ph / 45, 0, side === 0 ? -0.95 : Math.PI - 0.95, side === 0 ? 0.95 : Math.PI + 0.95); ctx.stroke();
    for (const top of [true, false]) { const cy = top ? py : py + ph;
      const a0 = side === 0 ? (top ? 0 : -Math.PI / 2) : (top ? Math.PI / 2 : Math.PI);
      ctx.beginPath(); ctx.arc(gx, cy, 12, a0, a0 + Math.PI / 2); ctx.stroke(); }
    drawGoal(ctx, gx, dirn);
  }
}
function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function drawGoal(ctx, gx, dirn) {
  const top = sy(22.5 - PITCH.goalHalf), bot = sy(22.5 + PITCH.goalHalf), depth = 30;
  const bx = gx - dirn * depth;
  ctx.fillStyle = 'rgba(240,248,255,.20)'; ctx.fillRect(Math.min(gx, bx), top, depth, bot - top);
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) line(ctx, gx - dirn * depth * i / 5, top, gx - dirn * depth * i / 5, bot);
  for (let i = 1; i < 7; i++) line(ctx, Math.min(gx, bx), top + (bot - top) * i / 7, Math.max(gx, bx), top + (bot - top) * i / 7);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4.5;
  line(ctx, gx, top, gx, bot); line(ctx, gx, top, bx, top + 7); line(ctx, gx, bot, bx, bot - 7); line(ctx, bx, top + 7, bx, bot - 7);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(gx, top, 4, 0, 7); ctx.arc(gx, bot, 4, 0, 7); ctx.fill();
}
function drawBoards(ctx, state) {
  const y = VIEW.pitchY + VIEW.pitchH + 4, w = VIEW.w / SPONSORS.length;
  SPONSORS.forEach((s, i) => {
    ctx.fillStyle = ['#123a5e', '#f2c14e', '#0e7c86', '#f4e3c2'][i % 4];
    ctx.fillRect(i * w + 1, y, w - 2, 24);
    text(ctx, s, i * w + w / 2, y + 12.5, 13, i % 4 === 1 || i % 4 === 3 ? '#22304a' : '#ffffff', 'center', 800);
  });
}
function drawRain(ctx, state) {
  ctx.strokeStyle = 'rgba(200,220,240,.4)'; ctx.lineWidth = 1.4; ctx.beginPath();
  for (let i = 0; i < 130; i++) { const d = crowdDots[i * 3 % crowdDots.length];
    const x = (d.x * VIEW.w + state.t * 260) % VIEW.w, y = VIEW.pitchY + ((d.y * VIEW.pitchH + state.t * 620) % VIEW.pitchH);
    ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 13); }
  ctx.stroke();
}

function drawPlayer(ctx, state, p) {
  const club = state.clubs[p.team], x = sx(p.x), y = sy(p.y);
  const speed = Math.hypot(p.vx, p.vy), run = clamp(speed / 11, 0, 1.25);
  const bob = Math.abs(Math.sin(p.anim)) * 2.2 * run;
  const shirt = p.role === 'GK' ? '#f2c14e' : club.shirt, shirt2 = p.role === 'GK' ? '#d9a62e' : club.shirt2;
  // shadow + selection rings
  ctx.fillStyle = 'rgba(0,0,0,.30)'; ctx.beginPath(); ctx.ellipse(x, y + 15, 12, 4.2, 0, 0, 7); ctx.fill();
  if (state.ball.owner === p) { ctx.strokeStyle = 'rgba(242,193,78,.95)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(x, y + 15, 15, 5.4, 0, 0, 7); ctx.stroke(); }
  if (p === state.controlled && p.team === 0) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(x, y + 15, 17.5, 6.4, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - 6, y - 34 - bob); ctx.lineTo(x + 6, y - 34 - bob); ctx.lineTo(x, y - 26 - bob); ctx.closePath(); ctx.fill(); }
  ctx.save(); ctx.translate(x, y - bob); ctx.scale(1.16, 1.16);
  if (p.slideT > 0) ctx.rotate(p.face * 0.85);
  if (p.diveT > 0 && p.role === 'GK') ctx.rotate(clamp(p.vy * 0.05, -0.9, 0.9));
  const swing = Math.sin(p.anim) * 7 * run, lean = clamp(p.vx * 0.012, -0.16, 0.16);
  ctx.rotate(lean);
  // legs + boots
  ctx.strokeStyle = club.skin[p.idx % club.skin.length]; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
  line(ctx, -3.4, 6, -3.4 + swing, 14); line(ctx, 3.4, 6, 3.4 - swing, 14);
  ctx.strokeStyle = club.socks; ctx.lineWidth = 4.8;
  line(ctx, -3.4 + swing * 0.55, 10.5, -3.4 + swing, 14); line(ctx, 3.4 - swing * 0.55, 10.5, 3.4 - swing, 14);
  ctx.fillStyle = '#1c1f26';
  ctx.fillRect(-6 + swing, 13.4, 6.4, 3.2); ctx.fillRect(0.6 - swing, 13.4, 6.4, 3.2);
  // shorts, torso with sash stripe, arms
  ctx.fillStyle = club.shorts; rr(ctx, -7.4, 1.5, 14.8, 7, 2.4); ctx.fill();
  ctx.strokeStyle = shirt2; ctx.lineWidth = 4.4;
  line(ctx, -7.6, -8, -11.5, 1 + swing * 0.5); line(ctx, 7.6, -8, 11.5, 1 - swing * 0.5);
  ctx.fillStyle = shirt; rr(ctx, -8.4, -13.5, 16.8, 16, 4.5); ctx.fill();
  ctx.save(); rr(ctx, -8.4, -13.5, 16.8, 16, 4.5); ctx.clip();
  ctx.fillStyle = club.trim; ctx.save(); ctx.rotate(-0.5); ctx.fillRect(-14, -4.5, 28, 4.6); ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(-8.4, -13.5, 5, 16);
  ctx.restore();
  text(ctx, String(p.num), 0, -6.2, 10.5, '#ffffff', 'center', 900);
  // head + hair
  ctx.fillStyle = club.skin[p.idx % club.skin.length]; ctx.beginPath(); ctx.arc(0, -19.5, 6.1, 0, 7); ctx.fill();
  ctx.fillStyle = ['#2b2118', '#4a3220', '#151312', '#6e452a', '#8a6a42', '#2b2118', '#3a2a1c'][p.idx % 7];
  ctx.beginPath(); ctx.arc(0, -21.4, 6.1, Math.PI, 0); ctx.fill();
  ctx.restore();
  if (p === state.controlled && p.team === 0) {
    text(ctx, `${p.num} ${p.name.split(' ')[1] || p.name}`, x, y + 27, 11.5, '#ffffff', 'center', 800);
  }
}
function drawBall(ctx, state) {
  const b = state.ball, x = sx(b.x), y = sy(b.y), lift = b.z * 9, r = 8.2 + b.z * 0.9;
  ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath(); ctx.ellipse(x + lift * 0.35, y + 6, r * 0.95, r * 0.36, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y - lift, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,60,.55)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#22304a';
  for (let i = 0; i < 5; i++) { const a = b.roll * 0.7 + i * 1.257;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.55, y - lift + Math.sin(a) * r * 0.55, r * 0.24, 0, 7); ctx.fill(); }
  ctx.beginPath(); ctx.arc(x, y - lift, r * 0.3, 0, 7); ctx.fill();
}
function crest(ctx, club, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = club.shirt; ctx.beginPath();
  ctx.moveTo(-11, -13); ctx.lineTo(11, -13); ctx.lineTo(11, 2); ctx.quadraticCurveTo(11, 12, 0, 16); ctx.quadraticCurveTo(-11, 12, -11, 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = club.trim; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = club.trim; ctx.fillRect(-11, -4, 22, 4.4);
  text(ctx, club.short[0], 0, -8.4, 10, '#ffffff', 'center', 900);
  ctx.restore();
}
function drawHUD(ctx, state, ui) {
  // top broadcast bar
  ctx.fillStyle = 'rgba(10,18,32,.92)'; ctx.fillRect(0, 0, VIEW.w, 58);
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(0, 58, VIEW.w, 3);
  const [a, b] = state.clubs;
  crest(ctx, a, 34, 29); text(ctx, a.short, 54, 29, 21, '#fff', 'left', 900);
  text(ctx, `${state.score[0]} – ${state.score[1]}`, 128, 29, 25, '#f2c14e', 'left', 900);
  crest(ctx, b, 222, 29); text(ctx, b.short, 242, 29, 21, '#fff', 'left', 900);
  // clock pill
  ctx.fillStyle = state.golden ? '#b34a2e' : '#16355e'; rr(ctx, 318, 10, 104, 38, 9); ctx.fill();
  text(ctx, state.phase === 'shootout' ? 'PENS' : clockText(state), 370, 24, 20, '#fff', 'center', 900);
  text(ctx, state.phase === 'shootout' ? `R${state.pens.round}` : state.golden ? 'GOLDEN' : state.half === 1 ? '1ST HALF' : '2ND HALF', 370, 42, 9.5, '#bcd6ea', 'center', 800);
  text(ctx, `${a.name}  v  ${b.name}`, 446, 29, 16.5, '#dbe7f2', 'left', 700);
  const modeLabel = state.mode === 'cup' ? CUP_LADDER[state.cupRound].label : state.mode === 'pens' ? 'Penalty Shootout Practice' : 'Quick Match';
  text(ctx, `${modeLabel} · ${state.venue.name}${state.venue.wind > 1 ? ' · wind →' : ''} · ${state.diff.name}`, 1264, 29, 14.5, '#9fb8cc', 'right', 700);
  if (ui.screen === 'menu') { drawTicker(ctx, state, ui); return; }
  // momentum bar under scorebug
  ctx.fillStyle = 'rgba(10,18,32,.75)'; rr(ctx, 14, 66, 300, 17, 6); ctx.fill();
  text(ctx, a.short, 22, 75, 10, '#fff', 'left', 800); text(ctx, b.short, 306, 75, 10, '#fff', 'right', 800);
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(58, 71.5, 212, 6);
  const mw = clamp(state.momentum, -100, 100) / 100 * 106;
  ctx.fillStyle = mw >= 0 ? a.shirt : b.shirt; ctx.fillRect(mw >= 0 ? 164 : 164 + mw, 71.5, Math.abs(mw), 6);
  text(ctx, 'MOMENTUM', 164, 75, 8.5, 'rgba(255,255,255,.85)', 'center', 800);
  // live mini-stats top right
  const [pa] = possessionPct(state);
  ctx.fillStyle = 'rgba(10,18,32,.75)'; rr(ctx, 1006, 66, 260, 44, 8); ctx.fill();
  text(ctx, `SHOTS ${state.stats[0].shots}–${state.stats[1].shots} · ON TARGET ${state.stats[0].onTarget}–${state.stats[1].onTarget}`, 1136, 80, 12.5, '#fff', 'center', 800);
  text(ctx, `POSSESSION ${pa}% – ${100 - pa}% · PASSES ${state.stats[0].passes}–${state.stats[1].passes}`, 1136, 97, 12.5, '#bcd6ea', 'center', 700);
  // stamina + charge, bottom-left above boards
  const me = state.controlled;
  if (me && ui.screen === 'match') {
    ctx.fillStyle = 'rgba(10,18,32,.78)'; rr(ctx, 14, 606, 230, 38, 8); ctx.fill();
    text(ctx, `${me.num} ${me.name} · ${me.role}`, 24, 618, 12, '#fff', 'left', 800);
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(24, 628, 150, 7);
    ctx.fillStyle = me.stamina > 35 ? '#57c46a' : '#e2703a'; ctx.fillRect(24, 628, 150 * me.stamina / 100, 7);
    text(ctx, 'STAMINA', 182, 632, 9.5, '#bcd6ea', 'left', 800);
  }
  if (state.charging || (state.phase === 'shootout' && state.charge > 0)) {
    const w = 320, x = 640 - w / 2, y = 612;
    ctx.fillStyle = 'rgba(10,18,32,.82)'; rr(ctx, x - 10, y - 22, w + 20, 48, 9); ctx.fill();
    text(ctx, state.charge > 0.84 ? 'TOO MUCH — SKYING IT!' : 'SHOT POWER', 640, y - 10, 12, state.charge > 0.84 ? '#ff9a7a' : '#fff', 'center', 900);
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(x, y + 2, w, 12);
    const grad = ctx.createLinearGradient(x, 0, x + w, 0); grad.addColorStop(0, '#57c46a'); grad.addColorStop(0.7, '#f2c14e'); grad.addColorStop(1, '#e2483a');
    ctx.fillStyle = grad; ctx.fillRect(x, y + 2, w * state.charge, 12);
    ctx.fillStyle = '#fff'; ctx.fillRect(x + w * 0.84, y, 2.4, 16);
  }
  // aim reticle when we have the ball / taking a pen
  if (ui.screen === 'match' && ui.aimPx && ((state.ball.owner && state.ball.owner.team === 0) || state.phase === 'shootout')) {
    const { x, y } = ui.aimPx;
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.stroke();
    line(ctx, x - 15, y, x - 5, y); line(ctx, x + 5, y, x + 15, y); line(ctx, x, y - 15, x, y - 5); line(ctx, x, y + 5, x, y + 15);
  }
  drawTicker(ctx, state, ui);
}
function drawTicker(ctx, state, ui) {
  ctx.fillStyle = '#0a1220'; ctx.fillRect(0, 680, VIEW.w, 40);
  text(ctx, 'HARBOUR FM', 16, 700, 13, '#f2c14e', 'left', 900);
  const line1 = ui.screen === 'menu'
    ? 'WASD move · Shift sprint · J pass/tackle · K through/slide · hold Space shoot · L lob · Tab switch · H help'
    : state.phase === 'shootout'
      ? (state.pens.turn === 0 ? 'Your penalty: aim with the mouse, hold + release Space (or click) to strike.' : 'Their penalty: move the mouse to a side and click to dive!')
      : (state.commentaryT > 0 && state.commentary ? state.commentary : 'WASD move · J pass · K through · hold Space shoot · L lob · Tab switch · P pause');
  text(ctx, line1, 128, 700, 15.5, '#e8f0f7', 'left', 600);
  // radar minimap, right of ticker
  const rx = 1064, ry = 684, rw = 200, rh = 32;
  ctx.fillStyle = '#1e5c33'; rr(ctx, rx, ry, rw, rh, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.2; ctx.strokeRect(rx + 3, ry + 3, rw - 6, rh - 6);
  line(ctx, rx + rw / 2, ry + 3, rx + rw / 2, ry + rh - 3);
  for (const p of state.players) { ctx.fillStyle = state.clubs[p.team].shirt === '#e8e4da' ? '#fff' : state.clubs[p.team].shirt;
    ctx.beginPath(); ctx.arc(rx + 3 + (p.x / 100) * (rw - 6), ry + 3 + (p.y / 45) * (rh - 6), 2.6, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(rx + 3 + (state.ball.x / 100) * (rw - 6), ry + 3 + (state.ball.y / 45) * (rh - 6), 2.8, 0, 7); ctx.fill();
}
function drawBanner(ctx, state) {
  const b = state.banner, big = b.title === 'GOAL!';
  ctx.fillStyle = big ? 'rgba(14,124,134,.88)' : 'rgba(10,18,32,.85)';
  const w = big ? 720 : 640, h = big ? 118 : 92, x = 640 - w / 2, y = big ? 250 : 268;
  rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; rr(ctx, x, y, w, h, 16); ctx.stroke();
  text(ctx, b.title, 640, y + h / 2 - 20, big ? 58 : 40, '#ffffff', 'center', 900);
  text(ctx, b.sub, 640, y + h / 2 + (big ? 30 : 24), 18, '#ffe9a8', 'center', 700);
}
function overlayPanel(ctx, title, sub) {
  ctx.fillStyle = 'rgba(6,12,22,.55)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = 'rgba(10,18,32,.94)'; rr(ctx, 390, 290, 500, 130, 16); ctx.fill();
  text(ctx, title, 640, 335, 42, '#fff', 'center', 900);
  text(ctx, sub, 640, 382, 16, '#bcd6ea', 'center', 600);
}
function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(6,12,22,.6)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = 'rgba(10,18,32,.96)'; rr(ctx, 340, 110, 600, 500, 16); ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.5; rr(ctx, 340, 110, 600, 500, 16); ctx.stroke();
  text(ctx, 'HOW TO PLAY', 640, 148, 32, '#fff', 'center', 900);
  CONTROLS.forEach(([k, what], i) => {
    text(ctx, k, 600, 192 + i * 29, 16, '#f2c14e', 'right', 800);
    text(ctx, what, 622, 192 + i * 29, 16, '#e8f0f7', 'left', 600);
  });
  text(ctx, 'Harbour rules: throw-ins, corners, goal kicks and free kicks — no offside.', 640, 556, 15, '#bcd6ea', 'center', 600);
  text(ctx, 'Cup ties level at full-time go to a golden goal, then penalties. H to close.', 640, 582, 15, '#bcd6ea', 'center', 600);
}

// ---------- menu + full-time (button layout shared with main.js click handling) ----------
export function menuButtons(ui) {
  // One row of cycling option pills under the pitch, so the cover shows the whole match.
  const modeName = { quick: 'QUICK MATCH', cup: 'HARBOUR CUP · 3 TIES', pens: 'PENALTY SHOOTOUT' }[ui.mode];
  const items = [
    { id: 'cycle:mode', label: `MODE: ${modeName}`, w: 252 },
    { id: 'cycle:diff', label: DIFFICULTIES[ui.diffIdx].name.toUpperCase(), w: 196 },
    { id: 'cycle:venue', label: VENUES[ui.venueIdx].name.toUpperCase(), w: 204 },
    { id: 'cycle:len', label: `${ui.lengthMin} MIN MATCH`, w: 140 },
    { id: 'swap', label: ui.swapSides ? 'KICK OFF \u2190' : 'KICK OFF \u2192', w: 140 },
  ];
  const btns = []; let x = 30;
  for (const it of items) { btns.push({ ...it, x, y: 654, h: 34 }); x += it.w + 10; }
  btns.push({ id: 'play', label: '\u25b6 KICK OFF', x: x + 2, y: 650, w: 1280 - x - 32, h: 42, play: true });
  return btns;
}
function drawMenu(ctx, state, ui) {
  // Title over the stands \u2014 the full pitch, both goals and both teams stay visible below.
  ctx.fillStyle = 'rgba(8,16,30,.80)'; rr(ctx, 252, 62, 776, 80, 14); ctx.fill();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  text(ctx, 'MOONHARBOUR DERBY', 640, 94, 54, '#ffffff', 'center', 900);
  text(ctx, '7-a-side harbour football \u00b7 Lantern Athletic v Rustport Rovers \u00b7 pass, press, shoot', 640, 126, 16.5, '#ffe9a8', 'center', 700);
  ctx.restore();
  ctx.fillStyle = 'rgba(8,16,30,.94)'; ctx.fillRect(0, 646, VIEW.w, 74);
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(0, 646, VIEW.w, 3);
  for (const b of menuButtons(ui)) {
    ctx.fillStyle = b.play ? '#0e7c86' : 'rgba(255,255,255,.10)';
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = b.play ? '#f2c14e' : 'rgba(255,255,255,.35)'; ctx.lineWidth = b.play ? 2.5 : 1.4;
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.play ? 20 : 14.5, '#ffffff', 'center', 900);
  }
  text(ctx, 'Click an option to change it \u00b7 WASD move \u00b7 Shift sprint \u00b7 J pass/tackle \u00b7 K through/slide \u00b7 hold Space shoot \u00b7 L lob \u00b7 Tab switch \u00b7 H help \u00b7 Enter kick off', 640, 706, 14, '#bcd6ea', 'center', 600);
}
export function fulltimeButtons(state) {
  const btns = [{ id: 'again', label: 'PLAY AGAIN', x: 420, y: 596, w: 200, h: 40 }];
  if (state.mode === 'cup' && state.result && state.result.winner === 0 && state.cupRound < 2)
    btns.push({ id: 'next', label: 'NEXT CUP TIE →', x: 640, y: 596, w: 220, h: 40, play: true });
  btns.push({ id: 'menu', label: 'MAIN MENU', x: btns.length > 1 ? 880 : 640, y: 596, w: 200, h: 40 });
  return btns;
}
function drawFulltime(ctx, state, ui) {
  const [a, b] = state.clubs, [pa] = possessionPct(state);
  const cupWin = state.mode === 'cup' && state.result.winner === 0 && state.cupRound === 2;
  ctx.fillStyle = 'rgba(8,16,30,.90)'; rr(ctx, 290, 158, 700, 472, 18); ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; rr(ctx, 290, 158, 700, 472, 18); ctx.stroke();
  let y = 200;
  if (cupWin) { drawTrophy(ctx, 640, 204); y = 262; }
  text(ctx, cupWin ? 'HARBOUR CUP CHAMPIONS!' : 'FULL-TIME', 640, y, cupWin ? 35 : 40, '#ffffff', 'center', 900);
  crest(ctx, a, 466, y + 46, 1.25); crest(ctx, b, 814, y + 46, 1.25);
  text(ctx, `${a.short}  ${state.score[0]} \u2013 ${state.score[1]}  ${b.short}`, 640, y + 46, 38, '#f2c14e', 'center', 900);
  const verdict = state.result.winner === -1 ? 'Honours even \u2014 the harbour shares the points'
    : `${state.clubs[state.result.winner].name} win${state.result.pens ? ' on penalties' : ''}${state.lastScorer ? ` \u00b7 last goal ${state.lastScorer.name} ${state.lastScorer.minute}'` : ''}`;
  text(ctx, verdict, 640, y + 82, 16.5, '#dbe7f2', 'center', 700);
  const rows = [
    ['Shots (on target)', `${state.stats[0].shots} (${state.stats[0].onTarget})`, `${state.stats[1].shots} (${state.stats[1].onTarget})`],
    ['Possession', `${pa}%`, `${100 - pa}%`],
    ['Passes completed', `${state.stats[0].passOk}/${state.stats[0].passes}`, `${state.stats[1].passOk}/${state.stats[1].passes}`],
    ['Tackles \u00b7 Fouls', `${state.stats[0].tackles} \u00b7 ${state.stats[0].fouls}`, `${state.stats[1].tackles} \u00b7 ${state.stats[1].fouls}`],
    ['Corners \u00b7 Saves', `${state.stats[0].corners} \u00b7 ${state.stats[0].saves}`, `${state.stats[1].corners} \u00b7 ${state.stats[1].saves}`],
  ];
  rows.forEach(([label, va, vb], i) => { const ry = y + 114 + i * 26;
    text(ctx, va, 520, ry, 16, '#fff', 'right', 800); text(ctx, label, 640, ry, 14.5, '#9fb8cc', 'center', 700); text(ctx, vb, 760, ry, 16, '#fff', 'left', 800); });
  if (state.mode === 'cup') {
    const ly = y + 114 + rows.length * 26 + 8;
    text(ctx, 'HARBOUR CUP LADDER', 640, ly, 13, '#f2c14e', 'center', 900);
    CUP_LADDER.forEach((tie, i) => {
      const done = i < state.cupRound || (i === state.cupRound && state.result.winner === 0);
      const now = i === state.cupRound;
      text(ctx, `${done ? '\u2713' : now ? '\u25cf' : '\u25cb'} ${tie.label}`, 640, ly + 21 + i * 19, 14.5,
        done ? '#57c46a' : now ? '#ffffff' : '#7d93a8', 'center', 700);
    });
  }
  for (const btn of fulltimeButtons(state)) {
    ctx.fillStyle = btn.play ? '#0e7c86' : 'rgba(255,255,255,.12)'; rr(ctx, btn.x, btn.y, btn.w, btn.h, 10); ctx.fill();
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2; rr(ctx, btn.x, btn.y, btn.w, btn.h, 10); ctx.stroke();
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, 16, '#fff', 'center', 900);
  }
}
function drawTrophy(ctx, x, y) {
  ctx.save(); ctx.translate(x, y);
  const g = ctx.createLinearGradient(0, -38, 0, 34); g.addColorStop(0, '#ffe9a8'); g.addColorStop(1, '#d9a62e');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-26, -36); ctx.lineTo(26, -36); ctx.quadraticCurveTo(24, -2, 0, 4); ctx.quadraticCurveTo(-24, -2, -26, -36); ctx.fill();
  ctx.strokeStyle = '#d9a62e'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(-30, -24, 11, Math.PI * 0.4, Math.PI * 1.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(30, -24, 11, -Math.PI * 0.5, Math.PI * 0.6); ctx.stroke();
  ctx.fillRect(-4, 4, 8, 14); ctx.fillRect(-16, 18, 32, 7);
  text(ctx, '★', 0, -18, 20, '#8a6414', 'center', 900);
  ctx.restore();
}
