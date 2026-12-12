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

// ---------------------------------------------------------------- FLAT DESIGN x 3D: five clean pastel sets, solid colours, soft shadows, icon props that pop on key words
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
SETS.forEach((g, i) => { const f = mesh(new THREE.PlaneGeometry(14, 30), pm(['#e9d8c4', '#cfd8c0', '#b9bcc4', '#d8d2e6', '#bfe0a0'][i], 0.95), 0, 0, -6, g, false); f.rotation.x = -Math.PI / 2; });

// ---- SET A: inside the house at the front door. on "dijaga" a soft shield dome glows around the ustadz
const A = SETS[0];
rect(14, 9, '#f4e1c9', A, 0, 0, -3.4, 0.1); rect(14, 1.1, '#e0b98f', A, 0, 0, -3.3, 0.12);
const DOOR = new THREE.Group(); DOOR.position.set(-1.0, 0, -3.15); A.add(DOOR); rect(1.7, 3.1, '#8a5a3a', DOOR, 0, 0, 0, 0.1);
const LEAF = new THREE.Group(); LEAF.position.set(-0.75, 0, 0.12); DOOR.add(LEAF); rect(1.45, 2.9, '#c47a45', LEAF, 0.72, 0.05, 0, 0.08); mesh(new THREE.SphereGeometry(0.06, 10, 8), pm('#e9b949', 0.3), 1.3, 1.5, 0.12, LEAF);
const doorLight = rect(1.45, 2.9, '#fff3c4', DOOR, 0, 0.05, 0.05, 0.02, new THREE.MeshBasicMaterial({ color: '#fff4d0' }));
const RACK = new THREE.Group(); RACK.position.set(-2.6, 0, -2.6); A.add(RACK); box(1.2, 0.08, 0.5, '#7a5638', RACK, 0, 0.45, 0); box(1.2, 0.08, 0.5, '#7a5638', RACK, 0, 0.0, 0);
for (const [sx, c] of [[-0.35, '#2a9d8f'], [0.0, '#e76f51'], [0.35, '#264653']]) box(0.28, 0.14, 0.42, c, RACK, sx, 0.53, 0);
const CLOCK = new THREE.Group(); CLOCK.position.set(-2.5, 3.4, -3.2); A.add(CLOCK); circle(0.45, '#ffffff', CLOCK, 0, 0, 0, 0.08); circle(0.5, '#264653', CLOCK, 0, 0, -0.03, 0.06);
const HAND1 = new THREE.Group(), HAND2 = new THREE.Group(); HAND1.position.z = HAND2.position.z = 0.12; CLOCK.add(HAND1, HAND2); box(0.04, 0.3, 0.02, '#264653', HAND1, 0, 0, 0); box(0.03, 0.38, 0.02, '#e76f51', HAND2, 0, 0, 0);
const SHIELD = mesh(new THREE.SphereGeometry(1.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7fd1c3', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), 0.95, 0, 0.65, A, false);

// ---- SET B: front terrace outside. footsteps appear on "melangkah"
const Bs = SETS[1];
rect(14, 9, '#a8d8ef', Bs, 0, 0, -7, 0.02, new THREE.MeshBasicMaterial({ color: '#a8d8ef', fog: false }));
const HOUSE = new THREE.Group(); HOUSE.position.set(-0.4, 0, -3.4); Bs.add(HOUSE);
rect(6.4, 3.6, '#f6efe2', HOUSE, 0, 0, 0, 0.3); cut([[-3.6, 3.6], [3.6, 3.6], [0, 5.4]], '#e76f51', HOUSE, 0, 0, 0.05, 0.3);
rect(1.4, 2.6, '#c47a45', HOUSE, -0.9, 0, 0.32, 0.06); for (const wx of [1.3, -2.5]) { rect(1.0, 1.0, '#a8d8ef', HOUSE, wx, 1.6, 0.32, 0.03); rect(1.1, 0.08, '#ffffff', HOUSE, wx, 1.55, 0.36, 0.04); }
box(7.0, 0.25, 1.3, '#d9cbb4', Bs, -0.4, 0, -2.6);
for (const [px, c] of [[-3.0, '#4c9a5b'], [1.9, '#5aa86a']]) { box(0.5, 0.55, 0.5, '#e76f51', Bs, px, 0.25, -2.4); mesh(new THREE.SphereGeometry(0.45, 14, 10), pm(c, 0.8), px, 1.25, -2.4, Bs); }
const MAT = box(1.2, 0.03, 0.7, '#2a9d8f', Bs, -0.9, 0.25, -2.2);
const STEPS = [0, 1, 2, 3].map(i => { const g = new THREE.Group(); g.position.set(-1.1 + (i % 2) * 0.35, 0.02, -1.6 + i * 0.55); Bs.add(g);
  const m = mesh(new THREE.CircleGeometry(0.14, 16), new THREE.MeshBasicMaterial({ color: '#2a9d8f', transparent: true }), 0, 0, 0, g, false); m.rotation.x = -Math.PI / 2; m.scale.set(0.7, 1.3, 1); return g; });

// ---- SET C: quiet street in the morning (the doa card shows here)
const Cs = SETS[2];
rect(14, 9, '#bfe6f5', Cs, 0, 0, -7, 0.02, new THREE.MeshBasicMaterial({ color: '#bfe6f5', fog: false }));
for (const [hx, hw, hh, c, r] of [[-4.6, 2.6, 2.8, '#f2d0a4', '#e76f51'], [-1.6, 2.4, 3.2, '#cde4c8', '#2a9d8f'], [1.4, 2.6, 2.6, '#f6efe2', '#264653'], [4.4, 2.4, 3.0, '#f9c8b0', '#e9b949']]) {
  rect(hw, hh, c, Cs, hx, 0, -4.6, 0.3); cut([[-hw / 2 - 0.2, hh], [hw / 2 + 0.2, hh], [0, hh + 1.1]], r, Cs, hx, 0, -4.55, 0.3); rect(0.6, 0.6, '#a8d8ef', Cs, hx - 0.5, 1.4, -4.28, 0.03); rect(0.6, 1.2, '#8a5a3a', Cs, hx + 0.5, 0, -4.28, 0.03); }
box(14, 0.02, 2.4, '#8d96a3', Cs, 0, 0, -2.6); for (let i = 0; i < 7; i++) box(0.9, 0.025, 0.12, '#ffffff', Cs, -6 + i * 2, 0, -2.6);
const SCOOT = new THREE.Group(); Cs.add(SCOOT); box(1.0, 0.35, 0.35, '#e9b949', SCOOT, 0, 0.25, 0); box(0.2, 0.55, 0.3, '#e9b949', SCOOT, 0.45, 0.45, 0); box(0.5, 0.12, 0.3, '#264653', SCOOT, -0.15, 0.6, 0);
for (const wx of [-0.4, 0.45]) mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 16), pm('#222'), wx, 0.2, 0, SCOOT).rotation.x = Math.PI / 2;
const CLOUDS = [-3, 2.5].map((cx, i) => { const g = new THREE.Group(); g.position.set(cx, 6.6 - i * 0.5, -6.5); Cs.add(g); for (const [dx, r] of [[-0.5, 0.45], [0, 0.6], [0.5, 0.45]]) circle(r, '#ffffff', g, dx, 0, 0, 0.05, 30, new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })); return g; });

