import * as THREE from 'three';
const W = 1080, H = 1920;
const TL = await (await fetch('timeline.json')).json();
await Promise.all(['40px Kalam', '40px PopSB', '40px PopXB'].map(f => document.fonts.load(f)));
const logo = new Image(); logo.src = 'logo.png'; await logo.decode();
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const eo = x => 1 - Math.pow(1 - clamp(x), 3);
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const back = x => { x = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const lerp = THREE.MathUtils.lerp;
const B = TL.bounds, SN = TL.sents;
const KW = SN.flatMap(s => s.words.filter(w => w.key).map(w => w.t));
const T_NOL = SN[0].words[1].t, T_CERITA = SN[0].words[9].t, T_EROPA = SN[1].words[3].t, T_KHW = SN[1].words[6].t, T_BAGHDAD = SN[1].words[10].t;

// ---------------------------------------------------------------- RETRO / VINTAGE x 3D: warm lamp-lit study, sepia grade, film grain, old paper
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.outputColorSpace = THREE.SRGBColorSpace;
R.domElement.style.filter = 'sepia(0.32) saturate(1.05) contrast(1.04)';
document.body.appendChild(R.domElement);
const ov = document.createElement('canvas'); ov.width = W; ov.height = H; document.body.appendChild(ov);
const g2 = ov.getContext('2d');
const S = new THREE.Scene();
S.background = new THREE.Color('#3a2a1c'); S.fog = new THREE.Fog('#3a2a1c', 12, 30);
const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
S.add(new THREE.HemisphereLight('#ffe7c2', '#5a3d24', 1.1));
const key = new THREE.DirectionalLight('#ffd9a0', 1.6); key.position.set(4, 9, 7); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 }); S.add(key);
const lampL = new THREE.PointLight('#ffb35c', 6, 7, 1.6); S.add(lampL);
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
function mesh(geo, m, x = 0, y = 0, z = 0, parent = S, cast = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; }
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const STAGE_Y = 0;
// wooden plank floor + back wall of old paper
{
  const fl = tex(1024, 1024, (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = ['#6b4528', '#74502f', '#5f3d22', '#6f4a2b'][i % 4]; x.fillRect(0, i * 128, w, 128); x.strokeStyle = 'rgba(30,18,8,0.5)'; x.lineWidth = 4; x.strokeRect(0, i * 128, w, 128);
    x.strokeStyle = 'rgba(40,24,10,0.18)'; x.lineWidth = 2; for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(0, i * 128 + 20 + k * 18); x.bezierCurveTo(300, i * 128 + 10 + k * 18, 700, i * 128 + 34 + k * 18, w, i * 128 + 18 + k * 18); x.stroke(); } } });
  fl.wrapS = fl.wrapT = THREE.RepeatWrapping; fl.repeat.set(4, 4);
  mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: fl, roughness: 0.9 }), 0, 0, 0, S, false).rotation.x = -Math.PI / 2;
  const wall = tex(1024, 512, (x, w, h) => { x.fillStyle = '#d9c296'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(120,80,40,${Math.random() * 0.06})`; x.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    x.strokeStyle = 'rgba(110,70,35,0.35)'; x.lineWidth = 6; x.strokeRect(10, 10, w - 20, h - 20); });
  mesh(new THREE.PlaneGeometry(22, 11), new THREE.MeshStandardMaterial({ map: wall, roughness: 1 }), 0, 5.5, -4.5, S, false);
}
// bookshelves on the wall
const SHELF = new THREE.Group(); SHELF.position.set(-3.7, 0, -4.2); S.add(SHELF);
{
  const wood = mat('#4e321c');
  for (const y of [0.9, 2.1, 3.3, 4.5]) mesh(new THREE.BoxGeometry(3.2, 0.1, 0.6), wood, 0, y, 0, SHELF);
  mesh(new THREE.BoxGeometry(0.12, 5, 0.6), wood, -1.6, 2.5, 0, SHELF); mesh(new THREE.BoxGeometry(0.12, 5, 0.6), wood, 1.6, 2.5, 0, SHELF);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const y of [0.95, 2.15, 3.35]) { let x = -1.5; while (x < 1.4) { const w = 0.12 + r() * 0.12, h = 0.7 + r() * 0.35; mesh(new THREE.BoxGeometry(w, h, 0.45), mat(['#7a2a22', '#2e5a43', '#8b6a2f', '#3b3f5c', '#6b4a2a'][Math.floor(r() * 5)]), x + w / 2, y + h / 2, 0, SHELF); x += w + 0.02; } }
}
// parchment map board: Baghdad -> Eropa route
const MAP = new THREE.Group(); MAP.position.set(1.4, 3.3, -4.3); S.add(MAP);
const mapTex = tex(1024, 768, (x, w, h) => {
  x.fillStyle = '#ecd9a8'; x.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(120,80,30,${Math.random() * 0.07})`; x.fillRect(Math.random() * w, Math.random() * h, 4, 4); }
  x.fillStyle = 'rgba(160,120,60,0.35)'; x.strokeStyle = 'rgba(90,55,25,0.8)'; x.lineWidth = 4;
  const blob = (pts) => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a * w, b * h) : x.moveTo(a * w, b * h)); x.closePath(); x.fill(); x.stroke(); };
  blob([[0.05, 0.15], [0.45, 0.08], [0.55, 0.3], [0.42, 0.45], [0.3, 0.42], [0.18, 0.5], [0.06, 0.4]]);           // Eropa
  blob([[0.48, 0.55], [0.95, 0.48], [0.97, 0.9], [0.6, 0.95], [0.5, 0.75]]);                                        // Timur Tengah
  blob([[0.08, 0.58], [0.4, 0.55], [0.45, 0.95], [0.05, 0.95]]);                                                   // Afrika Utara
  x.fillStyle = '#5a3a1c'; x.font = '44px Kalam'; x.fillText('Eropa', 0.1 * w, 0.2 * h); x.fillText('Baghdad', 0.62 * w, 0.8 * h);
  x.strokeStyle = 'rgba(90,55,25,0.9)'; x.lineWidth = 8; x.strokeRect(14, 14, w - 28, h - 28);
});
mesh(new THREE.BoxGeometry(3.2, 2.4, 0.06), new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.95 }), 0, 0, 0, MAP);
mesh(new THREE.BoxGeometry(3.4, 0.12, 0.1), mat('#4e321c'), 0, 1.25, 0.02, MAP); mesh(new THREE.BoxGeometry(3.4, 0.12, 0.1), mat('#4e321c'), 0, -1.25, 0.02, MAP);
// route: dashed tube growing from Baghdad to Eropa + travelling glowing dot
const P0 = new THREE.Vector3(0.82, -0.36, 0.06), P1 = new THREE.Vector3(-0.85, 0.42, 0.06);
const curve = new THREE.QuadraticBezierCurve3(P0, new THREE.Vector3(0.1, 0.9, 0.25), P1);
const routeM = new THREE.MeshStandardMaterial({ color: '#b0322a', roughness: 0.5 });
const route = mesh(new THREE.TubeGeometry(curve, 60, 0.035, 8), routeM, 0, 0, 0, MAP, false);
const dot = mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshStandardMaterial({ color: '#ffd27a', emissive: '#ffb02e', emissiveIntensity: 1.2 }), 0, 0, 0, MAP, false);
const pinB = mesh(new THREE.SphereGeometry(0.1, 16, 12), mat('#b0322a'), P0.x, P0.y, 0.08, MAP, false), pinE = mesh(new THREE.SphereGeometry(0.1, 16, 12), mat('#2e5a43'), P1.x, P1.y, 0.08, MAP, false);
// desk with open old book, inkwell + quill, oil lamp
const DESK = new THREE.Group(); DESK.position.set(-1.5, 0, -0.9); S.add(DESK);
{
  const wood = mat('#5b3a20');
  mesh(new THREE.BoxGeometry(2.0, 0.12, 1.1), wood, 0, 1.15, 0, DESK);
  for (const [x, z] of [[-0.9, -0.45], [0.9, -0.45], [-0.9, 0.45], [0.9, 0.45]]) mesh(new THREE.BoxGeometry(0.1, 1.15, 0.1), wood, x, 0.57, z, DESK);
  mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 16), mat('#1f2430', { roughness: 0.3 }), 0.7, 1.29, -0.2, DESK);
  const q = mesh(new THREE.ConeGeometry(0.03, 0.6, 6), mat('#f3ead8'), 0.74, 1.5, -0.2, DESK); q.rotation.z = -0.4;
  mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.12, 16), mat('#8b6a2f', { metalness: 0.6, roughness: 0.35 }), -0.7, 1.27, -0.25, DESK);
  mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshStandardMaterial({ color: '#ffe2a6', emissive: '#ffb35c', emissiveIntensity: 1.4, transparent: true, opacity: 0.9 }), -0.7, 1.45, -0.25, DESK, false);
}
lampL.position.set(-2.2, 1.9, -0.75);
const BOOK = new THREE.Group(); BOOK.position.set(-0.85, 1.22, 0.45); DESK.add(BOOK); BOOK.position.set(0.05, 1.22, 0.05);
const pageTex = tex(512, 384, (x, w, h) => { x.fillStyle = '#f1e2b8'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(70,45,20,0.75)'; x.font = '54px PopXB'; x.fillText('0 1 2 3', 40, 120); x.font = '34px Kalam';
  for (let i = 0; i < 5; i++) x.fillRect(40, 170 + i * 38, 200 + (i * 53) % 180, 6); x.fillText('al-jabr', 300, 330); });
