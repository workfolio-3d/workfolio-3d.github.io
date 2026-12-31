/*
  The ribbon. Project pictures lie on one long ribbon that twists as it runs
  down the screen. Three.js draws it, GSAP moves it.

  One scroll, swipe or key press moves to the next project. S.index is the
  project in the middle and GSAP brings S.travel (pixels) there. S.spread goes from a stack of cards (0)
  to the full ribbon (1). Pointing at a picture starts the hover shader: a
  liquid edge runs out from the pointer and uncovers the second picture.
*/
(() => {
'use strict';
const { projects, router, clamp, lerp, mod, damp, reduce, el, tick, load, canDraw, theme } = window.Workfolio;
const home = document.getElementById('home'), canvas = document.getElementById('gl');
const marks = document.getElementById('marks'), active = document.getElementById('active'), sub = document.getElementById('activeSub'), view = document.getElementById('view');
const N = projects.length, COUNT = 7, FAR = 1500;

const S = { travel: 0, index: 0, spread: 0, live: true, open: 0, bend: 0, dim: 0, hide: 0 };   // hide: 1 while the wall is shown
const STEP = 1.15;        // seconds to reach the next project
const mouse = { x: -1e4, y: -1e4, px: 0, py: 0, on: false };
const small = matchMedia('(max-width: 809px), (max-aspect-ratio: 17/20)');
let shown = false, L = {}, current = -1, pointer = null, hot = null, leaving = null;

/* ---------- drawing: js/draw.js does it, in a worker where possible ---------- */
/* first the two pictures of each project on the ribbon, then the others, which only the wall uses */
const files = projects.flatMap((p) => [p.cover, p.hover || p.images[1] || p.cover].map((f) => `${p.slug}/${f}`));
projects.forEach((p) => p.images.forEach((f) => { if (!files.includes(`${p.slug}/${f}`)) files.push(`${p.slug}/${f}`); }));
const urls = files.map((f) => (window.WORKFOLIO_IMAGES && WORKFOLIO_IMAGES[f]) || router.media(f));
const key = (p, i) => files.indexOf(`${p.slug}/${p.images[i]}`);
let send = null, tellReady = null, drawn = true;
const ready = new Promise((done) => { tellReady = done; });
const heard = (m) => { if (m === 'fail') { drawn = false; document.documentElement.classList.add('no-3d'); shown = false; current = -1; } tellReady(); };
async function connect() {
  const ratio = Math.min(devicePixelRatio, small.matches ? 1.75 : 2), first = { urls, count: COUNT, ratio, own: N * 2 };
  if (location.protocol !== 'file:' && canvas.transferControlToOffscreen && canDraw()) {
    const worker = new Worker(router.file('js/draw.js')), off = canvas.transferControlToOffscreen();
    worker.onmessage = (e) => heard(e.data); worker.onerror = () => heard('fail');
    worker.postMessage({ canvas: off, ...first }, [off]); send = (m) => worker.postMessage(m);
  } else {
    await load('js/vendor/three.min.js'); await load('js/draw.js');
    send = window.Workfolio.startDrawing({ canvas, ...first }, heard);
  }
  send({ size: [L.W, L.H], warm: cards.map((c) => c.project * 2) }); theme.onChange((p) => { send({ paper: [p.r, p.g, p.b] }); wake(); }); wake(); draw();
}

/* Nothing is drawn while nothing moves, which saves battery and keeps the page quick */
let awake = 0;
const wake = (ms = 1600) => { awake = Math.max(awake, performance.now() + ms); };

const v2 = (x, y) => ({ x, y, set(a, b) { this.x = a; this.y = b; } }), v3 = () => ({ x: 0, y: 0, z: 0, set(a, b, c) { this.x = a; this.y = b; this.z = c; } });
const shared = { time: { value: 0 }, bend: { value: 0 }, twist: { value: 0 } };
const cards = Array.from({ length: COUNT }, (_, i) => ({ i, project: -1, t: 0, deal: 1, flat: 0, box: null, two: false, order: 0,
  u: { size: { value: v2(1, 1) }, at: { value: v3() }, flat_: { value: 0 }, roll: { value: 0 }, lift: { value: 0 }, point: { value: v2(.5, .5) }, hover: { value: 0 }, speed: { value: 0 }, reveal: { value: 0 }, fade: { value: 1 }, wash: { value: 0 } } }));

function layout() {
  const W = innerWidth, H = innerHeight, phone = small.matches;
  const w = phone ? Math.min(W * .9, H * .5, 680) : Math.min(W * .41, H * .92, 980), h = w * .735;
  L = { W, H, w, h, phone, pitch: h + (phone ? 22 : w * .055), cx: phone ? 0 : Math.min(W * .105, W / 2 - w * .52 - 200), cy: phone ? H * .055 : 0 };
  if (send) send({ size: [W, H] });
  wake();
}

/* the same bending as in the vertex shader, for finding what is under the pointer */
function place(c, ux, uy) {
  const { size, at, flat_ } = c.u, k = 1 - flat_.value, tw = shared.twist.value, bend = shared.bend.value;
  const px = (ux - .5) * size.value.x, y = at.value.y + (uy - .5) * size.value.y, t = y / L.H, a = (.2 + t * .95 * tw + bend * .35) * k;
  const x = at.value.x + px * Math.cos(a) + Math.sin(t * 2.2) * L.W * .035 * tw * k;
  const z = at.value.z - px * Math.sin(a) - t * t * L.H * .34 * tw * k + (Math.cos(px / size.value.x * Math.PI) - .5) * bend * 120 * k;
  const s = FAR / (FAR - z); return [L.W / 2 + x * s, L.H / 2 - y * s];
}
function hit(mx, my) {
  for (const c of cards) {
    if (!c.shown) continue;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
      const u0 = i / 6, v0 = j / 4, a = place(c, u0, v0), b = place(c, u0 + 1 / 6, v0), d = place(c, u0, v0 + 1 / 4), e = place(c, u0 + 1 / 6, v0 + 1 / 4);
      for (const [o, p, q, up] of [[a, b, d, 0], [e, d, b, 1]]) {
        const x1 = p[0] - o[0], y1 = p[1] - o[1], x2 = q[0] - o[0], y2 = q[1] - o[1], det = x1 * y2 - x2 * y1, X = mx - o[0], Y = my - o[1];
        const s = (X * y2 - x2 * Y) / det, t = (x1 * Y - X * y1) / det;
        if (s >= 0 && t >= 0 && s + t <= 1) return { c, u: up ? u0 + (1 - s) / 6 : u0 + s / 6, v: up ? v0 + (1 - t) / 4 : v0 + t / 4 };
      }
    }
  }
  return null;
}

/* ---------- hover ---------- */
const still = () => S.live && S.spread === 1 && S.open === 0 && S.hide === 0;
let moving = null;
/* bring project number `to` to the middle */
function slide(to, time = STEP, ease = 'power3.inOut') {
  S.index = to; setHot(null);
  if (moving) moving.kill();
  if (reduce) { S.travel = to * L.pitch; wake(); return; }
  wake(time * 1000 + 900);
  moving = gsap.to(S, { travel: to * L.pitch, duration: time, ease, onComplete: () => { moving = null; } });
}
/* a second press while it still moves carries on without stopping */
const step = (d) => { if (still()) slide(S.index + d, moving ? .85 : STEP, moving ? 'power3.out' : 'power3.inOut'); };
const nearest = (i) => S.index + mod(i - S.index + Math.floor(N / 2), N) - Math.floor(N / 2);
function setHot(c, u, v) {
  if (c === hot) return;
  wake(2200);
  if (hot) { const o = hot; gsap.to(o.u.reveal, { value: 0, duration: reduce ? 0 : .8, ease: 'power3.inOut', overwrite: true }); gsap.to(o.u.hover, { value: 0, duration: .5, overwrite: true }); gsap.to(o, { flat: 0, duration: .8, ease: 'power3.out', overwrite: true }); }
  hot = c; canvas.classList.toggle('can-open', !!c);
  gsap.to(S, { dim: c ? 1 : 0, duration: .5, ease: 'power2.out', overwrite: 'auto' });
  if (!c) return;
  if (c.u.reveal.value < .02) c.u.point.value.set(u, v);
  gsap.to(c.u.reveal, { value: 1, duration: reduce ? 0 : 1.25, ease: 'power2.inOut', overwrite: true });
  gsap.to(c.u.hover, { value: reduce ? 0 : 1, duration: .5, overwrite: true });
  gsap.to(c, { flat: reduce ? 0 : 1, duration: 1, ease: 'power3.out', overwrite: true });
}

/* ---------- each frame ---------- */
const ticks = projects.map((p, i) => { const b = el('button', { 'aria-label': p.name }); b.addEventListener('click', () => { if (still()) slide(nearest(i)); }); marks.append(b); return b; });
/* A long name is set smaller, so it is never cut off */
function fit(line) {
  if (!line) return;
  line.style.fontSize = '';
  const k = active.clientWidth / line.offsetWidth;
  if (k < 1) line.style.fontSize = `${Math.max(.45, k * .98)}em`;
}
function name(i) {
  const p = projects[i], go = `work/${p.slug}`;
  active.href = router.href(go); active.dataset.go = go; active.setAttribute('aria-label', `Open ${p.name}`);
  view.href = active.href; view.dataset.go = go; view.setAttribute('aria-label', `View project: ${p.name}`);
  if (!drawn) home.style.backgroundImage = `url(${router.media(`${p.slug}/${p.cover}`)})`;
  const old = active.firstElementChild, line = el('span', { 'aria-hidden': 'true' }, ...[...p.name].map((c) => el('i', { textContent: c })));
  active.append(line); fit(line); sub.textContent = p.year || '';
  [...active.children].slice(0, -1).forEach((n) => { if (n !== old) n.remove(); });
  if (!old || !shown) { shown = true; if (old) old.remove(); active.childNodes.forEach((n) => { if (n.nodeType === 3) n.remove(); }); return; }
  if (reduce) { old.remove(); return; }
  const d = S.index * L.pitch >= S.travel ? 1 : -1; old.className = 'old';
  gsap.to(old.children, { yPercent: -105 * d, duration: .55, ease: 'power3.inOut', stagger: .018, onComplete: () => old.remove() });
  gsap.fromTo(line.children, { yPercent: 105 * d }, { yPercent: 0, duration: .55, ease: 'power3.inOut', stagger: .018 });
}
function draw() {
  const { w, h, pitch, cx, cy } = L, z = S.spread, pos = S.travel / pitch;
  shared.twist.value = z; shared.bend.value = S.bend * z;
  for (const c of cards) {
    const turn = Math.round((c.i - pos) / COUNT), slot = c.i - turn * COUNT, project = mod(slot, N), t = slot - pos;
    c.t = t;
    if (project !== c.project) { c.project = project; c.two = false; if (c === hot) setHot(null); c.u.reveal.value = 0; }
    /* the second picture is fetched only for the pictures in view */
    if (!c.two && z === 1 && !small.matches && Math.abs(t) < 1.6) { c.two = true; }
    const k = lerp(.62, 1, z) * (.7 + .3 * c.deal), n = Math.round(t);
    let sw = w * k, sh = h * k, x = lerp(0, cx, z), y = -t * pitch * z + cy * z, dz = c.flat * 46 * z - S.hide * 420;
    c.u.roll.value = (1 - z) * [0, -.07, .06, -.13, .11, .17, -.18][Math.abs(n * 2 + (n < 0 ? 1 : 0)) % 7];
    c.u.flat_.value = Math.max(c.flat, 1 - z); c.u.lift.value = 0;
    let fade = clamp(c.deal * 2) * (1 - S.hide), wash = c === hot ? 0 : S.dim * .62;
    if (S.open > 0) {
      if (c === leaving) {
        const r = c.box, o = S.open; sw = lerp(sw, r.w, o); sh = lerp(sh, r.h, o); x = lerp(x, r.x + r.w / 2 - L.W / 2, o); y = lerp(y, L.H / 2 - r.y - r.h / 2, o); dz *= 1 - o;
        c.u.flat_.value = Math.max(c.u.flat_.value, o); c.u.lift.value = o; wash = 0;
      } else fade *= 1 - clamp(S.open * 2.4);
    }
    c.u.size.value.set(sw, sh); c.u.at.value.set(x, y, dz); c.u.fade.value = fade; c.u.wash.value = wash;
    c.shown = fade > .01 && (z < 1 || c === leaving || Math.abs(y) < L.H * .5 + h); 
    c.order = c === leaving ? 99 : c === hot ? 50 : 20 - Math.abs(t) * 2;
  }
  const now = mod(Math.round(pos), N);
  if (now !== current) { if (current !== -1 && still()) tick(); current = now; name(now); ticks.forEach((b, i) => b.classList.toggle('is-now', i === now)); }
  if (send && drawn) send({ time: shared.time.value, bend: shared.bend.value, twist: shared.twist.value, list: cards.map((c) => { const u = c.u, a = u.at.value; return [c.shown ? 1 : 0, c.order, c.project * 2, c.two ? c.project * 2 + 1 : -1, u.size.value.x, u.size.value.y, a.x, a.y, a.z, u.flat_.value, u.roll.value, u.lift.value, u.point.value.x, u.point.value.y, u.hover.value, u.speed.value, u.reveal.value, u.fade.value, u.wash.value]; }) });
}

let last = 0;
function update(dt) {
  if (!S.live) return;
  const v = (S.travel - last) / Math.max(dt, .001); last = S.travel;
  if (performance.now() > awake) return;
  S.bend = reduce ? 0 : damp(S.bend, clamp(v / 4200, -1, 1), 7, dt);
  shared.time.value += dt;
  /* what is under the pointer; a fast ribbon ignores it */
  if (still()) {
    const f = mouse.on && !(pointer && pointer.moved) && Math.abs(v) < 60 && !moving ? hit(mouse.x, mouse.y) : null;
    setHot(f && f.c, f && f.u, f && f.v);
    if (f) { const p = f.c.u.point.value; p.set(damp(p.x, f.u, 9, dt), damp(p.y, f.v, 9, dt)); }
  }
  const m = Math.hypot(mouse.x - mouse.px, mouse.y - mouse.py); mouse.px = mouse.x; mouse.py = mouse.y;
  for (const c of cards) c.u.speed.value = damp(c.u.speed.value, c === hot ? clamp(m / 14) : 0, c === hot && m > 1 ? 10 : 2.2, dt);
  draw();
}

/* ---------- input ---------- */
/* One gesture is one step. A trackpad keeps sending weaker and weaker events
   after the fingers stop, so only a fresh push counts as the next gesture. */
let sum = 0, before = 0, seen = 0, locked = 0;
addEventListener('wheel', (e) => {
  if (!S.live || S.open || S.hide || e.target.closest('#pages')) return;
  e.preventDefault();
  if (e.ctrlKey) return;
  const d = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
  const now = e.timeStamp, size = Math.abs(d);
  if (locked ? now - locked > 500 && (now - seen > 150 || (now - locked > 750 && size >= 40 && size >= before)) : now - seen > 150) { sum = 0; locked = 0; }
  seen = now; before = size;
  if (locked || !still()) return;
  sum += d;
  if (Math.abs(sum) >= 20) { step(Math.sign(sum)); locked = now; sum = 0; }
}, { passive: false });
home.addEventListener('pointerdown', (e) => {
  if (!still() || e.button) return;
  pointer = { id: e.pointerId, y: e.clientY, x: e.clientX, from: S.travel, hit: hit(e.clientX, e.clientY), moved: false, speed: 0, t: e.timeStamp, last: e.clientY };
});
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = e.target === canvas; if (S.live) wake(); }
  if (!pointer || e.pointerId !== pointer.id) return;
  const dy = e.clientY - pointer.y;
  if (!pointer.moved && Math.hypot(dy, e.clientX - pointer.x) > 6) { pointer.moved = true; pointer.from = S.travel + dy; if (moving) { moving.kill(); moving = null; } setHot(null); home.setPointerCapture(pointer.id); }
  if (!pointer.moved) return;
  /* the ribbon follows the finger, but never past the next project */
  const mid = S.index * L.pitch; S.travel = mid + clamp(pointer.from - dy - mid, -L.pitch, L.pitch); wake();
  pointer.speed = lerp(pointer.speed, (pointer.last - e.clientY) / Math.max(1, e.timeStamp - pointer.t), .5);
  pointer.t = e.timeStamp; pointer.last = e.clientY;
});
const release = (e) => {
  if (!pointer || e.pointerId !== pointer.id) return;
  const p = pointer; pointer = null;
  if (p.moved) {
    const gone = S.travel / L.pitch - S.index, flick = e.timeStamp - p.t < 90 ? p.speed : 0;
    slide(S.index + (Math.abs(flick) > .25 ? Math.sign(flick) : Math.abs(gone) > .18 ? Math.sign(gone) : 0), .75, 'power3.out');
  } else if (e.type === 'pointerup' && p.hit) {
    /* the middle picture opens, a neighbour comes to the middle first */
    const t = Math.round(p.hit.c.t);
    if (t) slide(S.index + t); else window.Workfolio.go(`work/${projects[p.hit.c.project].slug}`);
  }
};
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
document.addEventListener('pointerleave', () => { mouse.on = false; wake(); });
addEventListener('keydown', (e) => {
  const d = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key];
  if (!d || !still() || e.repeat) return;
  e.preventDefault(); step(d);
});
addEventListener('resize', () => {
  if (moving) { moving.kill(); moving = null; }
  layout(); fit(active.querySelector('span:last-child')); last = S.travel = S.index * L.pitch;
  if (S.live) draw();
});