// ---- SET D: town square. three icon props pop: compass (petunjuk), basket (dicukupi), shield (dilindungi)
const Ds = SETS[3];
rect(14, 9, '#d4e7f7', Ds, 0, 0, -7, 0.02, new THREE.MeshBasicMaterial({ color: '#d4e7f7', fog: false }));
for (const [bx, bw, bh, c] of [[-4.4, 2.2, 5.0, '#b8c4e0'], [-1.9, 2.0, 3.6, '#c9b8e0'], [0.6, 2.4, 6.2, '#a9bfd8'], [3.4, 2.4, 4.4, '#c4d9c0']]) {
  rect(bw, bh, c, Ds, bx, 0, -5.0, 0.4); for (let r = 0; r < Math.floor(bh / 1.1); r++) for (let q = 0; q < 2; q++) rect(0.45, 0.55, '#f4f7fb', Ds, bx - 0.45 + q * 0.9, 0.7 + r * 1.1, -4.58, 0.02); }
const TREE = new THREE.Group(); TREE.position.set(-2.8, 0, -2.6); Ds.add(TREE); box(0.2, 1.5, 0.2, '#8a5a3a', TREE, 0, 0, 0); mesh(new THREE.SphereGeometry(0.8, 16, 12), pm('#5aa86a', 0.8), 0, 2.0, 0, TREE);
function iconBase(col) { const g = new THREE.Group(); Ds.add(g); circle(0.42, col, g, 0, 0, -0.04, 0.08); circle(0.47, '#ffffff', g, 0, 0, -0.08, 0.04); return g; }
const IC_COMP = iconBase('#264653'); circle(0.3, '#f4f1e8', IC_COMP, 0, 0, 0.05, 0.03); const NEEDLE = new THREE.Group(); NEEDLE.position.z = 0.1; IC_COMP.add(NEEDLE); cut([[0, 0.26], [0.06, 0], [-0.06, 0]], '#e63946', NEEDLE, 0, 0, 0, 0.02); cut([[0, -0.26], [0.06, 0], [-0.06, 0]], '#8d96a3', NEEDLE, 0, 0, 0, 0.02);
const IC_BASK = iconBase('#e9b949'); cut([[-0.25, -0.18], [0.25, -0.18], [0.3, 0.05], [-0.3, 0.05]], '#8a5a3a', IC_BASK, 0, 0, 0.05, 0.05); for (const [dx, c] of [[-0.12, '#e63946'], [0.0, '#f4a261'], [0.13, '#5aa86a']]) mesh(new THREE.SphereGeometry(0.09, 12, 10), pm(c), dx, 0.12, 0.08, IC_BASK);
const IC_SHLD = iconBase('#2a9d8f'); cut([[0, -0.3], [0.24, -0.1], [0.24, 0.22], [0, 0.28], [-0.24, 0.22], [-0.24, -0.1]], '#ffffff', IC_SHLD, 0, 0, 0.05, 0.05); cut([[-0.1, 0.0], [-0.03, -0.08], [0.12, 0.1], [0.08, 0.14], [-0.03, 0.02], [-0.07, 0.05]], '#2a9d8f', IC_SHLD, 0, 0, 0.11, 0.02);
const ICONS = [IC_COMP, IC_BASK, IC_SHLD];

