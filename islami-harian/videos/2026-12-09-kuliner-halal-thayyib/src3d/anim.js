
// ================================================================ timing anchors (all from the VO word times)
const T_ENAM = wt(0, 0), T_KOTA = wt(0, 1), T_INDO = wt(0, 3), T_TERBAIK = wt(0, 9), T_RENDANG = wt(1, 0), T_SATE = wt(1, 1), T_SOTO = wt(1, 2), T_CINTA = wt(1, 7);
const T_SYARAT = wt(2, 3), T_TEKAN = wt(2, 7), T_ENAK = wt(3, 2), T_HALAL = wt(3, 5), T_BAIK = wt(3, 7);
const T_WAHAI = wt(4, 0), T_BUMI = wt(4, 12), T_PILL = SN[4].pill_t, T_TULIS = wt(5, 0), T_KOMEN = wt(5, 4);
const T_THUMB = T_TERBAIK + 0.7;
// four different transitions, each inside the pause between sentences
const TR1 = [SN[0].end + 0.05, SN[0].end + 1.1];     // whip-pan slide: map -> chart
const TR2 = [SN[1].end - 0.1, SN[1].end + 1.6];      // crane up + dip, down into the checklist
const TR3 = [SN[2].end + 0.05, SN[2].end + 1.1];     // letterbox closes and opens on the badges
const TR4 = [SN[3].end + 0.05, SN[3].end + 1.1];     // iris closes on the badges, opens on the globe
const TR1M = (TR1[0] + TR1[1]) / 2, TR2M = TR2[0] + 0.4 * (TR2[1] - TR2[0]), TR3M = (TR3[0] + TR3[1]) / 2, TR4M = (TR4[0] + TR4[1]) / 2;
const setAt = t => t < TR1M ? 0 : t < TR2M ? 1 : t < TR3M ? 2 : t < TR4M ? 3 : 4;
const AY0 = Math.max(T_WAHAI - 0.3, TR4[1] - 0.1), AY1 = SN[4].end + 0.45;               // Arabic ayat card on screen
const ayK = t => eo((t - AY0) / 0.6) * (1 - eo((t - AY1) / 0.6));

// ================================================================ Ustadz Rahman
const CHX = [0.95, 0.9, 0.95, 0.95, 0.9];
const PT = [
  [0, 'think', 0.01], [T_ENAM - 0.3, 'fieldpoint', 0.5], [T_TERBAIK - 0.3, 'joy', 0.45], [TR1[0] - 0.1, 'idle', 0.45],
  [T_RENDANG - 0.3, 'point', 0.5], [T_CINTA - 0.35, 'joy', 0.45], [TR2[0] + 0.2, 'idle', 0.5],
  [T_SYARAT - 0.3, 'think', 0.5], [T_TEKAN - 0.3, 'point', 0.45], [SN[2].end - 0.1, 'idle', 0.5],
  [T_ENAK - 0.3, 'shrug', 0.45], [T_HALAL - 0.3, 'fieldpoint', 0.45], [SN[3].end - 0.1, 'idle', 0.5],
  [SN[4].start - 0.1, 'pray', 0.6], [T_BUMI - 0.3, 'fieldpoint', 0.5], [SN[4].end - 0.2, 'idle', 0.5],
  [T_TULIS - 0.3, 'point', 0.5], [BE - 0.2, 'joy', 0.6],
];
function poseAt(t) { let i = 0; while (i < PT.length - 1 && t >= PT[i + 1][0]) i++; const prev = i > 0 ? PT[i - 1][1] : PT[0][1]; return [P[prev], P[PT[i][1]], ease((t - PT[i][0]) / PT[i][2])]; }
function applyPose(a, b, k, t) {
  const m = (u, v) => u.map((x, i) => lerp(x, v[i], k));
  for (const [A2, key] of [[AR, 'R'], [AL, 'L']]) { const q = m(a[key], b[key]); A2.sh.rotation.set(q[0], 0, q[1]); A2.el.rotation.set(q[2], 0, q[3]); }
  const hd = m(a.head, b.head); headG.rotation.set(hd[0] + Math.sin(t * 1.3) * 0.03, Math.sin(t * 0.7) * 0.06, hd[1]);
  const br = lerp(a.brow, b.brow, k); brow.forEach(x => { x.position.y = 0.2 + br; });
  const mo = k < 0.5 ? a.mouth : b.mouth; smile.visible = mo === 'smile'; oh.visible = mo === 'oh'; frown.visible = mo === 'frown';
  torso.rotation.x = lerp(a.lean, b.lean, k);
}
function manAt(t) {
  const si = setAt(t);
  let x = SETX[si] + CHX[si];
  const u1 = clamp((t - TR1[0]) / (TR1[1] - TR1[0])); if (u1 > 0 && u1 < 1) x = lerp(SETX[0] + CHX[0], SETX[1] + CHX[1], sstep(u1));
  man.position.set(x, STAGE_Y, 0.65);
  let yaw = -0.3; for (const p of PT) { if (t < p[0]) break; const tg = ['point', 'fieldpoint', 'shock'].includes(p[1]) ? -0.55 : -0.22; yaw = lerp(yaw, tg, ease((t - p[0]) / 0.6)); }
  if (si === 0 && t > T_ENAM - 0.5 && t < T_TERBAIK) yaw = lerp(yaw, -0.7, ease((t - T_ENAM + 0.5) / 0.6));     // looks at the map
  if (si === 1 && t > T_RENDANG - 0.4 && t < T_CINTA) yaw = lerp(yaw, -0.8, ease((t - T_RENDANG + 0.4) / 0.6));  // turns to the chart
  man.rotation.y = lerp(yaw, -0.08, ease((t - BE) / 0.6));
  const [a, b, k] = poseAt(t); applyPose(a, b, k, t);
  const hop = t0 => Math.max(0, Math.sin(Math.PI * clamp((t - t0) / 0.45))) * 0.1;
  hips.position.y = 1.35 + Math.sin(t * 2.0) * 0.012 + hop(T_TERBAIK) + hop(BE + 0.1);
  torso.scale.y = 1 + Math.sin(t * 2.0) * 0.008;
  const wa = u1 > 0 && u1 < 1 ? Math.sin(Math.PI * u1) : 0;
  legs[0].rotation.x = Math.sin(t * 14) * 0.5 * wa; legs[1].rotation.x = -Math.sin(t * 14) * 0.5 * wa;
  const bl = [3.0, 9.6, 14.6, 19.0, 24.2, 28.5, 31.5, 34.6].some(z => Math.abs(t - z) < 0.07); eyes.forEach(e => e.scale.y = bl ? 0.15 : 1);
}

