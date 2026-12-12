import * as THREE from 'three';
const W = 1080, H = 1920;
const TL = await (await fetch('timeline.json')).json();
await Promise.all(['40px Kalam', '40px PopSB', '40px PopXB'].map(f => document.fonts.load(f)));
const logo = new Image(); logo.src = 'logo.png'; await logo.decode();
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const eo = x => 1 - Math.pow(1 - clamp(x), 3);
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const back = x => { x = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const lerp = THREE.MathUtils.lerp, sstep = x => THREE.MathUtils.smootherstep(x, 0, 1);
const B = TL.bounds, SN = TL.sents, BE = B[B.length - 1];
const wt = (s, i) => SN[s].words[i].t;
const KW = SN.flatMap(s => s.words.filter(w => w.key).map(w => w.t));

// ---------------------------------------------------------------- KINETIC TYPOGRAPHY x 3D: five bright sets, 3D letter blocks that fly in on key words
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(R.domElement);
const ov = document.createElement('canvas'); ov.width = W; ov.height = H; document.body.appendChild(ov);
const g2 = ov.getContext('2d');
const S = new THREE.Scene();
S.background = new THREE.Color('#2b2440');
S.fog = new THREE.Fog('#2b2440', 16, 32);
const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 300);
const hemi = new THREE.HemisphereLight('#fff6ea', '#5a4a5a', 1.5); S.add(hemi);
const sun = new THREE.DirectionalLight('#fff0dc', 2.1); sun.position.set(5, 10, 8); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 5;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); S.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#9fc0ff', 0.9); rim.position.set(-6, 6, -6); S.add(rim, rim.target);
const STAGE_Y = 0;
function mesh(geo, m, x = 0, y = 0, z = 0, parent = S, cast = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; }
const pm = (c, r = 0.7, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.02, emissive: e || '#000000' });
function cut(pts, color, parent, x = 0, y = 0, z = 0, depth = 0.08, mat) {
  const sh = new THREE.Shape(); pts.forEach(([a, b], i) => i ? sh.lineTo(a, b) : sh.moveTo(a, b));
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1, curveSegments: 18 });
  return mesh(g, mat || pm(color), x, y, z, parent);
}
function rect(w, h, color, parent, x, y, z, depth = 0.08, mat) { return cut([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], color, parent, x, y, z, depth, mat); }
function box(w, h, d, color, parent, x, y, z, mat) { return mesh(new THREE.BoxGeometry(w, h, d), mat || pm(color), x, y + h / 2, z, parent); }
function circle(r, color, parent, x, y, z, depth = 0.06, n = 40, mat) { const p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return cut(p, color, parent, x, y, z, depth, mat); }
function hill(w, h, color, parent, x, y, z, seed = 1) { const p = [[-w / 2, 0]]; for (let i = 0; i <= 24; i++) { const u = i / 24; p.push([-w / 2 + u * w, h * (0.55 + 0.45 * Math.sin(u * Math.PI)) + Math.sin(u * 9 + seed) * h * 0.12]); } p.push([w / 2, 0]); return cut(p, color, parent, x, y, z); }
function skyTex(stops) { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256); stops.forEach(([o, col]) => g.addColorStop(o, col)); x.fillStyle = g; x.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function sky(parent, stops, z = -7) { const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 16), new THREE.MeshBasicMaterial({ map: skyTex(stops), fog: false })); m.position.set(0, 6, z); parent.add(m); return m; }
// 3D letter blocks: each letter is a cube with the glyph on its front face (kinetic typography in 3D)
const glyphCache = {};
function glyphMat(ch, col, ink) { const k = ch + col + ink; if (glyphCache[k]) return glyphCache[k];
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 10; x.strokeRect(10, 10, 236, 236);
  x.fillStyle = ink; x.font = '190px PopXB'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 128, 142);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (glyphCache[k] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 })); }
function word(txt, col, parent, x, y, z, s = 0.62, ink = '#ffffff') {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); const side = pm(new THREE.Color(col).multiplyScalar(0.7), 0.6);
  const L = [...txt].map((ch, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s * 0.55), [side, side, side, side, glyphMat(ch, col, ink), side]);
    m.castShadow = true; m.receiveShadow = true; const p = new THREE.Group(); p.position.x = (i - (txt.length - 1) / 2) * s * 1.08; p.add(m); g.add(p); return p; });
  g.userData.L = L; return g; }
const SETX = [0, 14, 28, 42, 56];
const SETS = SETX.map(x => { const g = new THREE.Group(); g.position.x = x; S.add(g); return g; });
SETS.forEach((g, i) => { const f = mesh(new THREE.PlaneGeometry(14, 30), pm(['#3a3150', '#6d6070', '#e8dcc4', '#c9a27e', '#9fcf7a'][i], 0.95), 0, 0, -6, g, false); f.rotation.x = -Math.PI / 2; });

