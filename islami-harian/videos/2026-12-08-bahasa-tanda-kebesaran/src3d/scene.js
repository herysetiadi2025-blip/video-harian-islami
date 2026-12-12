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

// ---------------------------------------------------------------- UI/UX x 3D: bright pastel studio, floating rounded app panels, phone screens, chat bubbles
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; R.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(R.domElement);
const ov = document.createElement('canvas'); ov.width = W; ov.height = H; document.body.appendChild(ov);
const g2 = ov.getContext('2d');
const S = new THREE.Scene();
S.background = new THREE.Color('#dfe9f5');
S.fog = new THREE.Fog('#dfe9f5', 16, 34);
const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 300);
const hemi = new THREE.HemisphereLight('#ffffff', '#c9d3e6', 1.7); S.add(hemi);
const sun = new THREE.DirectionalLight('#fff4e6', 2.0); sun.position.set(5, 10, 8); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 6;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); S.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#cfe0ff', 0.8); rim.position.set(-6, 6, -6); S.add(rim, rim.target);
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
function rr(w, h, r) { const p = []; const q = (cx, cy, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + i / 6 * Math.PI / 2; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  q(w / 2 - r, h / 2 - r, 0); q(-w / 2 + r, h / 2 - r, Math.PI / 2); q(-w / 2 + r, -h / 2 + r, Math.PI); q(w / 2 - r, -h / 2 + r, Math.PI * 1.5); return p; }
// floating UI panel: rounded slab + canvas face; returns group (origin at panel centre)
function panel(w, h, draw, parent, x, y, z, col = '#ffffff', cw = 512) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  cut(rr(w, h, Math.min(w, h) * 0.12), col, g, 0, 0, -0.06, 0.06, pm(col, 0.5));
  if (draw) { const c = document.createElement('canvas'); c.width = cw; c.height = Math.round(cw * h / w); const x2 = c.getContext('2d'); x2.beginPath(); x2.roundRect(0, 0, c.width, c.height, c.width * 0.12 * Math.min(w, h) / w); x2.clip(); draw(x2, c.width, c.height);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.999, h * 0.999), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.z = 0.032; g.add(m); g.userData.tex = t; g.userData.ctx = x2; g.userData.cv = c; }
  return g;
}
function bubble(text, col, fg, parent, x, y, z, fs = 64, font = 'PopXB') {
  const tmp = document.createElement('canvas').getContext('2d'); tmp.font = `${fs}px ${font}`; const tw = tmp.measureText(text).width;
  const w = (tw + fs * 1.4) / 300, h = fs * 1.9 / 300;
  const g = panel(w, h, (x2, cw, ch) => { x2.fillStyle = col; x2.fillRect(0, 0, cw, ch); x2.fillStyle = fg; x2.font = `${fs * cw / (w * 300)}px ${font}`; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.direction = /[؀-ۿ]/.test(text) ? 'rtl' : 'ltr'; x2.fillText(text, cw / 2, ch * 0.54); }, parent, x, y, z, col, Math.round(w * 300));
  const tail = cut([[-0.08, 0], [0.1, 0], [-0.12, -0.16]], col, g, -w * 0.25, -h / 2 + 0.01, -0.05, 0.05, pm(col, 0.5)); return g;
}
function icon(draw, size, col, parent, x, y, z) { return panel(size, size, (x2, w, h) => { x2.fillStyle = col; x2.fillRect(0, 0, w, h); draw(x2, w, h); }, parent, x, y, z, col, 256); }
const SETX = [0, 14, 28, 42, 56];
const SETS = SETX.map(x => { const g = new THREE.Group(); g.position.x = x; S.add(g); return g; });
const FLOOR = ['#e7eef8', '#f3ebf6', '#eaf5ee', '#e8f0fb', '#1d2440'];
SETS.forEach((g, i) => { const f = mesh(new THREE.PlaneGeometry(16, 30), pm(FLOOR[i], 0.95), 0, 0, -6, g, false); f.rotation.x = -Math.PI / 2; });
function backdrop(parent, col, dots) { rect(16, 9, col, parent, 0, 0, -3.6, 0.1); for (let i = 0; i < 18; i++) { const c = circle(0.05 + (i % 3) * 0.03, dots, parent, -6 + (i * 53 % 120) / 10, 0.6 + (i * 37 % 70) / 10, -3.45, 0.02); } }