/* ---------- to and from a project page ---------- */
/* the picture leaves the ribbon and becomes the first picture of the page */
function fly(slug, image, opening, then) {
  const i = projects.findIndex((p) => p.slug === slug), r = image.getBoundingClientRect();
  gsap.killTweensOf(S, 'open'); mouse.on = false; wake(2600);
  if (opening) leaving = hot && hot.project === i ? hot : cards.filter((c) => c.project === i && c.shown).sort((a, b) => Math.abs(a.t) - Math.abs(b.t))[0];
  else { if (moving) { moving.kill(); moving = null; } S.index = nearest(i); S.travel = last = S.index * L.pitch; S.open = 1; leaving = null; draw(); leaving = cards.find((c) => Math.abs(c.t) < .01); }
  if (!leaving || !drawn || reduce) { S.open = 0; leaving = null; if (hot) setHot(null); then(); return; }
  leaving.box = { x: r.left, y: r.top, w: r.width, h: r.height };
  const c = leaving; hot = null; S.dim = 0; canvas.classList.remove('can-open');
  gsap.to(c.u.reveal, { value: 0, duration: .55, ease: 'power2.inOut', overwrite: true }); gsap.to(c.u.hover, { value: 0, duration: .3, overwrite: true }); gsap.to(c, { flat: 0, duration: .9, overwrite: true });
  gsap.fromTo(S, { open: opening ? 0 : 1 }, { open: opening ? 1 : 0, duration: 1.05, ease: 'power3.inOut', onComplete: () => { then(); if (!opening) leaving = null; } });
}
function reset() { S.open = 0; leaving = null; wake(); }

layout(); draw(); connect().catch(() => heard('fail'));
/* the wall takes the place of the ribbon, or gives it back */
function away(yes, now) {
  setHot(null); wake(2400); gsap.killTweensOf(S, 'hide');
  if (now || reduce) S.hide = yes ? 1 : 0; else gsap.to(S, { hide: yes ? 1 : 0, duration: .8, delay: yes ? 0 : .45, ease: 'power2.inOut' });
}
window.Workfolio.ring = { S, away, key, send: (m) => { if (send && drawn) send(m); }, canDraw: () => drawn, pick: () => 0, update, draw, cards, fly, reset, setHot, slide, wake, ready: () => ready };
})();
