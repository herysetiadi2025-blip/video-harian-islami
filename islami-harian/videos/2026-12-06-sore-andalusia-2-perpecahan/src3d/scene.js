import * as THREE from 'three';
const W = 1080, H = 1920;
const TL = await (await fetch('timeline.json')).json();
await Promise.all(['40px Kalam', '40px PopSB', '40px PopXB', '40px AmiriQ'].map(f => document.fonts.load(f)));
const logo = new Image(); logo.src = 'logo.png'; await logo.decode();
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const eo = x => 1 - Math.pow(1 - clamp(x), 3);
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const back = x => { x = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const lerp = THREE.MathUtils.lerp, sstep = x => THREE.MathUtils.smootherstep(x, 0, 1);
const B = TL.bounds, SN = TL.sents, BE = B[B.length - 1];
const wt = (s, i) => SN[s].words[i].t;
const KW = SN.flatMap(s => s.words.filter(w => w.key).map(w => w.t));

// ---------------------------------------------------------------- CINEMATIC x 3D: five dusk/night sets, warm key + cool rim light, fog, dust, film grade
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(R.domElement);
const ov = document.createElement('canvas'); ov.width = W; ov.height = H; document.body.appendChild(ov);
const g2 = ov.getContext('2d');
const S = new THREE.Scene();
S.background = new THREE.Color('#2a2233');
S.fog = new THREE.Fog('#3a2c3a', 14, 30);
const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 300);
const hemi = new THREE.HemisphereLight('#ffe2c2', '#3b2c35', 1.25); S.add(hemi);
const sun = new THREE.DirectionalLight('#ffc98f', 2.3); sun.position.set(5, 10, 8); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 5;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); S.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#8fb4ff', 1.4); rim.position.set(-6, 6, -6); S.add(rim, rim.target);
const STAGE_Y = 0;
function mesh(geo, m, x = 0, y = 0, z = 0, parent = S, cast = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; }
const pm = (c, r = 0.78, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.02, emissive: e || '#000000' });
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
// small castle: tower + crenellations + flag
function castle(parent, x, z, s, wall, flagCol) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); parent.add(g);
  box(1.4, 1.2, 0.8, wall, g, 0, 0, 0); box(0.55, 2.0, 0.55, wall, g, -0.55, 0, 0.1); box(0.55, 2.0, 0.55, wall, g, 0.55, 0, 0.1);
  for (const cx of [-0.55, 0.55]) for (const dx of [-0.18, 0.18]) box(0.14, 0.18, 0.55, wall, g, cx + dx, 2.0, 0.1);
  for (const dx of [-0.4, 0, 0.4]) box(0.18, 0.18, 0.8, wall, g, dx, 1.2, 0);
  rect(0.36, 0.5, '#2b1d16', g, 0, 0, 0.41, 0.02);
  const pole = box(0.04, 0.9, 0.04, '#3b2a20', g, 0.55, 2.0, 0.1);
  const flag = new THREE.Group(); flag.position.set(0.57, 2.72, 0.1); g.add(flag); cut([[0, 0], [0.55, -0.1], [0, -0.32]], flagCol, flag, 0, 0, 0, 0.02);
  g.userData.flag = flag; return g;
}
const SETX = [0, 14, 28, 42, 56];
const SETS = SETX.map(x => { const g = new THREE.Group(); g.position.x = x; S.add(g); return g; });
SETS.forEach((g, i) => { const f = mesh(new THREE.PlaneGeometry(16, 30), pm(['#4a3428', '#6b4b36', '#6f6a45', '#5f5a3c', '#3a3a48'][i], 0.95), 0, 0, -6, g, false); f.rotation.x = -Math.PI / 2; });

