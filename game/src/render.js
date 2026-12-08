// Canvas rendering v2: floodlit harbour backdrop (lighthouse, boats, cranes, skyline,
// crowd with flags + banners), textured striped pitch with corner flags and floodlight
// pools, big detailed animated players, confetti, and the full broadcast HUD.
// Layout zones never overlap: HUD 0-58 · sky/harbour 61-118 · crowd+banners 118-148 ·
// pitch 148-648 · sponsor boards 652-676 · ticker 680-720. Menu title sits on the empty
// top of the pitch, clear of the crowd banners. All art is code — no images.
import { VIEW, PITCH, sx, sy, SPONSORS, DIFFICULTIES, VENUES, CUP_LADDER, CONTROLS } from './config.js';
import { clockText, possessionPct } from './state.js';
import { clamp } from './physics.js';

const FONT = '"Avenir Next","Segoe UI",system-ui,sans-serif';
const seeded = (seed, n) => { let s = seed; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  return Array.from({ length: n }, () => ({ x: r(), y: r(), c: Math.floor(r() * 6), bob: r() * 6.28 })); };
const crowdDots = seeded(42, 1100);
const grassSpeck = seeded(99, 1100);
const confettiBits = seeded(7, 190);
const windowsLit = seeded(1234, 130);

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(ctx, s, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color; ctx.fillText(s, x, y);
}
// Draw text shrunk to fit maxW (ticker / banner subs never run under the radar or panel edge).
function fitText(ctx, s, x, y, size, color, align, weight, maxW) {
  let sz = size;
  ctx.font = `${weight} ${sz}px ${FONT}`;
  while (ctx.measureText(s).width > maxW && sz > 10) { sz -= 0.5; ctx.font = `${weight} ${sz}px ${FONT}`; }
  text(ctx, s, x, y, sz, color, align, weight);
}
function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }

export function draw(ctx, state, ui) {
  const v = state.venue;
  drawBackdrop(ctx, state, v);
  drawPitch(ctx, state, v);
  if (ui.screen !== 'menu') drawBoards(ctx, state); // menu bar owns the bottom strip
  const drawables = [...state.players.map((p) => ({ y: p.y, p })), { y: state.ball.y, ball: true }].sort((a, b) => a.y - b.y);
  for (const d of drawables) { if (d.ball) drawBall(ctx, state); else drawPlayer(ctx, state, d.p); }
  if (v.rain) drawRain(ctx, state);
  const celebrating = state.phase === 'goal'
    || (state.phase === 'fulltime' && state.mode === 'cup' && state.result && state.result.winner === 0 && state.cupRound === 2);
  if (celebrating && ui.screen === 'match') drawConfetti(ctx, state);
  drawHUD(ctx, state, ui);
  if (state.banner && state.t < state.banner.until && ui.screen === 'match') drawBanner(ctx, state);
  if (ui.screen === 'menu') drawMenu(ctx, state, ui);
  if (state.phase === 'fulltime' && ui.screen === 'match') drawFulltime(ctx, state, ui);
  if (state.paused) overlayPanel(ctx, 'PAUSED', 'P / Esc to resume · R restart · M mute');
  if (state.help) drawHelp(ctx);
}

