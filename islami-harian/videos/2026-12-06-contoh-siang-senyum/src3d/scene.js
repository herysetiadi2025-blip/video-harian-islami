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
const wt = (s, i) => SN[s].words[i].t;
const KW = SN.flatMap(s => s.words.filter(w => w.key).map(w => w.t));

// ---------------------------------------------------------------- PAPERCUT x 3D: four paper-craft dioramas, warm daylight, soft drop shadows
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(R.domElement);
const ov = document.createElement('canvas'); ov.width = W; ov.height = H; document.body.appendChild(ov);
const g2 = ov.getContext('2d');
const S = new THREE.Scene();
S.background = new THREE.Color('#bfe3f2');
const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 300);
S.add(new THREE.HemisphereLight('#fffaf0', '#c9b79a', 1.55));
const sun = new THREE.DirectionalLight('#fff3dc', 2.0); sun.position.set(5, 12, 9); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 6;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); S.add(sun, sun.target);
const STAGE_Y = 0;
function mesh(geo, m, x = 0, y = 0, z = 0, parent = S, cast = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; }
// paper fibre texture shared by every cut-out (subtle grain so it reads as paper)
const fibre = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
  let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1800; i++) { x.strokeStyle = `rgba(120,100,70,${0.04 + r() * 0.05})`; x.lineWidth = 1; x.beginPath(); const a = r() * 256, b = r() * 256; x.moveTo(a, b); x.lineTo(a + (r() - 0.5) * 14, b + (r() - 0.5) * 14); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const pm = (c) => new THREE.MeshToonMaterial({ color: c, map: fibre });
// a flat paper cut-out from a 2D outline, with thickness and a dark paper edge
function cut(pts, color, parent, x = 0, y = 0, z = 0, depth = 0.05) {
  const sh = new THREE.Shape(); pts.forEach(([a, b], i) => i ? sh.lineTo(a, b) : sh.moveTo(a, b));
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 18 });
  const o = mesh(g, [pm(color), new THREE.MeshToonMaterial({ color: new THREE.Color(color).multiplyScalar(0.72) })], x, y, z, parent); return o;
}
function rect(w, h, color, parent, x, y, z, depth = 0.05) { return cut([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], color, parent, x, y, z, depth); }
function circle(r, color, parent, x, y, z, depth = 0.05, n = 40) { const p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return cut(p, color, parent, x, y, z, depth); }
function hill(w, h, color, parent, x, y, z, seed = 1) { const p = [[-w / 2, 0]]; for (let i = 0; i <= 24; i++) { const u = i / 24; p.push([-w / 2 + u * w, h * (0.55 + 0.45 * Math.sin(u * Math.PI)) + Math.sin(u * 9 + seed) * h * 0.12]); } p.push([w / 2, 0]); return cut(p, color, parent, x, y, z); }
function cloud(parent, x, y, z, s = 1) { const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
  const p = []; for (let i = 0; i <= 30; i++) { const u = i / 30; const a = Math.PI * u; p.push([-1.2 + u * 2.4, 0.15 + Math.abs(Math.sin(a * 3)) * 0.35 + Math.sin(a) * 0.35]); } p.push([1.2, 0], [-1.2, 0]);
  cut(p, '#ffffff', g, 0, 0, 0, 0.06); return g; }
const SETX = [0, 14, 28, 42];
const SETS = SETX.map(x => { const g = new THREE.Group(); g.position.x = x; S.add(g); return g; });
const floorM = pm('#e9dcc0');
SETS.forEach((g, i) => { const f = mesh(new THREE.PlaneGeometry(14, 30), pm(['#ead9bd', '#d9c9a6', '#e6dcc6', '#b9d48f'][i]), 0, 0, -6, g, false); f.rotation.x = -Math.PI / 2; });