// ---- SET A: candle-lit study, a map of al-Andalus on a board that splits into 20+ pieces
const A = SETS[0];
rect(16, 9, '#3a2a22', A, 0, 0, -3.4, 0.1);
for (const sx of [-5.4, 4.6]) { rect(2.4, 5.2, '#5a3b28', A, sx, 0, -3.25, 0.25); for (let r = 0; r < 4; r++) { rect(2.2, 0.08, '#6e4a31', A, sx, 0.9 + r * 1.1, -3.0, 0.3); for (let b = 0; b < 7; b++) rect(0.22, 0.6 + (b * 37 % 5) * 0.06, ['#7a2e2e', '#2e5a4a', '#8a6a2e', '#3c3f6e'][(b + r) % 4], A, sx - 0.85 + b * 0.27, 0.98 + r * 1.1, -3.05, 0.25); } }
const winA = rect(1.6, 2.2, '#24365c', A, 1.6, 2.6, -3.28, 0.05, new THREE.MeshBasicMaterial({ color: '#41588a', fog: false }));
rect(1.8, 0.12, '#5a3b28', A, 1.6, 2.5, -3.2, 0.12);
const BOARD = new THREE.Group(); BOARD.position.set(-0.95, 0, -1.6); A.add(BOARD);
rect(2.7, 2.15, '#7a5638', BOARD, 0, 0.95, 0, 0.1); rect(2.5, 1.95, '#e9d5aa', BOARD, 0, 1.05, 0.1, 0.03);
for (const sx of [-1.0, 1.0]) { const l = box(0.1, 1.0, 0.1, '#5a3b28', BOARD, sx, 0, -0.1); }
// map pieces: rough Iberian blob cut into a 5x4 grid of tiles (+1) -> 21 kingdoms
const MAP = []; { const nx = 5, ny = 4, cw = 0.42, chh = 0.36, x0 = -1.05, y0 = 1.25;
  const cols = ['#2f7d4f', '#3d8f5c', '#2a6e46', '#4a9a62'];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    if ((i === 0 && j === 3) || (i === 4 && j === 0)) continue;
    const jit = (a) => (Math.sin(a * 12.9898) * 43758.5453 % 1) * 0.03;
    const pts = [[0, 0], [cw - 0.02, jit(i + j)], [cw - 0.02 + jit(i * 3), chh - 0.02], [jit(j * 5), chh - 0.02]];
    const g = new THREE.Group(); g.position.set(x0 + i * cw, y0 + j * chh, 0.15); BOARD.add(g);
    const m = cut(pts, cols[(i + j) % 4], g, 0, 0, 0, 0.05); MAP.push({ g, m, i, j, base: g.position.clone(), k: (i * 7 + j * 3) % 10 / 10 });
  }
  const extra = new THREE.Group(); extra.position.set(x0 + 1 * cw, y0 + 3 * chh, 0.15); BOARD.add(extra); cut([[0, 0], [0.4, 0], [0.38, 0.2], [0.05, 0.22]], '#3d8f5c', extra, 0, 0, 0, 0.05);
  MAP.push({ g: extra, i: 1, j: 4, base: extra.position.clone(), k: 0.55 });
}
const TABLE = new THREE.Group(); TABLE.position.set(2.6, 0, -0.9); A.add(TABLE);
box(1.6, 0.1, 0.9, '#6b4630', TABLE, 0, 1.0, 0); for (const [a, b] of [[-0.7, -0.35], [0.7, -0.35], [-0.7, 0.35], [0.7, 0.35]]) box(0.08, 1.0, 0.08, '#4a3020', TABLE, a, 0, b);
const CANDLES = [[-0.45, 0], [0.4, 0.1]].map(([cx, cz]) => { box(0.12, 0.35, 0.12, '#f3e6c8', TABLE, cx, 1.1, cz);
  const fl = mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffcf6b' }), cx, 1.52, cz, TABLE, false); fl.scale.y = 1.6; return fl; });
const candleL = new THREE.PointLight('#ffb35c', 3.2, 7, 1.6); candleL.position.set(2.6, 1.9, -0.5); A.add(candleL);
box(0.5, 0.06, 0.35, '#c9b48a', TABLE, -0.05, 1.1, -0.15);

// ---- SET B: throne hall with Cordoba-style red/white striped horseshoe arches; the crown falls on "dibubarkan"
const Bs = SETS[1];
rect(16, 9, '#4a2f24', Bs, 0, 0, -3.6, 0.1);
function arch(parent, x, z) { const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  box(0.4, 2.6, 0.4, '#d9c7a3', g, -1.0, 0, 0); box(0.4, 2.6, 0.4, '#d9c7a3', g, 1.0, 0, 0);
  const N = 14; for (let i = 0; i < N; i++) { const a0 = -0.25 + i / N * (Math.PI + 0.5), a1 = -0.25 + (i + 1) / N * (Math.PI + 0.5), r0 = 0.82, r1 = 1.22;
    const p = []; for (let q = 0; q <= 4; q++) { const a = a0 + (a1 - a0) * q / 4; p.push([Math.cos(a) * r1, Math.sin(a) * r1]); } for (let q = 4; q >= 0; q--) { const a = a0 + (a1 - a0) * q / 4; p.push([Math.cos(a) * r0, Math.sin(a) * r0]); }
    cut(p, i % 2 ? '#f1e6cf' : '#a8322b', g, 0, 2.75, 0, 0.3); }
  return g; }
for (const ax of [-1.6, 1.2]) arch(Bs, ax, -3.2);
const THRONE = new THREE.Group(); THRONE.position.set(-1.45, 0, -1.3); Bs.add(THRONE);
box(1.5, 0.25, 1.1, '#6b1f1f', THRONE, 0, 0, 0); box(1.1, 0.75, 0.8, '#c9a13b', THRONE, 0, 0.25, 0, pm('#c9a13b', 0.4));
box(1.1, 1.7, 0.18, '#c9a13b', THRONE, 0, 0.25, -0.38, pm('#c9a13b', 0.4)); box(0.9, 0.12, 0.7, '#8a1c2a', THRONE, 0, 1.0, 0.03);
const CROWN = new THREE.Group(); THRONE.add(CROWN);
mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.18, 20, 1, true), pm('#e8c050', 0.3), 0, 0.09, 0, CROWN).material.side = THREE.DoubleSide;
for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const sp = mesh(new THREE.ConeGeometry(0.05, 0.14, 6), pm('#e8c050', 0.3), Math.cos(a) * 0.22, 0.25, Math.sin(a) * 0.22, CROWN); }
mesh(new THREE.SphereGeometry(0.045, 10, 8), pm('#2e8b57', 0.2, '#0c3a22'), 0, 0.12, 0.235, CROWN);
const BANNER = new THREE.Group(); BANNER.position.set(-0.25, 4.4, -3.3); Bs.add(BANNER);
cut([[-0.5, 0], [0.5, 0], [0.5, -2.0], [0, -1.7], [-0.5, -2.0]], '#1f6b45', BANNER, 0, 0, 0, 0.03);
const LAMPB = new THREE.PointLight('#ffb35c', 2.4, 8, 1.6); LAMPB.position.set(0.5, 3.2, -1.5); Bs.add(LAMPB);