function drawBackdrop(ctx, state, v) {
  const g = ctx.createLinearGradient(0, 58, 0, 118);
  g.addColorStop(0, v.sky[0]); g.addColorStop(1, v.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 58, VIEW.w, 60);
  // stars + big crescent moon with glow (centre-right, clear of the stats panel)
  if (v.id === 'dawn') {
    const sg = ctx.createRadialGradient(940, 88, 4, 940, 88, 70);
    sg.addColorStop(0, 'rgba(255,220,150,.75)'); sg.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = sg; ctx.fillRect(860, 58, 170, 62);
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(940, 90, 19, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    for (let i = 0; i < 90; i++) { const d = crowdDots[i]; ctx.fillRect(120 + d.x * 1040, 63 + d.y * 34, 2, 2); }
    const mg = ctx.createRadialGradient(942, 84, 6, 942, 84, 58);
    mg.addColorStop(0, 'rgba(246,236,210,.5)'); mg.addColorStop(1, 'rgba(246,236,210,0)');
    ctx.fillStyle = mg; ctx.fillRect(878, 58, 130, 62);
    ctx.fillStyle = '#f6ecd2'; ctx.beginPath(); ctx.arc(942, 84, 17, 0, 7); ctx.fill();
    ctx.fillStyle = v.sky[0]; ctx.beginPath(); ctx.arc(951, 78, 15, 0, 7); ctx.fill();
  }
  // harbour skyline: warehouse silhouettes with lit windows along the water
  ctx.fillStyle = 'rgba(6,14,26,.72)';
  const roofs = [[150, 88, 74], [232, 94, 56], [560, 90, 84], [652, 96, 52], [1010, 92, 66], [1084, 97, 48]];
  for (const [x, top, w] of roofs) { ctx.fillRect(x, top, w, 118 - top);
    ctx.beginPath(); ctx.moveTo(x - 3, top); ctx.lineTo(x + w / 2, top - 11); ctx.lineTo(x + w + 3, top); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,217,138,.95)';
  for (const d of windowsLit) { const [x, top, w] = roofs[Math.floor(d.x * roofs.length) % roofs.length];
    ctx.fillRect(x + 5 + d.y * (w - 12), top + 5 + ((d.x * 37) % 1) * (108 - top), 3.2, 4.2); }
  // sea strip with shimmer + boat/crane silhouettes and reflections
  ctx.fillStyle = v.sea; ctx.fillRect(0, 104, VIEW.w, 14);
  ctx.strokeStyle = 'rgba(190,220,240,.4)'; ctx.lineWidth = 1.4; ctx.beginPath();
  for (let i = 0; i < 46; i++) { const d = grassSpeck[i * 7 % grassSpeck.length];
    const x = d.x * VIEW.w + Math.sin(state.t * 1.4 + i) * 4, y = 107 + d.y * 9;
    ctx.moveTo(x, y); ctx.lineTo(x + 9 + d.c * 2, y); }
  ctx.stroke();
  ctx.fillStyle = 'rgba(16,38,60,.95)';
  boat(ctx, 330 + Math.sin(state.t * 0.3) * 7, 110, 1.25); boat(ctx, 845, 108, -1.0);
  crane(ctx, 468, 116); crane(ctx, 700, 116);
  // lighthouse, left: tapered red/white bands, gallery, lamp, sweeping beam
  const lx = 58, ly = 118;
  if (v.flood) { const a = Math.sin(state.t * 0.45) * 0.22 - 0.02;
    const bg = ctx.createLinearGradient(lx, ly - 46, lx + Math.cos(a) * 560, ly - 46 + Math.sin(a) * 200);
    bg.addColorStop(0, 'rgba(255,240,190,.36)'); bg.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(lx, ly - 46);
    ctx.lineTo(lx + Math.cos(a - 0.06) * 500, ly - 46 + Math.sin(a - 0.06) * 500);
    ctx.lineTo(lx + Math.cos(a + 0.06) * 500, ly - 46 + Math.sin(a + 0.06) * 500); ctx.closePath(); ctx.fill(); }
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#f0ead9' : '#c2502f';
    const wTop = 17 - i * 2.4, wBot = 19.4 - i * 2.4, yTop = ly - 12 - (i + 1) * 9.5;
    ctx.beginPath(); ctx.moveTo(lx - wBot / 2, yTop + 9.5); ctx.lineTo(lx + wBot / 2, yTop + 9.5);
    ctx.lineTo(lx + wTop / 2, yTop); ctx.lineTo(lx - wTop / 2, yTop); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = '#22304a'; ctx.fillRect(lx - 8, ly - 54, 16, 4);
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(lx - 5, ly - 50, 10, 8);
  ctx.fillStyle = '#22304a'; ctx.beginPath(); ctx.moveTo(lx - 8, ly - 54); ctx.lineTo(lx, ly - 62); ctx.lineTo(lx + 8, ly - 54); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,233,168,.9)'; ctx.fillRect(lx - 2, ly - 24, 4, 5); // lit window
  // gulls
  ctx.strokeStyle = 'rgba(240,244,248,.9)'; ctx.lineWidth = 2.2;
  for (let i = 0; i < 5; i++) { const gx = ((state.t * 15 + i * 275) % 1420) - 70, gy = 72 + Math.sin(state.t * 1.3 + i * 2) * 5 + i * 3;
    const flap = Math.sin(state.t * 7 + i) * 4.5;
    ctx.beginPath(); ctx.moveTo(gx - 9, gy + flap); ctx.quadraticCurveTo(gx, gy - 3.5, gx, gy); ctx.quadraticCurveTo(gx, gy - 3.5, gx + 9, gy + flap); ctx.stroke(); }
  // floodlight banks at the stand corners (clear of HUD panels)
  if (v.flood) for (const fx of [24, VIEW.w - 24]) {
    const glow = ctx.createRadialGradient(fx, 88, 4, fx, 88, 105);
    glow.addColorStop(0, 'rgba(255,246,210,.42)'); glow.addColorStop(1, 'rgba(255,246,210,0)');
    ctx.fillStyle = glow; ctx.fillRect(fx - 105, 58, 210, 92);
    ctx.fillStyle = '#2a3444'; ctx.fillRect(fx - 2.5, 90, 5, 28);
    ctx.fillRect(fx - 17, 74, 34, 17);
    ctx.fillStyle = '#fff6d2'; for (let rI = 0; rI < 2; rI++) for (let i = 0; i < 4; i++) ctx.fillRect(fx - 14 + i * 7.6, 77 + rI * 7.4, 5.6, 5.4);
  }
  // stands: two crowd rows (heads + shirts), waving flags, banner strip on the stand front
  const sg2 = ctx.createLinearGradient(0, 118, 0, 148);
  sg2.addColorStop(0, v.stand); sg2.addColorStop(1, 'rgba(4,10,20,.92)');
  ctx.fillStyle = sg2; ctx.fillRect(0, 118, VIEW.w, 30);
  const goalBounce = state.phase === 'goal' || state.phase === 'fulltime';
  for (const d of crowdDots) {
    const bounce = goalBounce ? Math.abs(Math.sin(state.t * 9 + d.bob)) * 3.4 : Math.sin(state.t * 2 + d.bob) * 0.8;
    const x = 6 + d.x * (VIEW.w - 12), y = 120.5 + d.y * 10 - bounce;
    ctx.fillStyle = v.crowd[d.c % v.crowd.length]; ctx.fillRect(x, y + 2.6, 4.4, 4.6); // shirt
    ctx.fillStyle = ['#f2c49b', '#c98a5e', '#8a5a3b', '#f7d7b5'][d.c % 4];
    ctx.beginPath(); ctx.arc(x + 2.2, y + 1.4, 2.1, 0, 7); ctx.fill(); // head
  }
  const flagCols = [['#0e7c86', '#f2c14e'], ['#b34a2e', '#f4e3c2'], ['#f2c14e', '#0e7c86'], ['#22304a', '#ffffff'], ['#0e7c86', '#ffffff'], ['#b34a2e', '#f2c14e']];
  flagCols.forEach(([c1, c2], i) => {
    const fx = 120 + i * 208, wave = Math.sin(state.t * 6 + i * 1.7) * 2.4;
    ctx.strokeStyle = 'rgba(240,244,248,.85)'; ctx.lineWidth = 1.8; line(ctx, fx, 133, fx, 114);
    ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(fx, 114);
    ctx.quadraticCurveTo(fx + 13, 112 + wave, fx + 26, 115 + wave);
    ctx.quadraticCurveTo(fx + 13, 119 + wave, fx, 121); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c2; ctx.fillRect(fx + 2, 117.4 + wave * 0.4, 20, 2.2);
  });
  bannerStrip(ctx, 300, 'COME ON LANTERN', '#0e7c86', '#f2c14e');
  bannerStrip(ctx, 640, 'RUSTPORT TIL WE DIE', '#b34a2e', '#f4e3c2');
  bannerStrip(ctx, 980, 'HARBOUR CUP', '#22304a', '#ffffff');
}
function boat(ctx, x, y, s) { ctx.save(); ctx.translate(x, y); ctx.scale(s, 1);
  ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(40, 0); ctx.lineTo(28, 9); ctx.lineTo(-28, 9); ctx.closePath(); ctx.fill();
  ctx.fillRect(-16, -9, 22, 9); // cabin
  ctx.fillRect(8, -27, 3.4, 27); // mast
  ctx.beginPath(); ctx.moveTo(11.5, -27); ctx.lineTo(11.5, -3); ctx.lineTo(30, -3); ctx.closePath(); ctx.fill(); // sail
  ctx.fillStyle = 'rgba(255,217,138,.95)';
  ctx.fillRect(-12, -6.5, 4, 3.4); ctx.fillRect(-4, -6.5, 4, 3.4); ctx.fillRect(9.4, -29.5, 3, 3);
  ctx.fillStyle = 'rgba(255,217,138,.35)'; ctx.fillRect(-13, 10.5, 26, 1.8); // reflection
  ctx.restore(); }
