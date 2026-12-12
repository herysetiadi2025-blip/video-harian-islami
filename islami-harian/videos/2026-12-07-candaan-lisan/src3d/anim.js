
// ================================================================ timing anchors (VO word times)
const T_CANDA = wt(0, 4), T_MAAF = wt(0, 8), T_TAWA = wt(1, 1), T_LUKA = wt(1, 6), T_NABI = wt(2, 0), T_BAIK = wt(2, 11), T_DIAM = wt(2, 13), T_PILL = SN[2].pill_t;
const T_TANYA = wt(3, 3), T_SENYUM = wt(3, 8), T_SAKIT = wt(3, 12), T_PERNAH = wt(4, 0), T_KOMEN = wt(4, 7);
// four different transitions, each in the VO pause between sentences
const TR1 = [SN[0].end + 0.25, SN[0].end + 1.3];     // whip-pan slide: studio -> alley
const TR2 = [SN[1].end + 0.0, SN[1].end + 1.4];      // kinetic type-zoom: a giant word flies at the camera, fills the screen, flies out
const TR3 = [SN[2].end - 0.1, SN[2].end + 1.85];     // crane up into the sky with a soft dip, down into the room
const TR4 = [SN[3].end + 0.05, SN[3].end + 1.55];    // iris close/open into the park
const TR1M = (TR1[0] + TR1[1]) / 2, TR2M = (TR2[0] + TR2[1]) / 2, TR3M = TR3[0] + 0.4 * (TR3[1] - TR3[0]), TR4M = (TR4[0] + TR4[1]) / 2;
const setAt = t => t < TR1M ? 0 : t < TR2M ? 1 : t < TR3M ? 2 : t < TR4M ? 3 : 4;

// ================================================================ Ustadz Rahman
const CHX = [0.95, 0.9, 0.95, 0.95, 0.75];
const PT = [
  [0, 'idle', 0.01], [T_CANDA - 0.35, 'joy', 0.45], [T_MAAF - 0.3, 'shrug', 0.45], [TR1[0] - 0.05, 'idle', 0.45],
  [SN[1].start, 'think', 0.5], [T_LUKA - 0.3, 'fieldpoint', 0.5], [TR2[0] + 0.1, 'idle', 0.5],
  [T_NABI - 0.1, 'pray', 0.6], [T_BAIK - 0.3, 'fieldpoint', 0.5], [T_PILL - 0.1, 'idle', 0.6],
  [SN[3].start, 'think', 0.5], [T_SENYUM - 0.3, 'fieldpoint', 0.5], [T_SAKIT - 0.25, 'shrug', 0.45], [SN[3].end + 0.1, 'idle', 0.5],
  [T_PERNAH - 0.1, 'point', 0.5], [T_KOMEN - 0.25, 'thumbs', 0.5], [BE - 0.2, 'joy', 0.5],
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
  man.rotation.y = lerp(yaw, -0.08, ease((t - BE) / 0.6));
  const [a, b, k] = poseAt(t); applyPose(a, b, k, t);
  const hop = t0 => Math.max(0, Math.sin(Math.PI * clamp((t - t0) / 0.45))) * 0.11;
  hips.position.y = 1.35 + Math.sin(t * 2.1) * 0.012 + hop(T_CANDA) + hop(T_KOMEN) + hop(BE + 0.1);
  torso.scale.y = 1 + Math.sin(t * 2.1) * 0.008;
  const wa = u1 > 0 && u1 < 1 ? Math.sin(Math.PI * u1) : 0;
  legs[0].rotation.x = Math.sin(t * 15) * 0.5 * wa; legs[1].rotation.x = -Math.sin(t * 15) * 0.5 * wa;
  const bl = [2.0, 8.4, 14.3, 19.8, 25.5, 28.9, 33.0, 36.5].some(z => Math.abs(t - z) < 0.07); eyes.forEach(e => e.scale.y = bl ? 0.15 : 1);
}

