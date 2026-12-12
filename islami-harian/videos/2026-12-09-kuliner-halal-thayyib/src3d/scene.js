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

// ---------------------------------------------------------------- INFOGRAPHIC x 3D: bright studio, data panels, map pins, bar chart, badges, counters
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; R.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(R.domElement);
const ov = document.createElement('canvas'); ov.width = W; ov.height = H; document.body.appendChild(ov);
const g2 = ov.getContext('2d');
const S = new THREE.Scene();
S.background = new THREE.Color('#e9eef6');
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
function bowl(parent, x, y, z, col, fill) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  mesh(new THREE.SphereGeometry(0.28, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), pm(col, 0.4), 0, 0.26, 0, g).material.side = THREE.DoubleSide;
  const f = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 20), pm(fill, 0.7), 0, 0.22, 0, g); return g; }
function skewer(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); for (let k = 0; k < 2; k++) { const s2 = new THREE.Group(); s2.position.x = -0.08 + k * 0.16; s2.rotation.z = 0.25 - k * 0.5; g.add(s2);
  mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 6), pm('#d9b98a'), 0, 0.3, 0, s2); for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(0.1, 0.08, 0.1), pm('#8a4a20', 0.6), 0, 0.2 + i * 0.1, 0, s2); } return g; }
function pinMesh(parent, col = '#e74c3c') { const g = new THREE.Group(); parent.add(g); mesh(new THREE.SphereGeometry(0.1, 14, 10), pm(col, 0.4), 0, 0.24, 0, g); mesh(new THREE.ConeGeometry(0.07, 0.2, 10), pm(col, 0.4), 0, 0.1, 0, g).rotation.x = Math.PI; return g; }
function label(text, bg, fg, parent, x, y, z, w = 0.9, h = 0.26) { return panel(w, h, (c, cw, ch) => { c.fillStyle = bg; c.fillRect(0, 0, cw, ch); c.fillStyle = fg; c.font = `${ch * 0.56}px PopXB`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, cw / 2, ch * 0.56); }, parent, x, y, z, bg, 384); }
const SETX = [0, 14, 28, 42, 56];
const SETS = SETX.map(x => { const g = new THREE.Group(); g.position.x = x; S.add(g); return g; });
const FLOOR = ['#e9eef6', '#f6eee4', '#eef3ea', '#eaf4ee', '#f3eee6'];
SETS.forEach((g, i) => { const f = mesh(new THREE.PlaneGeometry(16, 30), pm(FLOOR[i], 0.95), 0, 0, -6, g, false); f.rotation.x = -Math.PI / 2; });
function grid(parent, col, line, ox = 0) { rect(16, 9, col, parent, 0, 0, -3.6, 0.1); for (let i = 0; i < 15; i++) rect(0.02, 9, line, parent, -7 + i + ox, 0, -3.48, 0.01); for (let j = 0; j < 9; j++) rect(16, 0.02, line, parent, 0, j + 0.5, -3.48, 0.01); }

// ---- SET A: map of Indonesia on a board; 6 city pins pop one by one; "6 KOTA" counter; trophy rises on "terbaik"
const A = SETS[0];
grid(A, '#dfe8f5', '#c9d6ea');
const MAPA = panel(2.5, 1.45, (x, w, h) => { x.fillStyle = '#9fd0f5'; x.fillRect(0, 0, w, h); x.fillStyle = '#6dbb6a';
  const isl = [[0.1, 0.25, 0.14, 0.06, 0.6], [0.3, 0.6, 0.1, 0.035, 0.05], [0.44, 0.3, 0.09, 0.09, 0], [0.56, 0.32, 0.03, 0.08, 0.6], [0.47, 0.63, 0.02, 0.015, 0], [0.55, 0.66, 0.05, 0.015, 0], [0.86, 0.42, 0.09, 0.06, 0.1]];
  isl.forEach(([u, v, rx, ry, r]) => { x.beginPath(); x.ellipse(u * w, v * h, rx * w, ry * w, r, 0, 7); x.fill(); });
  x.fillStyle = '#1d2b4a'; x.font = `${h * 0.08}px PopXB`; x.fillText('INDONESIA', w * 0.05, h * 0.92); x.strokeStyle = '#ffffff'; x.lineWidth = 10; x.strokeRect(0, 0, w, h); }, A, -1.05, 2.75, -1.9, '#ffffff', 768); MAPA.scale.setScalar(0.84);
