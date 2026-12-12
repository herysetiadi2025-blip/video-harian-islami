import * as THREE from 'three';
const W = 1080, H = 1920;
const TL = await (await fetch('timeline.json')).json();
await Promise.all(['40px Kalam', '40px PopSB', '40px PopXB', '40px AmiriQ'].map(f => document.fonts.load(f)));
const logo = new Image(); logo.src = 'logo.png'; await logo.decode();
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const eo = x => 1 - Math.pow(1 - clamp(x), 3);
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const back = x => { x = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const lerp = THREE.MathUtils.lerp;
const B = TL.bounds;
const SN = TL.sents;

// ---------------------------------------------------------------- renderer: bright infographic studio
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(R.domElement);
const ov = document.createElement('canvas'); ov.width = W; ov.height = H; document.body.appendChild(ov);
const g2 = ov.getContext('2d');
const S = new THREE.Scene();
const BG0 = new THREE.Color('#dcebf2'), BG1 = new THREE.Color('#3b4252');
S.fog = new THREE.Fog(BG0.clone(), 26, 60);
const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 400);
const skyU = { uD: { value: 0 } };
{
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: `varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `uniform float uD; varying vec3 vp; void main(){ float h = clamp(vp.y*0.5+0.5,0.0,1.0);
      vec3 a = mix(vec3(0.86,0.92,0.95), vec3(0.23,0.26,0.32), uD), b = mix(vec3(0.70,0.84,0.92), vec3(0.12,0.13,0.18), uD);
      gl_FragColor = vec4(mix(a, b, smoothstep(0.45,0.9,h)),1.0); }` });
  S.add(new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), m));
}
const hemi = new THREE.HemisphereLight('#ffffff', '#9fb4c0', 1.7); S.add(hemi);
const sun = new THREE.DirectionalLight('#fff6e8', 2.0); sun.position.set(6, 12, 9);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 });
S.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#cfe6ff', 0.5); fill.position.set(-8, 5, 8); S.add(fill);

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0, flatShading: !!o.flat, ...o.extra });
function mesh(geo, m, x = 0, y = 0, z = 0, parent = S, cast = true) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o;
}
const C = { teal: '#2a9d8f', navy: '#264653', yellow: '#e9c46a', orange: '#f4a261', red: '#e76f51', grey: '#9aa7b1', cream: '#fbf6ea' };

// floor: round stage with a soft grid
{
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
  x.fillStyle = '#eef4f6'; x.fillRect(0, 0, 1024, 1024); x.strokeStyle = 'rgba(38,70,83,0.10)'; x.lineWidth = 3;
  for (let i = 0; i <= 1024; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 1024); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(1024, i); x.stroke(); }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(6, 6); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const f = mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.95 }), 0, 0, 0, S, false); f.rotation.x = -Math.PI / 2;
  const st = mesh(new THREE.CylinderGeometry(5.2, 5.4, 0.25, 64), mat('#ffffff'), 0, 0.12, -1.2, S, false);
  const ring = mesh(new THREE.TorusGeometry(5.25, 0.06, 8, 96), mat(C.teal), 0, 0.25, -1.2, S, false); ring.rotation.x = Math.PI / 2;
}
const STAGE_Y = 0.25;

// floating decorative infographic shapes in the background (always moving)
const deco = [];
{
  const geos = [new THREE.TorusGeometry(0.5, 0.14, 12, 32), new THREE.OctahedronGeometry(0.45), new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.CylinderGeometry(0.35, 0.35, 0.18, 32), new THREE.TorusGeometry(0.45, 0.12, 12, 3)];
  const cols = [C.teal, C.yellow, C.orange, C.red, C.navy];
  let s = 4; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 18; i++) {
    const m = mesh(geos[i % 5], mat(cols[(i * 3) % 5]), 0, 0, 0, S, false);
    deco.push({ m, x: (r() < 0.5 ? -1 : 1) * (4 + r() * 9), y: 2 + r() * 8, z: -14 - r() * 10, ph: r() * 6, sp: 0.3 + r() * 0.5, sc: 0.4 + r() * 0.5 });
  }
}

// ---------------------------------------------------------------- label sprites (canvas textures)
function labelSprite(text, { w = 512, h = 128, font = 'PopXB', size = 64, bg = '#264653', fg = '#ffffff', r = 40, worldW = 1.6 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const draw = (t) => {
    x.clearRect(0, 0, w, h);
    if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, r); x.fill(); }
    x.fillStyle = fg; x.font = `${size}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 2, h / 2 + size * 0.06);
    tex.needsUpdate = true;
  };
  draw(text);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sp.scale.set(worldW, worldW * h / w, 1); sp.userData.draw = draw; sp.userData.base = worldW; sp.renderOrder = 5; S.add(sp); return sp;
}
function popSprite(sp, k) { const b = sp.userData.base; const s = Math.max(0.001, back(k)); sp.scale.set(b * s, b * s * sp.scale.y / Math.max(1e-6, sp.scale.x) || b * s * 0.25, 1); sp.visible = k > 0.001; }
function sizeSprite(sp, k) { const b = sp.userData.base, ar = sp.userData.ar || 0.25; const s = Math.max(0.001, back(k)); sp.scale.set(b * s, b * s * ar, 1); sp.visible = k > 0.002; sp.material.opacity = clamp(k * 3); }

