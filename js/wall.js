/*
  The wall. The pictures float in open space at different depths, so near ones
  pass far ones when it moves. The field bows with speed. Pointing at a picture
  lifts it, and a liquid edge uncovers another picture of the same website.
  Drag, scroll or use the arrow keys to move along; it never ends.

  Like js/ring.js this file only decides the numbers. js/draw.js draws them.
*/
(() => {
'use strict';
const { projects, router, clamp, lerp, mod, damp, reduce, el, ring } = window.Workfolio;
const canvas = document.getElementById('gl'), home = document.getElementById('home');
const FAR = 1500, N = projects.length, STRIDE = Math.max(2, Math.floor(N / 2));
const S = { on: 0, live: false, open: 0, x: 0, y: 0, toX: 0, toY: 0, dim: 0, fx: 0, fy: 0, rx: 0, ry: 0, time: 0 };
const mouse = { x: 0, y: 0, px: 0, py: 0, on: false };
const REST = 2000;   // how long the pointer rests on a picture before "Click to view"
let L = {}, pointer = null, hot = null, chosen = null, busy = 0, last = [0, 0], shownName = -1;

/* one record for each picture on the wall, by column and row */
const seen = new Map();
function at(col, row) {
  const key = `${col},${row}`;
  if (!seen.has(key)) {
    const q = row + col * STRIDE, project = mod(q, N), count = projects[project].images.length, image = mod(Math.floor(q / N), count);
    /* every place has its own size, depth and small offset; they never change */
    const rnd = (n) => { const v = Math.sin(col * 127.1 + row * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };
    seen.set(key, { col, row, project, image, other: (image + 1) % count, reveal: 0, hover: 0, speed: 0, px: .5, py: .5, k: 1, scale: .84 + rnd(1) * .24, z: -190 + rnd(2) * 250, dx: rnd(3) - .5, dy: rnd(4) - .5, spin: rnd(5) - .5 });
  }
  return seen.get(key);
}
const middle = (c) => ({ x: (c.col + c.dx * .1) * L.sx, y: -(c.row + (mod(c.col, 2) ? .5 : 0) + c.dy * .1) * L.sy });   // y goes up, as in 3D
function layout() {
  const W = innerWidth, H = innerHeight, phone = W < 810, w = phone ? Math.min(W * .62, 330) : clamp(W * .275, 270, 560), h = w * .735, gap = phone ? 62 : clamp(W * .064, 64, 130);
  L = { W, H, w, h, sx: w + gap, sy: h + gap * .92, cols: Math.ceil(W * 1.2 / (w + gap)) + 3, rows: Math.ceil(H * 1.2 / (h + gap)) + 3, phone };
  stir();
}
const stir = (ms = 20000) => { busy = Math.max(busy, performance.now() + ms); };

/* a line from the eye through the pointer, turned the way the wall leans */
function under(mx, my) {
  const turn = ([x, y, z]) => {
    const cx = Math.cos(S.rx), sx = Math.sin(S.rx), y1 = y * cx + z * sx, z1 = -y * sx + z * cx, cy = Math.cos(S.ry), sy = Math.sin(S.ry);
    return [x * cy - z1 * sy, y1, x * sy + z1 * cy];
  };
  return { o: turn([0, 0, FAR]), d: turn([mx - L.W / 2, L.H / 2 - my, -FAR]) };
}
const depth = (c) => c.z + (c === hot ? 60 : 0);
/* the picture on that line, nearest first */
function hit({ o, d }) {
  let best = null;
  for (const c of around()) {
    const t = (depth(c) - o[2]) / d[2], m = middle(c), u = (o[0] + d[0] * t + S.x - m.x) / (L.w * c.scale) + .5, v = (o[1] + d[1] * t + S.y - m.y) / (L.h * c.scale) + .5;
    if (u > 0 && u < 1 && v > 0 && v < 1 && (!best || c.z > best.c.z)) best = { c, u, v };
  }
  return best;
}
function around() {
  const list = [], c0 = Math.round(S.x / L.sx), r0 = Math.round(-S.y / L.sy), hc = L.cols >> 1, hr = L.rows >> 1;
  for (let i = -hc; i <= hc; i++) for (let j = -hr; j <= hr; j++) list.push(at(c0 + i, r0 + j));
  return list;
}
/* "Click to view" next to the arrow, once it has rested on a picture */
const hint = el('div', { id: 'hint', 'aria-hidden': 'true', textContent: 'Click to view' }); document.body.append(hint);
let waiting = 0;
const place = () => { const left = mouse.x > innerWidth - 190; hint.style.transform = `translate3d(${mouse.x + (left ? -22 : 34)}px,${mouse.y + 26}px,0) translateX(${left ? -100 : 0}%)`; };
function rest(c) {
  clearTimeout(waiting); hint.classList.remove('is-on');
  if (c) waiting = setTimeout(() => { if (hot === c && S.live && S.open === 0) { place(); hint.classList.add('is-on'); } }, REST);
}
function setHot(f) {
  const c = f && f.c;
  if (c === hot) return;
  if (hot) gsap.to(hot, { reveal: 0, hover: 0, duration: reduce ? 0 : .85, ease: 'power3.inOut', overwrite: true });
  hot = c; canvas.classList.toggle('can-open', !!c); rest(c);
  gsap.to(S, { dim: c ? 1 : 0, duration: .5, ease: 'power2.out', overwrite: 'auto' });
  if (!c) return;
  if (c.reveal < .02) { c.px = f.u; c.py = f.v; }
  gsap.to(c, { reveal: 1, duration: reduce ? 0 : 1.25, ease: 'power2.inOut', overwrite: true });
  gsap.to(c, { hover: reduce ? 0 : 1, duration: .7, ease: 'power2.out' });
}

/* the name of the website under the pointer, or of the one in the middle */
const label = el('b'), kind = el('span'), tag = el('a', { id: 'wallNow', className: 'home-ink' }, label, kind);
tag.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2 8h11M8.5 3.5 13 8l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>');
document.getElementById('view').after(tag);
let central = null;
const nearest = () => around().reduce((a, c) => { const m = middle(c), d = Math.hypot(m.x - S.x, m.y - S.y); return d < a.d ? { c, d } : a; }, { d: 1e9 }).c;
function name() {
  central = hot || nearest();
  if (!central || central.project === shownName) return;
  const p = projects[shownName = central.project], go = `work/${p.slug}`;
  label.textContent = p.name; kind.textContent = p.category; tag.href = router.href(go); tag.dataset.go = go; tag.setAttribute('aria-label', `View project: ${p.name}`);
}

/* arriving: the pictures are dealt from one stack to their places, the near ones first */
const settle = (x) => 1 - Math.pow(1 - clamp(x), 4);
function send() {
  const o = S.open, hc = (L.cols >> 1) * 2 + 1, hr = (L.rows >> 1) * 2 + 1, slots = around().map((c) => {
    const p = projects[c.project], mine = c === chosen, m = middle(c), far = Math.hypot(m.x - S.x, m.y - S.y) / Math.hypot(L.W, L.H), k = settle(S.on * 1.7 - far * .9);
    let x = (m.x - S.x) * k, y = (m.y - S.y) * k, w = L.w * c.scale, h = L.h * c.scale, z = lerp(-420, c.z, k) + c.hover * 60, fade = clamp(k * 3), wash = lerp(0, .025, clamp(-c.z / 190)) + (c === hot ? 0 : S.dim * .34);
    if (c === hot) wash *= 1 - c.hover;
    if (o > 0) {
      if (mine) { const b = c.box; x = lerp(x, b.x + b.w / 2 - L.W / 2, o); y = lerp(y, L.H / 2 - b.y - b.h / 2, o); w = lerp(w, b.w, o); h = lerp(h, b.h, o); z = lerp(z, 0, o); wash *= 1 - o; } else { fade *= 1 - clamp(o * 2.2); z -= 260 * o; }
    }
    const two = c.reveal > 0 || c === hot;
    return [mod(c.col, hc) + mod(c.row, hr) * hc, ring.key(p, c.image), two ? ring.key(p, c.other) : -1, x, y, z, w, h, (1 - k) * c.spin * 1.6, c.px, c.py, c.hover, c.speed, c.reveal, fade, wash, mine ? o : 0, mine && o ? 9e3 : c.hover > .01 ? 8e3 : z + 1e3];
  });
  ring.send({ wall: { on: S.on, time: S.time, rx: S.rx * (1 - o), ry: S.ry * (1 - o), fx: S.fx * (1 - o), fy: S.fy * (1 - o), slots } });
}
function update(dt) {
  if (!S.live || !L.W) return;
  if (performance.now() > busy) return;
  const free = S.on === 1 && S.open === 0;
  if (free && !reduce && !hot && !pointer) { S.toX += 16 * dt; S.toY -= 8 * dt; }
  S.x = reduce ? S.toX : damp(S.x, S.toX, 5.5, dt); S.y = reduce ? S.toY : damp(S.y, S.toY, 5.5, dt); S.time += dt;
  const vx = (S.x - last[0]) / Math.max(dt, .001), vy = (S.y - last[1]) / Math.max(dt, .001); last = [S.x, S.y];
  const nx = mouse.on ? mouse.x / L.W - .5 : 0, ny = mouse.on ? mouse.y / L.H - .5 : 0;
  if (!reduce) { S.ry = damp(S.ry, nx * .16, 3, dt); S.rx = damp(S.rx, ny * .12, 3, dt); S.fx = damp(S.fx, clamp(vx / 2600, -1, 1), 6, dt); S.fy = damp(S.fy, clamp(vy / 2600, -1, 1), 6, dt); }
  if (free) {
    const f = mouse.on && !(pointer && pointer.moved) && Math.hypot(vx, vy) < 160 ? hit(under(mouse.x, mouse.y)) : null;
    setHot(f); if (f) { f.c.px = damp(f.c.px, f.u, 9, dt); f.c.py = damp(f.c.py, f.v, 9, dt); }
  }
  const quick = Math.hypot(mouse.x - mouse.px, mouse.y - mouse.py); mouse.px = mouse.x; mouse.py = mouse.y;
  for (const c of around()) c.speed = damp(c.speed, c === hot ? clamp(quick / 14) : 0, c === hot && quick > 1 ? 10 : 2.2, dt);
  if (free) name();
  send();
}

/* ---------- input ---------- */
const ready = () => S.live && S.on === 1 && S.open === 0;
addEventListener('wheel', (e) => {
  if (!ready() || e.target.closest('#pages')) return;
  e.preventDefault(); if (e.ctrlKey) return;
  const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1, side = e.shiftKey && !e.deltaX;
  S.toX += clamp((side ? e.deltaY : e.deltaX) * k, -260, 260); S.toY -= clamp(side ? 0 : e.deltaY * k, -260, 260); stir();
}, { passive: false });
home.addEventListener('pointerdown', (e) => {
  if (!ready() || e.button) return;
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: S.toX, y0: S.toY, vx: 0, vy: 0, lx: e.clientX, ly: e.clientY, t: e.timeStamp, moved: false }; stir();
});
addEventListener('pointermove', (e) => {
  if (!S.live) return;
  if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = e.target === canvas; if (hint.classList.contains('is-on')) place(); stir(); }
  const p = pointer; if (!p || e.pointerId !== p.id) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  if (!p.moved && Math.hypot(dx, dy) > 6) { p.moved = true; home.setPointerCapture(p.id); }
  if (!p.moved) return;
  const dt = Math.max(1, e.timeStamp - p.t); p.vx = lerp(p.vx, (e.clientX - p.lx) / dt, .5); p.vy = lerp(p.vy, (e.clientY - p.ly) / dt, .5); p.lx = e.clientX; p.ly = e.clientY; p.t = e.timeStamp;
  S.toX = p.x0 - dx; S.toY = p.y0 + dy; stir();
});
const up = (e) => {
  const p = pointer; if (!p || e.pointerId !== p.id) return; pointer = null;
  if (p.moved) { if (e.timeStamp - p.t < 90 && !reduce) { S.toX -= p.vx * 260; S.toY += p.vy * 260; } } else if (e.type === 'pointerup' && ready()) {
    const f = hit(under(e.clientX, e.clientY)); if (f) { central = f.c; window.Workfolio.go(`work/${projects[f.c.project].slug}`); }
  }
};
addEventListener('pointerup', up); addEventListener('pointercancel', up);
document.addEventListener('pointerleave', () => { mouse.on = false; });
addEventListener('keydown', (e) => {
  const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] }[e.key];
  if (!d || !ready()) return;
  e.preventDefault(); mouse.on = false; S.toX = (Math.round(S.toX / L.sx) + d[0]) * L.sx; S.toY = (Math.round(S.toY / L.sy) + d[1]) * L.sy; stir();
});
addEventListener('resize', () => { layout(); if (S.live) send(); });

