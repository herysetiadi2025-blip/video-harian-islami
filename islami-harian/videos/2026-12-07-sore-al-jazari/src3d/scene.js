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

// ---------------------------------------------------------------- RETRO x 3D: five sepia sets (workshop, Diyarbakir, scriptorium, machine hall, night library), film grain + sepia grade
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; R.outputColorSpace = THREE.SRGBColorSpace;
R.domElement.style.filter = 'sepia(0.42) saturate(0.9) contrast(1.05)';
document.body.appendChild(R.domElement);
const ov = document.createElement('canvas'); ov.width = W; ov.height = H; document.body.appendChild(ov);
const g2 = ov.getContext('2d');
const S = new THREE.Scene();
S.background = new THREE.Color('#3a2c22');
S.fog = new THREE.Fog('#4a3a2c', 14, 30);
const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 300);
const hemi = new THREE.HemisphereLight('#ffe8c8', '#4a3a2c', 1.35); S.add(hemi);
const sun = new THREE.DirectionalLight('#ffd29a', 2.2); sun.position.set(5, 10, 8); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 5;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); S.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#bfd0e8', 0.9); rim.position.set(-6, 6, -6); S.add(rim, rim.target);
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
function gear(r, teeth, color, parent, x, y, z, depth = 0.14) {
  const p = [], tw = Math.PI * 2 / teeth, h = Math.max(0.07, r * 0.16);
  for (let i = 0; i < teeth; i++) { const a = i * tw; p.push([Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a + tw * 0.15) * (r + h), Math.sin(a + tw * 0.15) * (r + h)],
    [Math.cos(a + tw * 0.45) * (r + h), Math.sin(a + tw * 0.45) * (r + h)], [Math.cos(a + tw * 0.6) * r, Math.sin(a + tw * 0.6) * r]); }
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); cut(p, color, g, 0, 0, -depth / 2, depth, pm(color, 0.45));
  mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.22, depth + 0.08, 18), pm('#3a2a1c', 0.5), 0, 0, 0, g).rotation.x = Math.PI / 2;
  for (let s = 0; s < 4; s++) { const sp = box(r * 1.5, 0.06, depth * 0.6, color, g, 0, -0.03, 0, pm(color, 0.45)); sp.rotation.z = s * Math.PI / 4; sp.position.y = 0; }
  return g;
}
function texPlane(w, h, draw, parent, x, y, z, cw = 512) {
  const c = document.createElement('canvas'); c.width = cw; c.height = Math.round(cw * h / w); const x2 = c.getContext('2d'); draw(x2, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, transparent: true, side: THREE.DoubleSide })); m.position.set(x, y, z); parent.add(m); return m;
}
function paper(x2, w, h) { x2.fillStyle = '#ecd9b0'; x2.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { x2.fillStyle = `rgba(120,85,40,${0.03 + (i % 5) * 0.012})`; x2.beginPath(); x2.arc((i * 97) % w, (i * 61) % h, 2 + (i % 7) * 3, 0, 7); x2.fill(); }
  const g = x2.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(110,70,30,0.45)'); x2.fillStyle = g; x2.fillRect(0, 0, w, h); }
function oilLamp(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); box(0.02, 0.7, 0.02, '#2a1d14', g, 0, 0, 0);
  mesh(new THREE.SphereGeometry(0.16, 12, 8), pm('#a8762e', 0.35), 0, -0.05, 0, g).scale.y = 0.6;
  const f = mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd27a' }), 0.12, 0.06, 0, g, false); f.scale.y = 1.7; g.userData.f = f; return g; }
const SETX = [0, 14, 28, 42, 56];
const SETS = SETX.map(x => { const g = new THREE.Group(); g.position.x = x; S.add(g); return g; });
SETS.forEach((g, i) => { const f = mesh(new THREE.PlaneGeometry(16, 30), pm(['#5a4030', '#6b5a44', '#5e4432', '#6a5440', '#3e3428'][i], 0.95), 0, 0, -6, g, false); f.rotation.x = -Math.PI / 2; });

// ---- SET A: Al-Jazari's workshop. Brass gears on the wall turn, an automaton drummer starts drumming on "sendiri"
const A = SETS[0];
rect(16, 9, '#4a3526', A, 0, 0, -3.4, 0.1);
for (let i = 0; i < 9; i++) rect(0.06, 9, '#3a291d', A, -7 + i * 1.75, 0, -3.28, 0.03);
const GEARS = [[-0.95, 3.75, 0.7, 16, '#b8862e', 1], [0.2, 4.4, 0.46, 11, '#9c6f28', -16 / 11], [-0.05, 2.75, 0.36, 9, '#c79a45', 16 / 9 * -1]].map(([x, y, r, n, c, ratio]) => ({ g: gear(r, n, c, A, x, y, -3.1), ratio }));
GEARS[2].ratio = -16 / 9;
const winA = rect(1.1, 1.9, '#24365c', A, 1.55, 2.7, -3.28, 0.05, new THREE.MeshBasicMaterial({ color: '#e9c98a', fog: false }));
rect(1.3, 0.12, '#3a291d', A, 1.55, 2.6, -3.2, 0.12); rect(0.08, 1.9, '#3a291d', A, 1.55, 2.7, -3.2, 0.1);
const BENCH = new THREE.Group(); BENCH.position.set(-0.45, 0, -1.4); A.add(BENCH);
box(1.8, 0.12, 0.9, '#6b4630', BENCH, 0, 0.95, 0); for (const [a, b] of [[-0.8, -0.35], [0.8, -0.35], [-0.8, 0.35], [0.8, 0.35]]) box(0.09, 0.95, 0.09, '#4a3020', BENCH, a, 0, b);
// the drummer automaton: a little figure on a box, one arm with a stick, a drum in front
const DRUM = new THREE.Group(); DRUM.position.set(-0.3, 1.07, 0.1); DRUM.scale.setScalar(1.5); DRUM.rotation.y = 0.35; BENCH.add(DRUM);
box(0.7, 0.35, 0.45, '#8a5a32', DRUM, 0, 0, 0); for (let i = 0; i < 3; i++) gear(0.07, 8, '#c79a45', DRUM, -0.2 + i * 0.2, 0.17, 0.24, 0.03);
const dBody = mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.42, 12), pm('#2e5a6e', 0.6), -0.12, 0.56, 0, DRUM);
const dHead = mesh(new THREE.SphereGeometry(0.11, 14, 10), pm('#e0b98a', 0.6), -0.12, 0.88, 0, DRUM);
mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 12), pm('#a8322b', 0.6), -0.12, 0.98, 0, DRUM);
const dArm = new THREE.Group(); dArm.position.set(0.0, 0.7, 0.03); DRUM.add(dArm); mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), pm('#2e5a6e'), 0.1, -0.08, 0, dArm).rotation.z = 1.1;
mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 6), pm('#3a2a1c'), 0.3, -0.05, 0, dArm).rotation.z = 0.4;
mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.14, 18), pm('#c9a46a', 0.6), 0.26, 0.24, 0.02, DRUM);
const TOOLS = []; for (let i = 0; i < 3; i++) TOOLS.push(gear(0.1 + i * 0.02, 8 + i * 2, '#b8862e', BENCH, 0.35 + i * 0.22, 1.1, 0.1, 0.05));
TOOLS.forEach(g => g.rotation.x = -Math.PI / 2);
const LAMPS_A = [-2.3, 0.6].map(lx => oilLamp(A, lx, 4.6, -2.0));
const lampA = new THREE.PointLight('#ffb35c', 3.0, 8, 1.6); lampA.position.set(-0.4, 3.4, -0.6); A.add(lampA);