// ---- SET A: a giant phone showing the viral clip; views counter + hearts + notifications pop on "heboh"
const A = SETS[0];
backdrop(A, '#cfdcf0', '#b4c6e4');
const PHONE = new THREE.Group(); PHONE.position.set(-0.85, 2.75, -1.6); PHONE.rotation.y = 0.28; A.add(PHONE);
cut(rr(1.75, 3.3, 0.24), '#20242e', PHONE, 0, 0, -0.08, 0.1, pm('#20242e', 0.35));
const SCREEN = panel(1.6, 3.1, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7fc4ff'); g.addColorStop(1, '#ffd9a8'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = '#4e8f4e'; x.fillRect(0, h * 0.72, w, h * 0.28);
  x.fillStyle = '#3a2a24'; x.beginPath(); x.arc(w * 0.5, h * 0.42, w * 0.11, 0, 7); x.fill(); x.fillStyle = '#e94f4f'; x.beginPath(); x.roundRect(w * 0.36, h * 0.5, w * 0.28, h * 0.24, 24); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(w * 0.58, h * 0.25, w * 0.34, h * 0.08, 30); x.fill(); x.fillStyle = '#20242e'; x.font = `bold ${w * 0.07}px PopXB`; x.fillText('Hello!', w * 0.63, h * 0.303);
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, h * 0.9, w, h * 0.1); x.fillStyle = '#fff'; x.fillRect(w * 0.06, h * 0.945, w * 0.6, 8); x.fillStyle = '#ff4d6d'; x.fillRect(w * 0.06, h * 0.945, w * 0.36, 8); }, PHONE, 0, 0, 0.03, '#000', 384);
const PLAY = circle(0.22, '#ffffff', PHONE, 0, 0.0, 0.1, 0.04, 40, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }));
const PLAYT = cut([[-0.07, -0.1], [0.12, 0], [-0.07, 0.1]], '#ff4d6d', PLAY, 0.0, 0, 0.05, 0.02, new THREE.MeshBasicMaterial({ color: '#ff4d6d' }));
const VIEWS = panel(1.3, 0.42, null, A, -0.95, 4.75, -1.3, '#ffffff'); { const c = document.createElement('canvas'); c.width = 520; c.height = 168; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.42), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.z = 0.032; VIEWS.add(m); VIEWS.userData = { c, t, last: -1 }; }
const HEARTS = []; for (let i = 0; i < 9; i++) { const g = icon((x, w, h) => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(w / 2, h * 0.78); x.bezierCurveTo(w * 0.05, h * 0.45, w * 0.25, h * 0.12, w / 2, h * 0.32); x.bezierCurveTo(w * 0.75, h * 0.12, w * 0.95, h * 0.45, w / 2, h * 0.78); x.fill(); }, 0.32, ['#ff4d6d', '#ff7a59', '#ff4d6d'][i % 3], A, 0, 0, 0); g.visible = false; HEARTS.push(g); }
const NOTIF = [['🔔 Lagi ramai dibahas!', '#ffffff'], ['💬 Banyak yang kagum', '#ffffff']].map(([tx, c], i) => panel(1.75, 0.36, (x, w, h) => { x.fillStyle = c; x.fillRect(0, 0, w, h); x.fillStyle = '#20242e'; x.font = `${h * 0.34}px PopSB`; x.textBaseline = 'middle'; x.fillText(tx, w * 0.06, h * 0.54); }, A, -0.75, 1.3 - i * 0.48, -0.4, c, 640));
NOTIF.forEach(n => n.visible = false);