// ---- SET A: TV studio. "HAHA" blocks bounce, ON AIR light; on "maaf" the HAHA tumbles and MAAF drops in
const A = SETS[0];
rect(14, 9, '#2a2140', A, 0, 0, -3.6, 0.1);
for (let i = 0; i < 9; i++) rect(1.4, 9, i % 2 ? '#3b2e5a' : '#33284f', A, -5.6 + i * 1.4, 0, -3.45, 0.05);     // curtain folds
const ONAIR = new THREE.Group(); ONAIR.position.set(-0.9, 4.15, -1.2); A.add(ONAIR);
rect(1.7, 0.55, '#1a1a1a', ONAIR, 0, 0, 0, 0.1); const onairM = new THREE.MeshStandardMaterial({ color: '#ff5a5a', emissive: '#ff2a2a', emissiveIntensity: 1.2 });
{ const c = document.createElement('canvas'); c.width = 256; c.height = 80; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = '58px PopXB'; x.textAlign = 'center'; x.fillText('ON AIR', 128, 60);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = mesh(new THREE.PlaneGeometry(1.5, 0.45), new THREE.MeshBasicMaterial({ map: t, transparent: true }), 0, 0.27, 0.16, ONAIR, false);
  const bg = mesh(new THREE.PlaneGeometry(1.55, 0.48), onairM, 0, 0.27, 0.15, ONAIR, false); }
ONAIR.traverse(o => { o.castShadow = false; });
const TRIPOD = new THREE.Group(); TRIPOD.position.set(-1.7, 0, -2.6); TRIPOD.rotation.y = 0.5; A.add(TRIPOD);
for (const a of [0, 2.1, 4.2]) { const l = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), pm('#222'), Math.cos(a) * 0.25, 0.75, Math.sin(a) * 0.25, TRIPOD); l.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); }
box(0.7, 0.45, 0.45, '#2b2b2b', TRIPOD, 0, 1.55, 0); mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.3, 16), pm('#111', 0.3), 0, 1.77, 0.35, TRIPOD).rotation.x = Math.PI / 2;
const tally = mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3030' }), 0.25, 2.05, 0.1, TRIPOD, false);
const SPOTS = [-3.5, 3.6].map((sx, i) => { const g = new THREE.Group(); g.position.set(sx, 6.4, -1.6); A.add(g);
  const c = mesh(new THREE.ConeGeometry(1.5, 6.2, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide }), 0, -3.1, 0, g, false); g.rotation.z = i ? 0.28 : -0.28; return g; });
const spotL = new THREE.SpotLight('#fff1d0', 30, 14, 0.5, 0.6, 1.4); spotL.position.set(0.6, 7, 3); spotL.target.position.set(0.7, 0, 0.6); A.add(spotL, spotL.target);
const HAHA = word('HAHA', '#f4a261', A, -0.85, 3.0, -0.6, 0.45);
const MAAF = word('MAAF', '#e63946', A, -0.85, 3.0, -0.4, 0.47);

// ---- SET B: evening alley. a big heart cracks on "terluka", small HAHA blocks float away
const Bs = SETS[1];
sky(Bs, [[0, '#4a3f6b'], [0.6, '#c97b84'], [1, '#f2b880']]);
for (const [bx, bw, bh, c] of [[-5.2, 3.0, 5.6, '#7a6e8a'], [-2.4, 2.4, 4.2, '#8f7f96'], [4.6, 3.6, 6.2, '#6e6385']]) { rect(bw, bh, c, Bs, bx, 0, -4.8, 0.6); for (let r = 0; r < 3; r++) for (let q = 0; q < 2; q++) rect(0.45, 0.6, '#ffd98a', Bs, bx - 0.5 + q * 1.0, 1.2 + r * 1.4, -4.15, 0.02, new THREE.MeshBasicMaterial({ color: (r + q) % 2 ? '#ffd98a' : '#5a5270' })); }
const POST = new THREE.Group(); POST.position.set(2.7, 0, -2.4); Bs.add(POST); box(0.1, 4.0, 0.1, '#2e2a3a', POST, 0, 0, 0); box(0.6, 0.08, 0.1, '#2e2a3a', POST, -0.25, 4.0, 0);
mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshStandardMaterial({ color: '#ffe8a8', emissive: '#ffc85a', emissiveIntensity: 1.5 }), -0.5, 3.85, 0, POST, false);
const lampB = new THREE.PointLight('#ffc070', 2.6, 7, 1.6); lampB.position.set(2.2, 3.7, -2.0); Bs.add(lampB);
const BENCH = new THREE.Group(); BENCH.position.set(2.3, 0, -1.7); Bs.add(BENCH); box(1.8, 0.1, 0.5, '#8a5a3a', BENCH, 0, 0.6, 0); box(1.8, 0.45, 0.08, '#8a5a3a', BENCH, 0, 0.75, -0.22); for (const sx of [-0.8, 0.8]) box(0.08, 0.6, 0.4, '#3a2a20', BENCH, sx, 0, 0);
function heartPts(side) { const p = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; const x = 16 * Math.pow(Math.sin(a), 3), y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); if (side * x >= -0.01) p.push([x / 16, y / 16]); }
  const z = [[0, 0.3], [side * 0.08, 0.05], [-side * 0.06, -0.2], [side * 0.05, -0.45], [0, -1.06]]; return side > 0 ? p.concat(z.slice().reverse()) : p.concat(z); }