// ---- SET B: Diyarbakir. Black basalt city walls, palace dome; a name scroll unrolls on "Al-Jazari", a pin drops on "Diyarbakir"
const Bs = SETS[1];
sky(Bs, [[0, '#8a7458'], [0.6, '#d8b98a'], [1, '#f0d7a6']]);
const sunB = circle(0.9, '#fff0c8', Bs, -1.8, 5.2, -6.8, 0.02, 40, new THREE.MeshBasicMaterial({ color: '#fff0c8', fog: false }));
hill(18, 1.6, '#9a8160', Bs, 0, 0, -6.2, 3);
const PALACE = new THREE.Group(); PALACE.position.set(-0.1, 0, -5.4); Bs.add(PALACE);
box(2.6, 2.0, 1.2, '#cdb48c', PALACE, 0, 0, 0); mesh(new THREE.SphereGeometry(0.85, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), pm('#4f7a78', 0.5), 0, 2.0, 0, PALACE);
box(0.3, 3.2, 0.3, '#cdb48c', PALACE, 1.6, 0, 0.2); mesh(new THREE.ConeGeometry(0.22, 0.5, 10), pm('#4f7a78', 0.5), 1.6, 3.45, 0.2, PALACE);
const WALL = new THREE.Group(); WALL.position.set(0, 0, -3.6); Bs.add(WALL);
box(16, 1.9, 0.6, '#3b3633', WALL, 0, 0, 0, pm('#3b3633', 0.95)); for (let i = 0; i < 26; i++) box(0.3, 0.3, 0.6, '#3b3633', WALL, -7.5 + i * 0.6, 1.9, 0, pm('#3b3633', 0.95));
for (const tx of [-2.6, 2.4]) { box(1.1, 2.7, 1.0, '#34302d', WALL, tx, 0, 0.1, pm('#34302d', 0.95)); for (const dx of [-0.35, 0, 0.35]) box(0.24, 0.26, 1.0, '#34302d', WALL, tx + dx, 2.7, 0.1, pm('#34302d', 0.95)); }
for (let i = 0; i < 40; i++) rect(0.5, 0.025, '#2a2522', WALL, -7.5 + (i % 10) * 1.6 + (i % 2) * 0.4, 0.35 + Math.floor(i / 10) * 0.4, 0.31, 0.01);
const SCROLL = new THREE.Group(); SCROLL.position.set(-1.05, 2.95, -2.6); Bs.add(SCROLL);
mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.9, 12), pm('#7a4a26', 0.6), 0, 0, 0.03, SCROLL).rotation.z = Math.PI / 2;
const SCRP = new THREE.Group(); SCROLL.add(SCRP);
texPlane(1.7, 1.5, (x, w, h) => { paper(x, w, h); x.textAlign = 'center'; x.fillStyle = '#5a2a14'; x.font = `${w * 0.2}px AmiriQ`; x.direction = 'rtl'; x.fillText('الجزري', w / 2, h * 0.45); x.direction = 'ltr';
  x.font = `${w * 0.1}px PopXB`; x.fillStyle = '#3a2614'; x.fillText('AL-JAZARI', w / 2, h * 0.72); x.font = `${w * 0.055}px PopSB`; x.fillText('1136 - 1206', w / 2, h * 0.86); }, SCRP, 0, -0.75, 0);
