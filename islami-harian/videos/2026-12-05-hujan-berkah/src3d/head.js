import * as THREE from 'three';
const W = 1080, H = 1920;
const TL = await (await fetch('timeline.json')).json();
await Promise.all(['40px Kalam', '40px PopSB', '40px PopXB', '40px AmiriQ'].map(f => document.fonts.load(f)));
const logo = new Image(); logo.src = 'logo.png'; await logo.decode();
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const eo = x => 1 - Math.pow(1 - clamp(x), 3);
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const lerp = THREE.MathUtils.lerp;
const B = TL.bounds; // scene starts in video time; B[4] = end card
const SN = TL.sents;

// ---------------------------------------------------------------- renderer
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(R.domElement);
const ov = document.createElement('canvas'); ov.width = W; ov.height = H; document.body.appendChild(ov);
const g2 = ov.getContext('2d');

const S = new THREE.Scene();
const FOG0 = new THREE.Color('#aab5bd'), FOG1 = new THREE.Color('#dfe9e6');
S.fog = new THREE.Fog(FOG0.clone(), 26, 90);
const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 400);

// sky dome: overcast -> clearing (uniform uC 0..1)
const skyU = { uC: { value: 0 } };
{
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: `varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `uniform float uC; varying vec3 vp;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
      void main(){ float h = clamp(vp.y,0.0,1.0);
      vec3 grayTop = vec3(0.50,0.55,0.60), grayHor = vec3(0.70,0.74,0.76);
      vec3 blueTop = vec3(0.42,0.66,0.90), blueHor = vec3(0.90,0.94,0.92);
      vec3 top = mix(grayTop, blueTop, uC), hor = mix(grayHor, blueHor, uC);
      vec3 c = mix(hor, top, smoothstep(0.0,0.55,h));
      vec2 q = vp.xz/(vp.y+0.25)*2.2;
      float cl = n2(q*1.3)*0.6 + n2(q*3.1)*0.3 + n2(q*7.0)*0.1;
      float cover = mix(0.95, 0.35, uC);
      float k = smoothstep(cover-0.35, cover+0.15, cl) * smoothstep(0.02,0.18,h);
      vec3 cc = mix(vec3(0.58,0.61,0.65), vec3(1.0,1.0,0.98), uC);
      c = mix(c, cc, k*0.85);
      vec3 sd = normalize(vec3(0.5,0.35,-0.8));
      float sun = pow(max(dot(normalize(vp), sd),0.0), 120.0), halo = pow(max(dot(normalize(vp), sd),0.0), 8.0);
      c += (vec3(1.0,0.95,0.8)*sun*1.3 + vec3(1.0,0.9,0.7)*halo*0.25)*uC;
      gl_FragColor = vec4(c,1.0); }` });
  S.add(new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), m));
}
const hemi = new THREE.HemisphereLight('#e6eef2', '#5d6b4a', 1.35); S.add(hemi);
const sun = new THREE.DirectionalLight('#fff1d6', 0.7); sun.position.set(12, 16, -10);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
sun.target.position.set(-2, 0, -4); S.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#cfe0ff', 0.5); fill.position.set(-8, 8, 14); S.add(fill);

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0, flatShading: !!o.flat, ...o.extra });
function mesh(geo, m, x = 0, y = 0, z = 0, parent = S, cast = true) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o;
}
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---------------------------------------------------------------- ground, hills
const groundM = mat('#5f9a4a');
{
  const g = new THREE.PlaneGeometry(260, 260, 160, 160); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; const col = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const far = THREE.MathUtils.smoothstep(Math.hypot(x + 2, z + 4), 18, 45);
    p.setY(i, (Math.sin(x * 0.09 + 0.7) * 2.2 + Math.cos(z * 0.08 + x * 0.04) * 1.8 + 1.6) * far);
    // smooth large-scale tint only (no per-vertex noise = no blotches)
    const v = 0.5 + 0.5 * Math.sin(x * 0.05 + z * 0.04);
    const c = new THREE.Color('#5f9a4a').lerp(new THREE.Color('#7fb35a'), v * 0.5 + far * 0.3);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  groundM.vertexColors = true; groundM.color.set('#ffffff');
  mesh(g, groundM, 0, 0, 0, S, false);
  for (let i = 0; i < 9; i++) {
    const r = 12 + rnd() * 10, h = 8 + rnd() * 8;
    const m = mesh(new THREE.ConeGeometry(r, h, 7), mat(i % 2 ? '#6f8f6a' : '#7c9a72', { flat: true }), -80 + i * 20 + rnd() * 6, h / 2 - 0.5, -90 - rnd() * 20, S, false);
    m.rotation.y = rnd() * 3;
  }
}

// ---------------------------------------------------------------- saung (hut)
{
  const wood = mat('#8a5a35', { flat: true }), wood2 = mat('#6f4528', { flat: true }), thatch = mat('#b9874b', { flat: true }), thatch2 = mat('#a5763e', { flat: true });
  for (const x of [-1.45, 1.45]) for (const z of [-1.4, 1.4]) mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.9, 7), wood, x, 1.95, z);
  mesh(new THREE.BoxGeometry(3.3, 0.16, 0.2), wood2, 0, 3.85, 1.4); mesh(new THREE.BoxGeometry(3.3, 0.16, 0.2), wood2, 0, 3.85, -1.4);
  mesh(new THREE.BoxGeometry(0.2, 0.16, 3.2), wood2, 1.45, 3.85, 0); mesh(new THREE.BoxGeometry(0.2, 0.16, 3.2), wood2, -1.45, 3.85, 0);
  const r1 = mesh(new THREE.ConeGeometry(3.6, 1.9, 4, 1), thatch, 0, 4.85, 0); r1.rotation.y = Math.PI / 4; r1.scale.set(0.86, 1, 0.82);
  const r2 = mesh(new THREE.ConeGeometry(3.75, 0.25, 4, 1, true), thatch2, 0, 3.98, 0); r2.rotation.y = Math.PI / 4; r2.scale.set(0.86, 1, 0.82);
  // bench behind
  mesh(new THREE.BoxGeometry(2.5, 0.12, 0.6), wood, 0, 0.55, -1.0); for (const x of [-1.05, 1.05]) mesh(new THREE.BoxGeometry(0.12, 0.55, 0.5), wood2, x, 0.27, -1.0);
}

// ---------------------------------------------------------------- trees
const trees = [];
function tree(x, z, s, grow = false) {
  const g = new THREE.Group(); g.position.set(x, 0, z); S.add(g);
  mesh(new THREE.CylinderGeometry(0.14 * s, 0.22 * s, 2.2 * s, 7), mat('#6b4a2f', { flat: true }), 0, 1.1 * s, 0, g);
  const crown = new THREE.Group(); crown.position.y = 2.3 * s; g.add(crown);
  const greens = ['#3f7d3a', '#4b8c40', '#5a9a46'];
  for (let k = 0; k < 4; k++) {
    const r = (0.9 + rnd() * 0.5) * s;
    mesh(new THREE.IcosahedronGeometry(r, 0), mat(greens[k % 3], { flat: true }), (rnd() - 0.5) * 1.2 * s, (rnd() * 0.8 + (k === 3 ? 0.9 : 0)) * s, (rnd() - 0.5) * 1.2 * s, crown);
  }
  const o = { g, crown, ph: rnd() * 6, grow }; trees.push(o); return o;
}
[[7.5, -5, 1.3], [10.5, -12, 1.5], [5, -15, 1.2], [-3, -18, 1.4], [14, -3, 1.2], [-15, -16, 1.5], [-20, -5, 1.4], [18, -16, 1.6], [3.8, -8.5, 1.0], [-1.5, -11, 1.1]].forEach(a => tree(...a));
// young trees in the field that grow on "pepohonan yang rindang"
const young = [[-2.5, -3.3, 0.95], [2.6, -3.6, 1.0]].map(a => tree(a[0], a[1], a[2], true));

// ---------------------------------------------------------------- field with sprouts (left of the hut)
const sprouts = [];
{
  const soil = mat('#6e4f36', { flat: true });
  const FX = 0.1, FZ = 6.9;
  for (let r = 0; r < 4; r++) {
    const row = mesh(new THREE.BoxGeometry(4.2, 0.22, 0.62), soil, FX, 0.06, FZ - 1.7 + r * 1.12, S, false);
    for (let c = 0; c < 6; c++) {
      const g = new THREE.Group(); const x = FX - 1.75 + c * 0.7 + (rnd() - 0.5) * 0.08, z = FZ - 1.7 + r * 1.12;
      g.position.set(x, 0.16, z); g.rotation.y = rnd() * 6; S.add(g);
      mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.5, 5), mat('#4f8c3a'), 0, 0.25, 0, g, false);
      for (const sd of [-1, 1]) { const l = mesh(new THREE.SphereGeometry(0.16, 10, 6), mat('#6dbb4a', { flat: true }), sd * 0.13, 0.48, 0, g, false); l.scale.set(1.2, 0.35, 0.65); l.rotation.z = sd * 0.5; }
      sprouts.push({ g, d: (r * 6 + c) / 24, ph: rnd() * 6 });
    }
  }
}

// ---------------------------------------------------------------- puddles + ripples
const ripples = [];
{
  const pm = new THREE.MeshStandardMaterial({ color: '#8fa6b5', roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.85 });
  [[1.3, 3.3, 0.7], [-1.5, 3.0, 0.55], [3.9, 1.0, 0.8], [-4.2, 0.8, 0.6], [4.4, 7.4, 0.9], [-4.6, 9.0, 0.8]].forEach(([x, z, r]) => {
    const p = mesh(new THREE.CircleGeometry(r, 28), pm, x, 0.025, z, S, false); p.rotation.x = -Math.PI / 2; p.scale.y = 0.75;
    for (let k = 0; k < 3; k++) {
      const rm = new THREE.MeshBasicMaterial({ color: '#e8f1f6', transparent: true, opacity: 0 });
      const ring = mesh(new THREE.RingGeometry(0.9, 1.0, 24), rm, x + (rnd() - 0.5) * r, 0.03, z + (rnd() - 0.5) * r * 0.6, S, false);
      ring.rotation.x = -Math.PI / 2; ripples.push({ ring, m: rm, r: r * 0.45, ph: rnd() });
    }
  });
}

// ---------------------------------------------------------------- rain
const NR = 2600, rainPos = new Float32Array(NR * 6), rainD = [];
for (let i = 0; i < NR; i++) {
  let x, z;
  do { x = -16 + rnd() * 32; z = -20 + rnd() * 32; } while (Math.abs(x) < 2.1 && Math.abs(z) < 2.0);
  rainD.push({ x, z, ph: rnd() * 14, sp: 13 + rnd() * 5, len: 0.35 + rnd() * 0.25 });
}
const rainG = new THREE.BufferGeometry(); rainG.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainM = new THREE.LineBasicMaterial({ color: '#dfe8ef', transparent: true, opacity: 0.6, depthWrite: false });
const rain = new THREE.LineSegments(rainG, rainM); rain.frustumCulled = false; S.add(rain);

// ---------------------------------------------------------------- rainbow
const bow = [];
{
  const cols = ['#e5534b', '#f29a3a', '#f4d03f', '#5fbf5a', '#3f9ad6', '#5a5fc8', '#8a4fc0'];
  cols.forEach((c, i) => {
    const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, fog: false });
    const t = new THREE.Mesh(new THREE.TorusGeometry(46 - i * 0.9, 0.45, 6, 80, Math.PI), m); t.position.set(-6, -4, -95); S.add(t); bow.push(m);
  });
}