// ================================================================ props keyed to the VO
const pop = (t, t0, d = 0.5) => back((t - t0) / d);
function showPop(g, k, base = 1) { g.visible = k > 0.003; g.scale.setScalar(Math.max(0.001, base * k)); }
function propsAt(t) {
  // A: six pins drop one by one between "Enam" and "Indonesia", the counter runs to 6, trophy rises on "terbaik"
  PINS_A.forEach((g, i) => { const t0 = T_ENAM + i * (T_INDO + 0.4 - T_ENAM) / 6; const k = clamp((t - t0) / 0.4); g.visible = k > 0; g.position.y = 2.75 + 0.725 - PINUV[i][1] * 1.45 + 0.6 * (1 - eo(k)); g.rotation.y = t * 1.5; });
  const n = PINS_A.filter((g, i) => t >= T_ENAM + i * (T_INDO + 0.4 - T_ENAM) / 6 + 0.2).length;
  showPop(COUNT_A, pop(t, T_ENAM - 0.3)); if (COUNT_A.userData.last !== n) { const { c, t: tx } = COUNT_A.userData; const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#1d2b4a'; x.beginPath(); x.roundRect(0, 0, c.width, c.height, 40); x.fill();
    x.fillStyle = '#ffd23f'; x.font = '120px PopXB'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(String(n), 120, 108); x.fillStyle = '#fff'; x.font = '62px PopXB'; x.fillText('KOTA', 300, 108); tx.needsUpdate = true; COUNT_A.userData.last = n; }
  const tk = back((t - T_TERBAIK + 0.3) / 0.6); TROPHY.scale.setScalar(Math.max(0.001, 1.6 * tk)); TROPHY.visible = tk > 0.003; TROPHY.rotation.y = Math.sin(t * 1.5) * 0.3;
  // B: bars grow on each dish name, the dish lands on top; hearts float up on "jatuh cinta"
  [T_RENDANG, T_SATE, T_SOTO].forEach((t0, i) => { const b = BARS[i]; const k = sstep(clamp((t - t0 + 0.15) / 0.6)); const h = Math.max(0.01, b.h * k); b.bar.scale.y = h; b.bar.position.y = h / 2; b.top.position.y = h + 0.02; b.top.visible = k > 0.05; b.top.scale.setScalar(Math.max(0.001, back((t - t0) / 0.5))); b.top.rotation.y = t * 0.6; });
  HEARTS_B.forEach((g, i) => { const u = (t - T_CINTA + 0.2 - i * 0.1) / 1.6; const live = u > 0 && u < 1; g.visible = live; if (!live) return;
    g.position.set(-2.0 + (i % 4) * 0.6, 2.0 + u * 2.4 + (i % 2) * 0.3, -1.0); g.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * Math.min(1, u * 1.2)))); g.rotation.z = Math.sin(t * 3 + i) * 0.2; });
  // C: first two items get ticks on "syarat", "!" badge on "tekankan"
  TICKS_C.forEach((g, i) => showPop(g, pop(t, T_SYARAT + i * 0.3, 0.4)));
  const bk = pop(t, T_TEKAN - 0.2, 0.5); showPop(BANG, bk, 1.2); BANG.rotation.z = Math.sin(t * 6) * 0.08 * Math.min(1, bk);
  CLIP.rotation.y = Math.sin(t * 0.8) * 0.06;
  // D: ENAK badge, then HALAL + BAIK flip in big
  [[B_ENAK, T_ENAK], [B_HALAL, T_HALAL], [B_BAIK, T_BAIK]].forEach(([g, t0], i) => { const k = pop(t, t0 - 0.25, 0.55); showPop(g, k); g.rotation.y = (1 - Math.min(1, k)) * Math.PI + Math.sin(t * 1.2 + i) * 0.08; });
  showPop(PLUS, pop(t, T_BAIK - 0.35, 0.4)); B_ENAK.position.y = 4.1 + Math.sin(t * 2) * 0.03;
  // E: globe turns, trees grow on "bumi", comment bubble on "komentar"
  EARTH.rotation.y = Math.sin(t * 0.4) * 0.25; GROW.forEach((g, i) => g.scale.setScalar(Math.max(0.001, back((t - T_BUMI + 0.3 - i * 0.12) / 0.6))));
  showPop(COMMENT, pop(t, T_TULIS - 0.2, 0.5)); COMMENT.position.y = 3.55 + Math.sin(t * 1.5) * 0.04;
  DUST.forEach(d => { const yy = ((d.y + t * 0.035 + d.ph) % 1); d.m.position.set(SETX[d.set] - 4 + d.x * 8 + Math.sin(t * 0.5 + d.ph * 6) * 0.3, 0.4 + yy * 5, -2.2 + d.z * 3.6); });
}