const SCRB = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 12), pm('#7a4a26', 0.6), 0, -1.5, 0.03, SCROLL); SCRB.rotation.z = Math.PI / 2;
const PIN = new THREE.Group(); PIN.position.set(-0.1, 0, -5.0); Bs.add(PIN);
mesh(new THREE.SphereGeometry(0.22, 16, 12), pm('#a8322b', 0.4), 0, 0.42, 0, PIN); mesh(new THREE.ConeGeometry(0.12, 0.35, 12), pm('#a8322b', 0.4), 0, 0.17, 0, PIN).rotation.x = Math.PI;
const FLAGS_B = [-2.6, 2.4].map(tx => { const f = new THREE.Group(); f.position.set(tx, 3.0, -3.4); Bs.add(f); box(0.04, 0.9, 0.04, '#2a1d14', f, 0, 0, 0); const fl = new THREE.Group(); fl.position.set(0.02, 0.85, 0); f.add(fl); cut([[0, 0], [0.55, -0.1], [0, -0.32]], '#7a2a24', fl, 0, 0, 0, 0.02); return fl; });

// ---- SET C: scriptorium. A big kitab opens on "kitab", a year plaque flips in on "1206", ~50 little machine sketches fly out on "50"
const Cs = SETS[2];
rect(16, 9, '#5a4230', Cs, 0, 0, -3.4, 0.1);
for (const sx of [-4.8, 4.8]) { rect(2.4, 5.2, '#4a3020', Cs, sx, 0, -3.25, 0.25); for (let r = 0; r < 4; r++) { rect(2.2, 0.08, '#6e4a31', Cs, sx, 0.9 + r * 1.1, -3.0, 0.3); for (let b = 0; b < 7; b++) rect(0.22, 0.6 + (b * 37 % 5) * 0.06, ['#7a3a2a', '#4a5a3a', '#8a6a2e', '#5a4a3a'][(b + r) % 4], Cs, sx - 0.85 + b * 0.27, 0.98 + r * 1.1, -3.05, 0.25); } }
const archC = new THREE.Group(); archC.position.set(1.2, 0, -3.25); Cs.add(archC);
{ const p = []; for (let q = 0; q <= 20; q++) { const a = Math.PI * q / 20; p.push([Math.cos(a) * 1.0, 2.4 + Math.sin(a) * 1.0]); } p.push([-1.0, 0.9]); p.push([1.0, 0.9]); rect(2.0, 1.5, '#e9c98a', archC, 0, 0.9, 0, 0.04, new THREE.MeshBasicMaterial({ color: '#e9c98a', fog: false }));
  cut(p.slice(0, 21).concat([[-1.0, 2.4], [1.0, 2.4]]).slice(0, 21), '#e9c98a', archC, 0, 0, 0, 0.04, new THREE.MeshBasicMaterial({ color: '#e9c98a', fog: false })); }
