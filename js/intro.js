/*
  Opening: the pictures are dealt onto a stack, then the stack pulls open into
  the ribbon. After the first visit it only opens.
*/
(() => {
'use strict';
const { reduce } = window.Workfolio;
window.Workfolio.playIntro = ({ skip }) => {
  const { S, cards, wake } = window.Workfolio.ring;
  if (skip || reduce) { S.spread = 1; wake(); return; }
  const seen = (() => { try { return sessionStorage.getItem('seen'); } catch { return null; } })();
  try { sessionStorage.setItem('seen', '1'); } catch { /* private mode */ }
  const tl = gsap.timeline(), open = seen ? .1 : 1.1;
  if (!seen) {
    cards.forEach((c) => { c.deal = 0; });
    [...cards].sort((a, b) => Math.abs(b.t) - Math.abs(a.t)).forEach((c, i) => tl.to(c, { deal: 1, duration: .45, ease: 'back.out(1.4)' }, i * .12));
  }
  tl.to(S, { spread: 1, duration: 1.15, ease: 'expo.inOut' }, open);
  tl.eventCallback('onUpdate', () => wake());
};
})();
