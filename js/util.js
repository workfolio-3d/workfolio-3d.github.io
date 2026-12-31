(() => {
'use strict';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mod = (v, n) => ((v % n) + n) % n;
/* Moves a towards b by the same amount per second at any frame rate */
const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, props = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k in node && k !== 'role') node[k] = v; else node.setAttribute(k, v);
  }
  node.append(...kids.filter((k) => k != null));
  return node;
};
/* loads a script once, however many parts ask for it */
const scripts = new Map();
const load = (src) => {
  if (!scripts.has(src)) scripts.set(src, new Promise((done, fail) => document.head.append(el('script', { src: window.Workfolio.router.file(src), onload: done, onerror: fail }))));
  return scripts.get(src);
};
/* some browsers have the canvas for workers but no 3D in it */
const canDraw = () => { try { const g = new OffscreenCanvas(1, 1).getContext('webgl2'); if (!g) return false; const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return true; } catch { return false; } };
Object.assign(window.Workfolio, { load, canDraw, clamp, lerp, mod, damp, reduce, el });
})();