const DESK = new THREE.Group(); DESK.position.set(-0.75, 0, -1.2); Cs.add(DESK);
box(2.4, 0.12, 1.1, '#6b4630', DESK, 0, 0.95, 0); box(2.2, 0.95, 0.9, '#4a3020', DESK, 0, 0, -0.05);
const BOOK = new THREE.Group(); BOOK.position.set(-0.1, 1.12, 0.15); BOOK.rotation.x = 0.55; BOOK.scale.setScalar(1.5); DESK.add(BOOK);
box(1.3, 0.06, 0.9, '#6a2a1c', BOOK, 0, 0, 0);
const pageTex = (n) => (x, w, h) => { paper(x, w, h); x.strokeStyle = '#5a3a1c'; x.lineWidth = 3;
  for (let i = 0; i < 3; i++) { const cx = w * (0.3 + 0.4 * (i % 2)), cy = h * (0.25 + i * 0.25); x.beginPath(); for (let k = 0; k <= 24; k++) { const a = k / 24 * 6.283, rr = (k % 2 ? 26 : 20) * (1 + n * 0.1); k ? x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : x.moveTo(cx + rr, cy); } x.stroke(); }
  x.fillStyle = 'rgba(70,40,20,0.6)'; for (let l = 0; l < 7; l++) x.fillRect(w * 0.12, h * (0.12 + l * 0.12), w * (0.3 + (l * 37 % 40) / 100), 3); };
const LPAGE = texPlane(0.62, 0.86, pageTex(0), BOOK, -0.32, 0.045, 0, 256); LPAGE.rotation.x = -Math.PI / 2;
const RPAGE = texPlane(0.62, 0.86, pageTex(1), BOOK, 0.32, 0.045, 0, 256); RPAGE.rotation.x = -Math.PI / 2;
const COVER = new THREE.Group(); COVER.position.set(0, 0.06, 0); BOOK.add(COVER);
box(0.66, 0.05, 0.9, '#7a2e1e', COVER, 0.33, 0, 0); { const d = texPlane(0.4, 0.4, (x, w, h) => { x.fillStyle = '#c9a13b'; x.strokeStyle = '#c9a13b'; x.lineWidth = 10; x.beginPath(); x.arc(w / 2, h / 2, w * 0.38, 0, 7); x.stroke(); x.beginPath(); x.arc(w / 2, h / 2, w * 0.18, 0, 7); x.fill(); }, COVER, 0.33, 0.056, 0, 128); d.rotation.x = -Math.PI / 2; }
const FLIP = new THREE.Group(); FLIP.position.set(0, 0.05, 0); BOOK.add(FLIP);
{ const fp = texPlane(0.6, 0.84, pageTex(2), FLIP, 0.31, 0, 0, 256); fp.rotation.x = -Math.PI / 2; }
const QUILL = new THREE.Group(); QUILL.position.set(0.8, 1.05, 0.15); DESK.add(QUILL);
mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.16, 12), pm('#2a2a2a', 0.3), 0, 0.08, 0, QUILL);
const qf = new THREE.Group(); qf.position.set(0, 0.12, 0); QUILL.add(qf); const qm = cut([[0, 0], [0.06, 0.3], [0.05, 0.6], [0, 0.75], [-0.04, 0.5], [-0.03, 0.2]], '#efe6d2', qf, 0, 0, 0, 0.01); qf.rotation.z = -0.35;
const PLAQ = new THREE.Group(); PLAQ.position.set(-0.9, 3.45, -2.4); Cs.add(PLAQ);
box(1.5, 0.62, 0.08, '#7a4a26', PLAQ, 0, -0.31, -0.05);
texPlane(1.36, 0.5, (x, w, h) => { paper(x, w, h); x.fillStyle = '#5a2a14'; x.textAlign = 'center'; x.font = `${h * 0.62}px PopXB`; x.fillText('1206 M', w / 2, h * 0.74); }, PLAQ, 0, 0, 0, 512);
const SKETCH = []; for (let i = 0; i < 10; i++) { const g = gear(0.09 + (i % 3) * 0.025, 8 + (i % 3) * 2, ['#b8862e', '#c79a45', '#9c6f28'][i % 3], Cs, 0, 0, 0, 0.04); g.visible = false; SKETCH.push({ g, i }); }
const COUNT = texPlane(0.9, 0.5, () => {}, Cs, -1.0, 3.0, -0.8, 256); COUNT.visible = false;
const cntC = COUNT.material.map.image, cntX = cntC.getContext('2d');
const lampC = new THREE.PointLight('#ffb35c', 3.0, 8, 1.6); lampC.position.set(-0.3, 2.6, -0.2); Cs.add(lampC);
const LAMP_C = oilLamp(Cs, 1.2, 4.5, -1.6);