// ---------------------------------------------------------------- SCENE 1 props: map of Europe-like tiles with city pins, Cordoba glows
const G1 = new THREE.Group(); G1.position.set(-0.95, STAGE_Y, -0.6); S.add(G1);
const pins = [];
{
  // map slab with hex tiles
  const tiles = [];
  for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) {
    const x = (q + r * 0.5) * 0.46, z = r * 0.4; if (Math.hypot(x, z) > 1.45) continue;
    const t = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.12, 6), mat((q + r) % 3 ? '#cfe0e6' : '#bcd3db', { flat: true }), x, 0.06, z, G1); tiles.push(t);
  }
  const spots = [[-0.7, -0.6], [0.2, -0.95], [0.85, -0.35], [-0.95, 0.25], [0.5, 0.55], [-0.25, 0.75]];
  spots.forEach(([x, z], i) => {
    const g = new THREE.Group(); g.position.set(x, 0.12, z); G1.add(g);
    const pole = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8), mat('#5b6770'), 0, 0.27, 0, g);
    const head = mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshStandardMaterial({ color: '#7b8790', emissive: '#000000', roughness: 0.5 }), 0, 0.6, 0, g);
    pins.push({ g, head, d: i * 0.08 });
  });
}
const cordPin = new THREE.Group(); cordPin.position.set(-0.25, 0.12, 0.05); G1.add(cordPin);
const cordHead = mesh(new THREE.SphereGeometry(0.2, 24, 16), new THREE.MeshStandardMaterial({ color: C.yellow, emissive: '#ffb02e', emissiveIntensity: 0, roughness: 0.35 }), 0, 1.05, 0, cordPin);
mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 10), mat(C.navy), 0, 0.5, 0, cordPin);
const cordLight = new THREE.PointLight('#ffc46b', 0, 5, 1.6); cordLight.position.set(0, 1.1, 0); cordPin.add(cordLight);
const cordRings = [0, 1, 2].map(i => { const m = new THREE.MeshBasicMaterial({ color: '#ffb02e', transparent: true, opacity: 0, depthWrite: false }); const r = mesh(new THREE.RingGeometry(0.3, 0.36, 40), m, 0, 0.02, 0, cordPin, false); r.rotation.x = -Math.PI / 2; return { r, m, ph: i / 3 }; });
const lblCord = labelSprite('CORDOBA', { bg: C.teal, size: 70, worldW: 1.89 }); lblCord.userData.ar = 0.25;
const lbl1000 = labelSprite('± 1000 TAHUN LALU', { w: 768, bg: C.navy, size: 66, worldW: 2.94 }); lbl1000.userData.ar = 128 / 768;
const lblMuslim = labelSprite('KOTA MUSLIM', { bg: C.orange, size: 64, worldW: 1.89 }); lblMuslim.userData.ar = 0.25;

// ---------------------------------------------------------------- SCENE 2a props: lamps comparison (isotype)
const G2 = new THREE.Group(); G2.position.set(-0.95, STAGE_Y, -0.4); S.add(G2);
const isoL = [], isoR = [];
{
  const mk = (x, z, arr) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); G2.add(g);
    mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.75, 8), mat('#3d4a52'), 0, 0.37, 0, g);
    const m = new THREE.MeshStandardMaterial({ color: '#d9dfe3', emissive: '#ffb347', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
    const h = mesh(new THREE.OctahedronGeometry(0.13, 0), m, 0, 0.85, 0, g); h.scale.y = 1.4;
    arr.push({ g, m });
  };
  for (let i = 0; i < 4; i++) { mk(-0.62, -0.9 + i * 0.55, isoL); mk(0.62, -0.9 + i * 0.55, isoR); }
  mesh(new THREE.BoxGeometry(0.04, 0.02, 2.4), mat('#c3cfd5'), 0, 0.01, -0.1, G2, false);
}
const lblLain = labelSprite('KOTA LAIN', { bg: '#7b8790', size: 60, worldW: 1.10 }); lblLain.userData.ar = 0.25;
const lblCordB = labelSprite('CORDOBA', { bg: C.teal, size: 60, worldW: 1.10 }); lblCordB.userData.ar = 0.25;
const lampGlow = new THREE.PointLight('#ffc46b', 0, 4, 1.6); G2.add(lampGlow); lampGlow.position.set(0.55, 1.0, -0.1);

