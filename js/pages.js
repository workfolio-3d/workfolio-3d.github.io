/* Project, Work, About, Services and Contact. All text comes from projects.js */
(() => {
'use strict';
const { projects, site, router, el, clamp, mod, damp, reduce, screen } = window.Workfolio;
const lines = (list) => list.map((t) => el('span', { textContent: t }));
const pic = (path, alt = '', lazy) => el('img', { src: router.media(path), alt, draggable: false, loading: lazy ? 'lazy' : 'eager' });
const link = (path, props, ...kids) => { const a = el('a', { href: router.href(path), ...props }, ...kids); a.dataset.go = path; return a; };
const end = () => el('p', { className: 'end' }, el('span', { textContent: `© ${new Date().getFullYear()} ${site.name}` }), el('span', { textContent: site.footer }));

function project(slug, start) {
  const i = projects.findIndex((p) => p.slug === slug);
  if (i < 0) return null;
  const p = projects[i], n = projects[(i + 1) % projects.length];
  const next = () => link(`work/${n.slug}`, { className: 'next' }, el('span', { className: 'label', textContent: 'Next project' }), el('span', { textContent: n.name }), el('div', {}, pic(`${n.slug}/${n.cover}`)));
  const facts = [['Category', p.category], ['Role', p.role], ['Year', p.year]].filter((f) => f[1]);
  const visit = p.url
    ? el('a', { className: 'visit', href: p.url, target: '_blank', rel: 'noopener', 'aria-label': `Visit ${p.name} (opens in a new tab)`, textContent: 'Visit website' })
    : el('span', { className: 'visit', textContent: 'Live link to be added' });
  /* one image at a time: a screen, and the thumbnails to choose from */
  const list = p.shots || p.images, came = start == null ? 0 : clamp(start, 0, p.images.length - 1);
  /* with its own shots, a page opens on the picture that grew into it, and then shows the first shot */
  let landing = p.shots && start != null ? `${p.slug}/${p.images[came]}` : null;
  const path = (k) => landing || `${p.slug}/${list[k]}`;
  let now = p.shots ? 0 : came, locked = 0, before = 0, seen = 0, sum = 0, touch = null, arrive;
  const alt = (k) => `${p.name}, image ${k + 1} of ${list.length}`, main = pic(path(now), alt(now));
  const frame = el('div', { className: 'screen' }, main);
  const thumbs = el('div', { className: `thumbs${list.length > 6 ? ' many' : ''}`, role: 'group', 'aria-label': 'Images' }, ...list.map((f, k) => {
    const b = el('button', { 'aria-label': `Show image ${k + 1}`, 'aria-current': k === now ? 'true' : null }, pic(`${p.slug}/${f}`)); b.addEventListener('click', () => set(k)); return b;
  }));
  thumbs.style.setProperty('--count', list.length);
  const stage = el('div', { className: 'stage' }, frame), aside = el('aside', {},
    el('p', { className: 'label', textContent: 'Project' }), el('h1', { textContent: p.name }),
    el('dl', {}, ...facts.flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })])),
    el('div', { className: 'info' }, el('p', { className: 'label', textContent: 'Project info' }), el('p', { textContent: p.info })),
    visit, next());
  const node = el('article', { className: 'page project' }, aside, stage, thumbs, next());
  function set(k, way) {
    k = mod(k, list.length); if (k === now && !landing) return;
    const d = way || Math.sign(k - now) || 1; now = k; landing = null;
    [...thumbs.children].forEach((b, i) => (i === k ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    main.src = router.media(path(k)); main.alt = alt(k);
    screen.change(path(k), d);
  }
  const stacked = matchMedia('(max-width: 809px)');
  /* one push of the wheel is one image, like on the home page */
  node.addEventListener('wheel', (e) => {
    if (stacked.matches || e.ctrlKey || (aside.contains(e.target) && aside.scrollHeight > aside.clientHeight + 2)) return;
    e.preventDefault(); const dy = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX, t = e.timeStamp, size = Math.abs(dy);
    if (locked ? t - locked > 500 && (t - seen > 150 || (t - locked > 750 && size >= 40 && size >= before)) : t - seen > 150) { sum = 0; locked = 0; }
    seen = t; before = size; if (locked) return; sum += dy;
    if (Math.abs(sum) >= (e.deltaMode ? 1 : 20)) { set(now + Math.sign(sum), Math.sign(sum)); locked = t; sum = 0; }
  }, { passive: false });
  frame.addEventListener('pointerdown', (e) => { if (!e.button) touch = { x: e.clientX, y: e.clientY }; });
  frame.addEventListener('pointerup', (e) => {
    if (!touch) return; const dx = e.clientX - touch.x, dy = e.clientY - touch.y; touch = null;
    if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy)) set(now - Math.sign(dx), -Math.sign(dx)); else if (Math.hypot(dx, dy) < 8) set(now + 1, 1);
  });
  frame.addEventListener('pointercancel', () => { touch = null; });
  const key = (e) => { const d = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key]; if (d && !e.repeat && !(stacked.matches && /Up|Down/.test(e.key))) { e.preventDefault(); set(now + d, d); } };
  addEventListener('keydown', key);
  const view = { node, screen: frame, paths: list.map((f) => `${p.slug}/${f}`), path, index: () => now, landing: () => landing, begin: () => { if (landing) set(now); }, settled: new Promise((r) => { arrive = r; }),
    home: () => (stacked.matches ? stage : node) };
  return { title: p.name, node, frame, index: () => (p.shots ? came : now), settled: () => arrive(), open: () => screen.open(view), leave: () => screen.close(view), gone: () => { removeEventListener('keydown', key); screen.drop(view); }, update: screen.update };
}