box(0.08, 2.0, 0.08, '#8a9ab5', A, -1.05, 0, -2.0);
const PINUV = [[0.09, 0.22], [0.2, 0.36], [0.3, 0.6], [0.36, 0.62], [0.42, 0.63], [0.57, 0.3]];
const PINS_A = PINUV.map(([u, v]) => { const g = pinMesh(A); g.position.set(-1.05 + (-1.25 + u * 2.5) * 0.84, 2.75 + (0.725 - v * 1.45) * 0.84, -1.8); g.visible = false; return g; });
const COUNT_A = panel(1.1, 0.5, null, A, -1.55, 4.0, -1.5, '#1d2b4a'); { const c = document.createElement('canvas'); c.width = 440; c.height = 200; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.5), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.z = 0.032; COUNT_A.add(m); COUNT_A.userData = { c, t, last: -1 }; }
const TROPHY = new THREE.Group(); TROPHY.position.set(-0.1, 0, -1.2); A.add(TROPHY);
box(0.5, 0.25, 0.4, '#2b3a5a', TROPHY, 0, 0, 0); mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.35, 14), pm('#f2b632', 0.3), 0, 0.42, 0, TROPHY);
mesh(new THREE.SphereGeometry(0.28, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), pm('#f2b632', 0.3), 0, 0.88, 0, TROPHY).material.side = THREE.DoubleSide;
for (const s2 of [-1, 1]) mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 16, Math.PI), pm('#f2b632', 0.3), 0.3 * s2, 0.78, 0, TROPHY).rotation.z = s2 > 0 ? -Math.PI / 2 : Math.PI / 2;
mesh(new THREE.OctahedronGeometry(0.08), pm('#ffffff', 0.2, '#fff3b0'), 0, 0.98, 0, TROPHY);

// ---- SET B: bar chart; bars rise on Rendang / sate / soto with a dish on each; hearts on "jatuh cinta"
const Bs = SETS[1];
grid(Bs, '#f5e6d3', '#ead2b5');
const CHART = new THREE.Group(); CHART.position.set(-0.9, 0, -1.6); CHART.scale.setScalar(0.95); Bs.add(CHART);
box(2.6, 0.06, 0.6, '#5a4a3a', CHART, 0, 0.0, 0); box(0.06, 3.6, 0.06, '#5a4a3a', CHART, -1.3, 0, -0.2);
const BARS = [['RENDANG', '#c0392b', 2.2], ['SATE', '#e67e22', 1.8], ['SOTO', '#f1c40f', 1.6]].map(([n, c, h], i) => { const g = new THREE.Group(); g.position.set(-0.8 + i * 0.8, 0.06, 0); CHART.add(g);
  const bar = box(0.5, 1, 0.4, c, g, 0, 0, 0, pm(c, 0.5)); const lb = label(n, '#ffffff', '#2b2b2b', g, 0, -0.25, 0.25, 0.72, 0.2); lb.position.y = -0.18;
  const top = new THREE.Group(); g.add(top); if (i === 0) bowl(top, 0, 0, 0, '#ffffff', '#6e2b14'); else if (i === 1) skewer(top, 0, 0, 0); else bowl(top, 0, 0, 0, '#ffffff', '#f4c542');
  return { g, bar, top, h }; });
const HEARTS_B = []; for (let i = 0; i < 8; i++) { const g = icon((x, w, h) => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(w / 2, h * 0.78); x.bezierCurveTo(w * 0.05, h * 0.45, w * 0.25, h * 0.12, w / 2, h * 0.32); x.bezierCurveTo(w * 0.75, h * 0.12, w * 0.95, h * 0.45, w / 2, h * 0.78); x.fill(); }, 0.3, '#ff4d6d', Bs, 0, 0, 0); g.visible = false; HEARTS_B.push(g); }

// ---- SET C: a clipboard checklist "SYARAT"; an exclamation badge pops on "tekankan"
const Cs = SETS[2];
grid(Cs, '#e4eedf', '#cfe0c6');
const CLIP = new THREE.Group(); CLIP.position.set(-0.95, 2.6, -1.8); CLIP.rotation.z = 0.04; Cs.add(CLIP);
panel(1.9, 2.5, (x, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); x.fillStyle = '#2f7d4f'; x.fillRect(0, 0, w, h * 0.16); x.fillStyle = '#fff'; x.font = `${h * 0.058}px PopXB`; x.textAlign = 'center'; x.fillText('SYARAT MAKANAN', w / 2, h * 0.105);
  x.textAlign = 'left'; ['Enak', 'Bergizi', '? ? ?'].forEach((t, i) => { const y = h * (0.32 + i * 0.2); x.strokeStyle = '#2b2b2b'; x.lineWidth = 6; x.strokeRect(w * 0.1, y - h * 0.05, h * 0.08, h * 0.08); x.fillStyle = '#2b2b2b'; x.font = `${h * 0.07}px PopSB`; x.fillText(t, w * 0.3, y + h * 0.02); }); }, CLIP, 0, 0, 0, '#c8a46a', 512);
