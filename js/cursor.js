/*
  The arrow. Its tip is always exactly where the click lands. It turns around
  that tip to face the way it is moving. Only for a mouse or trackpad.
*/
(() => {
'use strict';
const { el, damp, reduce } = window.Workfolio;
if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
const node = el('div', { id: 'cursor', 'aria-hidden': 'true' });
/* the tip is at 16,16 in a 48 box */
node.innerHTML = '<svg viewBox="0 0 48 48" width="48" height="48"><path d="M16.0 16.0 40.0 29.7 28.1 33.4 21.4 42.9Z" fill="#2c2c2c" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>';
const svg = node.firstChild, REST = -2.196;   // the way the arrow points when it is not turned
let x = 0, y = 0, fromX = 0, fromY = 0, angle = 0, goal = 0, size = 1, sizeGoal = 1, on = false;

function show(e) {
  if (!on) { on = true; fromX = e.clientX; fromY = e.clientY; if (!node.isConnected) document.body.append(node); document.documentElement.classList.add('has-cursor'); node.style.opacity = 1; gsap.ticker.add(frame); }
}
function hide() { if (on) { on = false; node.style.opacity = 0; gsap.ticker.remove(frame); } }
const draw = () => { node.style.transform = `translate3d(${x}px,${y}px,0)`; svg.style.transform = `rotate(${angle.toFixed(4)}rad) scale(${size.toFixed(3)})`; };
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') { hide(); document.documentElement.classList.remove('has-cursor'); return; }
  show(e); x = e.clientX; y = e.clientY;
  const dx = x - fromX, dy = y - fromY;
  /* a few pixels are needed before the direction counts, so it never trembles */
  if (!reduce && dx * dx + dy * dy > 64) {
    const to = Math.atan2(dy, dx) - REST;
    goal = angle + Math.atan2(Math.sin(to - angle), Math.cos(to - angle));
    fromX = x; fromY = y;
  }
  sizeGoal = e.buttons ? .84 : e.target.closest && e.target.closest('a, button, .can-open, .screen') ? 1.18 : 1;
  draw();
}, { passive: true });
addEventListener('pointerdown', () => { sizeGoal = .84; });
addEventListener('pointerup', () => { sizeGoal = 1; });
document.addEventListener('pointerleave', hide);
function frame(t, ms) {
  const dt = Math.min(ms, 50) / 1000;
  if (Math.abs(goal - angle) < .002 && Math.abs(sizeGoal - size) < .002) return;
  angle = damp(angle, goal, 13, dt); size = damp(size, sizeGoal, 16, dt); draw();
}
})();
