/*
  Light and dark. The choice is remembered. The two colors are --bg and --fg in
  css/style.css; PAPER is the same background for the 3D pictures.
*/
(() => {
'use strict';
const { reduce } = window.Workfolio;
const PAPER = { light: [1, 1, 1], dark: [18 / 255, 19 / 255, 21 / 255] };
const root = document.documentElement, button = document.getElementById('theme'), listeners = [];
const paper = { r: 1, g: 1, b: 1, dark: 0 };
const isDark = () => root.dataset.theme === 'dark';
const goal = () => { const [r, g, b] = PAPER[isDark() ? 'dark' : 'light']; return { r, g, b, dark: isDark() ? 1 : 0 }; };
const tell = () => listeners.forEach((fn) => fn(paper));
function label() {
  button.setAttribute('aria-label', isDark() ? 'Switch to the light theme' : 'Switch to the dark theme');
  document.querySelector('meta[name=theme-color]').content = isDark() ? '#121315' : '#ffffff';
}
button.addEventListener('click', () => {
  root.classList.add('theming'); setTimeout(() => root.classList.remove('theming'), 700);
  root.dataset.theme = isDark() ? 'light' : 'dark';
  try { localStorage.setItem('theme', root.dataset.theme); } catch { /* private mode */ }
  label();
  gsap.to(paper, { ...goal(), duration: reduce ? 0 : .5, ease: 'power1.inOut', overwrite: true, onUpdate: tell, onComplete: tell });
});
Object.assign(paper, goal()); label();
window.Workfolio.theme = { paper, onChange(fn) { listeners.push(fn); fn(paper); } };
})();
