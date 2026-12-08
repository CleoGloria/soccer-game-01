// Keyboard + mouse, translated to the plain input object state.js consumes.
// Edge actions (pass/through/lob/switch/shootReleased) are set on keydown/click and
// cleared by main.js after each simulation step.
import { VIEW, ux, uy } from './config.js';
export function createInput(canvas, hooks) {
  const keys = new Set();
  const input = { mx: 0, my: 0, sprint: false, aim: { x: 100, y: 22.5 }, aimPx: { x: VIEW.w - 120, y: VIEW.h / 2 },
    pass: false, through: false, lob: false, switch: false, sub: false, tactic: false, replay: false, shootHeld: false, shootReleased: false, clickMate: null };
  const toView = (e) => { const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * VIEW.w, y: ((e.clientY - r.top) / r.height) * VIEW.h }; };
  canvas.addEventListener('mousemove', (e) => { const p = toView(e); input.aimPx = p; input.aim = { x: ux(p.x), y: uy(p.y) }; });
  canvas.addEventListener('mousedown', (e) => {
    hooks.onGesture();
    const p = toView(e); input.aimPx = p; input.aim = { x: ux(p.x), y: uy(p.y) };
    if (hooks.onClick(p, e.button)) return;
    if (e.button === 0) { input.pass = true; input.clickMate = { ...input.aim }; }
    if (e.button === 2) input.shootHeld = true;
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 2 && input.shootHeld) { input.shootHeld = false; input.shootReleased = true; } });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k); hooks.onGesture();
    if (k === 'j') input.pass = true;
    if (k === 'k') input.through = true;
    if (k === 'l') input.lob = true;
    if (k === 'tab' || k === 'q') input.switch = true;
    if (k === 'b') input.sub = true;
    if (k === 't') input.tactic = true;
    if (k === 'v') input.replay = true;
    if (k === ' ') input.shootHeld = true;
    hooks.onKey(k);
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase(); keys.delete(k);
    if (k === ' ' && input.shootHeld) { input.shootHeld = false; input.shootReleased = true; }
  });
  input.poll = () => {
    input.mx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    input.my = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    input.sprint = keys.has('shift');
  };
  input.clearEdges = () => { input.pass = input.through = input.lob = input.switch = input.sub = input.tactic = input.replay = input.shootReleased = false; input.clickMate = null; };
  return input;
}
