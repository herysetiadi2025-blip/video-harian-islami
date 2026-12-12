// Reusable 3D sets. Each keeps a flat, clear "stage" around the origin (x -4..4, z -4..5) where the stickmen stand,
// and puts the scenery behind (z < -6) and at the sides. build(scene) returns { update(t) } for ambient animation.
import { THREE, mat, mesh, group, segment, rnd, reseed, V, skyDome, terrain, canvasTex, sprite, glowTex } from './lib.js';

// ------------------------------------------------------------------ lighting presets
export function lights(scene, kind) {
  const P = {
    golden: { sky: { top: '#86aedb', mid: '#f8d4a0', hor: '#fdbb80', sun: 1 }, sunDir: V(-0.55, 0.16, -0.82), fog: ['#f2d7ad', 30, 110],
              hemi: ['#fff0d6', '#b98a58', 1.25], key: ['#ffd49a', 3.0], keyPos: V(-14, 16, -10), fill: ['#cfe0ff', 0.55], exp: 1.05 },
    day:    { sky: { top: '#5f9be0', mid: '#a9d0f2', hor: '#e9f1f4', sun: 0.7 }, sunDir: V(0.4, 0.55, -0.7), fog: ['#dfe9ee', 40, 140],
              hemi: ['#ffffff', '#c7a979', 1.35], key: ['#fff4e0', 2.9], keyPos: V(10, 22, 6), fill: ['#d6e6ff', 0.6], exp: 1.0 },
    night:  { sky: { top: '#0c1430', mid: '#1d2a55', hor: '#3d3f6e', sun: 0, stars: 1 }, sunDir: V(0, 1, 0), fog: ['#22284a', 25, 120],
              hemi: ['#6d7fc0', '#2b2a40', 0.9], key: ['#b9c8ff', 1.5], keyPos: V(-8, 18, 6), fill: ['#ffb070', 0.35], exp: 1.15 },
    indoor: { sky: { top: '#f3e3c8', mid: '#f3e3c8', hor: '#f3e3c8', sun: 0 }, sunDir: V(0, 1, 0), fog: ['#efdcbc', 30, 90],
              hemi: ['#fff3df', '#8a6a4a', 1.1], key: ['#ffe2b0', 2.6], keyPos: V(-9, 12, 8), fill: ['#ffe9c9', 0.5], exp: 1.05 },
  }[kind];
  skyDome(scene, { ...P.sky, sunDir: P.sunDir, stars: P.sky.stars || 0 });
  scene.fog = new THREE.Fog(P.fog[0], P.fog[1], P.fog[2]);
  scene.add(new THREE.HemisphereLight(...P.hemi));
  const key = new THREE.DirectionalLight(...P.key); key.position.copy(P.keyPos); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 80 });
  key.target.position.set(0, 0, -6); scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(...P.fill); fill.position.set(10, 8, 14); scene.add(fill);
  return P.exp;
}

// ------------------------------------------------------------------ shared props
const fronds = [];
export function palm(scene, x, z, s = 1, lean = 0.3) {
  const g = group(scene, x, 0, z, rnd() * 6.28);
  const segs = 7, hgt = 5.2 * s; let top = V(0, 0, 0);
  for (let i = 0; i < segs; i++) {
    const y0 = i / segs * hgt, y1 = (i + 1) / segs * hgt, off = y => lean * (y / hgt) ** 2 * 1.4;
    const a = V(off(y0), y0, 0), b = V(off(y1), y1, 0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * s * (1 - i / segs * 0.35), 0.21 * s * (1 - i / segs * 0.3), b.distanceTo(a) * 1.04, 7), mat(i % 2 ? '#8b633d' : '#7d5733', { flat: true }));
    m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); m.castShadow = true; g.add(m);
    top = b;
  }
  const crown = group(g); crown.position.copy(top);
  for (let i = 0; i < 9; i++) {
    const f = group(crown, 0, 0, 0, i / 9 * Math.PI * 2 + rnd() * 0.3);
    const arc = group(f); arc.rotation.z = -0.35 - rnd() * 0.35;
    const L = 2.6 * s;
    for (let k = 0; k < 8; k++) {
      const u = k / 8, u1 = (k + 1) / 8;
      const p0 = V(u * L, -u * u * 1.5 * s, 0), p1 = V(u1 * L, -u1 * u1 * 1.5 * s, 0), v = p1.clone().sub(p0);
      const w = 0.42 * s * Math.sin(Math.PI * (u + 1 / 16)) + 0.06;
      const leaf = mesh(new THREE.BoxGeometry(v.length() * 1.05, 0.03, w * 2), mat(k % 2 ? '#4f8b46' : '#5c9a4f', { flat: true, double: true }), 0, 0, 0, arc);
      leaf.position.copy(p0).addScaledVector(v, 0.5); leaf.rotation.z = Math.atan2(v.y, v.x);
    }
    fronds.push({ arc, base: arc.rotation.z, ph: rnd() * 6 });
  }
  for (let i = 0; i < 3; i++) mesh(new THREE.IcosahedronGeometry(0.22 * s, 0), mat('#b5652e', { flat: true }), Math.cos(i * 2.1) * 0.28 * s, -0.25 * s, Math.sin(i * 2.1) * 0.28 * s, crown);
  return g;
}
export function swayFronds(t) { fronds.forEach(f => f.arc.rotation.z = f.base + Math.sin(t * 1.1 + f.ph) * 0.035); }