// ================================================================ props keyed to the VO (letters fly in, one by one)
function flyIn(Wd, t0, from = [0, 2.2, 1.2], dur = 0.5, gap = 0.07) {
  Wd.userData.L.forEach((p, i) => { const k = clamp((t0 + i * gap - (globalThis.__t)) / -dur); const e = back(k);
    p.position.y = from[1] * (1 - e); p.position.z = from[2] * (1 - e); p.rotation.x = (1 - e) * -1.6; p.scale.setScalar(Math.max(0.001, clamp(k * 3)));
    p.visible = k > 0.001; });
}
function propsAt(t) {
  globalThis.__t = t;
  // A: HAHA bounces and wobbles, then tumbles over when MAAF drops in
  const ha = clamp((t - (T_CANDA - 0.3)) / 0.5), fall = sstep(clamp((t - T_MAAF + 0.35) / 0.5));
  HAHA.userData.L.forEach((p, i) => { const e = back(clamp((t - T_CANDA + 0.35 - i * 0.07) / 0.45)); p.visible = e > 0.002; p.scale.setScalar(Math.max(0.001, e));
    p.position.y = Math.abs(Math.sin(t * 6 + i)) * 0.18 * (1 - fall) - fall * (2.0 + i * 0.1); p.rotation.z = Math.sin(t * 5 + i) * 0.12 * (1 - fall) + fall * (i % 2 ? 1.2 : -1.1); p.position.z = fall * 0.3; });
  MAAF.userData.L.forEach((p, i) => { const e = clamp((t - T_MAAF + 0.3 - i * 0.06) / 0.32); const b = e < 1 ? e * e : 1; const bounce = e >= 1 ? Math.abs(Math.sin((t - T_MAAF - 0.02 + i * 0.06) * 9)) * Math.exp(-(t - T_MAAF - 0.02 + i * 0.06) * 6) * 0.22 : 0;
    p.visible = e > 0.001; p.position.y = (1 - b) * 4.0 + bounce; p.rotation.z = (1 - b) * 0.5; });
  onairM.emissiveIntensity = 0.8 + 0.5 * (Math.sin(t * 3) > -0.2 ? 1 : 0.3); tally.visible = Math.sin(t * 4) > -0.3;
  SPOTS.forEach((g, i) => g.rotation.z = (i ? 0.28 : -0.28) + Math.sin(t * 0.6 + i * 2) * 0.08);
  // B: small HA blocks float up and fade; the heart beats, then cracks in two on "terluka"
  HAHA2.forEach((Wd, i) => { const u = clamp((t - T_TAWA + 0.2 - i * 0.18) / 2.2); Wd.visible = u > 0 && u < 1; Wd.position.y = 4.4 + u * 2.2; Wd.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * u))); Wd.rotation.z = Math.sin(t * 3 + i) * 0.2; });
  const cr = sstep(clamp((t - T_LUKA + 0.1) / 0.6)); const beat = 1 + Math.max(0, Math.sin(t * 7)) * 0.05 * (1 - cr);
  HEART.scale.setScalar(0.75 * beat); HL.position.x = -0.28 * cr; HR.position.x = 0.28 * cr; HL.rotation.z = 0.22 * cr; HR.rotation.z = -0.22 * cr; HL.position.y = HR.position.y = -0.15 * cr;
  lampB.intensity = 2.6 + Math.sin(t * 11) * 0.15;
  // C: BAIK rises glowing on "baik", DIAM slides in quietly on "diam"; lanterns sway
  flyIn(BAIK, T_BAIK - 0.35, [0, -2.0, 0.6], 0.55, 0.08); flyIn(DIAM, T_DIAM - 0.3, [0, 0, -0.6], 0.6, 0.1);
  BAIK.position.y = 3.4 + Math.sin(t * 1.6) * 0.06; glowC.intensity = 2.2 * clamp((t - T_BAIK + 0.2) / 0.5);
  LANT.forEach((g, i) => g.rotation.z = Math.sin(t * 1.3 + i) * 0.06);
  // D: SENYUM lands on the left pan, SAKIT on the right; the beam tips toward SAKIT (a hurtful joke weighs more)
  flyIn(SENYUM, T_SENYUM - 0.3, [0, 1.6, 0], 0.45, 0.05); flyIn(SAKIT, T_SAKIT - 0.3, [0, 1.6, 0], 0.45, 0.05);
  const tilt = 0.16 * sstep(clamp((t - T_SENYUM) / 0.6)) - 0.34 * sstep(clamp((t - T_SAKIT) / 0.7)) + Math.sin(t * 1.5) * 0.015;
  BEAM.rotation.z = tilt; PANS.forEach(g => g.rotation.z = -tilt);
  // E: comment bubbles pop up one by one on "komentar"
  BUB.forEach((g, i) => { const k = back((t - T_KOMEN + 0.2 - i * 0.18) / 0.45); g.visible = k > 0.002; g.scale.setScalar(Math.max(0.001, k) * 0.85);
    g.position.set(-1.3 + (i % 2) * 0.8, 2.9 + i * 0.7 + Math.sin(t * 2 + i) * 0.06, -1.6); g.rotation.y = Math.sin(t * 1.4 + i) * 0.25; });
  DUST.forEach(d => { const yy = ((d.y + t * 0.035 + d.ph) % 1); d.m.position.set(SETX[d.set] - 4 + d.x * 8 + Math.sin(t * 0.5 + d.ph * 6) * 0.3, 0.4 + yy * 5, -2.2 + d.z * 3.6); });
}

