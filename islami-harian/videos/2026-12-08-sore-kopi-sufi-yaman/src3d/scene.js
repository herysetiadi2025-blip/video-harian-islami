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

// ---------------------------------------------------------------- COMIC x 3D: toon-shaded sets, halftone backdrops, burst sprites, bold outlines on panels
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(R.domElement);
const ov = document.createElement('canvas'); ov.width = W; ov.height = H; document.body.appendChild(ov);
const g2 = ov.getContext('2d');
const S = new THREE.Scene();
S.background = new THREE.Color('#ffe7a8');
S.fog = new THREE.Fog('#ffe7a8', 18, 36);
const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 300);
const hemi = new THREE.HemisphereLight('#ffffff', '#d9c8a8', 1.5); S.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2.0); sun.position.set(5, 10, 8); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 2;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); S.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#ffffff', 0.5); rim.position.set(-6, 6, -6); S.add(rim, rim.target);
const TOON = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 1; const x = c.getContext('2d'); ['#555', '#999', '#ddd', '#fff'].forEach((col, i) => { x.fillStyle = col; x.fillRect(i, 0, 1, 1); }); const t = new THREE.CanvasTexture(c); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; })();
const STAGE_Y = 0;
function mesh(geo, m, x = 0, y = 0, z = 0, parent = S, cast = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; }
const pm = (c, r = 0.78, e) => new THREE.MeshToonMaterial({ color: c, gradientMap: TOON, emissive: e || '#000000' });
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
function outline(o, w = 0.035) { o.traverse(m => { if (!m.isMesh || m.userData.ol) return; const h = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: '#1d1b1a', side: THREE.BackSide, fog: false })); h.userData.ol = true;
  m.geometry.computeBoundingSphere(); const r = Math.max(0.05, m.geometry.boundingSphere.radius); h.scale.setScalar(1 + w / r); h.castShadow = false; m.add(h); }); return o; }
function halftone(col, dot) { const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 512, 512); x.fillStyle = dot;
  for (let yy = 0; yy < 512; yy += 24) for (let xx = 0; xx < 512; xx += 24) { const r = 3 + 5 * (yy / 512); x.beginPath(); x.arc(xx + ((yy / 24) % 2) * 12, yy, r, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t; }
function backdrop(parent, col, dot) { const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.MeshBasicMaterial({ map: halftone(col, dot), fog: false })); m.position.set(0, 4.5, -3.6); parent.add(m);
  rect(14, 0.12, '#1d1b1a', parent, 0, 0.6, -3.55, 0.02); return m; }