/* ---------- to and from a project page ---------- */
/* the picture that will open, and which image of the project it shows now */
function pick(slug) {
  const c = central && projects[central.project].slug === slug ? central : null; chosen = c;
  return c ? (c.reveal > .5 ? c.other : c.image) : 0;
}
function fly(slug, node, opening, then, image = 0) {
  const r = node.getBoundingClientRect(), i = projects.findIndex((p) => p.slug === slug);
  gsap.killTweensOf(S, 'open'); mouse.on = false; pointer = null; stir();
  if (!opening && !(chosen && chosen.project === i)) {
    /* another project than the one that was opened: move along to it */
    let best = null, far = 1e9;
    for (let c = -N; c <= N; c++) for (let q = -N; q <= N; q++) { const k = at(Math.round(S.x / L.sx) + c, Math.round(-S.y / L.sy) + q), m = middle(k), d = Math.hypot(m.x - S.x, m.y - S.y); if (k.project === i && d < far) { far = d; best = k; } }
    chosen = best; const m = middle(best); S.x = S.toX = m.x; S.y = S.toY = m.y; last = [S.x, S.y];
  }
  if (!chosen || reduce) { reset(); then(); return; }
  if (hot && hot !== chosen) gsap.to(hot, { reveal: 0, hover: 0, duration: .4, overwrite: true });
  hot = null; rest(null); gsap.to(S, { dim: 0, duration: .4, overwrite: 'auto' }); canvas.classList.remove('can-open'); central = chosen;
  if (!opening) { gsap.killTweensOf(chosen); chosen.image = image; chosen.other = (image + 1) % projects[i].images.length; chosen.reveal = chosen.hover = 0; } else gsap.to(chosen, { reveal: chosen.reveal > .5 ? 1 : 0, hover: 0, duration: .5, overwrite: true });
  chosen.box = { x: r.left, y: r.top, w: r.width, h: r.height };
  gsap.fromTo(S, { open: opening ? 0 : 1 }, { open: opening ? 1 : 0, duration: 1.1, ease: 'power3.inOut', onComplete: () => then() });
}
function reset() { S.open = 0; shownName = -1; if (chosen && chosen.reveal && chosen !== hot) gsap.to(chosen, { reveal: 0, duration: .4 }); stir(); }

/* deal the pictures out over the wall, or gather them again */
function build(on, now) {
  S.live = true; if (hot) { gsap.killTweensOf(hot); hot.reveal = hot.hover = 0; } hot = null; rest(null); S.dim = 0; canvas.classList.remove('can-open'); name(); stir();
  gsap.killTweensOf(S, 'on');
  return new Promise((done) => {
    const end = () => { S.on = on ? 1 : 0; send(); if (!on) S.live = false; done(); };
    if (now || reduce) end(); else gsap.to(S, { on: on ? 1 : 0, duration: on ? 1.6 : .8, ease: on ? 'none' : 'power1.in', onComplete: end });
  });
}
layout();
window.Workfolio.wall = { S, update, fly, reset, pick, build, wake: stir, hit, under, hot: () => hot };
})();