// ================================================================ camera: slow cinematic dolly per set + punch-ins, four distinct transitions
const camP = new THREE.Vector3(), camL = new THREE.Vector3();
function setCam(si, t, out, look) {
  const SX = SETX[si], wide = [0.9, 0.4, 0.8, 1.4, 0.3][si];
  const ph = t * 0.42 + si;
  out.set(SX + 0.25 + Math.sin(ph) * 0.55, 3.1 + Math.sin(ph * 0.7) * 0.1, 10.6 + wide - Math.sin(t * 0.3) * 0.6);
  look.set(SX - 0.1 + Math.sin(ph) * 0.15, 3.25, 0.2);
  if (si === 4) { const a = ayK(t); out.z += 3.6 * a; out.y += 0.3 * a; look.y += 2.6 * a;      // pull back for the ayat card
    }
}
const tmpP = new THREE.Vector3(), tmpL = new THREE.Vector3();
function camAt(t) {
  const si = setAt(t); setCam(si, t, camP, camL);
  let roll = 0;
  const u1 = clamp((t - TR1[0]) / (TR1[1] - TR1[0]));
  if (u1 > 0 && u1 < 1) { setCam(0, t, tmpP, tmpL); const a = tmpP.clone(), al = tmpL.clone(); setCam(1, t, tmpP, tmpL);
    const k = sstep(u1); camP.lerpVectors(a, tmpP, k); camL.lerpVectors(al, tmpL, k); roll = Math.sin(Math.PI * u1) * 0.05; }
  const u2 = clamp((t - TR2[0]) / (TR2[1] - TR2[0]));
  if (u2 > 0 && u2 < 1) { const k = sstep(u2 < 0.4 ? u2 / 0.4 : (1 - u2) / 0.6); camP.y += 2.6 * k; camL.y = lerp(camL.y, 22, k); camL.z = lerp(camL.z, -6.5, k); }
  const u3 = clamp((t - TR3[0]) / (TR3[1] - TR3[0]));
  if (u3 > 0 && u3 < 1) { const k = Math.sin(Math.PI * u3); camP.z -= 1.2 * sstep(k); }
  const u4 = clamp((t - TR4[0]) / (TR4[1] - TR4[0]));
  if (u4 > 0 && u4 < 1) { roll += (u4 < 0.5 ? sstep(u4 * 2) : sstep((1 - u4) * 2)) * 0.06 * (u4 < 0.5 ? 1 : -1); }
  cam.position.copy(camP); cam.lookAt(camL); cam.rotateZ(roll);
  const pk = Math.max(...KW.map(k => Math.sin(Math.PI * clamp((t - k + 0.15) / 0.9))));
  cam.fov = 40 - 2.0 * pk * (1 - ayK(t)); cam.updateProjectionMatrix();
  sun.position.set(camP.x + 5, 10, 8); sun.target.position.set(camP.x, 0, 0); rim.position.set(camP.x - 6, 6, -6); rim.target.position.set(camP.x, 1, 0);
  S.fog.color.set(['#e9eef6', '#f6eee4', '#eef3ea', '#eaf4ee', '#f3eee6'][si]); S.background.set(['#dfe8f5', '#f5e6d3', '#e4eedf', '#dff0e6', '#f1e8da'][si]);
}