function crane(ctx, x, y) {
  ctx.fillRect(x, y - 40, 5, 40); ctx.fillRect(x - 8, y - 43, 66, 5);
  ctx.fillRect(x + 48, y - 38, 2.4, 15); ctx.fillRect(x + 39, y - 23, 20, 10); // hanging container
  ctx.fillRect(x - 8, y - 38, 10, 12); // cab
  ctx.fillStyle = 'rgba(255,217,138,.95)'; ctx.fillRect(x - 5, y - 35, 4, 4); ctx.fillRect(x + 52, y - 46, 3.4, 3.4);
  ctx.fillStyle = 'rgba(16,38,60,.95)';
}
function bannerStrip(ctx, x, label, bg, fg) {
  ctx.fillStyle = bg; rr(ctx, x - 118, 133, 236, 14.5, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; rr(ctx, x - 118, 133, 236, 14.5, 3); ctx.stroke();
  text(ctx, label, x, 140.6, 11, fg, 'center', 900);
}

function drawPitch(ctx, state, v) {
  const { pitchX: px, pitchY: py, pitchW: pw, pitchH: ph } = VIEW;
  // apron with worn edge
  ctx.fillStyle = '#17492a'; ctx.fillRect(px - 38, py - 2, pw + 76, ph + 6);
  ctx.fillStyle = 'rgba(255,255,255,.045)';
  for (let i = 0; i < 160; i++) { const d = grassSpeck[i * 3 % grassSpeck.length];
    ctx.fillRect(d.x * VIEW.w, py + d.y * ph, 4, 1.8); }
  // checker mowing: vertical stripes + horizontal bands
  for (let i = 0; i < 10; i++) { ctx.fillStyle = i % 2 ? v.grassA : v.grassB; ctx.fillRect(px + (pw / 10) * i, py, pw / 10 + 1, ph); }
  ctx.fillStyle = 'rgba(0,0,0,.07)';
  for (let j = 0; j < 8; j += 2) ctx.fillRect(px, py + (ph / 8) * j, pw, ph / 8);
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  for (const d of grassSpeck) ctx.fillRect(px + d.x * pw, py + d.y * ph, 3.4, 1.7);
  ctx.fillStyle = 'rgba(20,60,30,.16)';
  for (let i = 0; i < 420; i++) { const d = grassSpeck[(i * 5 + 40) % grassSpeck.length];
    ctx.fillRect(px + d.y * pw, py + d.x * ph, 3, 1.6); }
  // worn areas: centre, penalty spots, goal mouths
  for (const [wx, wy, wr] of [[50, 22.5, 62], [8.5, 22.5, 40], [91.5, 22.5, 40], [2, 22.5, 34], [98, 22.5, 34]]) {
    const wg = ctx.createRadialGradient(sx(wx), sy(wy), 4, sx(wx), sy(wy), wr);
    wg.addColorStop(0, 'rgba(146,118,66,.20)'); wg.addColorStop(1, 'rgba(146,118,66,0)');
    ctx.fillStyle = wg; ctx.beginPath(); ctx.ellipse(sx(wx), sy(wy), wr, wr * 0.55, 0, 0, 7); ctx.fill();
  }
  // floodlight pools + gentle vignette
  if (v.flood) {
    for (const [fx, fy] of [[330, 285], [950, 285], [330, 525], [950, 525]]) {
      const g = ctx.createRadialGradient(fx, fy, 30, fx, fy, 330);
      g.addColorStop(0, 'rgba(255,250,220,.13)'); g.addColorStop(1, 'rgba(255,250,220,0)');
      ctx.fillStyle = g; ctx.fillRect(px - 38, py - 2, pw + 76, ph + 6);
    }
    const vg = ctx.createRadialGradient(640, 398, 300, 640, 398, 820);
    vg.addColorStop(0, 'rgba(0,0,20,0)'); vg.addColorStop(1, 'rgba(0,0,20,.20)');
    ctx.fillStyle = vg; ctx.fillRect(px - 38, py - 2, pw + 76, ph + 6);
  }
  // lines with soft shadow pass
  for (const [style, off] of [['rgba(0,40,18,.35)', 2], [v.line, 0]]) {
    ctx.save(); ctx.translate(0, off); ctx.strokeStyle = style; ctx.lineWidth = 2.8;
    ctx.strokeRect(px, py, pw, ph);
    line(ctx, sx(50), py, sx(50), py + ph);
    ctx.beginPath(); ctx.ellipse(sx(50), sy(22.5), PITCH.circle * (pw / 100), PITCH.circle * (ph / 45), 0, 0, 7); ctx.stroke();
    for (const side of [0, 1]) {
      const gx = side === 0 ? px : px + pw, dirn = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(gx, gx + dirn * PITCH.boxDepth * pw / 100), sy(22.5 - PITCH.boxHalf), PITCH.boxDepth * pw / 100, PITCH.boxHalf * 2 * ph / 45);
      ctx.strokeRect(Math.min(gx, gx + dirn * PITCH.sixDepth * pw / 100), sy(22.5 - PITCH.sixHalf), PITCH.sixDepth * pw / 100, PITCH.sixHalf * 2 * ph / 45);
      ctx.beginPath(); ctx.ellipse(gx + dirn * PITCH.penSpot * pw / 100, sy(22.5), 7 * pw / 100, 7 * ph / 45, 0,
        side === 0 ? -0.95 : Math.PI - 0.95, side === 0 ? 0.95 : Math.PI + 0.95); ctx.stroke();
      for (const top of [true, false]) { const cy = top ? py : py + ph;
        const a0 = side === 0 ? (top ? 0 : -Math.PI / 2) : (top ? Math.PI / 2 : Math.PI);
        ctx.beginPath(); ctx.arc(gx, cy, 13, a0, a0 + Math.PI / 2); ctx.stroke(); }
    }
    ctx.restore();
  }
  ctx.fillStyle = v.line;
  ctx.beginPath(); ctx.arc(sx(50), sy(22.5), 3.6, 0, 7); ctx.fill();
  for (const side of [0, 1]) { const gx = side === 0 ? px : px + pw, dirn = side === 0 ? 1 : -1;
    ctx.beginPath(); ctx.arc(gx + dirn * PITCH.penSpot * pw / 100, sy(22.5), 3.2, 0, 7); ctx.fill();
    drawGoal(ctx, gx, dirn); }
  // corner flags
  for (const [cx, cy, flip] of [[px, py, 1], [px + pw, py, -1], [px, py + ph, 1], [px + pw, py + ph, -1]]) {
    ctx.strokeStyle = '#f4e3c2'; ctx.lineWidth = 2.6; line(ctx, cx, cy, cx, cy - 30);
    const wave = Math.sin(state.t * 7 + cx * 0.01 + cy * 0.02) * 2.5;
    ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(cx, cy - 30);
    ctx.quadraticCurveTo(cx + flip * 11, cy - 28 + wave, cx + flip * 21, cy - 24 + wave);
    ctx.quadraticCurveTo(cx + flip * 10, cy - 20 + wave, cx, cy - 19); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0e7c86'; ctx.fillRect(Math.min(cx, cx + flip * 15), cy - 25.5 + wave * 0.5, 15, 2.6);
  }
}
function drawGoal(ctx, gx, dirn) {
  const top = sy(22.5 - PITCH.goalHalf), bot = sy(22.5 + PITCH.goalHalf), depth = 34;
  const bx = gx - dirn * depth;
  ctx.fillStyle = 'rgba(240,248,255,.22)'; ctx.fillRect(Math.min(gx, bx), top, depth, bot - top);
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) line(ctx, gx - dirn * depth * i / 6, top, gx - dirn * depth * i / 6, bot);
  for (let i = 1; i < 8; i++) line(ctx, Math.min(gx, bx), top + (bot - top) * i / 8, Math.max(gx, bx), top + (bot - top) * i / 8);
  ctx.strokeStyle = 'rgba(255,255,255,.32)';
  for (let i = 0; i < 6; i++) line(ctx, Math.min(gx, bx), top + i * 14, Math.max(gx, bx), top + i * 14 + 22);
  ctx.strokeStyle = 'rgba(0,40,18,.4)'; ctx.lineWidth = 5.5; line(ctx, gx + 2, top + 3, gx + 2, bot + 3);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
  line(ctx, gx, top, gx, bot); line(ctx, gx, top, bx, top + 8); line(ctx, gx, bot, bx, bot - 8); line(ctx, bx, top + 8, bx, bot - 8);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(gx, top, 4.6, 0, 7); ctx.arc(gx, bot, 4.6, 0, 7); ctx.fill();
}
function drawBoards(ctx, state) {
  const y = VIEW.pitchY + VIEW.pitchH + 4, w = VIEW.w / SPONSORS.length;
  SPONSORS.forEach((s, i) => {
    ctx.fillStyle = ['#123a5e', '#f2c14e', '#0e7c86', '#f4e3c2'][i % 4];
    ctx.fillRect(i * w + 1, y, w - 2, 24);
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(i * w + 1, y, w - 2, 3);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(i * w + 1, y + 21, w - 2, 3);
    text(ctx, s, i * w + w / 2, y + 12.8, 13, i % 4 === 1 || i % 4 === 3 ? '#22304a' : '#ffffff', 'center', 900);
  });
}
function drawRain(ctx, state) {
  ctx.strokeStyle = 'rgba(200,220,240,.42)'; ctx.lineWidth = 1.4; ctx.beginPath();
  for (let i = 0; i < 140; i++) { const d = crowdDots[i * 3 % crowdDots.length];
    const x = (d.x * VIEW.w + state.t * 260) % VIEW.w, y = VIEW.pitchY + ((d.y * VIEW.pitchH + state.t * 620) % VIEW.pitchH);
    ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 13); }
  ctx.stroke();
}
function drawConfetti(ctx, state) {
  const cols = ['#f2c14e', '#0e7c86', '#ffffff', '#e2703a', '#7fb6c9', '#f4e3c2'];
  for (const d of confettiBits) {
    const fall = 85 + d.c * 24;
    const x = ((d.x * VIEW.w + state.t * (14 + d.c * 5) + Math.sin(state.t * 3 + d.bob) * 16) % (VIEW.w + 30)) - 15;
    const y = ((d.y * 780 + state.t * fall) % 800) - 30;
    if (y < 60) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(state.t * (2 + d.c) + d.bob);
    ctx.fillStyle = cols[d.c % cols.length];
    ctx.fillRect(-4.5, -2.4, 9, 4.8);
    ctx.restore();
  }
}