const HEART = new THREE.Group(); HEART.position.set(-0.8, 3.0, -0.9); Bs.add(HEART);
const HL = new THREE.Group(), HR = new THREE.Group(); HEART.add(HL, HR); HEART.userData.s = 0.75; cut(heartPts(-1), '#e63946', HL, 0, 0, 0, 0.25); cut(heartPts(1), '#e63946', HR, 0, 0, 0, 0.25);
const HAHA2 = [0, 1, 2].map(i => word('HA', '#f4a261', Bs, -1.7 + i * 0.8, 4.6, -1.6, 0.3));

// ---- SET C: masjid courtyard at dawn. BAIK rises glowing gold, DIAM slides in quietly
const Cs = SETS[2];
sky(Cs, [[0, '#7fb2e0'], [0.65, '#f7d9b0'], [1, '#fbe9cf']]);
rect(14, 2.6, '#efe4cf', Cs, 0, 0, -4.2, 0.3);
for (const ax of [-3.4, 0.0, 3.4]) { const g = new THREE.Group(); g.position.set(ax, 0, -3.9); Cs.add(g); box(0.4, 2.6, 0.35, '#e6d8bd', g, -1.15, 0, 0); box(0.4, 2.6, 0.35, '#e6d8bd', g, 1.15, 0, 0);
  const p = []; for (let q = 0; q <= 16; q++) { const a = Math.PI * q / 16; p.push([Math.cos(a) * 1.35, Math.sin(a) * 1.25]); } for (let q = 16; q >= 0; q--) { const a = Math.PI * q / 16; p.push([Math.cos(a) * 0.95, Math.sin(a) * 0.9]); } cut(p, '#e6d8bd', g, 0, 2.6, 0, 0.35); }
const DOME = new THREE.Group(); DOME.position.set(0.4, 3.6, -6.0); Cs.add(DOME); mesh(new THREE.SphereGeometry(1.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), pm('#2e8b6a', 0.5), 0, 0, 0, DOME); box(3.4, 0.6, 2.0, '#efe4cf', DOME, 0, -0.6, 0);
box(0.05, 0.7, 0.05, '#c9a13b', DOME, 0, 1.55, 0); for (const mx of [-4.6, 4.8]) { box(0.45, 6.2, 0.45, '#efe4cf', Cs, mx, 0, -5.6); mesh(new THREE.ConeGeometry(0.34, 0.9, 12), pm('#2e8b6a', 0.5), mx, 6.65, -5.6, Cs); }
const LANT = [-1.9, 2.1].map(lx => { const g = new THREE.Group(); g.position.set(lx, 3.5, -2.6); Cs.add(g); box(0.02, 0.5, 0.02, '#333', g, 0, 0.2, 0);
  mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.34, 8), new THREE.MeshStandardMaterial({ color: '#ffd27a', emissive: '#ffb347', emissiveIntensity: 1.0 }), 0, 0.05, 0, g, false); return g; });
const BAIK = word('BAIK', '#e9b949', Cs, -0.85, 3.4, -0.6, 0.46, '#5a3a10');
const DIAM = word('DIAM', '#2a9d8f', Cs, -0.85, 2.6, -0.6, 0.4);
const glowC = new THREE.PointLight('#ffd47a', 0, 6, 1.6); glowC.position.set(-0.85, 3.6, 0.2); Cs.add(glowC);

