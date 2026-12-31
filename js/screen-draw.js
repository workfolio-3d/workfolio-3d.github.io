/*
  Draws the curved screen, its reflection in the wet floor and its glow with
  Three.js. It runs in a worker where possible, like js/draw.js.
*/
(() => {
'use strict';
const inWorker = typeof document === 'undefined';
if (inWorker) importScripts('vendor/three.min.js');

const vertexShader = `
  uniform vec2 size, turn; uniform vec3 at; uniform float on, floor_, time, mirror, grow; varying vec2 vUv;
  void main() {
    vUv = (uv - .5) * grow + .5;
    vec2 q = (vUv - .5), p = q * size;
    /* the display bulges towards the visitor, like old glass */
    float z = -(q.x * q.x * 1.5 + q.y * q.y * .5) * size.x * .2 * on;
    float a = turn.y * on, b = turn.x * on;
    vec3 v = vec3(p.x * cos(a) + z * sin(a), p.y, -p.x * sin(a) + z * cos(a));
    v = vec3(v.x, v.y * cos(b) - v.z * sin(b), v.y * sin(b) + v.z * cos(b));
    v += at; v.y += sin(time * .9) * 4. * on;
    if (mirror > .5) v.y = floor_ - (v.y - floor_) * .86;
    gl_Position = projectionMatrix * viewMatrix * vec4(v, 1.);
  }`;
const shared = `
  uniform sampler2D one, two; uniform vec2 size; uniform vec3 paper; uniform float r1, r2, mixing, dir, on, time, dark, stir; varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec2 fit(vec2 u, float r) { float c = size.x / size.y; vec2 s = c > r ? vec2(1., r / c) : vec2(c / r, 1.); return (u - .5) * s * mix(.985, 1., on) + .5; }
  /* the picture; while it changes, small blocks carry the new one in */
  vec3 pic(vec2 u, float blur) {
    vec3 a = texture2D(one, fit(u, r1), blur).rgb;
    if (mixing <= 0.) return a;
    vec2 g = vec2(30., 22.), c = floor(u * g); float h = hash(c), line = dir > 0. ? c.y / g.y : 1. - c.y / g.y;
    float k = clamp((mixing * 1.55 - mix(line, h, .3)) / .55, 0., 1.); k = k * k * (3. - 2. * k);
    a = texture2D(one, fit(u - vec2((h - .5) * .05, dir * .1) * k, r1), blur).rgb;
    vec3 b = texture2D(two, fit(u + vec2((h - .5) * .05, dir * .1) * (1. - k), r2), blur).rgb;
    return mix(a, b, smoothstep(.35, .65, k)) * (1. + sin(k * 3.14159) * .25);
  }
  float inside(vec2 u, float soft) { vec2 d = min(u, 1. - u) * size; return smoothstep(-soft, soft, min(d.x, d.y)); }
`;
const screenShader = shared + `
  uniform vec2 turn;
  void main() {
    vec2 q = vUv - .5; float r = dot(q, q) * 2., burst = sin(mixing * 3.14159);
    /* red and blue part from each other towards the edges */
    vec2 e = q * (.0014 + .0056 * r) * on + vec2(.006, .002) * burst;
    vec2 edge = e * mix(.3, .8, dark); vec3 m = vec3(inside(vUv + edge, .7), inside(vUv, .7), inside(vUv - edge, .7));
    vec3 col = vec3(pic(vUv + e, 0.).r, pic(vUv, 0.).g, pic(vUv - e, 0.).b);
    /* the fine grid of the display, stronger at the edges */
    vec2 f = gl_FragCoord.xy; float grid = on * (.05 + .3 * smoothstep(.12, .9, r));
    vec3 led = .5 + .5 * cos(6.28318 * (f.x / 3. + vec3(0., .333, .667)));
    col *= mix(vec3(1.), led * 1.25 + .35, grid * .7) * (1. - grid * .45 * (.5 + .5 * cos(6.28318 * f.y / 3.)));
    /* light falls off to one side, and a soft sheen follows the pointer */
    col *= 1. - on * mix(.16, .34, dark) * smoothstep(.45, 1.25, vUv.x * .8 + (1. - vUv.y) * .5);
    vec2 s = q - vec2(-turn.y, turn.x) * 3.5; col += on * mix(.02, .035, dark) * exp(-dot(s, s) * 9.);
    col += (hash(f + fract(time) * 91.) - .5) * .018 * on;
    float a = max(m.r, max(m.g, m.b));
    gl_FragColor = vec4(mix(paper, col, m), a);
    #include <colorspace_fragment>
  }`;
const floorShader = shared + `
  uniform float reach;
  void main() {
    float d = clamp(vUv.y, 0., 1.), deep = .35 + d * 2.6, push = 1. + stir * 2.2;
    /* slow waves; they grow with the distance and when the image changes */
    float w1 = sin(vUv.y * 46. - time * 1.5 + sin(vUv.x * 9. + time * .6) * 1.7), w2 = sin(vUv.y * 91. + time * 2.1 + vUv.x * 14.), w3 = sin(vUv.x * 21. - time * .8 + vUv.y * 30.);
    vec2 u = vUv + vec2(w1 * .0052 + w2 * .0024, w3 * .006 + w1 * .004) * deep * push;
    vec2 e = vec2(.0035, .002) * deep; float blur = 1. + d * 5.5;
    vec3 col = vec3(pic(u + e, blur).r, pic(u, blur).g, pic(u - e, blur).b);
    float glint = pow(max(0., w1 * .5 + w2 * .3 + .2), 3.) * .1;
    float a = inside(u, 3. + d * 26.) * pow(1. - smoothstep(0., reach, d), 1.35) * mix(.36, .6, dark) * on;
    col += glint * dark;
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }`;
const glowShader = shared + `
  void main() {
    vec2 q = vUv - .5; float a = exp(-dot(q, q) * 7.) * smoothstep(1.05, .55, length(q) / .72) * mix(.10, .2, dark) * on;
    gl_FragColor = vec4(pic(clamp(q * .55 + .5, 0., 1.), 7.), a);
    #include <colorspace_fragment>
  }`;

function start({ canvas, ratio }, say) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { say('fail'); return () => {}; }
  renderer.setPixelRatio(ratio);
  const FAR = 1500, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 10, 6000), v = (x) => ({ value: x }), blank = new THREE.Texture();
  camera.position.z = FAR;
  const u = { size: v(new THREE.Vector2(1, 1)), at: v(new THREE.Vector3()), turn: v(new THREE.Vector2()), floor_: v(0), reach: v(.6), paper: v(new THREE.Color(1, 1, 1)), one: v(blank), two: v(blank), r1: v(1), r2: v(1), mixing: v(0), dir: v(1), on: v(0), time: v(0), dark: v(0), stir: v(0) };
  const plane = new THREE.PlaneGeometry(1, 1, 48, 32);
  [[glowShader, 1.9, 0], [floorShader, 1.04, 1], [screenShader, 1.03, 0]].forEach(([fragmentShader, grow, mirror], i) => {
    const mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({ uniforms: { ...u, grow: v(grow), mirror: v(mirror) }, vertexShader, fragmentShader, transparent: true, depthTest: false, side: THREE.DoubleSide }));
    mesh.frustumCulled = false; mesh.renderOrder = i; scene.add(mesh);
  });
  /* the last pictures are kept, older ones make room */
  const textures = new Map(); let latest = null, due = false, shown = null;
  function texture(url) {
    let t = textures.get(url);
    if (t) { textures.delete(url); textures.set(url, t); return t; }
    t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; t.userData = { ratio: 1, ok: false };
    textures.set(url, t);
    if (textures.size > 14) { const [k, old] = textures.entries().next().value; textures.delete(k); old.dispose(); }
    t.ready = fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => createImageBitmap(b, { imageOrientation: 'flipY' })).then((b) => { t.image = b; t.userData = { ratio: b.width / b.height, ok: true }; t.needsUpdate = true; queue(); return true; }).catch(() => { if (textures.get(url) === t) textures.delete(url); return false; });
    return t;
  }
  const queue = () => { if (!due) { due = true; requestAnimationFrame(paint); } };
  function paint() {
    due = false; if (!latest) return;
    const m = latest; let a = texture(m.from), b = texture(m.to);
    /* a picture that is still loading never leaves the screen empty */
    if (!a.userData.ok) a = shown || a; if (!b.userData.ok) b = a; shown = m.mix > .5 ? b : a;
    u.one.value = a; u.two.value = b; u.r1.value = a.userData.ratio; u.r2.value = b.userData.ratio;
    u.mixing.value = m.mix; u.dir.value = m.dir; u.on.value = m.on; u.time.value = m.time; u.stir.value = m.stir; u.turn.value.set(m.rx, m.ry);
    renderer.render(scene, camera);
  }
  /* the browser can take the graphics memory back; the page shows its normal image meanwhile */
  canvas.addEventListener('webglcontextlost', () => say('lost'));
  canvas.addEventListener('webglcontextrestored', () => { queue(); say('back'); });
  say('ready');
  return (m) => {
    if (m.paper) { u.paper.value.setRGB(...m.paper, THREE.SRGBColorSpace); renderer.setClearColor(u.paper.value); u.dark.value = m.dark; queue(); }
    if (m.size) {
      const [w, h] = m.size, [x, y, sw, sh] = m.screen; camera.aspect = w / h; camera.fov = 2 * Math.atan(h / 2 / FAR) * 180 / Math.PI; camera.updateProjectionMatrix(); renderer.setSize(w, h, false);
      u.at.value.set(x, y, 0); u.size.value.set(sw, sh); u.floor_.value = y - sh / 2 - sh * .045;
      /* the reflection is gone before the canvas ends */
      u.reach.value = Math.min(.75, (u.floor_.value + h / 2) / (sh * .86) - .06); queue();
    }
    if (m.load) { const all = m.load.map((k) => texture(k).ready); if (m.tell) Promise.all(all).then((r) => say({ told: m.tell, ok: r.every(Boolean) })); }
    if (m.from) { latest = m; queue(); }
  };
}
if (inWorker) {
  let send = null;
  onmessage = ({ data }) => { if (data.canvas) send = start(data, (t) => postMessage(t)); else send(data); };
} else window.Workfolio.startScreen = start;
})();