// Big detailed players (~1.6x v1): patterned kits per club, sleeves + skin forearms,
// shorts trim, sock bands, boots pointing with facing, hair styles, headbands, captain
// armband, GK gloves, two-segment run cycle, celebration arms-up + jump on a goal.
const HAIR = ['#2b2118', '#4a3220', '#151312', '#6e452a', '#8a6a42', '#2b2118', '#3a2a1c'];
function drawPlayer(ctx, state, p) {
  const club = state.clubs[p.team], x = sx(p.x), y = sy(p.y);
  const speed = Math.hypot(p.vx, p.vy), run = clamp(speed / 10.5, 0, 1.3);
  const celebrating = (state.phase === 'goal' && state.lastScorer && state.lastScorer.team === p.team)
    || (state.phase === 'fulltime' && state.result && state.result.winner === p.team);
  const jump = celebrating ? Math.abs(Math.sin(state.t * 8.5 + p.idx * 1.3)) * 11 : 0;
  const bob = Math.abs(Math.sin(p.anim)) * 3.4 * run + jump;
  const skin = club.skin[p.idx % club.skin.length];
  const shirt = p.role === 'GK' ? '#f2c14e' : club.shirt;
  const shirt2 = p.role === 'GK' ? '#22304a' : club.shirt2;
  const trim = p.role === 'GK' ? '#22304a' : club.trim;
  // ground shadow (shrinks as the player jumps) + carrier / controlled rings
  const shScale = 1 - jump / 46;
  ctx.fillStyle = 'rgba(0,0,0,.34)'; ctx.beginPath();
  ctx.ellipse(x + 4, y + 27, 20 * shScale, 6.2 * shScale, 0, 0, 7); ctx.fill();
  if (state.ball.owner === p) { ctx.strokeStyle = 'rgba(242,193,78,.98)'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(x, y + 27, 25, 7.6, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(242,193,78,.4)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(x, y + 27, 25, 7.6, 0, 0, 7); ctx.stroke(); }
  if (p === state.controlled && p.team === 0) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y + 27, 29, 8.8, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath();
    ctx.moveTo(x - 8, y - 62 - bob); ctx.lineTo(x + 8, y - 62 - bob); ctx.lineTo(x, y - 51 - bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,18,32,.6)'; ctx.lineWidth = 1.4; ctx.stroke(); }
  ctx.save(); ctx.translate(x, y - bob); ctx.scale(1.82, 1.82);
  if (p.slideT > 0) ctx.rotate(p.face * 0.8);
  if (p.diveT > 0 && p.role === 'GK') ctx.rotate(clamp(p.vy * 0.05, -0.9, 0.9));
  const swing = Math.sin(p.anim) * 6.4 * run, lean = clamp(p.vx * 0.014, -0.18, 0.18);
  ctx.rotate(celebrating ? Math.sin(state.t * 8.5 + p.idx) * 0.05 : lean);
  const faceDir = p.face >= 0 ? 1 : -1;
  // legs: thigh (skin) -> sock with trim band -> boot with toe toward facing; knee bend when running
  for (const sideSign of [-1, 1]) {
    const ph = sideSign < 0 ? swing : -swing;
    const hipX = sideSign * 3.6, kneeX = hipX + ph * 0.55, kneeY = 10.2 - Math.max(0, ph) * 0.16 * run;
    const footX = hipX + ph * 1.25, footY = 15.6 - Math.max(0, -ph) * 0.34 * run;
    ctx.lineCap = 'round';
    ctx.strokeStyle = skin; ctx.lineWidth = 4.7; line(ctx, hipX, 5.4, kneeX, kneeY);
    ctx.strokeStyle = p.role === 'GK' ? '#22304a' : club.socks; ctx.lineWidth = 4.9;
    line(ctx, kneeX, kneeY, footX, footY);
    ctx.strokeStyle = trim; ctx.lineWidth = 5.1;
    line(ctx, kneeX + (footX - kneeX) * 0.08, kneeY + (footY - kneeY) * 0.08,
      kneeX + (footX - kneeX) * 0.34, kneeY + (footY - kneeY) * 0.34);
    ctx.fillStyle = '#14171e';
    ctx.beginPath(); ctx.ellipse(footX + faceDir * 1.9, footY + 1.5, 4.6, 2.1, 0, 0, 7); ctx.fill();
    ctx.fillStyle = trim; ctx.fillRect(footX + faceDir * 1.9 - 4.2, footY + 2.7, 8.4, 1.1);
  }
  // arms: sleeve (shirt2) upper, skin forearm; opposite swing to legs, or both up celebrating
  const armSwing = swing * 0.72;
  for (const sideSign of [-1, 1]) {
    const shX = sideSign * 8.6, shY = -9.5;
    let elX, elY, handX, handY;
    if (celebrating) { elX = sideSign * 12.6; elY = -16; handX = sideSign * 14.6; handY = -25.5; }
    else if (p.role === 'GK') { elX = sideSign * 12.4; elY = -4; handX = sideSign * 14.2; handY = 1.5; } // keeper ready stance
    else { const a = sideSign < 0 ? -armSwing : armSwing;
      elX = shX + sideSign * 3.4 + a * 0.4; elY = -3.4; handX = elX + a * 0.75; handY = 2.6; }
    ctx.strokeStyle = shirt2; ctx.lineWidth = 5.2; ctx.lineCap = 'round'; line(ctx, shX, shY, elX, elY);
    ctx.strokeStyle = trim; ctx.lineWidth = 5.4; // cuff
    line(ctx, shX + (elX - shX) * 0.72, shY + (elY - shY) * 0.72, elX, elY);
    ctx.strokeStyle = skin; ctx.lineWidth = 4.1; line(ctx, elX, elY, handX, handY);
    if (p.idx === 5 && sideSign < 0) { ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 5.6; // captain armband
      line(ctx, shX + (elX - shX) * 0.3, shY + (elY - shY) * 0.3, shX + (elX - shX) * 0.52, shY + (elY - shY) * 0.52); }
    ctx.fillStyle = p.role === 'GK' ? '#f4f6f8' : skin; // GK gloves
    ctx.beginPath(); ctx.arc(handX, handY, p.role === 'GK' ? 3.3 : 2.3, 0, 7); ctx.fill();
    if (p.role === 'GK') { ctx.strokeStyle = '#22304a'; ctx.lineWidth = 1.1; ctx.stroke(); }
  }
  // shorts with trim stripe + side flash
  ctx.fillStyle = p.role === 'GK' ? '#22304a' : club.shorts; rr(ctx, -8.2, 0.6, 16.4, 7.6, 2.6); ctx.fill();
  ctx.fillStyle = trim; ctx.fillRect(-8.2, 6.6, 16.4, 1.7);
  ctx.fillRect(-8.2, 0.6, 2, 7.6); ctx.fillRect(6.2, 0.6, 2, 7.6);
  // torso: patterned kit per club
  ctx.fillStyle = shirt; rr(ctx, -9.4, -14.6, 18.8, 16.4, 5); ctx.fill();
  ctx.save(); rr(ctx, -9.4, -14.6, 18.8, 16.4, 5); ctx.clip();
  if (p.role !== 'GK') {
    if (club.id === 'lantern') { ctx.fillStyle = trim; // gold pinstripes
      for (const px2 of [-6.4, -2.2, 2.2, 6.4]) ctx.fillRect(px2 - 0.9, -14.6, 1.8, 16.4); }
    else if (club.id === 'rustport') { ctx.fillStyle = trim; // cream hoops
      for (const py2 of [-11.5, -5.5, 0.5]) ctx.fillRect(-9.4, py2, 18.8, 2.6); }
    else if (club.id === 'gullwing') { ctx.fillStyle = trim; // navy sash
      ctx.save(); ctx.rotate(-0.52); ctx.fillRect(-15, -4.6, 30, 5.2); ctx.restore(); }
    else { ctx.fillStyle = trim; // cinder diagonal slash
      ctx.save(); ctx.rotate(0.52); ctx.fillRect(-15, -3.4, 30, 3.6); ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(-9.4, -14.6, 18.8, 3.4); }
  } else { ctx.fillStyle = 'rgba(34,48,74,.85)'; ctx.fillRect(-9.4, -3.2, 18.8, 3.2); }
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(-9.4, -14.6, 5.4, 16.4); // floodlight sheen
  ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(5.6, -14.6, 3.8, 16.4);
  ctx.restore();
  ctx.strokeStyle = 'rgba(8,16,30,.45)'; ctx.lineWidth = 1.2; rr(ctx, -9.4, -14.6, 18.8, 16.4, 5); ctx.stroke();
  // collar + shirt number with dark outline (legible at thumbnail size)
  ctx.fillStyle = trim; ctx.beginPath(); ctx.moveTo(-4.4, -14.6); ctx.lineTo(4.4, -14.6); ctx.lineTo(0, -10.4); ctx.closePath(); ctx.fill();
  ctx.font = `900 11.5px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.2; ctx.strokeStyle = 'rgba(8,16,30,.75)';
  ctx.strokeText(String(p.num), 0, -4.6);
  ctx.fillStyle = '#ffffff'; ctx.fillText(String(p.num), 0, -4.6);
  // head: skin, ears, eyes toward facing, hair style / headband / bun by player
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(-6.2, -20.4, 1.9, 0, 7); ctx.arc(6.2, -20.4, 1.9, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -20.8, 6.5, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.13)'; ctx.beginPath(); ctx.arc(2.6, -18.6, 4.6, 0.3, 2.2); ctx.fill();
  ctx.fillStyle = '#1c1f26';
  ctx.beginPath(); ctx.arc(faceDir * 2.1 - 2.2, -20.2, 0.95, 0, 7); ctx.arc(faceDir * 2.1 + 2.2, -20.2, 0.95, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(28,31,38,.65)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.arc(faceDir * 1.6, -17.4, 2.1, 0.25, Math.PI - 0.25); ctx.stroke();
  const hair = HAIR[(p.idx + p.team * 3) % HAIR.length], style = (p.idx + p.team) % 4;
  ctx.fillStyle = hair;
  if (style === 0) { ctx.beginPath(); ctx.arc(0, -22.6, 6.5, Math.PI * 0.98, Math.PI * 2.02); ctx.fill(); // cap
    ctx.fillRect(-6.5, -23.2, 13, 2.2); }
  else if (style === 1) { ctx.beginPath(); ctx.arc(0, -22.9, 6.4, Math.PI, 0); ctx.fill(); // bun
    ctx.beginPath(); ctx.arc(-faceDir * 5.4, -26.4, 2.9, 0, 7); ctx.fill(); }
  else if (style === 2) { for (let i = -2; i <= 2; i++) { // spiky
      ctx.beginPath(); ctx.moveTo(i * 2.5 - 1.7, -25.4); ctx.lineTo(i * 2.5, -30.4 - (2 - Math.abs(i)) * 0.9);
      ctx.lineTo(i * 2.5 + 1.7, -25.4); ctx.closePath(); ctx.fill(); }
    ctx.beginPath(); ctx.arc(0, -23.4, 6.3, Math.PI, 0); ctx.fill(); }
  else { ctx.beginPath(); ctx.arc(0, -23.8, 6.2, Math.PI * 1.04, Math.PI * 1.96); ctx.fill(); } // close crop
  if ((p.idx + p.team) % 3 === 0) { ctx.fillStyle = trim; ctx.fillRect(-6.4, -24.6, 12.8, 2.5); } // headband
  ctx.restore();
  // name pill for the ball carrier (and the controlled player) — flips above near the boards
  const isCarrier = state.ball.owner === p, isControlled = p === state.controlled && p.team === 0;
  if (isCarrier || isControlled) {
    const label = `${p.num} ${p.name.split(' ')[1] || p.name}`;
    ctx.font = `900 13px ${FONT}`;
    const w = ctx.measureText(label).width + 18, above = y > 592;
    const py2 = above ? y - 84 - bob : y + 36;
    ctx.fillStyle = isCarrier ? 'rgba(122,84,8,.94)' : 'rgba(10,18,32,.92)';
    rr(ctx, x - w / 2, py2, w, 21, 10.5); ctx.fill();
    ctx.strokeStyle = isCarrier ? '#f2c14e' : 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.6;
    rr(ctx, x - w / 2, py2, w, 21, 10.5); ctx.stroke();
    text(ctx, label, x, py2 + 11, 13, '#ffffff', 'center', 900);
  }
}
function drawBall(ctx, state) {
  const b = state.ball, x = sx(b.x), y = sy(b.y), lift = b.z * 10, r = 9.6 + b.z * 1.0;
  ctx.fillStyle = 'rgba(0,0,0,.34)'; ctx.beginPath(); ctx.ellipse(x + lift * 0.35 + 2, y + 8, r * 0.98, r * 0.37, 0, 0, 7); ctx.fill();
  if (Math.hypot(b.vx, b.vy) > 16 && b.z < 1.6) { // motion streak on shots
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    line(ctx, x - b.vx * 1.5, y - lift - b.vy * 1.5, x, y - lift);
  }
  const bg = ctx.createRadialGradient(x - r * 0.35, y - lift - r * 0.4, 1.5, x, y - lift, r);
  bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#c9d4de');
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y - lift, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,60,.6)'; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.fillStyle = '#22304a';
  for (let i = 0; i < 5; i++) { const a = b.roll * 0.7 + i * 1.257;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.56, y - lift + Math.sin(a) * r * 0.56, r * 0.25, 0, 7); ctx.fill(); }
  ctx.beginPath(); ctx.arc(x, y - lift, r * 0.31, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x, y - lift, r * 0.13, 0, 7); ctx.fill();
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
  ctx.fillStyle = 'rgba(10,18,32,.95)'; ctx.fillRect(0, 0, VIEW.w, 58);
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(0, 58, VIEW.w, 3);
  const [a, b] = state.clubs;
  crest(ctx, a, 34, 29); text(ctx, a.short, 54, 29, 21, '#fff', 'left', 900);
  text(ctx, `${state.score[0]} – ${state.score[1]}`, 128, 29, 25, '#f2c14e', 'left', 900);
  crest(ctx, b, 222, 29); text(ctx, b.short, 242, 29, 21, '#fff', 'left', 900);
  ctx.fillStyle = state.golden ? '#b34a2e' : '#16355e'; rr(ctx, 318, 10, 104, 38, 9); ctx.fill();
  text(ctx, state.phase === 'shootout' ? 'PENS' : clockText(state), 370, 24, 20, '#fff', 'center', 900);
  text(ctx, state.phase === 'shootout' ? `R${state.pens.round}` : state.golden ? 'GOLDEN' : state.half === 1 ? '1ST HALF' : '2ND HALF', 370, 42, 9.5, '#bcd6ea', 'center', 800);
  text(ctx, `${a.name}  v  ${b.name}`, 446, 29, 16.5, '#dbe7f2', 'left', 700);
  const modeLabel = state.mode === 'cup' ? CUP_LADDER[state.cupRound].label : state.mode === 'pens' ? 'Penalty Shootout Practice' : 'Quick Match';
  text(ctx, `${modeLabel} · ${state.venue.name}${state.venue.wind > 1 ? ' · wind →' : ''} · ${state.diff.name}`, 1264, 29, 14.5, '#9fb8cc', 'right', 700);
  if (ui.screen === 'menu') return; // menu owns the bottom strip; harbour stays fully visible
  const fulltime = state.phase === 'fulltime';
  if (!fulltime) {
    // momentum pill centred over the sky — clear of lighthouse, moon and stats
    ctx.fillStyle = 'rgba(10,18,32,.85)'; rr(ctx, 430, 64, 420, 26, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1.2; rr(ctx, 430, 64, 420, 26, 10); ctx.stroke();
    text(ctx, a.short, 444, 71, 10.5, '#fff', 'left', 900); text(ctx, b.short, 836, 71, 10.5, '#fff', 'right', 900);
    text(ctx, 'MOMENTUM', 640, 71, 9, '#bcd6ea', 'center', 900);
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(444, 79, 392, 6.5);
    const mw = clamp(state.momentum, -100, 100) / 100 * 196;
    ctx.fillStyle = mw >= 0 ? a.shirt : b.shirt; ctx.fillRect(mw >= 0 ? 640 : 640 + mw, 79, Math.abs(mw), 6.5);
    ctx.fillStyle = '#f2c14e'; ctx.fillRect(639, 77.5, 2, 9.5);
    // live mini-stats top right (over sky/sea only)
    const [pa] = possessionPct(state);
    ctx.fillStyle = 'rgba(10,18,32,.82)'; rr(ctx, 1006, 65, 260, 44, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; rr(ctx, 1006, 65, 260, 44, 8); ctx.stroke();
    text(ctx, `SHOTS ${state.stats[0].shots}–${state.stats[1].shots} · ON TARGET ${state.stats[0].onTarget}–${state.stats[1].onTarget}`, 1136, 79, 12.5, '#fff', 'center', 800);
    text(ctx, `POSSESSION ${pa}% – ${100 - pa}% · PASSES ${state.stats[0].passes}–${state.stats[1].passes}`, 1136, 96, 12.5, '#bcd6ea', 'center', 700);
  }
  // stamina bottom-left, above the boards
  const me = state.controlled;
  if (me && ui.screen === 'match' && !fulltime) {
    ctx.fillStyle = 'rgba(10,18,32,.82)'; rr(ctx, 14, 606, 236, 38, 8); ctx.fill();
    text(ctx, `${me.num} ${me.name} · ${me.role}`, 24, 618, 12, '#fff', 'left', 800);
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(24, 628, 150, 7);
    ctx.fillStyle = me.stamina > 35 ? '#57c46a' : '#e2703a'; ctx.fillRect(24, 628, 150 * me.stamina / 100, 7);
    text(ctx, 'STAMINA', 182, 632, 9.5, '#bcd6ea', 'left', 800);
  }
  if (state.charging || (state.phase === 'shootout' && state.charge > 0)) {
    const w = 320, x = 640 - w / 2, y = 612;
    ctx.fillStyle = 'rgba(10,18,32,.86)'; rr(ctx, x - 10, y - 22, w + 20, 48, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(242,193,78,.7)'; ctx.lineWidth = 1.6; rr(ctx, x - 10, y - 22, w + 20, 48, 9); ctx.stroke();
    text(ctx, state.charge > 0.84 ? 'TOO MUCH — SKYING IT!' : 'SHOT POWER', 640, y - 10, 12.5, state.charge > 0.84 ? '#ff9a7a' : '#fff', 'center', 900);
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(x, y + 2, w, 12);
    const grad = ctx.createLinearGradient(x, 0, x + w, 0); grad.addColorStop(0, '#57c46a'); grad.addColorStop(0.7, '#f2c14e'); grad.addColorStop(1, '#e2483a');
    ctx.fillStyle = grad; ctx.fillRect(x, y + 2, w * state.charge, 12);
    ctx.fillStyle = '#fff'; ctx.fillRect(x + w * 0.84, y, 2.4, 16);
  }
  if (ui.screen === 'match' && ui.aimPx && ((state.ball.owner && state.ball.owner.team === 0) || state.phase === 'shootout')) {
    const { x, y } = ui.aimPx;
    ctx.strokeStyle = 'rgba(10,18,32,.55)'; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.stroke();
    line(ctx, x - 17, y, x - 5, y); line(ctx, x + 5, y, x + 17, y); line(ctx, x, y - 17, x, y - 5); line(ctx, x, y + 5, x, y + 17);
    ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill();
  }
  drawTicker(ctx, state, ui);
}
function drawTicker(ctx, state, ui) {
  ctx.fillStyle = '#0a1220'; ctx.fillRect(0, 680, VIEW.w, 40);
  text(ctx, 'HARBOUR FM', 16, 700, 13, '#f2c14e', 'left', 900);
  const line1 = state.phase === 'shootout'
    ? (state.pens.turn === 0 ? 'Your penalty: aim with the mouse, hold + release Space (or click) to strike.' : 'Their penalty: move the mouse to a side and click to dive!')
    : (state.commentaryT > 0 && state.commentary ? state.commentary : 'WASD move · J pass · K through · hold Space shoot · L lob · Tab switch · P pause');
  fitText(ctx, line1, 128, 700, 15.5, '#e8f0f7', 'left', 600, 918);
  const rx = 1064, ry = 684, rw = 200, rh = 32;
  ctx.fillStyle = '#1e5c33'; rr(ctx, rx, ry, rw, rh, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.2; ctx.strokeRect(rx + 3, ry + 3, rw - 6, rh - 6);
  line(ctx, rx + rw / 2, ry + 3, rx + rw / 2, ry + rh - 3);
  for (const p of state.players) { ctx.fillStyle = state.clubs[p.team].shirt === '#e8e4da' ? '#fff' : state.clubs[p.team].shirt;
    ctx.beginPath(); ctx.arc(rx + 3 + (p.x / 100) * (rw - 6), ry + 3 + (p.y / 45) * (rh - 6), 2.8, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(rx + 3 + (state.ball.x / 100) * (rw - 6), ry + 3 + (state.ball.y / 45) * (rh - 6), 3, 0, 7); ctx.fill();
}
function drawBanner(ctx, state) {
  // Compact banner over the empty top of the pitch — the celebration stays visible below.
  const b = state.banner, big = b.title === 'GOAL!';
  const pop = clamp((b.until - state.t) / 0.25, 0, 1);
  const w = (big ? 540 : 560) * (0.92 + 0.08 * pop), h = big ? 86 : 80, x = 640 - w / 2, y = 164;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(ctx, x + 4, y + 6, w, h, 16); ctx.fill();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (big) { g.addColorStop(0, 'rgba(16,140,152,.96)'); g.addColorStop(1, 'rgba(9,84,96,.96)'); }
  else { g.addColorStop(0, 'rgba(16,32,54,.95)'); g.addColorStop(1, 'rgba(10,18,32,.95)'); }
  ctx.fillStyle = g; rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; rr(ctx, x, y, w, h, 16); ctx.stroke();
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(x + 26, y + h - 9, w - 52, 3);
  text(ctx, b.title, 640, y + (big ? 30 : 28), big ? 44 : 36, '#ffffff', 'center', 900);
  fitText(ctx, b.sub, 640, y + h - 24, 16.5, '#ffe9a8', 'center', 700, w - 56);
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
  const modeName = { quick: 'QUICK MATCH', cup: 'HARBOUR CUP · 3 TIES', pens: 'PENALTY SHOOTOUT' }[ui.mode];
  const items = [
    { id: 'cycle:mode', label: `MODE: ${modeName}`, w: 252 },
    { id: 'cycle:diff', label: DIFFICULTIES[ui.diffIdx].name.toUpperCase(), w: 196 },
    { id: 'cycle:venue', label: VENUES[ui.venueIdx].name.toUpperCase(), w: 204 },
    { id: 'cycle:len', label: `${ui.lengthMin} MIN MATCH`, w: 140 },
    { id: 'swap', label: ui.swapSides ? 'KICK OFF ←' : 'KICK OFF →', w: 140 },
  ];
  const btns = []; let x = 30;
  for (const it of items) { btns.push({ ...it, x, y: 654, h: 34 }); x += it.w + 10; }
  btns.push({ id: 'play', label: '▶ KICK OFF', x: x + 2, y: 650, w: 1280 - x - 32, h: 42, play: true });
  return btns;
}
function drawMenu(ctx, state, ui) {
  // Title band on the empty top of the pitch — crowd, banners and harbour stay visible
  // above it, both goals and both teams below it. Nothing overlaps.
  ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(ctx, 296, 164, 688, 72, 14); ctx.fill();
  const g = ctx.createLinearGradient(292, 158, 292, 230);
  g.addColorStop(0, 'rgba(10,24,44,.92)'); g.addColorStop(1, 'rgba(8,16,30,.88)');
  ctx.fillStyle = g; rr(ctx, 292, 158, 688, 72, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,.85)'; ctx.lineWidth = 2.2; rr(ctx, 292, 158, 688, 72, 14); ctx.stroke();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  text(ctx, 'MOONHARBOUR DERBY', 640, 186, 46, '#ffffff', 'center', 900);
  ctx.restore();
  text(ctx, '7-a-side harbour football · Lantern Athletic v Rustport Rovers · pass, press, shoot', 640, 215, 15, '#ffe9a8', 'center', 700);
  // bottom option bar (boards/ticker are not drawn in the menu)
  ctx.fillStyle = 'rgba(8,16,30,.97)'; ctx.fillRect(0, 646, VIEW.w, 74);
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(0, 646, VIEW.w, 3);
  for (const b of menuButtons(ui)) {
    ctx.fillStyle = b.play ? '#0e7c86' : 'rgba(255,255,255,.10)';
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = b.play ? '#f2c14e' : 'rgba(255,255,255,.35)'; ctx.lineWidth = b.play ? 2.5 : 1.4;
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.play ? 20 : 14.5, '#ffffff', 'center', 900);
  }
  fitText(ctx, 'Click an option to change it · WASD move · Shift sprint · J pass/tackle · K through/slide · hold Space shoot · L lob · Tab switch · H help · Enter kick off',
    640, 707, 14, '#bcd6ea', 'center', 600, 1220);
}
export function fulltimeButtons(state) {
  const btns = [{ id: 'again', label: 'PLAY AGAIN', x: 420, y: 596, w: 200, h: 40 }];
  if (state.mode === 'cup' && state.result && state.result.winner === 0 && state.cupRound < 2)
    btns.push({ id: 'next', label: 'NEXT CUP TIE →', x: 640, y: 596, w: 220, h: 40, play: true });
  btns.push({ id: 'menu', label: 'MAIN MENU', x: btns.length > 1 ? 880 : 640, y: 596, w: 200, h: 40 });
  return btns;
}
// Player of the match, derived only from real match state: the winning scorer if there
// is one, otherwise the busier / clean-sheet keeper. No invented ratings.
export function playerOfMatch(state) {
  const winner = state.result ? state.result.winner : -1;
  const scorer = state.lastScorer;
  if (scorer && (winner === -1 || scorer.team === winner)) {
    const decisive = winner === scorer.team && Math.abs(state.score[0] - state.score[1]) === 1;
    return { name: scorer.name, club: state.clubs[scorer.team].short,
      reason: decisive ? `winning goal ${scorer.minute}'` : `goal ${scorer.minute}'` };
  }
  const team = winner === -1
    ? (state.stats[0].saves >= state.stats[1].saves ? 0 : 1) : winner;
  const gk = state.players.find((p) => p.team === team && p.role === 'GK');
  const conceded = state.score[1 - team], saves = state.stats[team].saves;
  return { name: gk ? gk.name : state.clubs[team].name, club: state.clubs[team].short,
    reason: conceded === 0 ? `clean sheet · ${saves} save${saves === 1 ? '' : 's'}` : `${saves} save${saves === 1 ? '' : 's'} in goal` };
}
function drawFulltime(ctx, state, ui) {
  const [a, b] = state.clubs, [pa] = possessionPct(state);
  const cupWin = state.mode === 'cup' && state.result.winner === 0 && state.cupRound === 2;
  ctx.fillStyle = 'rgba(0,0,0,.4)'; rr(ctx, 276, 152, 728, 494, 18); ctx.fill();
  const g = ctx.createLinearGradient(270, 146, 270, 646);
  g.addColorStop(0, 'rgba(12,28,50,.96)'); g.addColorStop(1, 'rgba(8,16,30,.96)');
  ctx.fillStyle = g; rr(ctx, 270, 146, 740, 500, 18); ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; rr(ctx, 270, 146, 740, 500, 18); ctx.stroke();
  let y = 192;
  if (cupWin) { drawTrophy(ctx, 640, 188); y = 240; }
  text(ctx, cupWin ? 'HARBOUR CUP CHAMPIONS!' : 'FULL-TIME', 640, y, cupWin ? 36 : 40, '#ffffff', 'center', 900);
  crest(ctx, a, 452, y + 44, 1.3); crest(ctx, b, 828, y + 44, 1.3);
  text(ctx, `${a.short}  ${state.score[0]} – ${state.score[1]}  ${b.short}`, 640, y + 44, 40, '#f2c14e', 'center', 900);
  const verdict = state.result.winner === -1 ? 'Honours even — the harbour shares the points'
    : `${state.clubs[state.result.winner].name} win${state.result.pens ? ' on penalties' : ''}${state.lastScorer ? ` · last goal ${state.lastScorer.name} ${state.lastScorer.minute}'` : ''}`;
  fitText(ctx, verdict, 640, y + 78, 16.5, '#dbe7f2', 'center', 700, 680);
  // player of the match pill
  const potm = playerOfMatch(state);
  const potmLabel = `★ PLAYER OF THE MATCH · ${potm.name} (${potm.club}) — ${potm.reason}`;
  ctx.font = `900 15px ${FONT}`;
  const pw2 = Math.min(680, ctx.measureText(potmLabel).width + 36);
  ctx.fillStyle = 'rgba(242,193,78,.16)'; rr(ctx, 640 - pw2 / 2, y + 92, pw2, 28, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,.8)'; ctx.lineWidth = 1.6; rr(ctx, 640 - pw2 / 2, y + 92, pw2, 28, 14); ctx.stroke();
  fitText(ctx, potmLabel, 640, y + 107, 15, '#ffe9a8', 'center', 900, pw2 - 24);
  const rows = [
    ['Shots (on target)', `${state.stats[0].shots} (${state.stats[0].onTarget})`, `${state.stats[1].shots} (${state.stats[1].onTarget})`],
    ['Possession', `${pa}%`, `${100 - pa}%`],
    ['Passes completed', `${state.stats[0].passOk}/${state.stats[0].passes}`, `${state.stats[1].passOk}/${state.stats[1].passes}`],
    ['Tackles · Fouls', `${state.stats[0].tackles} · ${state.stats[0].fouls}`, `${state.stats[1].tackles} · ${state.stats[1].fouls}`],
    ['Corners · Saves', `${state.stats[0].corners} · ${state.stats[0].saves}`, `${state.stats[1].corners} · ${state.stats[1].saves}`],
  ];
  rows.forEach(([label, va, vb], i) => { const ry = y + 140 + i * 23;
    text(ctx, va, 520, ry, 16, '#fff', 'right', 800); text(ctx, label, 640, ry, 14.5, '#9fb8cc', 'center', 700); text(ctx, vb, 760, ry, 16, '#fff', 'left', 800); });
  // possession split bar under the rows
  const barY = y + 140 + rows.length * 23 + 2;
  ctx.fillStyle = b.shirt; rr(ctx, 470, barY, 340, 10, 5); ctx.fill();
  ctx.fillStyle = a.shirt; rr(ctx, 470, barY, 340 * pa / 100, 10, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.2; rr(ctx, 470, barY, 340, 10, 5); ctx.stroke();
  if (state.mode === 'cup') {
    const ly = barY + 30;
    text(ctx, 'HARBOUR CUP LADDER', 640, ly, 13, '#f2c14e', 'center', 900);
    CUP_LADDER.forEach((tie, i) => {
      const done = i < state.cupRound || (i === state.cupRound && state.result.winner === 0);
      const now = i === state.cupRound;
      text(ctx, `${done ? '✓' : now ? '●' : '○'} ${tie.label}`, 640, ly + 20 + i * 19, 14.5,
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
  const glow = ctx.createRadialGradient(0, -8, 4, 0, -8, 62);
  glow.addColorStop(0, 'rgba(255,233,168,.5)'); glow.addColorStop(1, 'rgba(255,233,168,0)');
  ctx.fillStyle = glow; ctx.fillRect(-64, -70, 128, 118);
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