// ---- SET C: dusk valley, 20+ little kingdoms rise on "Muluk ath-Thawaif"
const Cs = SETS[2];
sky(Cs, [[0, '#4b3a6b'], [0.55, '#d9776a'], [1, '#f6b26b']]);
const sunC = circle(1.0, '#ffd28a', Cs, 2.2, 3.6, -6.8, 0.02, 40, new THREE.MeshBasicMaterial({ color: '#ffd28a', fog: false }));
hill(18, 2.6, '#7a5a6a', Cs, 0, 0, -6.2, 2); hill(18, 1.9, '#8b6a52', Cs, 0, 0, -5.2, 7); hill(18, 1.2, '#7c7048', Cs, 0, 0, -4.2, 4);
const FCOL = ['#c0392b', '#2e86c1', '#d4ac0d', '#8e44ad', '#16a085', '#e67e22', '#2c3e50', '#27ae60'];
const KING = []; { let n = 0; for (let row = 0; row < 3; row++) for (let i = 0; i < 7 + (row === 2 ? 0 : 0); i++) {
  const x = -5.6 + i * 1.85 + (row % 2) * 0.9 + Math.sin(n * 3.1) * 0.25, z = -5.4 + row * 0.95, y = [1.55, 1.0, 0.45][row];
  const c = castle(Cs, x, z, 0.42 - row * 0.02, ['#cdb38f', '#c7a67c', '#d6c09b'][n % 3], FCOL[n % FCOL.length]); c.position.y = y; KING.push({ c, n, y }); n++; } }

// ---- SET D: two brother castles under the same green flag attack each other on "serang"
const Ds = SETS[3];
sky(Ds, [[0, '#3c2f4f'], [0.6, '#b0574f'], [1, '#e08a52']]);
hill(18, 1.6, '#6a4f48', Ds, 0, 0, -6.0, 3); hill(18, 1.0, '#6d6040', Ds, 0, 0, -5.0, 9);
const CL = castle(Ds, -2.6, -3.6, 0.95, '#c9ad85', '#1f7a4a'), CR = castle(Ds, 2.8, -3.6, 0.95, '#c9ad85', '#1f7a4a'); CR.rotation.y = -0.25; CL.rotation.y = 0.25;
const ARROWS = []; for (let i = 0; i < 10; i++) { const g = new THREE.Group(); Ds.add(g); mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 5), pm('#3b2a20'), 0, 0, 0, g).rotation.z = Math.PI / 2;
  mesh(new THREE.ConeGeometry(0.04, 0.1, 5), pm('#9aa0a6', 0.4), 0.33, 0, 0, g).rotation.z = -Math.PI / 2; ARROWS.push({ g, dir: i % 2 ? -1 : 1, d: (i >> 1) * 0.28, y: 0.3 * (i % 3) }); }