// ---- SET D: machine hall. The elephant clock rises on "jam gajah", a water wheel on "pompa", the servant automaton on "boneka"
const Ds = SETS[3];
rect(16, 9, '#5a4634', Ds, 0, 0, -3.6, 0.1);
for (const ax of [-3.2, 0.0, 3.2]) { const g = new THREE.Group(); g.position.set(ax, 0, -3.45); Ds.add(g); box(0.35, 2.6, 0.3, '#7a6248', g, -1.0, 0, 0); box(0.35, 2.6, 0.3, '#7a6248', g, 1.0, 0, 0);
  const p = []; for (let q = 0; q <= 16; q++) { const a = Math.PI * q / 16; p.push([Math.cos(a) * 1.18, Math.sin(a) * 1.0]); } for (let q = 16; q >= 0; q--) { const a = Math.PI * q / 16; p.push([Math.cos(a) * 0.82, Math.sin(a) * 0.7]); } cut(p, '#7a6248', g, 0, 2.6, 0, 0.3); }
const ELE = new THREE.Group(); ELE.position.set(-1.05, 0, -1.6); ELE.rotation.y = 0.55; Ds.add(ELE);
const EL = new THREE.Group(); ELE.add(EL); const eg = '#8f8a84';
mesh(new THREE.SphereGeometry(0.62, 22, 16), pm(eg, 0.8), 0, 1.15, 0, EL).scale.set(1.3, 0.9, 0.85);
for (const [lx, lz] of [[-0.45, -0.3], [0.45, -0.3], [-0.45, 0.3], [0.45, 0.3]]) mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.85, 12), pm(eg, 0.8), lx, 0.42, lz, EL);
mesh(new THREE.SphereGeometry(0.36, 18, 14), pm(eg, 0.8), 0.85, 1.35, 0, EL);
{ const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(1.12, 1.25, 0), new THREE.Vector3(1.3, 0.9, 0), new THREE.Vector3(1.28, 0.5, 0), new THREE.Vector3(1.4, 0.32, 0)]);
  mesh(new THREE.TubeGeometry(cv, 20, 0.07, 8), pm(eg, 0.8), 0, 0, 0, EL); }
for (const s of [-1, 1]) { const e = circle(0.3, '#7f7a74', EL, 0.72, 1.4, 0.3 * s, 0.03); e.rotation.y = Math.PI / 2 + 0.4 * s; e.scale.set(1, 1.2, 1);
  mesh(new THREE.ConeGeometry(0.035, 0.28, 8), pm('#f2ead8', 0.4), 1.05, 1.08, 0.12 * s, EL).rotation.z = 1.9; }