function burst(text, col, fg, parent, x, y, z, size = 1.6, fs = 0.24, font = 'PopXB') {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); const n = 14;
  g.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, r = i % 2 ? 175 : 245; g.lineTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r * 0.85); }
  g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = 14; g.strokeStyle = '#1d1b1a'; g.stroke();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${512 * fs}px ${font}`; g.direction = /[؀-ۿ]/.test(text) ? 'rtl' : 'ltr';
  let f = 512 * fs; while (g.measureText(text).width > 330 && f > 40) { f -= 4; g.font = `${f}px ${font}`; } g.lineWidth = 10; g.strokeStyle = '#1d1b1a'; g.strokeText(text, 256, 262); g.fillText(text, 256, 262);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false }));
  const gr = new THREE.Group(); gr.position.set(x, y, z); gr.add(m); parent.add(gr); gr.visible = false; return gr;
}
function food(parent, x, z, col, r = 0.16) { const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g); const m = mesh(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), pm(col), 0, 0, 0, g); return g; }
function tray(parent, x, y, z, s = 1) { const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
  mesh(new THREE.CylinderGeometry(0.95, 0.9, 0.08, 40), pm('#c9a13b'), 0, 0.04, 0, g); mesh(new THREE.TorusGeometry(0.93, 0.035, 8, 40), pm('#a88420'), 0, 0.08, 0, g).rotation.x = Math.PI / 2;
  mesh(new THREE.SphereGeometry(0.42, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), pm('#fffaf0'), 0, 0.08, 0, g);
  const F = [[0.62, 0, '#c0392b'], [-0.6, 0.1, '#2e8b57'], [0.15, 0.62, '#e67e22'], [-0.2, -0.62, '#8e5a2b'], [0.5, 0.45, '#f1c40f'], [-0.45, -0.42, '#d35400']].map(([a, b, c]) => { const f = food(g, a, b, c); f.position.y = 0.08; return f; });
  outline(g, 0.02); g.userData.F = F; return g; }
function hand(parent, col = '#e8b48a') { const g = new THREE.Group(); parent.add(g); mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.1, 12), pm('#4f7cff'), 0, -0.55, 0, g);
  const p = mesh(new THREE.SphereGeometry(0.14, 14, 10), pm(col), 0, 0.05, 0, g); p.scale.set(1, 0.8, 1.2); for (let i = 0; i < 4; i++) { const f = mesh(new THREE.CapsuleGeometry(0.03, 0.12, 4, 8), pm(col), -0.08 + i * 0.055, 0.2, 0.02, g); }
  mesh(new THREE.CapsuleGeometry(0.035, 0.1, 4, 8), pm(col), 0.14, 0.06, 0.03, g).rotation.z = -0.8; outline(g, 0.02); return g; }
function cup(parent, x, y, z, s = 1, col = '#ffffff') { const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
  mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.5, 24), pm(col), 0, 0.25, 0, g); mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 24), pm('#5a3418'), 0, 0.49, 0, g);
  mesh(new THREE.TorusGeometry(0.13, 0.04, 8, 20), pm(col), 0.32, 0.27, 0, g); mesh(new THREE.CylinderGeometry(0.45, 0.4, 0.04, 28), pm(col), 0, 0.0, 0, g); outline(g, 0.02); return g; }
function dallah(parent, x, y, z, s = 1) { const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g); const br = '#d4a23a';
  mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.45, 20), pm(br), 0, 0.22, 0, g); mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.3, 20), pm(br), 0, 0.6, 0, g);
  mesh(new THREE.ConeGeometry(0.16, 0.25, 20), pm(br), 0, 0.87, 0, g); mesh(new THREE.SphereGeometry(0.05, 10, 8), pm(br), 0, 1.02, 0, g);
  const sp = mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.5, 10), pm(br), -0.32, 0.55, 0, g); sp.rotation.z = 0.9; mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 20, Math.PI), pm(br), 0.24, 0.45, 0, g).rotation.z = -Math.PI / 2; outline(g, 0.02); return g; }
function finjan(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.12, 16), pm('#f4efe4'), 0, 0.06, 0, g); outline(g, 0.012); return g; }
function arches(parent, col, n = 3) { for (let i = 0; i < n; i++) { const ax = -3.2 + i * 3.2; const g = new THREE.Group(); g.position.set(ax, 0, -3.3); parent.add(g); box(0.35, 2.4, 0.3, col, g, -0.95, 0, 0); box(0.35, 2.4, 0.3, col, g, 0.95, 0, 0);
  const p = []; for (let q = 0; q <= 16; q++) { const a = Math.PI * q / 16; p.push([Math.cos(a) * 1.12, Math.sin(a) * 1.0]); } for (let q = 16; q >= 0; q--) { const a = Math.PI * q / 16; p.push([Math.cos(a) * 0.78, Math.sin(a) * 0.7]); } cut(p, col, g, 0, 2.4, 0, 0.3); outline(g, 0.03); } }
function moonPlane(parent, x, y, z, s = 1.4) { const c = document.createElement('canvas'); c.width = c.height = 256; const x2 = c.getContext('2d'); x2.fillStyle = '#fff3b0'; x2.beginPath(); x2.arc(128, 128, 100, 0, 7); x2.fill(); x2.lineWidth = 10; x2.strokeStyle = '#1d1b1a'; x2.stroke();
  x2.globalCompositeOperation = 'destination-out'; x2.beginPath(); x2.arc(172, 104, 90, 0, 7); x2.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false })); m.position.set(x, y, z); parent.add(m); return m; }
function stars(parent, n = 30) { const out = []; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.05 + (i % 3) * 0.02), new THREE.MeshBasicMaterial({ color: '#fff6c0', transparent: true, fog: false })); m.position.set(-6 + (i * 37 % 120) / 10, 5.2 + (i * 53 % 40) / 10, -3.45); parent.add(m); out.push({ m, ph: i * 1.7 }); } return out; }
function mat(parent, x, z, col = '#a8322b') { const g = new THREE.Group(); g.position.set(x, 0.01, z); parent.add(g); const c = document.createElement('canvas'); c.width = 256; c.height = 448; const x2 = c.getContext('2d'); x2.fillStyle = col; x2.fillRect(0, 0, 256, 448);
  x2.strokeStyle = '#f1c40f'; x2.lineWidth = 10; x2.strokeRect(14, 14, 228, 420); x2.beginPath(); x2.moveTo(50, 150); x2.lineTo(128, 50); x2.lineTo(206, 150); x2.stroke(); x2.fillStyle = '#1f6b45'; x2.fillRect(50, 150, 156, 230);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = mesh(new THREE.BoxGeometry(1.0, 0.03, 1.75), [pm(col), pm(col), new THREE.MeshToonMaterial({ map: t, gradientMap: TOON }), pm(col), pm(col), pm(col)], 0, 0, 0, g, false); outline(g, 0.015); return g; }
const SETX = [0, 14, 28, 42, 56];
const SETS = SETX.map(x => { const g = new THREE.Group(); g.position.x = x; S.add(g); return g; });
const FLOOR = ['#f4d9a0', '#3b2f5a', '#2f2a52', '#e6d3a8', '#26244a'];
SETS.forEach((g, i) => { const f = mesh(new THREE.PlaneGeometry(16, 30), pm(FLOOR[i]), 0, 0, -6, g, false); f.rotation.x = -Math.PI / 2; });

// ---- SET A: morning cafe; a big coffee cup steams; IBADAH?! burst on "teman ibadah"
const A = SETS[0];
backdrop(A, '#ffd36b', '#ffbf3b');
const TABA = new THREE.Group(); TABA.position.set(-0.9, 0, -1.4); A.add(TABA);
box(2.0, 0.12, 1.1, '#c8763a', TABA, 0, 0.9, 0); for (const [a, b] of [[-0.85, -0.4], [0.85, -0.4], [-0.85, 0.4], [0.85, 0.4]]) box(0.1, 0.9, 0.1, '#8a4a20', TABA, a, 0, b); outline(TABA, 0.02);
const CUPA = cup(TABA, -0.1, 1.02, 0.1, 1.25);
const STEAMA = []; for (let i = 0; i < 3; i++) { const m = mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 20, Math.PI), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0 }), 0, 0, 0, A, false); STEAMA.push(m); }
const SUNA = burst('', '#fff35c', '#fff', A, 1.5, 6.2, -3.4, 1.6); SUNA.visible = true;
const BURST_A = burst('IBADAH?!', '#ffffff', '#e74c3c', A, -1.15, 3.35, -1.0, 1.6);

// ---- SET B: night zawiya in Yemen: arches, oil lamp, a brass dallah pours into little cups; ABAD 15 burst, YAMAN burst
const Bs = SETS[1];
backdrop(Bs, '#4a3a7a', '#5b4a92');
arches(Bs, '#c9a97a');
const RUG = mesh(new THREE.BoxGeometry(3.2, 0.03, 1.8), pm('#a8322b'), -0.8, 0.02, -1.4, Bs, false);
const DALLAH = dallah(Bs, -1.3, 0.04, -1.2, 1.3);
const FIN = [-0.55, -0.15, 0.2].map((x, i) => finjan(Bs, x, 0.04, -0.9 - (i % 2) * 0.25));
const LAMPB = new THREE.Group(); LAMPB.position.set(-0.4, 3.6, -2.4); Bs.add(LAMPB); box(0.02, 0.8, 0.02, '#1d1b1a', LAMPB, 0, 0, 0); { const b = mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.36, 8), new THREE.MeshBasicMaterial({ color: '#ffcf6b' }), 0, -0.15, 0, LAMPB, false); outline(LAMPB, 0.015); }
const lampB = new THREE.PointLight('#ffb35c', 3.0, 8, 1.6); lampB.position.set(-0.6, 2.4, -1.0); Bs.add(lampB);
const BURST_B1 = burst('ABAD 15', '#fff35c', '#a8322b', Bs, -1.75, 3.3, -1.5, 1.35);
const BURST_B2 = burst('YAMAN', '#ffffff', '#1f7a4a', Bs, -0.1, 4.2, -1.3, 1.4);
const STARS_B = stars(Bs, 20);

// ---- SET C: night prayer: mat, moon, a big comic eye opens wide on "terjaga"; Zzz pops away; MELEK! burst
const Cs = SETS[2];
backdrop(Cs, '#2f3a7a', '#3c4a96');
const MOONC = moonPlane(Cs, 1.3, 6.0, -3.4, 1.4);
const STARS_C = stars(Cs, 24);
const MATC = mat(Cs, -0.6, -1.0); MATC.scale.setScalar(1.5);
const EYE = new THREE.Group(); EYE.position.set(-0.95, 3.4, -1.8); Cs.add(EYE);
{ const w = mesh(new THREE.SphereGeometry(0.62, 28, 18), pm('#ffffff'), 0, 0, 0, EYE); w.scale.set(1.3, 0.85, 0.5); const ir = mesh(new THREE.SphereGeometry(0.28, 20, 14), pm('#5a3418'), 0, 0, 0.26, EYE); ir.scale.z = 0.4; mesh(new THREE.SphereGeometry(0.13, 14, 10), new THREE.MeshBasicMaterial({ color: '#111' }), 0, 0, 0.34, EYE).scale.z = 0.3; outline(EYE, 0.03); }
const LID = mesh(new THREE.SphereGeometry(0.66, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2), pm('#e8b48a'), 0, 0, 0, EYE); LID.scale.set(1.33, 0.9, 0.55);
const ZZZ = ['Z', 'z', 'Z'].map((z, i) => burst(z, '#ffffff', '#3c4a96', Cs, -0.3 + i * 0.35, 4.2 + i * 0.35, -1.7, 0.6 + i * 0.1, 0.5));
const BURST_C = burst('MELEK!', '#fff35c', '#e74c3c', Cs, -1.85, 2.2, -1.2, 1.3);
const TASBIH = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; TASBIH.push(mesh(new THREE.SphereGeometry(0.045, 8, 6), pm('#7a4a26'), -0.6 + Math.cos(a) * 0.22, 0.06, -0.6 + Math.sin(a) * 0.22, Cs, false)); }

// ---- SET D: a comic map board; pins pop on Yaman, Makkah, Kairo; a dashed route grows; DUNIA! burst + globe on "dunia"
const Ds = SETS[3];
backdrop(Ds, '#9cd8ff', '#7cc4f2');
const MAPB = panel(2.6, 2.3, (x, w, h) => { x.fillStyle = '#7cc4f2'; x.fillRect(0, 0, w, h); x.fillStyle = '#f2dc9a'; x.strokeStyle = '#1d1b1a'; x.lineWidth = 6;
  x.beginPath(); x.moveTo(w * 0.0, h * 0.12); x.lineTo(w * 0.42, h * 0.1); x.lineTo(w * 0.38, h * 0.3); x.lineTo(w * 0.3, h * 0.55); x.lineTo(w * 0.22, h * 0.9); x.lineTo(w * 0.0, h * 0.95); x.closePath(); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(w * 0.47, h * 0.1); x.lineTo(w * 1.0, h * 0.08); x.lineTo(w * 1.0, h * 0.62); x.lineTo(w * 0.82, h * 0.82); x.lineTo(w * 0.62, h * 0.9); x.lineTo(w * 0.52, h * 0.55); x.lineTo(w * 0.42, h * 0.32); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = '#1d1b1a'; x.font = `${h * 0.045}px PopXB`; x.fillText('LAUT MERAH', w * 0.3, h * 0.7); x.lineWidth = 10; x.strokeStyle = '#1d1b1a'; x.strokeRect(0, 0, w, h); }, Ds, -0.95, 2.9, -2.2, '#1d1b1a', 512);
box(0.12, 1.75, 0.12, '#8a4a20', Ds, -1.9, 0, -2.3); box(0.12, 1.75, 0.12, '#8a4a20', Ds, 0.0, 0, -2.3);
const PINXY = [[0.72, 0.84, 'Yaman'], [0.56, 0.5, 'Makkah'], [0.17, 0.22, 'Kairo']];
const PINS = PINXY.map(([u, v, name]) => { const g = new THREE.Group(); g.position.set(-0.95 - 1.3 + u * 2.6, 2.9 + 1.15 - v * 2.3, -2.05); Ds.add(g);
  mesh(new THREE.SphereGeometry(0.09, 14, 10), pm('#e74c3c'), 0, 0.2, 0, g); mesh(new THREE.ConeGeometry(0.06, 0.18, 10), pm('#e74c3c'), 0, 0.08, 0, g).rotation.x = Math.PI; outline(g, 0.015);
  const lb = panel(0.62, 0.2, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d1b1a'; x.font = `${h * 0.62}px PopXB`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, w / 2, h * 0.56); }, g, 0, 0.42, 0.02, '#1d1b1a', 256);
  g.visible = false; return g; });
const ROUTE = []; { const P = PINS.map(p => p.position); for (let s2 = 0; s2 < 2; s2++) for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6; const m = mesh(new THREE.SphereGeometry(0.03, 6, 5), new THREE.MeshBasicMaterial({ color: '#1d1b1a' }), 0, 0, 0, Ds, false);
  m.position.lerpVectors(P[s2], P[s2 + 1], u); m.position.y += 0.12; m.position.z += 0.02; m.visible = false; ROUTE.push({ m, s: s2, i }); } }
const GLOBED = new THREE.Group(); GLOBED.position.set(-1.0, 4.5, -1.7); Ds.add(GLOBED);
{ const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#4fa3ff'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#5cc46a';
  [[70, 70, 60, 40], [110, 150, 35, 55], [250, 70, 45, 35], [270, 150, 40, 50], [380, 80, 80, 45]].forEach(([a, b, rx, ry]) => { x.beginPath(); x.ellipse(a, b, rx, ry, 0.3, 0, 7); x.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; mesh(new THREE.SphereGeometry(0.42, 28, 18), new THREE.MeshToonMaterial({ map: t, gradientMap: TOON }), 0, 0, 0, GLOBED); outline(GLOBED, 0.03); }
GLOBED.visible = false;
const BURST_D = burst('DUNIA!', '#fff35c', '#2f5bd8', Ds, -1.75, 5.1, -1.5, 1.3);

// ---- SET E: night mosque courtyard (ayat); a prayer mat glows on "tahajud"; moon and stars
const Es = SETS[4];
backdrop(Es, '#232a66', '#2e3780');
const MOONE = moonPlane(Es, 1.4, 6.3, -3.4, 1.5);
const STARS_E = stars(Es, 30);
{ const g = new THREE.Group(); g.position.set(-0.2, 0, -3.0); Es.add(g); box(4.4, 1.6, 0.6, '#3b3f7a', g, 0, 0, 0); mesh(new THREE.SphereGeometry(0.9, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), pm('#3b3f7a'), 0, 1.6, 0, g);
  box(0.3, 3.0, 0.3, '#3b3f7a', g, -1.9, 0, 0.1); mesh(new THREE.ConeGeometry(0.2, 0.45, 10), pm('#3b3f7a'), -1.9, 3.22, 0.1, g); outline(g, 0.03); }
const MATE = mat(Es, -0.95, -1.2, '#1f6b45');
const GLOWT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,230,140,1)'); g.addColorStop(1, 'rgba(255,230,140,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const GLOWE = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: GLOWT, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); GLOWE.rotation.x = -Math.PI / 2; GLOWE.position.set(-0.95, 0.06, -1.2); Es.add(GLOWE);
const BURST_E = burst('TAHAJUD', '#fff35c', '#1f7a4a', Es, -1.0, 2.2, -0.9, 1.6);
const LANTERNS = [-2.3, 2.3].map(lx => { const g = new THREE.Group(); g.position.set(lx, 3.4, -2.4); Es.add(g); box(0.02, 0.6, 0.02, '#1d1b1a', g, 0, 0.3, 0);
  mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.36, 8), new THREE.MeshBasicMaterial({ color: '#ffcf6b' }), 0, 0.1, 0, g, false); outline(g, 0.015); return g; });

// small comic sparkles in every set
const DUST = []; { const gm = new THREE.OctahedronGeometry(0.035), mm = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 });
  for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(gm, mm); S.add(m); DUST.push({ m, set: i % 5, ph: i * 0.618, x: ((i * 73) % 100) / 100, y: ((i * 41) % 100) / 100, z: ((i * 29) % 100) / 100 }); } }