function pebbles(scene, n, col = '#b68d5e', r0 = 3, r1 = 15) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.28, d = r0 + rnd() * (r1 - r0), s = 0.08 + rnd() * 0.2;
    const m = mesh(new THREE.DodecahedronGeometry(s, 0), mat(col, { flat: true }), Math.cos(a) * d, s * 0.4, Math.sin(a) * d - 2, scene);
    m.rotation.set(rnd() * 3, rnd() * 3, 0);
  }
}
function mountains(scene, n, cols, z = -95, spread = 18) {
  for (let i = 0; i < n; i++) {
    const r = 10 + rnd() * 10, h = 7 + rnd() * 9;
    const m = mesh(new THREE.ConeGeometry(r, h, 6 + (i % 3)), mat(cols[i % cols.length], { flat: true }), -75 + i * spread + rnd() * 6, h / 2 - 0.5, z - rnd() * 25, scene, false);
    m.rotation.y = rnd() * 3;
  }
}
function dust(scene, n = 50, col) {
  const tex = glowTex(); const arr = [];
  for (let i = 0; i < n; i++) {
    const s = sprite(scene, tex, 0, 0, 0, 0.05 + rnd() * 0.08, 0.5);
    s.userData = { x: -9 + rnd() * 18, y: 0.5 + rnd() * 6, z: -10 + rnd() * 16, sp: 0.1 + rnd() * 0.25, ph: rnd() * 6 }; arr.push(s);
  }
  return t => arr.forEach(s => { const u = s.userData; s.position.set(u.x + Math.sin(t * 0.4 + u.ph) * 0.4, u.y + ((t * u.sp + u.ph) % 3) * 0.6, u.z); });
}
// arched opening (dark) on a wall facing +z
export function arch(parent, x, y, w, h, z, dark = '#3d2a1c', frame = '#efe4cf') {
  mesh(new THREE.BoxGeometry(w, h - w / 2, 0.12), mat(dark), x, y + (h - w / 2) / 2, z, parent, false);
  const top = mesh(new THREE.CylinderGeometry(w / 2, w / 2, 0.12, 20, 1, false, 0, Math.PI), mat(dark), x, y + h - w / 2, z, parent, false);
  top.rotation.x = Math.PI / 2; top.rotation.y = Math.PI / 2;
  mesh(new THREE.TorusGeometry(w / 2 + 0.06, 0.07, 6, 20, Math.PI), mat(frame), x, y + h - w / 2, z + 0.05, parent, false);
}
function dome(parent, x, y, z, r, hgt, col = '#f7f1e6', ring = '#efe4cf', gold = '#d8a845') {
  mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.05, 0.45, 24), mat(ring), x, y + 0.2, z, parent);
  const d = mesh(new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat(col), x, y + 0.42, z, parent); d.scale.y = hgt;
  mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6), mat(gold, { metal: 0.3, rough: 0.5 }), x, y + 0.42 + r * hgt + 0.2, z, parent);
  mesh(new THREE.SphereGeometry(0.09, 8, 6), mat(gold, { metal: 0.3, rough: 0.5 }), x, y + 0.42 + r * hgt + 0.48, z, parent);
}
function minaret(parent, x, z, h = 1, col = '#f7f1e6', trim = '#efe4cf', capCol) {
  mesh(new THREE.BoxGeometry(1.5, 6 * h, 1.5), mat(col), x, 3 * h + 0.5, z, parent);
  mesh(new THREE.CylinderGeometry(0.62, 0.7, 6.5 * h, 8), mat(col), x, 6 * h + 0.5 + 3.25 * h, z, parent);
  const yb = 6 * h + 0.5 + 6.5 * h;
  mesh(new THREE.CylinderGeometry(0.95, 0.85, 0.35, 8), mat(trim), x, yb - 0.05, z, parent);
  for (let k = 0; k < 8; k++) mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), mat(trim), x + Math.cos(k * Math.PI / 4) * 0.88, yb + 0.35, z + Math.sin(k * Math.PI / 4) * 0.88, parent);
  mesh(new THREE.CylinderGeometry(0.5, 0.55, 2.2, 8), mat(col), x, yb + 1.7, z, parent);
  mesh(new THREE.CylinderGeometry(0.75, 0.6, 0.3, 8), mat(trim), x, yb + 2.9, z, parent);
  const c = mesh(new THREE.SphereGeometry(0.52, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(capCol || col), x, yb + 3.05, z, parent); c.scale.y = 1.6;
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6), mat('#d8a845', { metal: 0.3 }), x, yb + 4.1, z, parent);
}
function mosque(parent, x, z, ry, s, { col = '#f7f1e6', domeCol = '#f7f1e6', capCol } = {}) {
  const M = group(parent, x, 0, z, ry); M.scale.setScalar(s);
  const Wd = 16, D = 10, Hh = 4.6;
  mesh(new THREE.BoxGeometry(Wd + 1.2, 0.5, D + 1.2), mat('#efe4cf'), 0, 0.25, 0, M);
  mesh(new THREE.BoxGeometry(Wd, Hh, D), mat(col), 0, 0.5 + Hh / 2, 0, M);
  mesh(new THREE.BoxGeometry(Wd + 0.3, 0.35, D + 0.3), mat('#efe4cf'), 0, 0.5 + Hh, 0, M);
  for (let i = 0; i < 22; i++) mesh(new THREE.BoxGeometry(0.35, 0.4, 0.35), mat('#efe4cf'), -Wd / 2 + 0.4 + i * (Wd - 0.8) / 21, 0.5 + Hh + 0.37, D / 2 + 0.05, M);
  for (let i = 0; i < 7; i++) arch(M, -Wd / 2 + 1.3 + i * (Wd - 2.6) / 6, 0.5, 1.05, 2.9, D / 2 + 0.02, '#4a3121');
  dome(M, 0, 0.5 + Hh, -0.5, 2.6, 1.05, domeCol);
  for (const dx of [-5.6, -3.3, 3.3, 5.6]) for (const dz of [-2.8, 1.8]) dome(M, dx, 0.5 + Hh, dz, 0.95, 0.95, domeCol);
  [[-Wd / 2 - 0.2, D / 2 + 0.2], [Wd / 2 + 0.2, D / 2 + 0.2], [-Wd / 2 - 0.2, -D / 2 - 0.2], [Wd / 2 + 0.2, -D / 2 - 0.2]].forEach(a => minaret(M, ...a, 1, col, '#efe4cf', capCol));
  return M;
}
function lanterns(scene, n, x0, dx, y, z, col = '#f6c25a') {
  const arr = [];
  for (let i = 0; i < n; i++) {
    const g = group(scene, x0 + i * dx, y + Math.sin(i * 1.7) * 0.4 + (i % 2) * 0.3, z - (i % 3) * 1.0);
    const body = mesh(new THREE.OctahedronGeometry(0.26, 0), new THREE.MeshStandardMaterial({ color: col, emissive: '#ffae3a', emissiveIntensity: 1.2, roughness: 0.4, flatShading: true }), 0, 0, 0, g, false);
    body.scale.y = 1.5; mesh(new THREE.ConeGeometry(0.16, 0.2, 6), mat('#a8762e', { flat: true }), 0, 0.46, 0, g, false);
    arr.push({ g, y: g.position.y, ph: i * 0.9 });
  }
  return t => arr.forEach(l => { l.g.position.y = l.y + Math.sin(t * 1.2 + l.ph) * 0.06; l.g.rotation.y = t * 0.6 + l.ph; });
}
function camel(scene, x, z, ry, s = 1) {
  const g = group(scene, x, 0, z, ry); g.scale.setScalar(s); const c = mat('#c49a62', { flat: true });
  const body = mesh(new THREE.SphereGeometry(1, 10, 8), c, 0, 2.1, 0, g); body.scale.set(1.4, 0.75, 0.7);
  mesh(new THREE.SphereGeometry(0.55, 8, 6), c, 0, 2.75, 0, g);
  segment(V(1.2, 2.3, 0), V(1.7, 3.3, 0), 0.22, c, g);
  const hd = mesh(new THREE.BoxGeometry(0.7, 0.35, 0.35), c, 1.95, 3.35, 0, g);
  for (const [lx, lz] of [[0.8, 0.35], [0.8, -0.35], [-0.8, 0.35], [-0.8, -0.35]]) segment(V(lx, 1.7, lz), V(lx, 0, lz), 0.11, c, g);
  mesh(new THREE.BoxGeometry(1.2, 0.12, 1.3), mat('#a3342b', { flat: true }), 0, 2.85, 0, g);
  return g;
}
function tent(scene, x, z, ry, s = 1, col = '#e9dcc0', stripe = '#a8452f') {
  const g = group(scene, x, 0, z, ry); g.scale.setScalar(s);
  const t = mesh(new THREE.ConeGeometry(2.4, 2.6, 4, 1, true), mat(col, { flat: true, double: true }), 0, 1.3, 0, g); t.rotation.y = Math.PI / 4;
  const b = mesh(new THREE.ConeGeometry(2.42, 0.4, 4, 1, true), mat(stripe, { flat: true, double: true }), 0, 0.5, 0, g); b.rotation.y = Math.PI / 4;
  mesh(new THREE.BoxGeometry(0.9, 1.2, 0.05), mat('#3d2a1c'), 0, 0.6, 1.25, g, false);
  return g;
}
function house(parent, x, z, w, h, d, col = '#f4ead8', ry = 0, opts = {}) {
  const g = group(parent, x, 0, z, ry);
  mesh(new THREE.BoxGeometry(w, h, d), mat(col), 0, h / 2, 0, g);
  mesh(new THREE.BoxGeometry(w + 0.2, 0.18, d + 0.2), mat(opts.trim || '#e2d2b6'), 0, h + 0.09, 0, g);
  const nWin = Math.max(1, Math.floor(w / 1.6));
  for (let i = 0; i < nWin; i++) {
    const wx = -w / 2 + (i + 0.5) * w / nWin;
    if (h > 3.2) arch(g, wx, h - 2.0, 0.55, 1.2, d / 2 + 0.02, '#4a3121', opts.trim || '#e2d2b6');
    if (i === Math.floor(nWin / 2) && opts.door !== false) arch(g, wx, 0, 0.9, 1.9, d / 2 + 0.02, '#5a3b25', opts.trim || '#e2d2b6');
  }
  if (opts.roof) { const r = mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.75, 1.3, 4), mat(opts.roof, { flat: true }), 0, h + 0.75, 0, g); r.rotation.y = Math.PI / 4; r.scale.z = d / w; }
  return g;
}
function cypress(scene, x, z, s = 1) {
  mesh(new THREE.CylinderGeometry(0.1 * s, 0.14 * s, 0.8 * s, 6), mat('#6b4a2c'), x, 0.4 * s, z, scene);
  const c = mesh(new THREE.ConeGeometry(0.75 * s, 4.6 * s, 8), mat('#3f6b3c', { flat: true }), x, 3.0 * s, z, scene); return c;
}
function rug(parent, x, z, w, d, c1 = '#a3342b', c2 = '#d8a845') {
  const tex = canvasTex(256, 384, (g, W, H) => {
    g.fillStyle = c1; g.fillRect(0, 0, W, H); g.strokeStyle = c2; g.lineWidth = 10; g.strokeRect(14, 14, W - 28, H - 28);
    g.lineWidth = 4; g.strokeRect(34, 34, W - 68, H - 68); g.fillStyle = c2;
    g.beginPath(); g.moveTo(W / 2, 70); g.lineTo(W - 70, H / 2); g.lineTo(W / 2, H - 70); g.lineTo(70, H / 2); g.closePath(); g.globalAlpha = 0.85; g.fill();
    g.globalAlpha = 1; g.fillStyle = c1; g.beginPath(); g.arc(W / 2, H / 2, 34, 0, 7); g.fill();
  });
  const m = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }), x, 0.012, z, parent, false); m.rotation.x = -Math.PI / 2; return m;
}
function book(parent, x, y, z, h, col) { return mesh(new THREE.BoxGeometry(0.12 + rnd() * 0.08, h, 0.55), mat(col), x, y + h / 2, z, parent); }
function shelf(parent, x, z, w, h, ry = 0) {
  const g = group(parent, x, 0, z, ry); const wood = mat('#7a5232');
  mesh(new THREE.BoxGeometry(w, h, 0.7), mat('#6a452a'), 0, h / 2, -0.05, g);
  const cols = ['#a3342b', '#2f6d8c', '#2f7d5b', '#d19a2a', '#6b3f7a', '#c8553d', '#3d2a1c'];
  const rows = Math.floor(h / 1.15);
  for (let r = 0; r < rows; r++) {
    const y = 0.15 + r * 1.15; mesh(new THREE.BoxGeometry(w - 0.1, 0.08, 0.75), wood, 0, y, 0.05, g);
    let bx = -w / 2 + 0.2;
    while (bx < w / 2 - 0.3) { const b = book(g, bx, y + 0.04, 0.12, 0.6 + rnd() * 0.35, cols[Math.floor(rnd() * cols.length)]); b.rotation.z = rnd() < 0.1 ? 0.25 : 0; bx += 0.2 + rnd() * 0.06; }
  }
  return g;
}