// ---- SET E: park path at sunrise. "amin" bubbles pop on "amin"
const Es = SETS[4];
rect(14, 9, '#ffe2b8', Es, 0, 0, -7, 0.02, new THREE.MeshBasicMaterial({ color: '#ffe2b8', fog: false }));
const SUNE = circle(0.9, '#ffb347', Es, 2.4, 4.6, -6.8, 0.02, 40, new THREE.MeshBasicMaterial({ color: '#ffb347', fog: false }));
hill(14, 2.4, '#a8d58a', Es, 0, 0, -6.0, 3); hill(14, 1.5, '#8cc66e', Es, 0, 0, -5.0, 8);
box(1.4, 0.02, 14, '#e9d8b4', Es, -0.6, 0, -3.0);
for (const [px, pz, c] of [[-4.4, -3.0, '#5aa04b'], [4.6, -2.8, '#6aab55'], [-3.0, -4.4, '#4e8f43']]) { box(0.22, 1.7, 0.22, '#8b5a33', Es, px, 0, pz); mesh(new THREE.SphereGeometry(0.95, 18, 14), pm(c, 0.8), px, 2.4, pz, Es); }
const AMIN = [0, 1, 2].map(i => { const g = word('AMIN', ['#2a9d8f', '#e76f51', '#e9b949'][i], Es, 0, 0, 0, 0.26); return g; });

const DUST = []; { const gm = new THREE.SphereGeometry(0.02, 5, 4), mm = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 });
  for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(gm, mm); S.add(m); DUST.push({ m, set: i % 5, ph: i * 0.618, x: ((i * 73) % 100) / 100, y: ((i * 41) % 100) / 100, z: ((i * 29) % 100) / 100 }); } }