// ---- SET B: English chat bubbles pop around a stage; applause/star rating on "kagum"
const Bs = SETS[1];
backdrop(Bs, '#ead7f0', '#d9bfe4');
box(3.6, 0.25, 2.0, '#ffffff', Bs, -0.6, 0, -1.6, pm('#ffffff', 0.4));
const MIC = new THREE.Group(); MIC.position.set(-0.9, 0.25, -1.6); Bs.add(MIC); box(0.05, 1.2, 0.05, '#2a2f3a', MIC, 0, 0, 0); mesh(new THREE.SphereGeometry(0.11, 14, 10), pm('#2a2f3a', 0.3), 0, 1.3, 0, MIC);
const BUB_B = [['Hello!', '#4f7cff', '#fff', -1.5, 4.4], ['Nice to meet you', '#ffffff', '#20242e', -0.75, 3.55], ['Thank you!', '#2fbf8f', '#fff', -1.35, 2.7]].map(([t, c, f, x, y]) => bubble(t, c, f, Bs, x, y, -1.4, 56));
const STAR = panel(1.6, 0.5, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { const cx = w * (0.12 + i * 0.19), cy = h * 0.52, R1 = h * 0.34; x.fillStyle = '#ffc531'; x.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? R1 * 0.45 : R1; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.fill(); } }, Bs, -0.9, 5.25, -1.2, '#fff');
const CLAP = []; for (let i = 0; i < 8; i++) { const g = icon((x, w, h) => { x.font = `${w * 0.7}px serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(['👏', '⭐', '😍', '👍'][i % 4], w / 2, h * 0.55); }, 0.36, '#ffffff', Bs, 0, 0, 0); g.visible = false; CLAP.push(g); }

// ---- SET C: two app-tile doors "ILMU" and "SILATURAHMI" that swing open on their words
const Cs = SETS[2];
backdrop(Cs, '#d5efe0', '#bfe3cd');
function door(label, col, ico, x) { const fr = new THREE.Group(); fr.position.set(x, 0, -2.2); Cs.add(fr);
  rect(1.25, 2.5, '#ffffff', fr, 0, 0, -0.1, 0.08); const glow = rect(1.05, 2.3, '#fff6c8', fr, 0, 0.05, -0.04, 0.02, new THREE.MeshBasicMaterial({ color: '#fff3b8' }));
  const hinge = new THREE.Group(); hinge.position.set(-0.53, 0, 0); fr.add(hinge);
  const d = panel(1.06, 2.3, (x2, w, h) => { x2.fillStyle = col; x2.fillRect(0, 0, w, h); x2.font = `${w * 0.36}px serif`; x2.textAlign = 'center'; x2.fillText(ico, w / 2, h * 0.42); x2.fillStyle = '#fff'; x2.font = `${label.length > 6 ? w * 0.105 : w * 0.17}px PopXB`; x2.fillText(label, w / 2, h * 0.66); x2.fillStyle = 'rgba(255,255,255,0.8)'; x2.beginPath(); x2.arc(w * 0.84, h * 0.5, w * 0.04, 0, 7); x2.fill(); }, hinge, 0.53, 1.2, 0.0, col);
  const rays = []; for (let i = 0; i < 5; i++) { const r = rect(0.06, 0.9, '#fff3b8', fr, -0.4 + i * 0.2, 2.6, -0.06, 0.01, new THREE.MeshBasicMaterial({ color: '#ffe98a', transparent: true, opacity: 0 })); rays.push(r); }
  return { hinge, rays }; }
const DOOR1 = door('ILMU', '#3d7bf0', '📖', -1.65), DOOR2 = door('SILATURAHMI', '#2fae74', '🤝', -0.2);
const KEY = icon((x, w, h) => { x.font = `${w * 0.66}px serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('🔑', w / 2, h * 0.56); }, 0.5, '#ffffff', Cs, -0.9, 3.4, -1.2);

// ---- SET D: a globe; greeting bubbles in many languages pop around it on "bangsa", linked by arcs
const Ds = SETS[3];
backdrop(Ds, '#d6e3f7', '#bfd2ef');
const GLOBE = new THREE.Group(); GLOBE.position.set(-0.85, 2.5, -2.0); Ds.add(GLOBE);
{ const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#5fa8e8'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#7cc47a';
  [[70, 70, 60, 40], [110, 150, 35, 55], [250, 70, 45, 35], [270, 150, 40, 50], [380, 80, 80, 45], [420, 180, 35, 22], [330, 120, 18, 14]].forEach(([a, b, rx, ry]) => { x.beginPath(); x.ellipse(a, b, rx, ry, 0.3, 0, 7); x.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; mesh(new THREE.SphereGeometry(1.05, 40, 28), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), 0, 0, 0, GLOBE); }
mesh(new THREE.TorusGeometry(1.25, 0.025, 8, 60), pm('#ffffff', 0.4), 0, 0, 0, GLOBE).rotation.x = 1.2;
box(0.12, 1.4, 0.12, '#ffffff', Ds, -0.85, 0, -2.0); box(0.9, 0.12, 0.9, '#ffffff', Ds, -0.85, 0, -2.0);
const HELLO = [['Halo', -1.95, 4.4], ['Hello', -0.45, 4.3], ['مرحبا', -2.1, 3.35], ['Bonjour', -1.85, 2.15], ['Konnichiwa', -1.45, 1.05], ['Hola', -0.3, 1.25]].map(([t, x, y], i) =>
  ({ g: bubble(t, ['#ff7a59', '#4f7cff', '#2fae74', '#9b5de5', '#f4a300', '#e94f8a'][i], '#fff', Ds, x, y, -1.3, 52, t === 'مرحبا' ? 'AmiriQ' : 'PopXB'), i }));
HELLO.forEach(({ g }) => g.position.z = -0.75);

// ---- SET E: night sky app (ayat): starry backdrop, glowing planet + earth panel; on "pelajari" a language-picker panel scrolls
const Es = SETS[4];
sky(Es, [[0, '#0f1633'], [0.7, '#27315e'], [1, '#3d4a86']]);
const STARS = []; for (let i = 0; i < 46; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.03 + (i % 3) * 0.015, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, fog: false })); m.position.set(-6 + (i * 37 % 120) / 10, 4.5 + (i * 53 % 60) / 10, -6.7); Es.add(m); STARS.push({ m, ph: i * 1.7 }); }
const MOON = new THREE.Group(); MOON.position.set(1.4, 6.1, -6.6); Es.add(MOON);
{ const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff6d8'; x.beginPath(); x.arc(128, 128, 100, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(170, 105, 92, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; MOON.add(new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false }))); }
hill(18, 1.2, '#2a3360', Es, 0, 0, -6.0, 4);
const EARTH = new THREE.Group(); EARTH.position.set(-1.0, 2.2, -2.6); Es.add(EARTH);
{ const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#3e7fd0'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#5fb46a';
  [[70, 70, 60, 40], [110, 150, 35, 55], [250, 70, 45, 35], [270, 150, 40, 50], [380, 80, 80, 45]].forEach(([a, b, rx, ry]) => { x.beginPath(); x.ellipse(a, b, rx, ry, 0.3, 0, 7); x.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; mesh(new THREE.SphereGeometry(0.75, 36, 24), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: '#16305a', emissiveIntensity: 0.5 }), 0, 0, 0, EARTH); }
const PICK = panel(2.1, 2.35, (x, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); x.fillStyle = '#4f7cff'; x.fillRect(0, 0, w, h * 0.17); x.fillStyle = '#fff'; x.font = `${h * 0.075}px PopXB`; x.fillText('Pilih bahasa', w * 0.07, h * 0.115);
  ['Arab  العربية', 'Inggris  English', 'Jepang  Nihongo', 'Turki  Türkçe', 'Jerman  Deutsch'].forEach((l, i) => { const y = h * (0.27 + i * 0.155); x.fillStyle = i === 0 ? '#e8efff' : '#f6f7fb'; x.beginPath(); x.roundRect(w * 0.05, y - h * 0.065, w * 0.9, h * 0.13, 16); x.fill();
    x.fillStyle = '#20242e'; x.font = `${h * 0.06}px PopSB`; x.fillText(l, w * 0.1, y + h * 0.02); x.strokeStyle = '#4f7cff'; x.lineWidth = 5; x.beginPath(); x.arc(w * 0.86, y, h * 0.03, 0, 7); x.stroke(); if (i === 0) { x.fillStyle = '#4f7cff'; x.beginPath(); x.arc(w * 0.86, y, h * 0.018, 0, 7); x.fill(); } }); }, Es, -1.0, 2.45, -1.0, '#ffffff', 640);
PICK.visible = false;
const LANTERNS = [-2.3, 2.3].map(lx => { const g = new THREE.Group(); g.position.set(lx, 3.4, -2.4); Es.add(g); box(0.02, 0.6, 0.02, '#ccc', g, 0, 0.3, 0);
  mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.36, 8), new THREE.MeshStandardMaterial({ color: '#ffe1a0', emissive: '#ffb84a', emissiveIntensity: 1.3 }), 0, 0.1, 0, g, false); return g; });
const lampE = new THREE.PointLight('#ffd9a0', 2.2, 8, 1.6); lampE.position.set(0.2, 2.6, -0.6); Es.add(lampE);

// floating sparkle dots in every set
const DUST = []; { const gm = new THREE.SphereGeometry(0.02, 5, 4), mm = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 });
  for (let i = 0; i < 50; i++) { const m = new THREE.Mesh(gm, mm); S.add(m); DUST.push({ m, set: i % 5, ph: i * 0.618, x: ((i * 73) % 100) / 100, y: ((i * 41) % 100) / 100, z: ((i * 29) % 100) / 100 }); } }