// ------------------------------------------------------------------ sets
export const SETS = {
  // white mosque at golden hour (Quba-like), date palms
  masjid(scene) {
    reseed(11); const exp = lights(scene, 'golden');
    terrain(scene, '#e3bd84'); mountains(scene, 9, ['#c9a47a', '#bf9a73']); pebbles(scene, 40);
    mosque(scene, 6.5, -19, -0.38, 0.8);
    [[-4.6, -2.5, 1.05, 0.5], [-7.5, -8, 1.25, -0.4], [9.5, -4, 1.15, 0.6], [12.5, -11, 1.35, -0.3], [-12, -14, 1.4, 0.3],
     [-2.5, -24, 1.3, 0.2], [17, -20, 1.4, -0.5], [-16, -5, 1.2, 0.4], [7.5, 4.5, 0.95, -0.6]].forEach(a => palm(scene, ...a));
    const d = dust(scene); return { exp, update: t => { swayFronds(t); d(t); } };
  },
  // open desert, oasis palms, tents and camels (hijrah, sirah, journeys)
  gurun(scene) {
    reseed(23); const exp = lights(scene, 'golden');
    terrain(scene, '#e6be83', { stage: 12, amp: 2.4 }); mountains(scene, 10, ['#cfa676', '#c39867', '#d6b081'], -90, 17); pebbles(scene, 30);
    tent(scene, -8, -11, 0.4, 1.3); tent(scene, -4.5, -15, -0.3, 1.1, '#efe3c8', '#2f6d8c'); tent(scene, 9.5, -14, 0.2, 1.2);
    camel(scene, 6, -8, -2.4, 0.95); camel(scene, 10, -9.5, -2.0, 0.85); camel(scene, -11, -6, 0.6, 0.9);
    // oasis pool
    const pool = mesh(new THREE.CircleGeometry(3.2, 28), mat('#5aa6b8', { rough: 0.25, metal: 0.1 }), 14, 0.05, -20, scene, false); pool.rotation.x = -Math.PI / 2; pool.scale.y = 0.6;
    [[12, -18, 1.2, 0.3], [16.5, -21, 1.35, -0.3], [11, -23, 1.1, 0.4], [-14, -18, 1.3, 0.2], [-6.5, -4, 0.95, 0.5]].forEach(a => palm(scene, ...a));
    const d = dust(scene, 40); return { exp, update: t => { swayFronds(t); d(t); } };
  },
  // market street: stalls with striped awnings, produce, hanging lamps (daily-life & viral economy topics)
  pasar(scene) {
    reseed(37); const exp = lights(scene, 'day');
    terrain(scene, '#d9c3a0', { flatAll: true });
    const path = mesh(new THREE.PlaneGeometry(9, 60), mat('#cdb48c'), 0, 0.01, -20, scene, false); path.rotation.x = -Math.PI / 2;
    const awn = [['#c8553d', '#f4ead8'], ['#2f7d5b', '#f4ead8'], ['#2a8c9a', '#f4ead8'], ['#d19a2a', '#f4ead8']];
    const produce = ['#d23a2a', '#e0542a', '#f1b42a', '#5a9a3a', '#8a3a6a', '#e86f2a'];
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = side * 6.2, z = -6 - i * 5.5, g = group(scene, x, 0, z, side < 0 ? 0.25 : -0.25);
      mesh(new THREE.BoxGeometry(3.6, 1.0, 1.6), mat('#8a6239'), 0, 0.5, 0, g);
      for (const px of [-1.7, 1.7]) mesh(new THREE.BoxGeometry(0.12, 3.0, 0.12), mat('#6b4a2c'), px, 1.5, -0.6, g);
      const [c1, c2] = awn[(i + (side > 0 ? 2 : 0)) % 4];
      const tex = canvasTex(256, 64, (x2, W, H) => { for (let k = 0; k < 8; k++) { x2.fillStyle = k % 2 ? c2 : c1; x2.fillRect(k * W / 8, 0, W / 8, H); } });
      const aw = mesh(new THREE.BoxGeometry(4.0, 0.06, 2.2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), 0, 3.0, 0.3, g); aw.rotation.x = 0.28;
      for (let k = 0; k < 9; k++) { // heaps of produce
        const c = produce[Math.floor(rnd() * produce.length)];
        const h = mesh(new THREE.IcosahedronGeometry(0.28 + rnd() * 0.12, 0), mat(c, { flat: true, rough: 0.6 }), -1.45 + (k % 5) * 0.72, 1.15 + Math.floor(k / 5) * 0.2, -0.35 + Math.floor(k / 5) * 0.55, g);
        h.scale.y = 0.75;
      }
      for (let k = 0; k < 2; k++) mesh(new THREE.BoxGeometry(0.8, 0.5, 0.6), mat('#a9824f', { flat: true }), -1.0 + k * 2.0, 0.25, 1.2, g);
    }
    for (let i = 0; i < 6; i++) { house(scene, -12 - (i % 2), -4 - i * 6, 5, 5 + (i % 3), 5, i % 2 ? '#efe1c8' : '#e8d4b4', 0.1); house(scene, 12 + (i % 2), -6 - i * 6, 5, 4.5 + ((i + 1) % 3), 5, i % 2 ? '#e8d4b4' : '#f2e6d0', -0.1); }
    house(scene, 0, -42, 14, 7, 5, '#efe1c8', 0, { door: true });
    const l = lanterns(scene, 6, -3.8, 1.5, 4.2, -5);
    const d = dust(scene, 30); return { exp, update: t => { l(t); d(t); } };
  },
  // old Islamic city (Andalusia / Baghdad): white houses, arches, towers, big dome, fountain, cypress
  kota(scene) {
    reseed(53); const exp = lights(scene, 'golden');
    terrain(scene, '#d8c09a', { flatAll: true });
    const plaza = mesh(new THREE.CircleGeometry(8, 40), mat('#cfb48a'), 0, 0.01, -1, scene, false); plaza.rotation.x = -Math.PI / 2;
    // fountain
    const f = group(scene, 4.2, 0, -6.5);
    mesh(new THREE.CylinderGeometry(1.6, 1.7, 0.5, 16), mat('#efe4cf'), 0, 0.25, 0, f);
    mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.05, 16), mat('#5aa6b8', { rough: 0.2 }), 0, 0.48, 0, f, false);
    mesh(new THREE.CylinderGeometry(0.18, 0.25, 1.2, 8), mat('#efe4cf'), 0, 0.9, 0, f);
    mesh(new THREE.SphereGeometry(0.4, 12, 8, 0, 6.3, 0, 1.6), mat('#efe4cf'), 0, 1.5, 0, f);
    const cols = ['#f4ead8', '#f1e3cb', '#ece0c9', '#f6efe2'];
    for (let i = 0; i < 7; i++) house(scene, -13 + i * 4.4, -15 - (i % 2) * 2.5, 4, 4 + (i % 3) * 1.5, 4, cols[i % 4], 0, { roof: i % 3 === 1 ? '#b5653a' : null });
    house(scene, -10, -4, 4, 4.5, 5, cols[1], 0.5); house(scene, 11, -5, 4.5, 5.5, 5, cols[2], -0.5, { roof: '#b5653a' });
    // palace with big dome and towers (Alhambra-ish colours)
    const P = group(scene, 0, 0, -30);
    mesh(new THREE.BoxGeometry(20, 7, 8), mat('#e3b98b'), 0, 3.5, 0, P);
    for (let i = 0; i < 9; i++) arch(P, -8 + i * 2, 0, 1.2, 3.2, 4.02, '#5a3b25', '#f1e3cb');
    dome(P, 0, 7, 0, 3.4, 1.0, '#f4ead8', '#e3b98b');
    for (const x of [-11, 11]) { mesh(new THREE.BoxGeometry(3, 11, 3), mat('#d9a877'), x, 5.5, 0, P); for (let k = 0; k < 5; k++) mesh(new THREE.BoxGeometry(0.5, 0.6, 0.5), mat('#d9a877'), x - 1.25 + k * 0.62, 11.3, 1.25, P); }
    [[-6, -9], [6.5, -10], [-15, -7], [15, -9], [-3, -22], [3.5, -22]].forEach(([x, z]) => cypress(scene, x, z, 1.1));
    [[-7.5, -2.5, 1.0, 0.4], [9, -1, 0.9, -0.5]].forEach(a => palm(scene, ...a));
    const d = dust(scene, 40); return { exp, update: t => { swayFronds(t); d(t); } };
  },
  // warm living room: rug, low table with tea, shelf, window light, plant (family, akhlak, daily habits)
  rumah(scene) {
    reseed(71); const exp = lights(scene, 'indoor');
    const floor = mesh(new THREE.PlaneGeometry(40, 40), mat('#b98a5e'), 0, 0, -4, scene, false); floor.rotation.x = -Math.PI / 2;
    const wallM = mat('#f2e4c9');
    mesh(new THREE.BoxGeometry(40, 12, 0.3), wallM, 0, 6, -9, scene);
    mesh(new THREE.BoxGeometry(0.3, 12, 30), mat('#ecdcbf'), -11, 6, 4, scene);
    mesh(new THREE.BoxGeometry(0.3, 12, 30), mat('#ecdcbf'), 11, 6, 4, scene);
    mesh(new THREE.BoxGeometry(40, 0.6, 0.35), mat('#d8c3a0'), 0, 0.3, -8.8, scene);
    // window with light
    const wg = group(scene, -4.2, 0, -8.8);
    mesh(new THREE.BoxGeometry(3.2, 3.6, 0.1), new THREE.MeshBasicMaterial({ color: '#fff1d2' }), 0, 4.6, 0.05, wg, false);
    mesh(new THREE.BoxGeometry(3.5, 0.15, 0.3), mat('#7a5232'), 0, 2.75, 0.15, wg); mesh(new THREE.BoxGeometry(3.5, 0.15, 0.3), mat('#7a5232'), 0, 6.45, 0.15, wg);
    for (const x of [-1.68, 0, 1.68]) mesh(new THREE.BoxGeometry(0.12, 3.7, 0.25), mat('#7a5232'), x, 4.6, 0.12, wg);
    mesh(new THREE.BoxGeometry(3.3, 0.1, 0.22), mat('#7a5232'), 0, 4.6, 0.12, wg);
    const shaft = new THREE.SpotLight('#ffe7b8', 60, 30, 0.5, 0.6, 1.2); shaft.position.set(-6, 9, -12); shaft.target.position.set(-1.5, 0, 0); shaft.castShadow = true; scene.add(shaft, shaft.target);
    shelf(scene, 5.5, -8.3, 4.2, 4.8);
    rug(scene, 0, 0.5, 6, 8);
    const tb = group(scene, 2.8, 0, -3.2);
    mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.12, 24), mat('#7a5232'), 0, 0.62, 0, tb);
    for (let k = 0; k < 3; k++) mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 6), mat('#6a452a'), Math.cos(k * 2.1) * 0.8, 0.3, Math.sin(k * 2.1) * 0.8, tb);
    mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.4, 12), mat('#d8a845', { metal: 0.4, rough: 0.4 }), 0, 0.88, 0, tb);
    mesh(new THREE.ConeGeometry(0.12, 0.25, 12), mat('#d8a845', { metal: 0.4 }), 0, 1.2, 0, tb);
    for (let k = 0; k < 2; k++) mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.18, 10), mat('#f4ead8'), -0.5 + k * 0.9, 0.77, 0.35, tb);
    // floor cushions
    for (const [x, z] of [[-6, -6], [-7.6, -6], [7.5, -6]]) { const c = mesh(new THREE.BoxGeometry(1.5, 0.45, 1.3), mat(x < 0 ? '#2f6d8c' : '#a3342b'), x, 0.23, z, scene); }
    // plant
    const pl = group(scene, -8.6, 0, -6.5); mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.9, 12), mat('#b5653a'), 0, 0.45, 0, pl);
    for (let k = 0; k < 9; k++) { const l = mesh(new THREE.ConeGeometry(0.18, 1.6, 4), mat('#4f8b46', { flat: true }), 0, 1.5, 0, pl); l.rotation.set(0.5 * Math.cos(k), k, 0.5 * Math.sin(k)); }
    // wall frame with geometric pattern
    const art = canvasTex(256, 256, (g, W, H) => { g.fillStyle = '#2f6d8c'; g.fillRect(0, 0, W, H); g.strokeStyle = '#d8a845'; g.lineWidth = 6;
      for (let k = 0; k < 8; k++) { g.save(); g.translate(W / 2, H / 2); g.rotate(k * Math.PI / 8); g.strokeRect(-70, -70, 140, 140); g.restore(); } });
    mesh(new THREE.BoxGeometry(2.2, 2.2, 0.08), new THREE.MeshStandardMaterial({ map: art }), 1.2, 6.2, -8.8, scene, false);
    return { exp, update: t => {} };
  },
  // night: stars, crescent moon, mosque silhouette with warm windows, floating lanterns (reflection, Ramadan, akhirah)
  malam(scene) {
    reseed(89); const exp = lights(scene, 'night');
    terrain(scene, '#6a5a4e', { amp: 1.8 }); mountains(scene, 9, ['#2c2f52', '#34365c'], -100, 18);
    const moonTex = canvasTex(128, 128, (g) => { g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(64, 64, 46, 0, 7); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(84, 52, 42, 0, 7); g.fill(); });
    sprite(scene, moonTex, -30, 48, -120, 22);
    sprite(scene, glowTex(), -30, 48, -121, 50, 0.35);
    const M = mosque(scene, 5.5, -22, -0.3, 0.85, { col: '#cfc6d6', domeCol: '#d9d1e0' });
    M.traverse(o => { if (o.isMesh && o.material.color && o.material.color.getHexString() === '4a3121') o.material = new THREE.MeshStandardMaterial({ color: '#ffcf7a', emissive: '#ffb347', emissiveIntensity: 1.4 }); });
    [[-6, -6, 1.1, 0.4], [-11, -13, 1.3, -0.3], [12, -9, 1.2, 0.5]].forEach(a => palm(scene, ...a));
    const l = lanterns(scene, 8, -4.2, 1.2, 5.0, -3.5);
    const glow = new THREE.PointLight('#ffb54a', 10, 16, 1.6); glow.position.set(0, 4.6, -3.5); scene.add(glow);
    const front = new THREE.PointLight('#ffd9a8', 14, 22, 1.4); front.position.set(1.5, 4.5, 8); scene.add(front);
    return { exp, update: t => { swayFronds(t); l(t); } };
  },
  // library / house of wisdom: tall shelves, desk with open book and candles, arched windows (ilmu, ulama, tokoh)
  perpustakaan(scene) {
    reseed(101); const exp = lights(scene, 'indoor');
    const floor = mesh(new THREE.PlaneGeometry(40, 40), mat('#8f6a48'), 0, 0, -4, scene, false); floor.rotation.x = -Math.PI / 2;
    mesh(new THREE.BoxGeometry(40, 14, 0.3), mat('#e9d6b4'), 0, 7, -10, scene);
    for (let i = 0; i < 5; i++) shelf(scene, -10 + i * 5, -9.4, 4.4, 7.2);
    for (const x of [-10.5, 10.5]) shelf(scene, x, -3, 6, 7.2, x < 0 ? Math.PI / 2 : -Math.PI / 2);
    for (const x of [-6, 0, 6]) { const a = group(scene, x, 0, -9.8); arch(a, 0, 8.6, 2.2, 3.6, 0.2, '#ffe9bf', '#c9a47a'); a.children.forEach(c => { if (c.material && c.material.color.getHexString() === 'ffe9bf') c.material = new THREE.MeshBasicMaterial({ color: '#fff0cf' }); }); }
    rug(scene, 0, 1, 7, 9, '#2f6d8c', '#d8a845');
    const desk = group(scene, 3.4, 0, -3.8, -0.3);
    mesh(new THREE.BoxGeometry(3.2, 0.15, 1.6), mat('#6a452a'), 0, 1.25, 0, desk);
    for (const [x, z] of [[-1.45, -0.65], [1.45, -0.65], [-1.45, 0.65], [1.45, 0.65]]) mesh(new THREE.BoxGeometry(0.15, 1.2, 0.15), mat('#5a3b25'), x, 0.6, z, desk);
    const pg = mesh(new THREE.BoxGeometry(1.1, 0.05, 0.75), mat('#f4ead8'), -0.2, 1.36, 0.1, desk); pg.rotation.z = 0.04;
    for (let k = 0; k < 3; k++) { mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.35 + k * 0.1, 10), mat('#f4ead8'), 1.0 + k * 0.22, 1.5 + k * 0.05, -0.4, desk);
      mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffcc66' }), 1.0 + k * 0.22, 1.72 + k * 0.1, -0.4, desk, false); }
    const cl = new THREE.PointLight('#ffb054', 6, 8, 1.8); cl.position.set(4.5, 2.4, -4.4); scene.add(cl);
    const shaft = new THREE.SpotLight('#ffe7b8', 50, 30, 0.55, 0.6, 1.2); shaft.position.set(-2, 12, -11); shaft.target.position.set(0, 0, 1); shaft.castShadow = true; scene.add(shaft, shaft.target);
    const d = dust(scene, 45); return { exp, update: t => { d(t); cl.intensity = 6 + Math.sin(t * 11) * 0.4 + Math.sin(t * 7.3) * 0.3; } };
  },
};
export const SET_NAMES = Object.keys(SETS);