// ---- SET A: bedroom morning (empty wallet)
const A = SETS[0];
rect(14, 9, '#bfe3f2', A, 0, 0, -6.5, 0.05); rect(9, 7.5, '#f6d8b8', A, 0, 0, -3.2, 0.08); for (const sx of [-5.75, 5.75]) rect(2.6, 9, '#f6d8b8', A, sx, 0, -3.2, 0.08);
rect(2.6, 2.2, '#8fd3f4', A, -0.9, 3.4, -3.08);                      // window sky
circle(0.45, '#ffd166', A, -1.3, 4.8, -3.03);                         // sun in the window
rect(2.9, 0.2, '#b07d4f', A, -0.9, 3.3, -3.0); rect(2.9, 0.2, '#b07d4f', A, -0.9, 5.6, -3.0);
rect(0.18, 2.4, '#b07d4f', A, -0.9, 3.3, -2.99);
const curtL = rect(0.8, 2.6, '#e76f51', A, -2.55, 3.15, -2.95), curtR = rect(0.8, 2.6, '#e76f51', A, 0.75, 3.15, -2.95);
rect(3.2, 0.7, '#4a6fa5', A, 2.0, 0, -2.6, 0.9); rect(3.2, 0.25, '#ffffff', A, 2.0, 0.7, -2.6, 0.9); rect(0.25, 1.6, '#8b5a33', A, 3.5, 0, -2.6, 0.9);
rect(1.0, 0.9, '#c48b5a', A, 2.6, 2.7, -3.0);                         // picture frame
rect(0.8, 0.7, '#9bd09f', A, 2.6, 2.8, -2.97);
// small table + wallet
const TABLE = new THREE.Group(); TABLE.position.set(-0.85, 0, 0.3); A.add(TABLE);
mesh(new THREE.BoxGeometry(1.5, 0.1, 0.9), pm('#a9744a'), 0, 1.25, 0, TABLE); for (const [a, b] of [[-0.65, -0.35], [0.65, -0.35], [-0.65, 0.35], [0.65, 0.35]]) mesh(new THREE.BoxGeometry(0.08, 1.25, 0.08), pm('#8b5a33'), a, 0.62, b, TABLE);
const WALLET = new THREE.Group(); WALLET.position.set(0, 1.32, 0.05); TABLE.add(WALLET);
mesh(new THREE.BoxGeometry(0.7, 0.05, 0.45), pm('#6d3f22'), 0, 0, 0, WALLET);
const wLid = new THREE.Group(); wLid.position.set(0, 0.03, -0.225); WALLET.add(wLid); mesh(new THREE.BoxGeometry(0.7, 0.05, 0.45), pm('#7e4a2a'), 0, 0, 0.225, wLid);
const MOTH = new THREE.Group(); A.add(MOTH);
const wingL = cut([[0, 0], [-0.32, 0.22], [-0.28, -0.12]], '#c8c0b0', MOTH, 0, 0, 0, 0.01), wingR = cut([[0, 0], [0.32, 0.22], [0.28, -0.12]], '#c8c0b0', MOTH, 0, 0, 0, 0.01);
mesh(new THREE.CapsuleGeometry(0.035, 0.14, 4, 8), pm('#6b6257'), 0, 0, 0.01, MOTH).rotation.z = 0;

// ---- SET B: paper street (sedekah gratis)
const Bs = SETS[1];
rect(14, 9, '#bfe3f2', Bs, 0, 0, -6.5, 0.05);
const cloudsB = [cloud(Bs, -3, 6.2, -6.2, 0.9), cloud(Bs, 2.5, 7.0, -6.2, 1.1)];
hill(14, 1.6, '#a8cf8e', Bs, 0, 0, -5.6, 2);
const houseCols = ['#f4a261', '#e9c46a', '#2a9d8f', '#e76f51', '#90be6d', '#f28482'];
for (let i = 0; i < 6; i++) { const hx = -5 + i * 2, hh = 2.2 + (i % 3) * 0.6;
  rect(1.7, hh, houseCols[i], Bs, hx, 0, -4.6 + (i % 2) * 0.3); cut([[-1.0, 0], [1.0, 0], [0, 0.9]], '#8d5a3b', Bs, hx, hh, -4.6 + (i % 2) * 0.3);
  for (let k = 0; k < 2; k++) rect(0.45, 0.5, '#fff6d6', Bs, hx - 0.4 + k * 0.8, hh - 1.0, -4.52 + (i % 2) * 0.3, 0.02); }
