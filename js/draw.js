/*
  Draws the ribbon with Three.js. It runs in a worker, away from the page, so
  scrolling and clicking stay quick while it draws. From a double-clicked file
  browsers do not allow workers, and then the same code runs in the page.
  js/ring.js decides where everything is and sends the numbers.
*/
(() => {
'use strict';
const inWorker = typeof document === 'undefined';
if (inWorker) importScripts('vendor/three.min.js');

const vertexShader = `
  uniform vec2 size, view; uniform vec3 at; uniform float flat_, twist, bend, roll, lift; uniform vec2 point; uniform float hover;
  varying vec2 vUv; varying float vShade;
  void main() {
    vUv = uv;
    vec2 p = position.xy * size; float c = cos(roll), s = sin(roll); p = mat2(c, s, -s, c) * p;
    float y = at.y + p.y, k = 1. - flat_, t = y / view.y;
    /* one twist for the whole ribbon, so neighbours always line up */
    float a = (.2 + t * .95 * twist + bend * .35) * k;
    float dip = sin((uv.x - .5) * 3.14159) ;
    vec3 q = vec3(at.x + p.x * cos(a) + sin(t * 2.2) * view.x * .035 * twist * k, y, at.z - p.x * sin(a) - t * t * view.y * .34 * twist * k);
    /* the sheet flexes with speed, and swells a little under the pointer */
    q.z += (cos(p.x / size.x * 3.14159) - .5) * bend * 120. * k;
    q.z += hover * exp(-dot((uv - point) * vec2(1.4, 1.), (uv - point) * vec2(1.4, 1.)) * 7.) * 26. * (1. - lift);
    vShade = 1. - clamp(abs(a) - .15, 0., 1.) * .22;
    gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.);
  }`;
const fragmentShader = `
  uniform vec3 paper; uniform sampler2D one, two; uniform vec2 size, point; uniform float r1, r2, reveal, hover, speed, time, fade, wash;
  varying vec2 vUv; varying float vShade;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
  /* fill the card with the picture, whatever its shape */
  vec2 fit(vec2 u, float r) { float c = size.x / size.y; vec2 s = c > r ? vec2(1., r / c) : vec2(c / r, 1.); return (u - .5) * s * .985 + .5; }
  void main() {
    float asp = size.x / size.y; vec2 q = (vUv - point) * vec2(asp, 1.); float d = length(q); vec2 n = q / max(d, 1e-4);
    /* rings that follow a moving pointer */
    float ring = sin(d * 34. - time * 9.) * exp(-d * 5.) * speed * hover;
    /* the liquid edge */
    float wob = (fbm(vUv * vec2(asp, 1.) * 3.2 + vec2(time * .22, -time * .17)) - .5) * .55 * smoothstep(0., .25, reveal) * smoothstep(1., .8, reveal);
    float far = length(max(point, 1. - point) * vec2(asp, 1.)) + .35, edge = d + wob - reveal * far;
    float inside = smoothstep(.006, -.006, edge) * step(.0005, reveal);
    float lens = exp(-edge * edge * 55.) * smoothstep(0., .06, reveal) * smoothstep(1., .86, reveal);
    vec2 push = -n * (lens * .13 + ring * .02); float split = lens * .022 + abs(ring) * .006;
    vec2 u = vUv + push / vec2(asp, 1.), e = n * split / vec2(asp, 1.);
    /* the new picture arrives slightly enlarged and settles */
    vec2 v = (u - .5) * (1. - .14 * (1. - reveal)) + .5, w = (u - point) * (1. - .05 * reveal) + point;
    vec3 a = vec3(texture2D(one, fit(w + e, r1)).r, texture2D(one, fit(w, r1)).g, texture2D(one, fit(w - e, r1)).b);
    vec3 b = vec3(texture2D(two, fit(v + e, r2)).r, texture2D(two, fit(v, r2)).g, texture2D(two, fit(v - e, r2)).b);
    vec3 col = mix(a, b, inside) * vShade;
    col += exp(-pow((edge + .012) * 46., 2.)) * lens * .2 + max(ring, 0.) * .1;
    col = mix(col, paper, wash);
    gl_FragColor = vec4(col, fade);
    #include <colorspace_fragment>
  }`;

/* The wall: pictures that float at different depths. The whole field bows while it moves,
   and the picture under the pointer leans towards it. The hover effect is the one of the ribbon. */
const floatVertex = `
  uniform vec2 size, point, view, flow; uniform vec3 at; uniform float roll, hover, open, time;
  varying vec2 vUv; varying float vShade;
  void main() {
    vUv = uv; vec2 q = uv - .5, p = q * size; float c = cos(roll), s = sin(roll), calm = 1. - open; p = mat2(c, s, -s, c) * p;
    vec3 v = vec3(at.xy + p, at.z);
    /* moving bends the field, like a sheet pulled through the air */
    vec2 n = v.xy / view.y; v.z -= dot(n, n) * length(flow) * 420. * calm; v.z += dot(q, flow) * 170. * calm;
    vec2 lean = point - .5; v.z -= dot(q, lean) * 150. * hover * calm;
    v.z += hover * exp(-dot((uv - point) * vec2(1.4, 1.), (uv - point) * vec2(1.4, 1.)) * 6.) * 22. * calm;
    vShade = 1. + dot(q, lean) * .22 * hover * calm;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(v, 1.);
  }`;

function start({ canvas, urls, count, ratio, own }, say) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { say('fail'); return () => {}; }
  const paper = { value: new THREE.Color(1, 1, 1) };
  renderer.setClearColor(paper.value); renderer.setPixelRatio(ratio);
  const FAR = 1500, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 10, 6000), v = (x) => ({ value: x });
  camera.position.z = FAR;
  const shared = { paper, view: v(new THREE.Vector2(1, 1)), time: v(0), bend: v(0), twist: v(0) };
  const plane = new THREE.PlaneGeometry(1, 1, 28, 20), blank = new THREE.Texture(), textures = new Map();
  const cards = Array.from({ length: count }, () => {
    const u = { ...shared, size: v(new THREE.Vector2(1, 1)), at: v(new THREE.Vector3()), flat_: v(0), roll: v(0), lift: v(0), point: v(new THREE.Vector2(.5, .5)), hover: v(0), speed: v(0), reveal: v(0), one: v(blank), two: v(blank), r1: v(1), r2: v(1), fade: v(1), wash: v(0) };
    const mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, transparent: true, depthTest: false }));
    mesh.frustumCulled = false; scene.add(mesh); return { u, mesh };
  });
  /* the pictures of the wall are made the first time they are needed */
  const wall = new THREE.Group(), sheets = [], flow = v(new THREE.Vector2()), wallTime = v(0); let latestWall = null; wall.visible = false; scene.add(wall);
  function sheet(i) {
    if (sheets[i]) return sheets[i];
    const u = { paper, view: shared.view, flow, time: wallTime, size: v(new THREE.Vector2(1, 1)), at: v(new THREE.Vector3()), roll: v(0), point: v(new THREE.Vector2(.5, .5)), hover: v(0), speed: v(0), reveal: v(0), open: v(0), one: v(blank), two: v(blank), r1: v(1), r2: v(1), fade: v(1), wash: v(0) };
    const mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({ uniforms: u, vertexShader: floatVertex, fragmentShader, transparent: true, depthTest: false })); mesh.frustumCulled = false; wall.add(mesh);
    return (sheets[i] = { u, mesh });
  }
  function paintWall({ on, time, rx, ry, fx, fy, slots }) {
    wall.visible = on > 0; if (!wall.visible) return;
    wall.rotation.set(rx, ry, 0); wallTime.value = time; flow.value.set(fx, fy);
    sheets.forEach((b) => { b.mesh.visible = false; });
    for (const [i, one, two, x, y, z, w, h, roll, px, py, hover, speed, reveal, fade, wash, open, order] of slots) {
      const { u, mesh } = sheet(i); u.one.value = texture(one); u.two.value = two >= 0 ? texture(two) : u.one.value;
      /* a picture that is still loading keeps its place empty */
      mesh.visible = fade > .01 && !!u.one.value.image; mesh.renderOrder = order;
      u.r1.value = u.one.value.userData.ratio; u.r2.value = u.two.value.userData.ratio; u.at.value.set(x, y, z); u.size.value.set(w, h); u.roll.value = roll; u.point.value.set(px, py);
      u.hover.value = hover; u.speed.value = speed; u.reveal.value = reveal; u.fade.value = fade; u.wash.value = wash; u.open.value = open;
    }
  }
  let latest = null, due = false;
  function texture(k) {
    if (textures.has(k)) return textures.get(k);
    const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false; t.userData = { ratio: 1 };
    textures.set(k, t);
    t.userData.ready = fetch(urls[k]).then((r) => r.blob()).then((b) => createImageBitmap(b, { imageOrientation: 'flipY', ...(k >= own ? { resizeWidth: 900, resizeQuality: 'high' } : {}) }))
      .then((b) => { t.image = b; t.userData.ratio = b.width / b.height; t.needsUpdate = true; queue(); }).catch(() => {});
    return t;
  }
  const queue = () => { if (!due) { due = true; requestAnimationFrame(paint); } };
  function paint() {
    due = false; if (!latest) return;
    if (latestWall) paintWall(latestWall);
    const { list } = latest; shared.time.value = latest.time; shared.bend.value = latest.bend; shared.twist.value = latest.twist;
    list.forEach((d, i) => {
      const { u, mesh } = cards[i]; mesh.visible = d[0] === 1; mesh.renderOrder = d[1];
      if (d[2] >= 0) u.one.value = texture(d[2]);
      u.two.value = d[3] >= 0 ? texture(d[3]) : u.one.value;
      u.r1.value = u.one.value.userData.ratio || 1; u.r2.value = u.two.value.userData.ratio || 1;
      u.size.value.set(d[4], d[5]); u.at.value.set(d[6], d[7], d[8]); u.flat_.value = d[9]; u.roll.value = d[10]; u.lift.value = d[11];
      u.point.value.set(d[12], d[13]); u.hover.value = d[14]; u.speed.value = d[15]; u.reveal.value = d[16]; u.fade.value = d[17]; u.wash.value = d[18];
    });
    renderer.render(scene, camera);
  }
  return (m) => {
    if (m.size) {
      const [w, h] = m.size; shared.view.value.set(w, h); camera.aspect = w / h; camera.fov = 2 * Math.atan(h / 2 / FAR) * 180 / Math.PI; camera.updateProjectionMatrix(); renderer.setSize(w, h, false); queue();
    }
    if (m.warm) Promise.all(m.warm.map((k) => texture(k).userData.ready)).then(() => say('ready'));
    if (m.paper) { paper.value.setRGB(...m.paper, THREE.SRGBColorSpace); renderer.setClearColor(paper.value); queue(); }
    if (m.wall) { latestWall = m.wall; queue(); }
    if (m.list) { latest = m; queue(); }
  };
}
if (inWorker) {
  let send = null;
  onmessage = ({ data }) => { if (data.canvas) send = start(data, (t) => postMessage(t)); else send(data); };
} else window.Workfolio.startDrawing = start;
})();
