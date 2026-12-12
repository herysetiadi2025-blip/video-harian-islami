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