// ---------------------------------------------------------------- SCENE 2b props: library bar chart (stacks of books) + counter
const G3 = new THREE.Group(); G3.position.set(-0.95, STAGE_Y, -0.4); S.add(G3);
const bookStacks = [];
{
  const cols = [C.red, C.teal, C.yellow, C.orange, C.navy, '#7a4b8c'];
  for (let b = 0; b < 4; b++) {
    const st = new THREE.Group(); st.position.set(-0.75 + b * 0.5, 0, 0); G3.add(st);
    const books = [];
    for (let k = 0; k < 16; k++) {
      const bk = mesh(new THREE.BoxGeometry(0.4, 0.1, 0.3), mat(cols[(k + b) % 6]), (k % 2 ? 0.015 : -0.015), 0.05 + k * 0.105, 0, st);
      bk.rotation.y = (k % 3 - 1) * 0.06; books.push(bk);
    }
    bookStacks.push({ st, books, h: [0.35, 0.55, 0.75, 1.0][b] });
  }
}
const lblCount = labelSprite('0', { w: 768, bg: C.navy, size: 92, worldW: 2.2 }); lblCount.userData.ar = 128 / 768;
const lblBuku = labelSprite('BUKU', { bg: C.yellow, fg: '#264653', size: 60, worldW: 1.19 }); lblBuku.userData.ar = 0.25;

// ---------------------------------------------------------------- SCENE 3 props: "#1" podium + big open book
const G4 = new THREE.Group(); G4.position.set(-0.95, STAGE_Y, -0.5); S.add(G4);
{
  mesh(new THREE.CylinderGeometry(0.7, 0.78, 0.6, 48), mat(C.teal), 0, 0.3, 0, G4);
  mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.06, 48), mat(C.yellow), 0, 0.62, 0, G4);
}
const bigBook = new THREE.Group(); bigBook.position.set(0, 1.45, 0); bigBook.scale.setScalar(1.7); G4.add(bigBook);
const pagesL = new THREE.Group(), pagesR = new THREE.Group(); bigBook.add(pagesL, pagesR);
mesh(new THREE.BoxGeometry(0.62, 0.05, 0.82), mat('#2f6f5a'), -0.31, 0, 0, pagesL); mesh(new THREE.BoxGeometry(0.58, 0.06, 0.78), mat(C.cream), -0.3, 0.05, 0, pagesL);
mesh(new THREE.BoxGeometry(0.62, 0.05, 0.82), mat('#2f6f5a'), 0.31, 0, 0, pagesR); mesh(new THREE.BoxGeometry(0.58, 0.06, 0.78), mat(C.cream), 0.3, 0.05, 0, pagesR);
const bookLight = new THREE.PointLight('#ffd27a', 0, 4, 1.5); bookLight.position.set(0, 0.6, 0.2); bigBook.add(bookLight);
const lblNo1 = labelSprite('PERINTAH #1', { bg: C.red, size: 64, worldW: 1.96 }); lblNo1.userData.ar = 0.25;

// ---------------------------------------------------------------- SCENE 4 props: rise-and-fall line chart + crumbling bars
const G5 = new THREE.Group(); G5.position.set(-0.95, STAGE_Y, -0.5); S.add(G5);
const bars5 = [];
{
  const hs = [0.5, 0.85, 1.25, 1.7, 2.0];
  hs.forEach((h, i) => {
    const m = mesh(new THREE.BoxGeometry(0.3, 1, 0.3), mat([C.teal, C.teal, C.yellow, C.orange, C.yellow][i]), -0.8 + i * 0.4, 0, 0, G5);
    bars5.push({ m, h, i });
  });
  mesh(new THREE.BoxGeometry(2.2, 0.03, 0.6), mat('#c3cfd5'), 0, 0.015, 0, G5, false);
}
const arrowDown = new THREE.Group(); G5.add(arrowDown); arrowDown.position.set(0.35, 1.8, 0.35);
mesh(new THREE.BoxGeometry(0.16, 0.55, 0.16), mat(C.red), 0, 0.2, 0, arrowDown);
{ const tip = mesh(new THREE.ConeGeometry(0.26, 0.35, 4), mat(C.red), 0, -0.22, 0, arrowDown); tip.rotation.x = Math.PI; }
const qMark = labelSprite('?', { w: 256, h: 256, bg: C.red, size: 200, r: 128, worldW: 1.54 }); qMark.userData.ar = 1;
const lblRuntuh = labelSprite('RUNTUH', { bg: C.red, size: 70, worldW: 1.82 }); lblRuntuh.userData.ar = 0.25;

// dust particles for the crumble
let sC = 99; const rC = () => (sC = (sC * 16807) % 2147483647) / 2147483647;
const crumbs = [];
for (let i = 0; i < 40; i++) { const c = mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), mat([C.teal, C.yellow, C.orange][i % 3]), 0, -5, 0, S, false); crumbs.push({ c, vx: (rC() - 0.5) * 2.4, vy: 1 + rC() * 2, vz: (rC() - 0.5) * 1.2, i: i % 5 }); }
