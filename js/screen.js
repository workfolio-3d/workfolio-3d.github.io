/*
  The screen on a project page: one image at a time on a curved display that
  hangs above a wet floor. Scroll, swipe, the arrow keys, a click or a
  thumbnail change the image. js/screen-draw.js does the drawing.

  There is one canvas, and it moves to the page that is open. Until it is ready,
  or where 3D is not available, the normal image under it is shown.
*/
(() => {
'use strict';
const { router, el, clamp, damp, reduce, load, theme } = window.Workfolio;
const canvas = el('canvas', { 'aria-hidden': 'true' });
const S = { on: 0, mix: 0, rx: 0, ry: 0, stir: 0, time: 0, pace: 1 };
let send = null, starting = null, host = null, busy = 0, from = '', to = '', dir = 1, mouse = null;
const url = (path) => (window.WORKFOLIO_IMAGES && WORKFOLIO_IMAGES[path]) || router.media(path);
/* one answer per page: is its first picture ready to be drawn? */
let asked = 0; const answers = new Map();
const ask = (path) => new Promise((done) => { answers.set(++asked, done); send({ load: [path], tell: asked }); });
const wake = () => { busy = performance.now() + 15000; };

async function connect() {
  if (location.protocol === 'file:') await load('js/images.js');
  const ratio = Math.min(devicePixelRatio, 1.75);
  let answer; const ready = new Promise((done, fail) => { answer = (m) => { if (m === 'fail') fail(new Error('no 3D')); else if (m === 'lost') hide(); else if (m === 'back') { if (host) open(host); } else if (m.told) { answers.get(m.told)(m.ok); answers.delete(m.told); } else done(); }; });
  if (location.protocol !== 'file:' && canvas.transferControlToOffscreen && window.Workfolio.canDraw()) {
    const worker = new Worker(router.file('js/screen-draw.js')), off = canvas.transferControlToOffscreen();
    worker.onmessage = (e) => answer(e.data); worker.onerror = () => answer('fail');
    worker.postMessage({ canvas: off, ratio }, [off]); send = (m) => worker.postMessage(m);
  } else {
    await load('js/vendor/three.min.js'); await load('js/screen-draw.js');
    send = window.Workfolio.startScreen({ canvas, ratio }, answer);
  }
  await ready;
  theme.onChange((p) => { send({ paper: [p.r, p.g, p.b], dark: p.dark }); wake(); });
}
function measure() {
  if (!host || !send) return;
  const a = host.home().getBoundingClientRect(), b = host.screen.getBoundingClientRect();
  send({ size: [a.width, a.height], screen: [b.left + b.width / 2 - a.left - a.width / 2, a.height / 2 - (b.top + b.height / 2 - a.top), b.width, b.height] });
}
const frame = () => send({ from, to, mix: S.mix, dir, on: S.on, rx: S.rx, ry: S.ry, stir: S.stir, time: S.time });

/* the normal image of the page is shown again */
function hide() { canvas.classList.remove('is-on'); if (host) host.node.classList.remove('is-3d'); }

/* put the canvas in a page. settled: a promise for the end of the opening */
async function open(next) {
  host = next; gsap.killTweensOf(S); Object.assign(S, { on: 0, mix: 0, rx: 0, ry: 0, stir: 0 });
  /* closing the last page has faded the canvas out, so it starts clean */
  gsap.killTweensOf(canvas); gsap.set(canvas, { clearProps: 'opacity' });
  hide(); next.home().prepend(canvas);
  try { await (starting = starting || connect()); await next.settled; } catch { next.settled.then(next.begin); return; }
  if (host !== next) return;
  measure();
  /* the visitor may pick another image while the first one loads */
  let first, ok;
  do { first = url(next.path(next.index())); ok = await ask(first); if (host !== next) return; } while (first !== url(next.path(next.index())));
  /* without its picture the screen would be empty, so the image stays */
  if (!ok) { next.begin(); return; }
  from = to = first;
  wake(); frame();
  /* two frames later the canvas shows exactly what the image showed */
  requestAnimationFrame(() => requestAnimationFrame(() => { if (host !== next) return; from = to = url(next.path(next.index())); frame(); canvas.classList.add('is-on'); next.node.classList.add('is-3d'); gsap.to(S, { on: 1, duration: reduce ? 0 : 1.3, ease: 'power3.out' }); }));
  /* a page with its own shots goes on to the first one when that is ready */
  if (next.landing()) await Promise.all([ask(url(next.paths[0])), new Promise((done) => setTimeout(done, reduce ? 100 : 700))]);
  else await new Promise((done) => setTimeout(done, 500));
  if (host !== next) return;
  next.begin(); send({ load: next.paths.map(url) });
}
/* a new image runs over the old one in small blocks */
function change(path, way) {
  if (!host || !send || !canvas.classList.contains('is-on')) return;
  gsap.killTweensOf(S, 'mix,stir'); from = to; to = url(path); dir = way; S.mix = 0; wake();
  if (reduce) { from = to; frame(); return; }
  gsap.fromTo(S, { stir: 1 }, { stir: 0, duration: 2.4, ease: 'power2.out' });
  gsap.fromTo(S, { mix: 0 }, { mix: 1, duration: .95, ease: 'power2.inOut', onComplete: () => { from = to; S.mix = 0; } });
}
/* straighten the picture before it goes back to the ribbon or the wall */
function close(which) { if (host !== which) return; gsap.killTweensOf(S, 'on'); gsap.to(S, { on: 0, duration: .3 }); wake(); }
function drop(which) { if (host === which) { host = null; canvas.remove(); } }

function update(dt) {
  if (!host || !send || !canvas.classList.contains('is-on')) return;
  const left = busy - performance.now(); if (left <= 0) return;
  S.pace = reduce ? 0 : clamp(left / 4000); S.time += dt * S.pace;
  const mx = mouse ? mouse.x / innerWidth - .5 : 0, my = mouse ? mouse.y / innerHeight - .5 : 0;
  if (!reduce) { S.ry = damp(S.ry, -.07 + mx * .2, 4, dt); S.rx = damp(S.rx, my * .1, 4, dt); }
  frame();
}
addEventListener('pointermove', (e) => { if (host && e.pointerType === 'mouse') { mouse = { x: e.clientX, y: e.clientY }; wake(); } }, { passive: true });
addEventListener('resize', () => { if (host && canvas.parentNode !== host.home()) host.home().prepend(canvas); measure(); wake(); });
window.Workfolio.screen = { open, change, close, drop, update, S, on: () => canvas.classList.contains('is-on') };
})();