// ================================================================ camera: drift + punch-ins, four distinct transitions
const camP = new THREE.Vector3(), camL = new THREE.Vector3();
function setCam(si, t, out, look) {
  const SX = SETX[si], wide = [0.6, 0.4, 0.5, 0.6, 0.4][si];
  const ph = t * 0.42 + si;
  out.set(SX + 0.25 + Math.sin(ph) * 0.55, 3.1 + Math.sin(ph * 0.7) * 0.1, 10.6 + wide - Math.sin(t * 0.3) * 0.6);
  look.set(SX - 0.1 + Math.sin(ph) * 0.15, 3.25, 0.2);
}
const tmpP = new THREE.Vector3(), tmpL = new THREE.Vector3();
function camAt(t) {
  const si = setAt(t); setCam(si, t, camP, camL);
  let roll = 0;
  const u1 = clamp((t - TR1[0]) / (TR1[1] - TR1[0]));
  if (u1 > 0 && u1 < 1) { setCam(0, t, tmpP, tmpL); const a = tmpP.clone(), al = tmpL.clone(); setCam(1, t, tmpP, tmpL);
    const k = sstep(u1); camP.lerpVectors(a, tmpP, k); camL.lerpVectors(al, tmpL, k); roll = Math.sin(Math.PI * u1) * 0.05; }
  const u2 = clamp((t - TR2[0]) / (TR2[1] - TR2[0]));
  if (u2 > 0 && u2 < 1) { const k = Math.sin(Math.PI * u2); camP.z -= 1.4 * sstep(k); }
  const u3 = clamp((t - TR3[0]) / (TR3[1] - TR3[0]));
  if (u3 > 0 && u3 < 1) { const k = sstep(u3 < 0.4 ? u3 / 0.4 : (1 - u3) / 0.6); camP.y += 2.6 * k; camL.y = lerp(camL.y, 22, k); camL.z = lerp(camL.z, -6.5, k); }
  cam.position.copy(camP); cam.lookAt(camL); cam.rotateZ(roll);
  const pk = Math.max(...KW.map(k => Math.sin(Math.PI * clamp((t - k + 0.15) / 0.9))));
  cam.fov = 40 - 2.0 * pk; cam.updateProjectionMatrix();
  sun.position.set(camP.x + 5, 10, 8); sun.target.position.set(camP.x, 0, 0); rim.position.set(camP.x - 6, 6, -6); rim.target.position.set(camP.x, 1, 0);
  S.fog.color.set(['#2b2440', '#7a5f7a', '#f3e2c8', '#e8d3b4', '#d8eefa'][si]); S.background.set(['#2b2440', '#4a3f6b', '#7fb2e0', '#f2e2c6', '#8cc8f0'][si]);
  hemi.intensity = [1.2, 1.3, 1.55, 1.55, 1.6][si];
}