for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.035, 8, 6), pm('#111'), 1.12, 1.45, 0.2 * s, EL);
box(1.2, 0.08, 0.9, '#a8322b', EL, 0, 1.68, 0);
const TOWER = new THREE.Group(); TOWER.position.set(-0.05, 1.76, 0); EL.add(TOWER);
box(0.85, 0.5, 0.7, '#c9a13b', TOWER, 0, 0, 0, pm('#c9a13b', 0.4));
for (const [px, pz] of [[-0.35, -0.28], [0.35, -0.28], [-0.35, 0.28], [0.35, 0.28]]) box(0.06, 0.6, 0.06, '#c9a13b', TOWER, px, 0.5, pz, pm('#c9a13b', 0.4));
box(0.95, 0.06, 0.8, '#c9a13b', TOWER, 0, 1.1, 0, pm('#c9a13b', 0.4));
mesh(new THREE.SphereGeometry(0.4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), pm('#3f6f7a', 0.4), 0, 1.16, 0, TOWER);
const BIRD = new THREE.Group(); BIRD.position.set(0, 1.62, 0); TOWER.add(BIRD);
mesh(new THREE.SphereGeometry(0.09, 10, 8), pm('#c9a13b', 0.3), 0, 0, 0, BIRD).scale.set(1.5, 1, 1); mesh(new THREE.ConeGeometry(0.03, 0.09, 6), pm('#c9a13b', 0.3), 0.17, 0.02, 0, BIRD).rotation.z = -Math.PI / 2;
const DIAL = circle(0.2, '#f3e6c8', TOWER, 0, 0.12, 0.36, 0.02); const HAND = box(0.025, 0.16, 0.02, '#2a1d14', TOWER, 0, 0.12, 0.39);
const WHEEL = new THREE.Group(); WHEEL.position.set(1.55, 1.45, -2.85); Ds.add(WHEEL);
const WR = new THREE.Group(); WHEEL.add(WR);
mesh(new THREE.TorusGeometry(0.85, 0.05, 8, 40), pm('#6b4630', 0.7), 0, 0, 0, WR); mesh(new THREE.TorusGeometry(0.35, 0.04, 8, 24), pm('#6b4630', 0.7), 0, 0, 0, WR);
for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const sp = box(0.05, 0.85, 0.05, '#6b4630', WR, 0, 0, 0); sp.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0); sp.rotation.z = a - Math.PI / 2;
  const bk = box(0.14, 0.14, 0.14, '#8a5a32', WR, 0, 0, 0); bk.position.set(Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0); }
box(0.12, 1.5, 0.12, '#4a3020', Ds, 1.55, 0, -3.0); rect(2.2, 0.25, '#4f7a8a', Ds, 1.4, 0, -2.6, 0.5, pm('#4f7a8a', 0.3));
const SERV = new THREE.Group(); SERV.position.set(-0.05, 0, -2.5); Ds.add(SERV);
box(0.6, 0.7, 0.5, '#6b4630', SERV, 0, 0, 0);
const SV = new THREE.Group(); SV.position.set(0, 0.7, 0); SERV.add(SV);
mesh(new THREE.ConeGeometry(0.2, 0.55, 14), pm('#2e5a6e', 0.6), 0, 0.28, 0, SV); mesh(new THREE.SphereGeometry(0.1, 12, 10), pm('#e0b98a', 0.6), 0, 0.64, 0, SV);
mesh(new THREE.ConeGeometry(0.1, 0.12, 10), pm('#a8322b', 0.6), 0, 0.76, 0, SV);
const JUG = new THREE.Group(); JUG.position.set(0.16, 0.42, 0.08); SV.add(JUG); mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.16, 10), pm('#c9a13b', 0.4), 0.05, 0, 0, JUG);
const DROPS = []; for (let i = 0; i < 6; i++) { const m = mesh(new THREE.SphereGeometry(0.025, 6, 5), pm('#7fb0c0', 0.2), 0, 0, 0, Ds, false); m.visible = false; DROPS.push(m); }
const lampD = new THREE.PointLight('#ffb35c', 2.6, 8, 1.6); lampD.position.set(-0.3, 3.0, -0.6); Ds.add(lampD);