box(0.6, 0.18, 0.1, '#8a9ab5', CLIP, 0, 1.2, 0.02);
const TICKS_C = [0, 1].map(i => { const g = label('✓', '#2f7d4f', '#ffffff', CLIP, -0.66, 0.5 - i * 0.5, 0.05, 0.22, 0.22); g.visible = false; return g; });
const BANG = new THREE.Group(); BANG.position.set(-0.35, 4.05, -1.3); Cs.add(BANG); { const c2 = circle(0.32, '#e74c3c', BANG, 0, 0, 0, 0.06); const t = label('!', '#e74c3c', '#ffffff', BANG, 0, 0, 0.06, 0.4, 0.4); } BANG.visible = false;

// ---- SET D: badges "ENAK" (small), then big "HALAL" and "BAIK" badges flip in
const Ds = SETS[3];
grid(Ds, '#dff0e6', '#c3e2cf', 0.45);
function badge(text, col, r, x, y) { const g = new THREE.Group(); g.position.set(x, y, -1.5); Ds.add(g); mesh(new THREE.CylinderGeometry(r, r, 0.1, 40), pm(col, 0.4), 0, 0, 0, g).rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(r * 0.86, 0.025, 8, 40), pm('#ffffff', 0.3), 0, 0, 0.06, g); const l = label(text, col, '#ffffff', g, 0, -r * 0.18, 0.07, r * 1.45, r * 0.5); const ck = label('✓', col, '#ffffff', g, 0, r * 0.35, 0.07, r * 0.6, r * 0.5); g.visible = false; return g; }
const B_ENAK = badge('ENAK', '#8a9ab5', 0.36, -0.45, 4.1), B_HALAL = badge('HALAL', '#2f7d4f', 0.58, -1.35, 3.25), B_BAIK = badge('BAIK', '#e0a31b', 0.58, -1.35, 1.75);
const PLUS = label('+', '#ffffff', '#2b2b2b', Ds, -1.35, 2.5, -1.4, 0.3, 0.3); PLUS.visible = false;

// ---- SET E: a half globe (bumi) on a stand; fruit trees and rice grow on "bumi"; a comment bubble on "komentar"
const Es = SETS[4];
grid(Es, '#f1e8da', '#e3d5bd');
const EARTH = new THREE.Group(); EARTH.position.set(-0.95, 1.6, -1.9); Es.add(EARTH);
{ const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#4fa3e0'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#5cb46a';
  [[70, 70, 60, 40], [110, 150, 35, 55], [250, 70, 45, 35], [270, 150, 40, 50], [380, 80, 80, 45], [430, 170, 40, 25]].forEach(([a, b, rx, ry]) => { x.beginPath(); x.ellipse(a, b, rx, ry, 0.3, 0, 7); x.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; mesh(new THREE.SphereGeometry(1.0, 40, 28), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), 0, 0, 0, EARTH); }
box(0.12, 0.6, 0.12, '#8a9ab5', Es, -0.95, 0, -1.9); box(0.8, 0.08, 0.8, '#8a9ab5', Es, -0.95, 0, -1.9);
const GROW = []; [[-0.35, 0.95, '#e74c3c'], [0.0, 1.0, '#f39c12'], [0.4, 0.92, '#e74c3c'], [-0.6, 0.78, '#f1c40f'], [0.65, 0.75, '#f39c12']].forEach(([a, b, f], i) => {
  const g = new THREE.Group(); const ang = a * 1.2; g.position.set(Math.sin(ang) * 1.0, Math.cos(ang) * 1.0 * b, 0.25); g.rotation.z = -ang; EARTH.add(g);
  mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.3, 6), pm('#7a4a26'), 0, 0.15, 0, g); mesh(new THREE.SphereGeometry(0.16, 14, 10), pm('#3d9a4a', 0.7), 0, 0.38, 0, g);
  for (let k = 0; k < 3; k++) mesh(new THREE.SphereGeometry(0.04, 8, 6), pm(f, 0.4), Math.cos(k * 2.1) * 0.12, 0.36 + Math.sin(k * 2.1) * 0.08, 0.1, g);
  g.scale.setScalar(0.001); GROW.push(g); });
const COMMENT = bubble('💬 Kuliner favoritmu?', '#ffffff', '#2b2b2b', Es, -0.95, 3.55, -1.2, 46, 'PopXB'); COMMENT.visible = false;

// floating data dots in every set
const DUST = []; { const gm = new THREE.SphereGeometry(0.02, 5, 4), mm = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 });
  for (let i = 0; i < 50; i++) { const m = new THREE.Mesh(gm, mm); S.add(m); DUST.push({ m, set: i % 5, ph: i * 0.618, x: ((i * 73) % 100) / 100, y: ((i * 41) % 100) / 100, z: ((i * 29) % 100) / 100 }); } }