function work() {
  const ratios = [1, 1.5, 1.17, .83, 1.38, 1.11, 1.62];
  const reel = el('div', { className: 'reel' });
  const copies = Math.max(2, Math.ceil(24 / projects.length));
  for (let c = 0; c < copies; c++) projects.forEach((p, i) => {
    const box = el('div', {}, pic(`${p.slug}/${p.cover}`)); box.style.aspectRatio = 1 / ratios[i % ratios.length];
    reel.append(link(`work/${p.slug}`, { draggable: false, tabIndex: c ? -1 : 0, 'aria-hidden': c ? 'true' : null }, el('p', { textContent: p.name }), box));
  });
  const node = el('section', { className: 'page work' }, el('h1', { className: 'big' }, ...lines(site.work.title)), reel, end());
  let x = 0, to = 0, drag = null, moved = false;
  node.addEventListener('wheel', (e) => { e.preventDefault(); to += clamp(Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX, -240, 240) * 1.6; }, { passive: false });
  node.addEventListener('pointerdown', (e) => { moved = false; drag = { x: e.clientX, to }; });
  node.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!moved && Math.abs(e.clientX - drag.x) > 6) { moved = true; node.setPointerCapture(e.pointerId); }
    if (moved) to = drag.to - (e.clientX - drag.x) * 1.4;
  });
  const up = () => { drag = null; };
  node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
  node.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  reel.addEventListener('focusin', (e) => {
    const a = e.target.closest('a');
    if (a && a.matches(':focus-visible')) { node.scrollLeft = 0; to = x = a.offsetLeft - 32; }
  });
  return { title: 'Work', node, update(dt) {
    const width = reel.scrollWidth / copies;
    if (!drag && !reduce && !node.contains(document.activeElement)) to += 30 * dt;
    x = damp(x, to, 5, dt);
    reel.style.transform = `translate3d(${-mod(x, width)}px,0,0)`;
  } };
}

const about = () => ({ title: 'About', node: el('section', { className: 'page about' },
  el('div', { className: 'pic' }, pic(site.about.image)), el('h1', { className: 'say' }, ...lines(site.about.text)),
  el('div', { className: 'rows' }, ...site.about.rows.flatMap(([k, list]) => [el('p', { className: 'label', textContent: k }), el('ul', {}, ...list.map((t) => el('li', { textContent: t })))])), end()) });
const services = () => ({ title: 'Services', node: el('section', { className: 'page services' },
  el('h1', { className: 'big' }, ...lines(site.services.title)),
  el('div', { className: 'four' }, ...site.services.items.map(([t, src]) => el('div', {}, pic(src), el('p', { textContent: t })))), end()) });
const contact = () => ({ title: 'Contact', node: el('section', { className: 'page contact' },
  el('div', { className: 'pic' }, pic(site.contact.image)), el('h1', { className: 'say' }, ...lines(site.contact.text)),
  el('a', { className: 'mail', href: `mailto:${site.email}`, textContent: site.email }), end()) });

window.Workfolio.makePage = (path, start) => {
  if (path.startsWith('work/')) return project(path.slice(5), start);
  return ({ work, about, services, contact }[path] || (() => null))();
};
})();