// ---- SET D: cozy room with a balance scale: SENYUM vs SAKIT
const Ds = SETS[3];
rect(14, 9, '#f2e2c6', Ds, 0, 0, -3.6, 0.1); rect(14, 1.0, '#d7b98f', Ds, 0, 0, -3.5, 0.12);
const WIN = new THREE.Group(); WIN.position.set(1.75, 2.6, -3.45); WIN.scale.x = 0.6; Ds.add(WIN); rect(2.0, 2.2, '#9fd3f0', WIN, 0, 0, 0, 0.02, new THREE.MeshBasicMaterial({ color: '#a8d8f2', fog: false })); rect(2.2, 0.12, '#8a5a3a', WIN, 0, -0.06, 0.03, 0.1); rect(0.1, 2.2, '#8a5a3a', WIN, 0, 0, 0.03, 0.1); rect(2.2, 0.12, '#8a5a3a', WIN, 0, 2.14, 0.03, 0.1);
const PLANT = new THREE.Group(); PLANT.position.set(4.3, 0, -2.6); Ds.add(PLANT); box(0.5, 0.6, 0.5, '#c46a3c', PLANT, 0, 0, 0); for (let i = 0; i < 5; i++) { const l = cut([[0, 0], [0.18, 0.5], [0, 1.1], [-0.18, 0.5]], '#4c9a5b', PLANT, 0, 0.6, 0, 0.03); l.rotation.z = (i - 2) * 0.35; }
const SCALE = new THREE.Group(); SCALE.position.set(-0.55, 0, -0.9); Ds.add(SCALE);
box(1.0, 0.12, 0.6, '#7a5638', SCALE, 0, 0, 0); box(0.1, 2.9, 0.1, '#c9a13b', SCALE, 0, 0.12, 0, pm('#c9a13b', 0.35));
const BEAM = new THREE.Group(); BEAM.position.set(0, 3.0, 0); SCALE.add(BEAM); box(2.2, 0.08, 0.08, '#c9a13b', BEAM, 0, -0.04, 0, pm('#c9a13b', 0.35));
const PANS = [-1.0, 1.0].map(px => { const g = new THREE.Group(); g.position.set(px, 0, 0); BEAM.add(g); for (const dz of [-0.15, 0.15]) box(0.015, 1.0, 0.015, '#8a7a5a', g, 0, -1.0, dz);
  mesh(new THREE.CylinderGeometry(0.5, 0.4, 0.08, 24), pm('#c9a13b', 0.35), 0, -1.0, 0, g); return g; });
const SENYUM = word('SENYUM', '#2a9d8f', PANS[0], 0, -0.68, 0, 0.17), SAKIT = word('SAKIT', '#e63946', PANS[1], 0, -0.68, 0, 0.19);

// ---- SET E: park morning. comment bubbles pop up on "komentar"
const Es = SETS[4];
sky(Es, [[0, '#8cc8f0'], [0.7, '#d8eefa'], [1, '#fff4dc']]);
circle(0.9, '#ffe08a', Es, 2.6, 6.4, -6.6, 0.02, 40, new THREE.MeshBasicMaterial({ color: '#ffe08a', fog: false }));
hill(14, 2.4, '#b6dd8f', Es, 0, 0, -6.0, 3); hill(14, 1.5, '#9fcf7a', Es, 0, 0, -5.0, 8);
for (const [px, pz, c] of [[-4.6, -3.2, '#5aa04b'], [4.8, -2.8, '#6aab55'], [-3.0, -4.2, '#4e8f43']]) { box(0.22, 1.7, 0.22, '#8b5a33', Es, px, 0, pz); mesh(new THREE.SphereGeometry(0.95, 18, 14), pm(c, 0.8), px, 2.4, pz, Es); }
const BUB = [0, 1, 2, 3].map(i => { const g = new THREE.Group(); Es.add(g); const col = ['#ffffff', '#fff1c4', '#d8f3ee', '#ffe0e3'][i];
  cut([[-0.55, -0.3], [0.55, -0.3], [0.55, 0.3], [-0.55, 0.3]], col, g, 0, 0, 0, 0.08); cut([[-0.25, -0.3], [-0.05, -0.3], [-0.35, -0.55]], col, g, 0, 0, 0, 0.08);
  for (let d = 0; d < 3; d++) mesh(new THREE.SphereGeometry(0.065, 10, 8), pm('#5a4a6a'), -0.22 + d * 0.22, 0, 0.12, g, false); return g; });

// floating sparkles in every set
const DUST = []; { const gm = new THREE.SphereGeometry(0.02, 5, 4), mm = new THREE.MeshBasicMaterial({ color: '#fff2c8', transparent: true, opacity: 0.6 });
  for (let i = 0; i < 50; i++) { const m = new THREE.Mesh(gm, mm); S.add(m); DUST.push({ m, set: i % 5, ph: i * 0.618, x: ((i * 73) % 100) / 100, y: ((i * 41) % 100) / 100, z: ((i * 29) % 100) / 100 }); } }