// market stall with striped awning
const STALL = new THREE.Group(); STALL.position.set(-1.2, 0, -1.8); Bs.add(STALL);
rect(2.6, 1.1, '#c98a5c', STALL, 0, 0, 0, 0.6);
for (let i = 0; i < 6; i++) cut([[0, 0], [0.45, 0], [0.45, 0.5], [0, 0.65]], i % 2 ? '#ffffff' : '#e63946', STALL, -1.35 + i * 0.45, 2.3, 0.35, 0.04);
for (const sx of [-1.25, 1.25]) rect(0.1, 2.3, '#8b5a33', STALL, sx, 0, 0.3, 0.1);
for (let i = 0; i < 5; i++) mesh(new THREE.SphereGeometry(0.16, 12, 10), pm(['#e63946', '#f4a261', '#90be6d', '#ffd166', '#e63946'][i]), -0.9 + i * 0.45, 1.25, 0.25, STALL);
// GRATIS price tag on a string (swings in on "gratis")
const TAG = new THREE.Group(); Bs.add(TAG);
const tagM = cut([[-0.55, -0.35], [0.4, -0.35], [0.62, 0], [0.4, 0.35], [-0.55, 0.35]], '#ffd166', TAG, 0, -0.9, 0, 0.05);
const tagTxt = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#1d3557'; x.font = '120px PopXB'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('GRATIS', 240, 140);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.set(0, -0.9, 0.06); TAG.add(m); return m; })();
mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 6), new THREE.MeshBasicMaterial({ color: '#5a4636' }), 0, -0.45, 0.02, TAG, false);

// ---- SET C: masjid courtyard (smile = sedekah), Pak Hasan meets Ustadz Rahman
const Cs = SETS[2];
rect(14, 9, '#cfeaf5', Cs, 0, 0, -6.5, 0.05);
const SMILESUN = new THREE.Group(); SMILESUN.position.set(2.0, 6.0, -4.2); SMILESUN.scale.setScalar(0.72); Cs.add(SMILESUN);
circle(1.0, '#ffd166', SMILESUN, 0, 0, 0, 0.06); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const r = cut([[-0.12, 1.1], [0.12, 1.1], [0, 1.55]], '#ffb703', SMILESUN, 0, 0, -0.01, 0.04); r.rotation.z = a; }
const smileFace = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#5a3a1c'; x.beginPath(); x.arc(90, 105, 16, 0, 7); x.arc(166, 105, 16, 0, 7); x.fill();
  x.strokeStyle = '#5a3a1c'; x.lineWidth = 16; x.lineCap = 'round'; x.beginPath(); x.arc(128, 128, 62, 0.25 * Math.PI, 0.75 * Math.PI); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.z = 0.07; SMILESUN.add(m); return m; })();
// masjid silhouette layers
const MASJID = new THREE.Group(); MASJID.position.set(-0.6, 0, -5.2); Cs.add(MASJID);
rect(5.2, 2.6, '#f1e3c8', MASJID, 0, 0, 0, 0.08);
{ const p = []; for (let i = 0; i <= 30; i++) { const a = Math.PI * i / 30; p.push([Math.cos(a) * 1.3, Math.sin(a) * 1.5]); } p.push([0, 2.1]); cut(p.slice(0, 31).concat([[-1.3, 0]]), '#2e7d4f', MASJID, 0, 2.6, 0.05, 0.08); }
cut([[-0.05, 0], [0.05, 0], [0.05, 0.5], [-0.05, 0.5]], '#e2a92e', MASJID, 0, 4.1, 0.06, 0.03); circle(0.12, '#e2a92e', MASJID, 0, 4.7, 0.06, 0.03);
for (const sx of [-3.0, 3.0]) { rect(0.5, 4.6, '#f1e3c8', MASJID, sx, 0, 0.02, 0.08); cut([[-0.35, 0], [0.35, 0], [0, 0.9]], '#2e7d4f', MASJID, sx, 4.6, 0.04, 0.08); }
for (let i = 0; i < 3; i++) { const p = [[-0.35, 0], [0.35, 0], [0.35, 1.1]]; for (let k = 0; k <= 12; k++) { const a = Math.PI * k / 12; p.push([Math.cos(a) * 0.35, 1.1 + Math.sin(a) * 0.4]); } p.push([-0.35, 0]); cut(p, '#a1724a', MASJID, -1.4 + i * 1.4, 0, 0.09, 0.03); }
// paper palm trees
for (const [px, pz, s] of [[-3.6, -3.2, 1], [3.4, -3.0, 0.9]]) { const g = new THREE.Group(); g.position.set(px, 0, pz); g.scale.setScalar(s); Cs.add(g);
  rect(0.25, 3.2, '#8b5a33', g, 0, 0, 0, 0.1); for (let i = 0; i < 6; i++) { const l = cut([[0, 0], [1.2, 0.25], [1.3, -0.1], [0.2, -0.15]], '#6a994e', g, 0, 3.2, 0.05, 0.03); l.rotation.z = i / 6 * Math.PI * 2 + 0.3; } }
