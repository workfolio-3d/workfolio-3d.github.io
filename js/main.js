(() => {
'use strict';
const { projects, site, router, el, makePage, playIntro, reduce, load } = window.Workfolio;
const $ = (id) => document.getElementById(id);
const body = document.body, pages = $('pages');

/* Text from projects.js. The first screen is also written in the HTML, so it shows at once */
const put = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
put('siteName', site.name);
put('copy', `© ${new Date().getFullYear()}`);
if ($('intro').innerText.replace(/\s+/g, ' ').trim() !== site.intro.join(' ')) $('intro').replaceChildren(...site.intro.map((t) => el('span', { className: 'line', textContent: t })));
put('active', projects[0].name); put('activeSub', projects[0].year || '');
document.querySelectorAll('[data-go]').forEach((a) => { a.href = router.href(a.dataset.go); });

/* The slider and its 3D files load after the first screen is on view */
let ring = null, loading = null;
const loadRing = () => (loading = loading || (async () => {
  if (location.protocol === 'file:') await load('js/images.js');
  await load('js/ring.js'); ring = window.Workfolio.ring; scene = ring;
})());

/* The home page is a slider or a wall. scene is the one on view */
let scene = null, wall = null;
const views = { slider: $('viewSlider'), wall: $('viewWall') };
let view = 'slider';
try { if (sessionStorage.getItem('view') === 'wall') view = 'wall'; } catch { /* private mode */ }
const mark = () => { body.classList.toggle('wall-view', view === 'wall'); for (const [k, b] of Object.entries(views)) b.setAttribute('aria-pressed', String(k === view)); };
async function setView(next, now) {
  if (next === view && !now) return;
  view = next; mark();
  try { sessionStorage.setItem('view', view); } catch { /* private mode */ }
  if (!ring) return;
  if (view === 'wall') {
    await load('js/wall.js'); wall = window.Workfolio.wall;
    if (view !== 'wall') return;
    scene = wall; ring.away(true, now); wall.build(true, now || !!path); if (path) wall.S.live = false;
  } else { scene = ring; ring.S.live = !path; ring.away(false, now); if (wall) wall.build(false, now); }
}
for (const [k, b] of Object.entries(views)) b.addEventListener('click', () => setView(k));
mark();

/* A project page grows out of its picture. Other pages slide up over the ribbon. */
let page = null, path = null;
const slug = (p) => (p && p.startsWith('work/') ? p.slice(5) : null);
const settled = (node) => { node.classList.remove('arriving'); gsap.set(node, { clearProps: 'clipPath' }); };
const wipe = (node, up, then) => {
  if (reduce) { then(); return; }
  const shut = 'inset(100% 0% 0% 0%)', wide = 'inset(0% 0% 0% 0%)';
  gsap.fromTo(node, { clipPath: up ? shut : wide }, { clipPath: up ? wide : shut, duration: .9, ease: 'power3.inOut', onComplete: then });
};
function show(next, animate = true) {
  if (next === path) return;
  const made = next ? makePage(next, !page && scene && slug(next) ? scene.pick(slug(next)) : null) : null;
  if (next && !made) next = '';
  const old = page, from = path;
  path = next; page = made;
  gsap.killTweensOf(pages.children); if (scene) gsap.killTweensOf(scene.S, 'open');
  [...pages.children].forEach((n) => { if (!old || n !== old.node) n.remove(); });
  if (old) { settled(old.node); if (old.gone && made) old.gone(); }
  if (made) {
    pages.append(made.node);
    if (made.open) made.open();
    const finish = () => { if (old) old.node.remove(); if (ring) { ring.S.live = false; ring.reset(); } if (wall) { wall.S.live = false; wall.reset(); } settled(made.node); if (made.settled) made.settled(); };
    if (!animate) finish();
    else if (slug(next) && !old && ring && ring.S.spread === 1) {
      scene.S.live = true; made.node.classList.add('arriving');
      const words = made.node.querySelectorAll('aside > *');
      if (!reduce) gsap.fromTo(words, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .7, ease: 'power3.out', stagger: .06, delay: .55 });
      scene.fly(slug(next), made.frame, true, finish);
    } else wipe(made.node, true, finish);
  } else if (old) {
    if (scene) { scene.S.live = true; scene.reset(); if (wall && view === 'wall' && wall.S.on < 1) wall.build(true, true); } else openRing();
    const remove = () => { old.node.remove(); if (old.gone) old.gone(); };
    if (slug(from) && ring && ring.S.spread === 1) {
      if (old.frame.getBoundingClientRect().bottom < 60) old.node.scrollTop = 0;
      old.node.classList.add('arriving', 'leaving'); old.leave(); if (!reduce) gsap.to(old.node.querySelectorAll('aside, .next, .thumbs, .stage, canvas'), { opacity: 0, duration: .3 });
      scene.fly(slug(from), old.frame, false, remove, old.index());
    } else wipe(old.node, false, remove);
  }
  body.classList.toggle('has-page', !!made);
  document.title = made ? `${made.title} | ${site.name}` : `${site.name} | ${site.role}`;
}
const go = (next) => { show(next); router.push(path); };
window.Workfolio.go = go;
router.onChange(show);

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-go]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  go(a.dataset.go);
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && path) go(''); });

/* Start */
const first = router.current();
show(first, false);
async function openRing() {
  try { await loadRing(); } catch { document.documentElement.classList.remove('wait'); return; }
  /* wait for the pictures, but never longer than 1.5 seconds */
  await Promise.race([ring.ready(), new Promise((r) => setTimeout(r, 1500))]);
  ring.S.live = !path;
  if (!ring.canDraw()) { view = 'slider'; mark(); }
  if (view === 'wall') { playIntro({ skip: true }); setView('wall', true); return; }
  playIntro({ skip: !!path });
}
const quiet = window.requestIdleCallback || ((f) => setTimeout(f, 200));
if (path) {
  /* on a project page the ribbon is fetched when the visitor starts to use the page */
  const once = () => { ['pointermove', 'pointerdown', 'keydown', 'wheel'].forEach((n) => removeEventListener(n, once)); quiet(openRing); };
  ['pointermove', 'pointerdown', 'keydown', 'wheel'].forEach((n) => addEventListener(n, once, { passive: true }));
} else requestAnimationFrame(() => setTimeout(openRing, 0));
gsap.ticker.add((t, ms) => {
  const dt = Math.min(ms, 50) / 1000;
  if (ring) ring.update(dt);
  if (wall) wall.update(dt);
  if (page && page.update) page.update(dt);
});
})();
