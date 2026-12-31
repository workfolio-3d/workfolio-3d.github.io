/* Calm background music, made in the browser. No audio files.
   Warm major chords with a few soft, slow notes on top. VOLUME is the only thing you may want to change. */
(() => {
'use strict';
const VOLUME = .5, BAR = 9;
/* Notes are MIDI numbers: Cmaj9, Fmaj9, Am7, Gsus. All bright and settled, nothing tense */
const CHORDS = [[48, 55, 64, 67, 74], [53, 60, 64, 69, 72], [45, 55, 60, 64, 72], [43, 55, 62, 67, 72]];
const TUNE = [[79, 76, 72, 74], [76, 72, 69, 72], [76, 72, 79, 76], [74, 71, 74, 79]];
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const button = document.getElementById('sound');
let ctx = null, out = null, dry = null, room = null, on = false, bar = 0, next = 0, timer = 0, last = 0;

/* A soft room, so that notes melt into each other */
function hall(c) {
  const length = c.sampleRate * 4 | 0, buffer = c.createBuffer(2, length, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch); let low = 0;
    for (let i = 0; i < length; i++) { low += ((Math.random() * 2 - 1) - low) * .22; data[i] = low * (1 - i / length) ** 3 * Math.min(1, i / 900); }
  }
  const node = c.createConvolver(); node.buffer = buffer; return node;
}
function build(c) {
  ctx = c;
  out = c.createGain(); out.gain.value = 0;
  const soft = c.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 2600; soft.Q.value = .3;
  const level = c.createDynamicsCompressor(); level.threshold.value = -16; level.ratio.value = 3;
  dry = c.createGain(); room = c.createGain(); room.gain.value = .8;
  dry.connect(soft); room.connect(hall(c)).connect(soft); soft.connect(level).connect(out).connect(c.destination);
}
function voice(note, at, { rise, hold, fall, loud, pan = 0, type = 'sine', bend = 0, wet = .5 }) {
  const osc = ctx.createOscillator(), gain = ctx.createGain(), side = ctx.createStereoPanner(), send = ctx.createGain();
  osc.type = type; osc.frequency.value = hz(note); osc.detune.value = bend; side.pan.value = pan; send.gain.value = wet;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(loud, at + rise);
  gain.gain.setValueAtTime(loud, at + rise + hold);
  gain.gain.setTargetAtTime(0, at + rise + hold, fall / 4);
  osc.connect(gain).connect(side); side.connect(dry); side.connect(send).connect(room);
  osc.start(at); osc.stop(at + rise + hold + fall * 1.6);
}
function playBar(at, n) {
  CHORDS[n % 4].forEach((note, i) => {
    const pad = { rise: 3.2, hold: BAR - 4, fall: 4.5, wet: .6 };
    voice(note, at, { ...pad, loud: i ? .05 : .085, pan: (i - 2) * .22, bend: -4 });
    if (i) voice(note, at, { ...pad, loud: .022, pan: (2 - i) * .22, bend: 5, type: 'triangle' });
  });
  /* four gentle notes, a little different every second time round */
  const tune = TUNE[n % 4], late = n % 8 > 3;
  tune.forEach((note, i) => {
    if (late && i === 1) return;
    const t = at + 1.2 + i * 1.9 + (late ? .3 : 0), pan = i % 2 ? .28 : -.28;
    voice(note, t, { rise: .03, hold: .02, fall: 2.6, loud: .055, pan, wet: .9 });
    voice(note + 12, t, { rise: .03, hold: 0, fall: 1.2, loud: .009, pan, wet: .9 });
  });
}
/* Always keep the next few seconds planned, so that music never gaps */
function plan() {
  while (next < ctx.currentTime + 6) { playBar(next, bar++); next += BAR; }
}
function fade(to, time) {
  const g = out.gain, t = ctx.currentTime;
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + time);
}
let sleep = 0;
function run(play) {
  clearTimeout(sleep); clearInterval(timer);
  if (play) {
    if (!ctx) { build(new (window.AudioContext || window.webkitAudioContext)()); next = ctx.currentTime + .15; }
    ctx.resume(); plan(); timer = setInterval(plan, 1000); fade(VOLUME, 3);
  } else if (ctx) { fade(0, 1); sleep = setTimeout(() => ctx.suspend(), 1100); }
}
const store = (v) => { try { if (v === undefined) return localStorage.getItem('workfolio-sound'); localStorage.setItem('workfolio-sound', v); } catch { return null; } };
function set(value) {
  on = value; run(on && !document.hidden);
  button.setAttribute('aria-pressed', on);
  button.lastElementChild.textContent = on ? 'Sound on' : 'Sound off';
}
/* A quiet, round note when the next project arrives. It belongs to the music's scale */
const STEPS = [72, 74, 76, 79, 81]; let step = 0;
function tick() {
  if (!on || !ctx || document.hidden || performance.now() - last < 200) return;
  last = performance.now();
  voice(STEPS[step++ % 5], ctx.currentTime + .01, { rise: .012, hold: 0, fall: .7, loud: .035, wet: .7 });
}
button.addEventListener('click', () => { set(!on); store(on ? 'on' : 'off'); });
/* Browsers allow sound only after a press, so it starts with the first one, unless the visitor turned it off before */
addEventListener('pointerup', (e) => { if (!on && !button.contains(e.target) && store() !== 'off') set(true); }, { once: true });
document.addEventListener('visibilitychange', () => { if (on) run(!document.hidden); });
window.Workfolio.tick = tick;
/* for tests: renders the music without playing it */
window.Workfolio.renderMusic = (c, bars) => { build(c); out.gain.value = VOLUME; for (let n = 0; n < bars; n++) playBar(n * BAR, n); };
})();
