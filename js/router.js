/*
  Real addresses on a server (/work/<slug>/). When the page is opened as a
  file the browser blocks those, so it falls back to #/work/<slug>.
*/
(() => {
'use strict';
const root = new URL(document.documentElement.dataset.root, location.href.split('#')[0]).href;
const file = location.protocol === 'file:';
const clean = (s) => s.replace(/[?#].*$/, '').replace(/index\.html$/, '').replace(/^\/+|\/+$/g, '');

const router = {
  href: (path) => (file ? `#/${path}` : root + (path ? `${path}/` : '')),
  file: (path) => root + path,
  media: (path) => `${root}media/${path}`,
  current() {
    if (!file) return clean(location.href.slice(root.length));
    if (location.hash) return clean(location.hash.slice(1));
    /* opened work/<slug>/index.html by double-click */
    return clean(location.href.slice(root.length));
  },
  push(path) { if (router.current() !== path) history.pushState(null, '', router.href(path)); },
  onChange: (fn) => addEventListener('popstate', () => fn(router.current())),
};
/* keep the tab icon working when the address changes */
const icon = document.querySelector('link[rel=icon]');
icon.href = icon.href;
window.Workfolio.router = router;
})();