const CRACK = new THREE.Group(); CRACK.position.set(0.1, 0.01, -2.4); Ds.add(CRACK);
{ const p = [[-0.08, 0]]; for (let i = 1; i <= 10; i++) p.push([(i % 2 ? 0.12 : -0.1), -i * 0.32]); for (let i = 10; i >= 1; i--) p.push([(i % 2 ? 0.02 : -0.2), -i * 0.32 + 0.05]);
  const m = cut(p, '#1a120e', CRACK, 0, 0, 0, 0.02); m.rotation.x = -Math.PI / 2; m.castShadow = false; }
const SMOKE = []; for (let i = 0; i < 0; i++) { const m = mesh(new THREE.SphereGeometry(0.35, 12, 10), new THREE.MeshStandardMaterial({ color: '#8a7f78', transparent: true, opacity: 0.0, roughness: 1 }), 0, 0, 0, Ds, false); SMOKE.push({ m, side: i % 2 ? 1 : -1, ph: i / 6 }); }

// ---- SET E: moonlit courtyard (ayat), a distant foreign castle lights up on "minta tolong"
const Es = SETS[4];
sky(Es, [[0, '#0e1430'], [0.7, '#24305a'], [1, '#3b3f66']]);
const MOON = new THREE.Group(); MOON.position.set(-0.6, 5.6, -6.6); Es.add(MOON);
{ const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff4c8'; x.beginPath(); x.arc(128, 128, 100, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(170, 105, 92, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; MOON.add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false }))); }
const STARS = []; for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.035 + (i % 3) * 0.015, 6), new THREE.MeshBasicMaterial({ color: '#fff8e0', transparent: true, fog: false })); m.position.set(-7 + (i * 37 % 140) / 10, 5.5 + (i * 53 % 50) / 10, -6.7); Es.add(m); STARS.push({ m, ph: i * 1.7 }); }
hill(18, 1.4, '#1f2440', Es, 0, 0, -6.0, 6);
const FAR = castle(Es, -2.4, -5.6, 0.75, '#2a2d45', '#7a2232'); FAR.position.y = 1.5;
const FARWIN = rect(0.36, 0.5, '#000', FAR, 0, 0.55, 0.42, 0.02, new THREE.MeshBasicMaterial({ color: '#2b2b3a' }));
rect(16, 2.2, '#3a3550', Es, 0, 0, -3.6, 0.2);
for (const ax of [-3.0, 0.0, 3.0]) { const g = new THREE.Group(); g.position.set(ax, 0, -3.35); Es.add(g); box(0.35, 2.3, 0.3, '#4a4566', g, -0.9, 0, 0); box(0.35, 2.3, 0.3, '#4a4566', g, 0.9, 0, 0);
  const p = []; for (let q = 0; q <= 16; q++) { const a = Math.PI * q / 16; p.push([Math.cos(a) * 1.08, Math.sin(a) * 0.9]); } for (let q = 16; q >= 0; q--) { const a = Math.PI * q / 16; p.push([Math.cos(a) * 0.72, Math.sin(a) * 0.6]); } cut(p, '#4a4566', g, 0, 2.3, 0, 0.3); }
const LANTERNS = [-2.0, 2.2].map(lx => { const g = new THREE.Group(); g.position.set(lx, 2.9, -2.2); Es.add(g); box(0.02, 0.6, 0.02, '#222', g, 0, 0.3, 0);
  const b = mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.36, 8), new THREE.MeshStandardMaterial({ color: '#ffcf7a', emissive: '#ffae42', emissiveIntensity: 1.4 }), 0, 0.1, 0, g, false); return g; });
const lampE = new THREE.PointLight('#ffb35c', 3.0, 8, 1.6); lampE.position.set(0.2, 2.6, -1.4); Es.add(lampE);

// dust motes in every set (cinematic air)
const DUST = []; { const gm = new THREE.SphereGeometry(0.018, 5, 4), mm = new THREE.MeshBasicMaterial({ color: '#ffe2b0', transparent: true, opacity: 0.55 });
  for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(gm, mm); S.add(m); DUST.push({ m, set: i % 5, ph: i * 0.618, x: ((i * 73) % 100) / 100, y: ((i * 41) % 100) / 100, z: ((i * 29) % 100) / 100 }); } }
