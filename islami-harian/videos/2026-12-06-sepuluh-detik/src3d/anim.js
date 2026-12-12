
// ================================================================ timing anchors (from the Bodi VO timeline)
const T_KARTU = wt(0, 6), T_VIRAL = wt(1, 1), T_KETAWA = wt(1, 4), T_JUJUR = wt(2, 1), T_EMOSI = wt(3, 2), T_HILANG = wt(3, 3), T_BULAN = wt(3, 8);
const T_NABI = wt(4, 0), T_KUAT = wt(4, 3), T_BUKAN = wt(4, 5), T_MENGUASAI = wt(5, 3), T_PILL = SN[5].pill_t;
const T_MELEDAK = wt(6, 2), T_TARIK = wt(6, 3), T_10 = wt(6, 5), T_KAMU = wt(7, 0);

// ================================================================ props (comic toon + ink outline via part()/cm() from chars.js)
const PX = -0.85, PZ = 0.35;
function canvasPanel(w, h, worldW, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldW * h / w), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
  let last = null; m.userData.draw = (v) => { if (v === last) return; last = v; x.clearRect(0, 0, w, h); draw(x, w, h, v); t.needsUpdate = true; };
  return m;
}
// stopwatch scoreboard (hook: counts 0 -> 10; ending: counts down 10 -> 0 while breathing)
const WATCH = new THREE.Group(); S.add(WATCH);
part(new THREE.CylinderGeometry(0.62, 0.62, 0.18, 40), cm('#ffb703'), WATCH, 0, 0, 0, 0.035).rotation.x = Math.PI / 2;
part(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 12), cm('#ffb703'), WATCH, 0, 0.72, 0, 0.025);
part(new THREE.BoxGeometry(0.34, 0.12, 0.16), cm('#e63946'), WATCH, 0, 0.86, 0, 0.025);
const watchFace = canvasPanel(256, 256, 1.0, (x, w, h, v) => {
  x.fillStyle = '#fffaf0'; x.beginPath(); x.arc(128, 128, 122, 0, 7); x.fill();
  x.strokeStyle = '#1d1b1a'; x.lineWidth = 6; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.beginPath(); x.moveTo(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100); x.lineTo(128 + Math.sin(a) * 116, 128 - Math.cos(a) * 116); x.stroke(); }
  x.fillStyle = v >= 8 && v < 100 ? '#e63946' : '#1d1b1a'; x.font = '92px PopXB'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(v % 100), 128, 140);
});
watchFace.position.z = 0.1; WATCH.add(watchFace);
const hand = new THREE.Group(); hand.position.z = 0.13; WATCH.add(hand);
mesh(new THREE.BoxGeometry(0.035, 0.42, 0.02), INKM, 0, 0.19, 0, hand, false);
// red card
const CARD = new THREE.Group(); S.add(CARD);
part(new THREE.BoxGeometry(0.85, 1.2, 0.05), cm('#e3262f'), CARD, 0, 0, 0, 0.03);
const cardGlow = new THREE.PointLight('#ff4b4b', 0, 4, 1.6); CARD.add(cardGlow);
// crowd laugh bubbles are drawn as comic bursts in the overlay
// S1: tower of effort (months) + emotion thermometer
const TOWER = new THREE.Group(); TOWER.position.set(PX - 0.15, 0, PZ); S.add(TOWER);
const blocks = ['JAN', 'FEB', 'MAR', 'APR', 'MEI'].map((lbl, i) => {
  const g = new THREE.Group(); TOWER.add(g);
  part(new THREE.BoxGeometry(0.95, 0.42, 0.6), cm(['#219ebc', '#2e7d4f', '#ffb703', '#fb8500', '#8338ec'][i]), g, 0, 0, 0, 0.03);
  const p = canvasPanel(256, 96, 0.8, (x) => { x.fillStyle = '#fff'; x.font = '64px PopXB'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(lbl, 128, 52); }); p.userData.draw(1); p.position.z = 0.311; g.add(p);
  return { g, i, rx: (i % 2 ? 1 : -1) * (0.8 + i * 0.25), vx: (i - 2) * 0.55 + 0.4 };
});
const THERM = new THREE.Group(); THERM.position.set(PX + 0.62, 0, PZ + 0.1); S.add(THERM);
part(new THREE.CylinderGeometry(0.13, 0.13, 1.7, 20), cm('#f1faee', { transparent: true, opacity: 0.95 }), THERM, 0, 1.25, 0, 0.03);
part(new THREE.SphereGeometry(0.24, 20, 14), cm('#e63946'), THERM, 0, 0.32, 0, 0.03);
const mercury = mesh(new THREE.CylinderGeometry(0.085, 0.085, 1, 16), new THREE.MeshToonMaterial({ color: '#e63946', emissive: '#7a0f16', emissiveIntensity: 0.3 }), 0, 0.5, 0, THERM, false);
const steam = [0, 1, 2, 3].map(i => mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshToonMaterial({ color: '#ffffff', transparent: true, opacity: 0 }), 0, 2.2, 0, THERM, false));
// S2: dumbbell (strength) + calm heart
const BELL = new THREE.Group(); BELL.position.set(PX, 0, PZ); S.add(BELL);
part(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 12), cm('#5c6770'), BELL, 0, 0, 0, 0.02).rotation.z = Math.PI / 2;
for (const sx of [-1, 1]) for (const d of [0, 0.13]) part(new THREE.CylinderGeometry(0.3 - d * 0.6, 0.3 - d * 0.6, 0.11, 24), cm('#1d3557'), BELL, sx * (0.5 + d), 0, 0, 0.02).rotation.z = Math.PI / 2;
const HEART = new THREE.Group(); HEART.position.set(PX, 2.35, PZ); S.add(HEART);
{
  const sh = new THREE.Shape(); sh.moveTo(0, -0.5); sh.bezierCurveTo(-0.15, -0.3, -0.62, -0.05, -0.55, 0.25); sh.bezierCurveTo(-0.5, 0.55, -0.1, 0.6, 0, 0.32);
  sh.bezierCurveTo(0.1, 0.6, 0.5, 0.55, 0.55, 0.25); sh.bezierCurveTo(0.62, -0.05, 0.15, -0.3, 0, -0.5);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 24 }); g.center();
  part(g, cm('#2e9e6b'), HEART, 0, 0, 0, 0.03);
}
const heartLight = new THREE.PointLight('#8ff0c4', 0, 4, 1.6); HEART.add(heartLight);
const calmRings = [0, 1, 2].map(i => { const m = new THREE.MeshBasicMaterial({ color: '#8fd3ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }); const r = mesh(new THREE.RingGeometry(0.62, 0.68, 48), m, 0, 0, -0.05, HEART, false); return { r, m, ph: i / 3 }; });
// S3: breathing ring + chat bubble
const BREATH = new THREE.Group(); BREATH.position.set(PX, 2.2, PZ); S.add(BREATH);
const breathRing = part(new THREE.TorusGeometry(0.55, 0.07, 14, 60), cm('#8fd3ff'), BREATH, 0, 0, 0, 0.02);
const CHAT = new THREE.Group(); CHAT.position.set(PX, 2.0, PZ); S.add(CHAT);
{
  const sh = new THREE.Shape(); const w = 1.25, h = 0.8, r = 0.22; sh.moveTo(-w / 2 + r, -h / 2); sh.lineTo(w / 2 - r, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  sh.lineTo(w / 2, h / 2 - r); sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); sh.lineTo(-w / 2 + r, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); sh.lineTo(-w / 2, -h / 2 + r); sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }); g.center();
  part(g, cm('#ffffff'), CHAT, 0, 0, 0, 0.03);
  part(new THREE.ConeGeometry(0.14, 0.3, 4), cm('#ffffff'), CHAT, 0.3, -0.5, 0, 0.02).rotation.z = 0.5;
  for (let i = 0; i < 3; i++) part(new THREE.SphereGeometry(0.08, 12, 10), cm('#2e7d4f'), CHAT, -0.3 + i * 0.3, 0, 0.13, 0.015);
}
const grow = (t, t0, d = 0.5) => back((t - t0) / d);
const life = (t, a, b, inD = 0.5, outD = 0.45) => clamp((t - a) / inD) * (1 - clamp((t - (b - outD)) / outD));
function show(g, k) { g.visible = k > 0.002; g.scale.setScalar(Math.max(0.001, k)); }
function propsAt(t) {
  // ---- stopwatch: hook (counts up to 10 by "kartu merah") and ending (counts down on "tarik napas")
  const wA = life(t, 0.7, B[1] - 0.1, 0.5, 0.5), wB = life(t, T_TARIK - 0.5, T_KAMU + 0.1, 0.5, 0.5);
  const wk = Math.max(wA, wB);
  show(WATCH, back(wk) * 0.9);
  if (wA >= wB) { WATCH.position.set(PX + 0.1, 3.0 + Math.sin(t * 1.7) * 0.05, PZ); const v = Math.floor(clamp((t - 1.2) / (T_KARTU - 1.2)) * 10); watchFace.userData.draw(v); hand.rotation.z = -clamp((t - 1.2) / (T_KARTU - 1.2)) * Math.PI * 2 * 10 / 60 * 6; }
  else { WATCH.position.set(PX + 0.05, 3.45 + Math.sin(t * 1.7) * 0.05, PZ - 0.2); const v = 10 - Math.floor(clamp((t - T_10) / 1.9) * 10); watchFace.userData.draw(100 + v); hand.rotation.z = -clamp((t - T_10) / 1.9) * Math.PI * 2; }
  WATCH.rotation.y = Math.sin(t * 0.9) * 0.25; WATCH.rotation.z = Math.sin(t * 13) * 0.05 * life(t, T_KARTU - 0.3, T_KARTU + 0.6, 0.15, 0.3);
  // ---- red card: drops in spinning on "kartu merah", hangs, leaves at the scene change
  const ck = ease((t - T_KARTU + 0.35) / 0.6), cOut = ease((t - (B[1] - 0.55)) / 0.5);
  CARD.visible = ck > 0.001 && cOut < 0.999;
  CARD.position.set(PX - 0.15 + 0.2 * (1 - ck), lerp(5.5, 1.75, ck) + Math.sin(t * 2.1) * 0.06, PZ + 0.2);
  CARD.rotation.set(0.1, (1 - ck) * Math.PI * 3 + Math.sin(t * 1.3) * 0.25, (1 - ck) * 0.8 - 0.12);
  CARD.scale.setScalar(Math.max(0.001, 1 - cOut));
  cardGlow.intensity = 2.5 * Math.sin(Math.PI * clamp((t - T_KARTU) / 0.8));
  // ---- crowd: idle bounce, big laugh on "ketawa", jump on the card
  const laugh = Math.max(life(t, T_KETAWA - 0.25, B[1], 0.3, 0.5), life(t, T_KARTU, T_KARTU + 1.0, 0.2, 0.5));
  crowd.forEach(c => c.g.position.y = c.y + Math.abs(Math.sin(t * c.sp + c.ph)) * (0.05 + 0.3 * laugh));
  clouds.forEach((c, i) => c.position.x = -14 + i * 7 + t * 0.25);
  // ---- S1: tower stacks up (months of effort), thermometer boils on "emosi", tower collapses on "hilang"
  const tIn = life(t, B[1] + 0.05, B[2] - 0.1, 0.3, 0.6);
  TOWER.visible = tIn > 0.002;
  const col = clamp((t - T_HILANG + 0.05) / 1.1);
  blocks.forEach(b => {
    const k = back((t - (B[1] + 0.1 + b.i * 0.28)) / 0.45);
    const y0 = 0.21 + b.i * 0.44, fall = ease(col);
    const fx = b.vx * fall * 1.2, fy = y0 - (y0 - 0.21) * fall + Math.sin(Math.PI * fall) * 0.3 * (b.i / 4);
    b.g.position.set(fx, b.i ? lerp(y0 + 1.2, fy, clamp(k)) : fy, 0); b.g.rotation.set(0, 0, b.rx * fall * 1.2);
    b.g.visible = k > 0.01 && tIn > 0.01; b.g.scale.setScalar(Math.max(0.001, Math.min(1, k) * tIn));
  });
  const thK = life(t, T_JUJUR - 0.3, B[2] - 0.1, 0.45, 0.5); show(THERM, thK);
  const heat = 0.25 + 0.75 * ease((t - T_EMOSI + 0.2) / 0.6);
  mercury.scale.y = heat * 1.55; mercury.position.y = 0.42 + heat * 1.55 / 2;
  THERM.rotation.z = Math.sin(t * 25) * 0.04 * life(t, T_EMOSI, T_HILANG + 0.8, 0.2, 0.4);
  steam.forEach((s, i) => { const p = ((t - T_EMOSI) * 0.9 + i / 4) % 1; const on = clamp((t - T_EMOSI) / 0.3) * (1 - clamp((t - B[2] + 0.6) / 0.5));
    s.position.set(Math.sin(i * 2.1 + t) * 0.15, 2.15 + p * 0.9, 0); s.scale.setScalar(0.6 + p); s.material.opacity = on > 0 && t > T_EMOSI ? (1 - p) * 0.85 * on : 0; });
  // ---- S2: dumbbell lifts on "kuat", shrinks away on "bukan"; heart glows on "menguasai dirinya"
  const bk = life(t, T_KUAT - 0.35, T_BUKAN + 0.75, 0.5, 0.5); show(BELL, back(bk));
  BELL.position.y = 1.4 + 0.5 * ease((t - T_KUAT + 0.1) / 0.5) + Math.sin(t * 3) * 0.04; BELL.rotation.z = Math.sin(t * 2) * 0.08;
  const hk = life(t, T_NABI - 0.3, T_KUAT - 0.1, 0.5, 0.45) * 0 + life(t, T_BUKAN + 0.55, B[3] - 0.1, 0.55, 0.5);
  show(HEART, back(hk)); HEART.rotation.y = Math.sin(t * 1.2) * 0.5; HEART.position.y = 2.35 + Math.sin(t * 1.5) * 0.06;
  const beat = 1 + 0.08 * Math.max(0, Math.sin(t * 7)) * (1 - clamp((t - T_MENGUASAI) / 0.6));
  if (HEART.visible) HEART.scale.multiplyScalar(beat);
  heartLight.intensity = 3 * eo((t - T_MENGUASAI) / 0.5) * hk;
  calmRings.forEach(c => { const p = ((t - T_MENGUASAI) * 0.5 + c.ph) % 1; const on = t > T_MENGUASAI ? clamp((t - T_MENGUASAI) / 0.4) * hk : 0;
    c.r.scale.setScalar(1 + p * 1.4); c.m.opacity = on * (1 - p) * 0.8; });
  // ---- S3: breathing ring (inhale/exhale) from "tarik napas", chat bubble on "Kamu ... tulis di komentar"
  const brk = life(t, T_MELEDAK - 0.2, T_KAMU + 0.1, 0.5, 0.5); show(BREATH, back(brk));
  const br = t > T_TARIK ? 1 + 0.35 * Math.sin((t - T_TARIK) * 2.2 - Math.PI / 2) + 0.35 : 1 + 0.06 * Math.sin(t * 22) * clamp((t - T_MELEDAK) / 0.2);
  if (BREATH.visible) BREATH.scale.multiplyScalar(br * 0.75);
  breathRing.material.color.set(t > T_TARIK ? '#8fd3ff' : '#ff6b6b');
  BREATH.rotation.set(0.25 + Math.sin(t * 0.8) * 0.15, Math.sin(t * 0.6) * 0.4, 0);
  const chk = life(t, T_KAMU - 0.3, TL.dur + 5, 0.55, 0.5); show(CHAT, back(chk));
  CHAT.position.y = 2.1 + Math.sin(t * 2) * 0.06; CHAT.rotation.y = Math.sin(t * 1.1) * 0.3;
}

// ================================================================ character
man.position.set(0.72, STAGE_Y, 0.65);
const PT = [
  [0, 'idle', 0.01], [T_KARTU - 0.35, 'shock', 0.45], [T_KETAWA - 0.3, 'joy', 0.5], [B[1] - 0.2, 'think', 0.55],
  [T_HILANG - 0.25, 'shrug', 0.45], [B[2] - 0.15, 'point', 0.55], [T_KUAT - 0.2, 'fieldpoint', 0.5], [T_MENGUASAI - 0.35, 'pray', 0.6],
  [T_PILL + 0.3, 'idle', 0.6], [T_MELEDAK - 0.3, 'shock', 0.45], [T_TARIK - 0.2, 'pray', 0.6], [T_KAMU - 0.3, 'point', 0.5],
  [B[4] - 0.2, 'joy', 0.5],
];
function poseAt(t) { let i = 0; while (i < PT.length - 1 && t >= PT[i + 1][0]) i++; const prev = i > 0 ? PT[i - 1][1] : PT[0][1]; return [P[prev], P[PT[i][1]], ease((t - PT[i][0]) / PT[i][2])]; }
function applyPose(a, b, k, t) {
  const m = (u, v) => u.map((x, i) => lerp(x, v[i], k));
  for (const [A, key] of [[AR, 'R'], [AL, 'L']]) { const q = m(a[key], b[key]); A.sh.rotation.set(q[0], 0, q[1]); A.el.rotation.set(q[2], 0, q[3]); }
  const hd = m(a.head, b.head); headG.rotation.set(hd[0] + Math.sin(t * 1.3) * 0.03, Math.sin(t * 0.7) * 0.06, hd[1]);
  const br = lerp(a.brow, b.brow, k); brow.forEach(x => { x.position.y = 0.2 + br; });
  const mo = k < 0.5 ? a.mouth : b.mouth; smile.visible = mo === 'smile'; oh.visible = mo === 'oh'; frown.visible = mo === 'frown';
  torso.rotation.x = lerp(a.lean, b.lean, k);
}
function manAt(t) {
  let yaw = -0.3; for (const p of PT) { if (t < p[0]) break; const tg = ['point', 'fieldpoint', 'shock'].includes(p[1]) ? -0.6 : -0.22; yaw = lerp(yaw, tg, ease((t - p[0]) / 0.6)); }
  man.rotation.y = lerp(yaw, -0.08, ease((t - B[4]) / 0.6));
  const [a, b, k] = poseAt(t); applyPose(a, b, k, t);
  const hop = t0 => Math.max(0, Math.sin(Math.PI * clamp((t - t0) / 0.45))) * 0.13;
  // gentle breathing: rise with the ring on "tarik napas"
  const inhale = t > T_TARIK && t < T_KAMU ? (0.5 + 0.5 * Math.sin((t - T_TARIK) * 2.2 - Math.PI / 2)) * 0.035 : 0;
  hips.position.y = 1.35 + Math.sin(t * 2.2) * 0.012 + hop(T_KARTU - 0.05) + hop(T_KETAWA) + hop(B[4] + 0.1) + inhale;
  torso.scale.y = 1 + Math.sin(t * 2.2) * 0.008 + inhale * 0.5;
  torso.position.y = t > T_KETAWA && t < B[1] ? Math.max(0, Math.sin((t - T_KETAWA) * 14)) * 0.03 : 0;   // laughing shake
  const bl = [2.6, 6.0, 9.4, 13.4, 17.6, 21.2, 25.6, 28.4, 33.0, 36.2, 39.0].some(x => Math.abs(t - x) < 0.07); eyes.forEach(e => e.scale.y = bl ? 0.15 : 1);
}

// ================================================================ camera: always moving, punch-in on key words, shake on impacts
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const KEYS = [
  [0, V(0.4, 3.1, 11.3), V(-0.05, 3.25, 0.2)], [T_KARTU - 0.4, V(0.2, 3.1, 10.8), V(-0.1, 3.25, 0.2)],
  [T_KARTU + 0.5, V(-0.3, 2.95, 10.0), V(-0.25, 3.2, 0.3)], [B[1] - 0.2, V(-0.15, 3.0, 10.3), V(-0.2, 3.2, 0.3)],
  [B[1] + 0.8, V(-0.7, 3.15, 10.7), V(-0.3, 3.25, 0.2)], [T_HILANG - 0.2, V(-0.6, 3.15, 10.4), V(-0.3, 3.25, 0.2)],
  [T_HILANG + 0.8, V(-0.2, 3.2, 11.1), V(-0.2, 3.3, 0.1)], [B[2] - 0.1, V(-0.1, 3.2, 11.0), V(-0.2, 3.3, 0.1)],
  [B[2] + 0.9, V(0.6, 3.1, 10.6), V(-0.1, 3.25, 0.2)], [T_MENGUASAI - 0.3, V(0.5, 3.1, 10.3), V(-0.1, 3.25, 0.2)],
  [T_MENGUASAI + 0.9, V(0.0, 3.05, 9.9), V(-0.15, 3.2, 0.3)], [B[3] - 0.1, V(-0.1, 3.05, 10.1), V(-0.15, 3.2, 0.3)],
  [B[3] + 0.9, V(-0.6, 3.1, 10.8), V(-0.2, 3.25, 0.2)], [T_KAMU - 0.2, V(-0.4, 3.1, 10.4), V(-0.2, 3.25, 0.2)],
  [T_KAMU + 0.9, V(0.3, 3.15, 10.9), V(-0.05, 3.25, 0.2)], [TL.dur, V(0.25, 3.15, 10.5), V(-0.05, 3.25, 0.2)],
];
function camAt(t) {
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const [t0, p0, l0] = KEYS[i], [t1, p1, l1] = KEYS[i + 1];
  const u = clamp((t - t0) / (t1 - t0)); const kk = i % 2 === 0 ? u : THREE.MathUtils.smootherstep(u, 0, 1);
  cam.position.lerpVectors(p0, p1, kk); cam.position.x += Math.sin(t * 0.5) * 0.05; cam.position.y += Math.sin(t * 0.37) * 0.03;
  const sh = Math.max(clamp(1 - Math.abs(t - T_KARTU - 0.3) / 0.7), clamp(1 - Math.abs(t - T_HILANG - 0.4) / 0.7), clamp(1 - Math.abs(t - T_MELEDAK - 0.2) / 0.6));
  cam.position.x += Math.sin(t * 17) * 0.05 * sh; cam.position.y += Math.sin(t * 13 + 1) * 0.04 * sh;
  cam.lookAt(new THREE.Vector3().lerpVectors(l0, l1, kk));
  const pk = Math.max(...KW.map(k => Math.sin(Math.PI * clamp((t - k + 0.15) / 0.9))));
  cam.fov = 40 - 2.2 * pk; cam.updateProjectionMatrix();
}