const coverM = mat('#6e2a1f');
mesh(new THREE.BoxGeometry(1.0, 0.04, 0.72), coverM, 0, 0, 0, BOOK);
const pgL = new THREE.Group(), pgR = new THREE.Group(); BOOK.add(pgL, pgR);
mesh(new THREE.BoxGeometry(0.47, 0.03, 0.66), new THREE.MeshStandardMaterial({ color: '#f1e2b8', roughness: 1 }), -0.245, 0.03, 0, pgL);
const pr = mesh(new THREE.BoxGeometry(0.47, 0.03, 0.66), [mat('#f1e2b8'), mat('#f1e2b8'), new THREE.MeshStandardMaterial({ map: pageTex }), mat('#f1e2b8'), mat('#f1e2b8'), mat('#f1e2b8')], 0.245, 0.03, 0, pgR);
// floating golden ZERO that pops on "nol", numerals orbiting it
const ZERO = new THREE.Group(); ZERO.position.set(-0.85, 3.05, 1.1); S.add(ZERO);
const zeroM = new THREE.MeshStandardMaterial({ color: '#e2a92c', metalness: 0.75, roughness: 0.28, emissive: '#5a3a00', emissiveIntensity: 0.4 });
const zero = mesh(new THREE.TorusGeometry(0.42, 0.11, 20, 48), zeroM, 0, 0, 0, ZERO, true); zero.scale.set(0.8, 1.15, 1);
const zLight = new THREE.PointLight('#ffc46b', 0, 4, 1.6); ZERO.add(zLight);
function numSprite(t) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.font = '100px Kalam'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 10; x.strokeStyle = '#3a2410'; x.strokeText(t, 64, 70); x.fillStyle = '#f3d27a'; x.fillText(t, 64, 70);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false })); sp.scale.setScalar(0.34); S.add(sp); return sp; }
const NUMS = '123456789'.split('').map(numSprite);
// dust motes in the lamp light (always moving)
const dust = []; { let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) { const m = mesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffe8b8', transparent: true, opacity: 0.7 }), 0, 0, 0, S, false); dust.push({ m, x: -3 + r() * 6, y: 0.5 + r() * 4, z: -2 + r() * 3.5, ph: r() * 6, sp: 0.05 + r() * 0.1 }); } }