const HEARTS = [];
{ const hs = new THREE.Shape(); hs.moveTo(0, -0.25); hs.bezierCurveTo(-0.08, -0.15, -0.3, -0.02, -0.27, 0.12); hs.bezierCurveTo(-0.25, 0.27, -0.05, 0.3, 0, 0.16); hs.bezierCurveTo(0.05, 0.3, 0.25, 0.27, 0.27, 0.12); hs.bezierCurveTo(0.3, -0.02, 0.08, -0.15, 0, -0.25);
  const hg = new THREE.ExtrudeGeometry(hs, { depth: 0.05, bevelEnabled: false, curveSegments: 16 });
  for (let i = 0; i < 9; i++) { const m = mesh(hg, pm(['#e63946', '#f28482', '#ff8fab'][i % 3]), 0, 0, 0, Cs, false); HEARTS.push({ m, ph: i / 9, x: -0.6 + ((i * 37) % 10) / 10 * 1.4, sp: 0.5 + (i % 3) * 0.12 }); } }

// ---- SET D: park at sunset (three smiles today)
const Ds = SETS[3];
rect(14, 9, '#ffcf99', Ds, 0, 0, -6.5, 0.05);
circle(0.9, '#ff9f68', Ds, 2.4, 4.5, -6.4);
hill(14, 2.2, '#f4a582', Ds, 0, 0, -5.8, 5); hill(14, 1.5, '#9cc87a', Ds, 0, 0, -5.0, 8); hill(14, 0.9, '#7fb86b', Ds, 0, 0, -4.2, 3);
const cloudsD = [cloud(Ds, -2.5, 5.8, -6.2, 0.8), cloud(Ds, 3.0, 6.6, -6.2, 0.7)];
for (const [px, pz, c] of [[-3.3, -3.0, '#5a9e4b'], [3.3, -2.6, '#6aab55'], [-2.2, -3.8, '#4e8f43']]) { rect(0.22, 1.6, '#8b5a33', Ds, px, 0, pz, 0.1); circle(0.85, c, Ds, px, 2.3, pz + 0.02, 0.08); }
const BENCH = new THREE.Group(); BENCH.position.set(2.2, 0, -1.8); Ds.add(BENCH);
rect(2.0, 0.12, '#a9744a', BENCH, 0, 0.75, 0, 0.5); rect(2.0, 0.5, '#a9744a', BENCH, 0, 1.0, -0.2, 0.08); for (const sx of [-0.85, 0.85]) rect(0.1, 0.75, '#5a4636', BENCH, sx, 0, 0.2, 0.1);
// three smile badges (pop on "tiga")
const BADGES = [0, 1, 2].map(i => { const g = new THREE.Group(); Ds.add(g); circle(0.36, '#ffd166', g, 0, 0, 0, 0.06); circle(0.4, '#e09f3e', g, 0, 0, -0.02, 0.03);
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#5a3a1c'; x.beginPath(); x.arc(92, 100, 18, 0, 7); x.arc(164, 100, 18, 0, 7); x.fill(); x.strokeStyle = '#5a3a1c'; x.lineWidth = 18; x.lineCap = 'round'; x.beginPath(); x.arc(128, 125, 62, 0.22 * Math.PI, 0.78 * Math.PI); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.z = 0.07; g.add(m); return g; });
// paper birds over every set (always moving)
const BIRDS = []; for (let i = 0; i < 8; i++) { const g = new THREE.Group(); S.add(g); const w1 = cut([[0, 0], [-0.25, 0.08], [-0.2, -0.02]], '#3d405b', g, 0, 0, 0, 0.01), w2 = cut([[0, 0], [0.25, 0.08], [0.2, -0.02]], '#3d405b', g, 0, 0, 0, 0.01); BIRDS.push({ g, w1, w2, set: i % 4, ph: i * 1.3 }); }