// ---- SET E: night library (ayat), the open book glows on "ilmu"; on "memudahkan" a little canal fills and seedlings grow
const Es = SETS[4];
sky(Es, [[0, '#1c1a2a'], [0.7, '#3a3348'], [1, '#5a4a52']]);
const MOON = new THREE.Group(); MOON.position.set(1.2, 5.8, -6.6); Es.add(MOON);
{ const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff1c8'; x.beginPath(); x.arc(128, 128, 100, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(170, 105, 92, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; MOON.add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false }))); }
const STARS = []; for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.035 + (i % 3) * 0.015, 6), new THREE.MeshBasicMaterial({ color: '#fff4dc', transparent: true, fog: false })); m.position.set(-6 + (i * 37 % 120) / 10, 5.5 + (i * 53 % 50) / 10, -6.7); Es.add(m); STARS.push({ m, ph: i * 1.7 }); }
hill(18, 1.3, '#2a2633', Es, 0, 0, -6.0, 6);
rect(16, 2.2, '#4a3f48', Es, 0, 0, -3.6, 0.2);
for (const ax of [-3.0, 0.0, 3.0]) { const g = new THREE.Group(); g.position.set(ax, 0, -3.35); Es.add(g); box(0.35, 2.3, 0.3, '#5a4a50', g, -0.9, 0, 0); box(0.35, 2.3, 0.3, '#5a4a50', g, 0.9, 0, 0);
  const p = []; for (let q = 0; q <= 16; q++) { const a = Math.PI * q / 16; p.push([Math.cos(a) * 1.08, Math.sin(a) * 0.9]); } for (let q = 16; q >= 0; q--) { const a = Math.PI * q / 16; p.push([Math.cos(a) * 0.72, Math.sin(a) * 0.6]); } cut(p, '#5a4a50', g, 0, 2.3, 0, 0.3); }
const STAND = new THREE.Group(); STAND.position.set(-0.85, 0, -1.4); Es.add(STAND);
box(0.12, 1.0, 0.12, '#4a3020', STAND, 0, 0, 0); box(0.9, 0.08, 0.6, '#6b4630', STAND, 0, 1.0, 0).rotation.x = -0.35;
const OBOOK = new THREE.Group(); OBOOK.position.set(0, 1.12, 0.02); OBOOK.rotation.x = 0.5; OBOOK.scale.setScalar(1.5); STAND.add(OBOOK);
for (const s of [-1, 1]) { const pg = texPlane(0.4, 0.55, pageTex(s + 1), OBOOK, 0.2 * s, 0.02, 0, 256); pg.rotation.x = -Math.PI / 2; pg.rotation.y = -0.12 * s; }
const glowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,230,160,1)'); g.addColorStop(1, 'rgba(255,230,160,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const GLOW = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: glowT, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
GLOW.position.set(0, 1.35, 0.1); STAND.add(GLOW);
const glowL = new THREE.PointLight('#ffd27a', 0, 5, 1.6); glowL.position.set(-0.85, 1.6, -1.0); Es.add(glowL);
const CANAL = rect(3.4, 0.06, '#4f7a8a', Es, -0.4, 0, -0.35, 0.3, pm('#4f7a8a', 0.25)); CANAL.scale.x = 0.001;
rect(3.6, 0.08, '#5a4632', Es, -0.4, 0, -0.75, 0.12); rect(3.6, 0.08, '#5a4632', Es, -0.4, 0, -0.0, 0.12);
const SPROUT = []; for (let i = 0; i < 5; i++) { const g = new THREE.Group(); g.position.set(-1.9 + i * 0.55, 0.05, -0.95); Es.add(g);
  mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.4, 6), pm('#5a8a3a'), 0, 0.2, 0, g); for (const s of [-1, 1]) { const l = mesh(new THREE.SphereGeometry(0.09, 10, 8), pm('#6aa04a', 0.6), 0.09 * s, 0.38, 0, g); l.scale.set(1.4, 0.5, 0.8); l.rotation.z = 0.5 * s; }
  g.scale.setScalar(0.001); SPROUT.push(g); }
const LANTERNS = [-2.0, 2.2].map(lx => { const g = new THREE.Group(); g.position.set(lx, 2.9, -2.2); Es.add(g); box(0.02, 0.6, 0.02, '#222', g, 0, 0.3, 0);
  mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.36, 8), new THREE.MeshStandardMaterial({ color: '#ffcf7a', emissive: '#ffae42', emissiveIntensity: 1.3 }), 0, 0.1, 0, g, false); return g; });
const lampE = new THREE.PointLight('#ffb35c', 2.8, 8, 1.6); lampE.position.set(0.2, 2.6, -1.4); Es.add(lampE);

// dust motes in every set (old film air)
const DUST = []; { const gm = new THREE.SphereGeometry(0.018, 5, 4), mm = new THREE.MeshBasicMaterial({ color: '#ffe8c0', transparent: true, opacity: 0.5 });
  for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(gm, mm); S.add(m); DUST.push({ m, set: i % 5, ph: i * 0.618, x: ((i * 73) % 100) / 100, y: ((i * 41) % 100) / 100, z: ((i * 29) % 100) / 100 }); } }
