
// ================================================================ timing anchors
const T_SEDEKAH = wt(0, 1), T_DOMPET = wt(0, 3), T_TIPIS = wt(0, 5), T_TENANG = wt(1, 0), T_GRATIS = wt(1, 4);
const T_NABI = wt(2, 0), T_SENYUM = wt(2, 2), T_SAUDARA = wt(2, 5), T_PILL = SN[2].pill_t;
const T_TIGA = wt(3, 5), T_SIAPA = wt(3, 7);
// three different transitions, each inside the pause between sentences
const TR1 = [SN[0].end + 0.3, SN[0].end + 1.0];          // whip-pan slide to the street (0.7 s)
const TR2 = [SN[1].end + 0.05, SN[1].end + 1.55];          // paper iris close/open to the masjid (0.9 s)
const TR3 = [SN[2].end - 0.1, SN[2].end + 1.85];        // crane up to the sky and down into the park (1.1 s)
const TR2M = (TR2[0] + TR2[1]) / 2, TR3M = TR3[0] + 0.4 * (TR3[1] - TR3[0]);
const setAt = t => t < (TR1[0] + TR1[1]) / 2 ? 0 : t < TR2M ? 1 : t < TR3M ? 2 : 3;

// ================================================================ characters
const H2 = makeChar('hasan'); H2.root.visible = false;
const HAS_IN = SN[2].start - 0.4;
function hasanAt(t) {
  const on = t > TR2M - 0.01 && t < TR3M; H2.root.visible = on; if (!on) return;
  const walk = clamp((t - HAS_IN) / 1.1), x = lerp(-3.4, -0.95, ease(walk));
  H2.root.position.set(SETX[2] + x, STAGE_Y, 0.55);
  H2.root.rotation.y = lerp(1.1, 0.42, ease((t - HAS_IN - 0.9) / 0.6));
  const st = t < T_SENYUM - 0.5 ? [POSE.diam, POSE.salam, ease((t - HAS_IN - 1.0) / 0.5)] : t < T_PILL ? [POSE.salam, POSE.senang, ease((t - T_SENYUM + 0.5) / 0.5)] : [POSE.senang, POSE.bercerita, ease((t - T_PILL) / 0.6)];
  const expr = t < T_SENYUM - 0.1 ? 'netral' : 'senang';
  poseChar(H2, st[0], st[1], st[2], t, expr);
  const wa = walk > 0 && walk < 1 ? Math.sin(Math.PI * walk) : 0; walkChar(H2, (t - HAS_IN) * 9, Math.min(1, wa * 1.6));
}
const CHX = [0.72, 0.72, 0.85, 0.72];
const PT = [
  [0, 'think', 0.01], [T_TIPIS - 0.3, 'shrug', 0.5], [TR1[0] - 0.1, 'idle', 0.4], [T_TENANG - 0.25, 'joy', 0.5], [T_GRATIS - 0.35, 'fieldpoint', 0.5],
  [TR2[0], 'idle', 0.5], [T_SENYUM - 0.35, 'joy', 0.5], [T_SAUDARA + 0.2, 'fieldpoint', 0.55], [T_PILL - 0.2, 'pray', 0.6],
  [TR3[0], 'idle', 0.5], [T_TIGA - 0.35, 'joy', 0.5], [T_SIAPA - 0.3, 'point', 0.5], [B[4] - 0.2, 'joy', 0.5],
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
  const u1 = clamp((t - TR1[0]) / (TR1[1] - TR1[0])); if (u1 > 0 && u1 < 1) x = lerp(SETX[0] + CHX[0], SETX[1] + CHX[1], THREE.MathUtils.smootherstep(u1, 0, 1));
  man.position.set(x, STAGE_Y, 0.65);
  let yaw = -0.3; for (const p of PT) { if (t < p[0]) break; const tg = ['point', 'fieldpoint', 'shock'].includes(p[1]) ? -0.6 : -0.22; yaw = lerp(yaw, tg, ease((t - p[0]) / 0.6)); }
  if (si === 2 && t > HAS_IN + 0.8) yaw = lerp(yaw, -0.45, ease((t - HAS_IN - 0.8) / 0.6));        // turns toward Pak Hasan
  man.rotation.y = lerp(yaw, -0.08, ease((t - B[4]) / 0.6));
  const [a, b, k] = poseAt(t); applyPose(a, b, k, t);
  const hop = t0 => Math.max(0, Math.sin(Math.PI * clamp((t - t0) / 0.45))) * 0.13;
  hips.position.y = 1.35 + Math.sin(t * 2.2) * 0.012 + hop(T_GRATIS) + hop(T_TIGA) + hop(B[4] + 0.1);
  torso.scale.y = 1 + Math.sin(t * 2.2) * 0.008;
  const wa = u1 > 0 && u1 < 1 ? Math.sin(Math.PI * u1) : 0;
  legs[0].rotation.x = Math.sin(t * 16) * 0.55 * wa; legs[1].rotation.x = -Math.sin(t * 16) * 0.55 * wa;
  const bl = [2.4, 5.5, 9.6, 12.9, 16.4, 18.6, 21.0, 23.9, 26.5].some(z => Math.abs(t - z) < 0.07); eyes.forEach(e => e.scale.y = bl ? 0.15 : 1);
  hasanAt(t);
}

// ================================================================ props
function propsAt(t) {
  // A: wallet opens on "dompet", a paper moth flutters out (empty wallet), curtains breathe
  wLid.rotation.x = -1.9 * ease((t - T_DOMPET + 0.1) / 0.5);
  const mk = clamp((t - T_DOMPET - 0.25) / 1.6); MOTH.visible = mk > 0 && t < TR1[1];
  MOTH.position.set(-0.85 + mk * 0.9 + Math.sin(t * 5) * 0.12, 1.45 + mk * 1.7, 0.4); MOTH.scale.setScalar(0.9 * (1 - clamp((t - TR1[0] + 0.3) / 0.3)) + 0.001);
  const fl = Math.sin(t * 28) * 0.9; wingL.rotation.y = fl; wingR.rotation.y = -fl;
  curtL.rotation.z = Math.sin(t * 1.1) * 0.03; curtR.rotation.z = -Math.sin(t * 1.1 + 1) * 0.03;
  // B: GRATIS tag drops in on a string and swings to rest
  const tg = clamp((t - T_GRATIS + 0.35) / 0.55);
  TAG.visible = tg > 0; TAG.position.set(-0.95, lerp(6.8, 3.55, ease(tg)), 0.55);
  const sw = t > T_GRATIS ? Math.exp(-(t - T_GRATIS) * 1.4) * 0.5 * Math.sin((t - T_GRATIS) * 6) : 0; TAG.rotation.z = sw + Math.sin(t * 1.3) * 0.03;
  cloudsB.forEach((c, i) => c.position.x = (i ? 2.5 : -3) + Math.sin(t * 0.2 + i) * 0.6);
  // C: smiling sun rises over the masjid on "senyummu", hearts float between the two men
  const sk = ease((t - T_SENYUM + 0.3) / 1.0); SMILESUN.position.y = lerp(2.6, 4.75, sk); SMILESUN.rotation.z = Math.sin(t * 0.8) * 0.08;
  smileFace.material.opacity = clamp(sk * 1.5);
  HEARTS.forEach(h => { const on = clamp((t - T_SENYUM) / 0.5) * (1 - clamp((t - (TR3[0] - 0.2)) / 0.4)); const p = ((t - T_SENYUM) * 0.22 * h.sp + h.ph) % 1;
    h.m.visible = on > 0.01 && t > T_SENYUM; h.m.position.set(-0.1 + h.x * 0.6 + Math.sin(t * 2 + h.ph * 6) * 0.15, 2.2 + p * 2.6, 0.25);
    h.m.scale.setScalar(Math.max(0.001, on * Math.sin(Math.PI * p) * 1.1)); h.m.rotation.y = Math.sin(t * 2 + h.ph * 5) * 0.6; });
  // D: three smile badges pop one by one on "tiga"
  BADGES.forEach((g, i) => { const k = back((t - T_TIGA + 0.05 - i * 0.22) / 0.45); g.visible = k > 0.002; g.scale.setScalar(Math.max(0.001, k));
    g.position.set(-1.0 + (i - 1) * 0.15, 2.0 + i * 0.95 + Math.sin(t * 2 + i) * 0.05, 0.6); g.rotation.y = Math.sin(t * 1.4 + i) * 0.35; });
  cloudsD.forEach((c, i) => c.position.x = (i ? 3.0 : -2.5) + Math.sin(t * 0.2 + i) * 0.6);
  BIRDS.forEach(b => { const p = ((t * 0.09 + b.ph) % 1); b.g.position.set(SETX[b.set] - 4 + p * 8, 6.2 + Math.sin(p * 9 + b.ph) * 0.3, -5.5); const f = Math.sin(t * 12 + b.ph) * 0.6; b.w1.rotation.x = f; b.w2.rotation.x = f; });
}

// ================================================================ camera: per-set drift + punch-ins, three distinct transitions
const camP = new THREE.Vector3(), camL = new THREE.Vector3();
function setCam(si, t, out, look) {
  const SX = SETX[si], wide = si === 2 ? 0.7 : 0;
  const ph = t * 0.35 + si;
  out.set(SX + 0.25 + Math.sin(ph) * 0.35 - (si === 2 ? 0.1 : 0), 3.1 + Math.sin(ph * 0.7) * 0.06, 10.6 + wide - Math.sin(t * 0.25) * 0.35);
  look.set(SX - 0.1 + Math.sin(ph) * 0.15 - (si === 2 ? 0.15 : 0), 3.25, 0.2);
}
const tmpP = new THREE.Vector3(), tmpL = new THREE.Vector3();
function camAt(t) {
  const si = setAt(t); setCam(si, t, camP, camL);
  let roll = 0;
  const u1 = clamp((t - TR1[0]) / (TR1[1] - TR1[0]));
  if (u1 > 0 && u1 < 1) { setCam(0, t, tmpP, tmpL); const a = tmpP.clone(), al = tmpL.clone(); setCam(1, t, tmpP, tmpL);
    const k = THREE.MathUtils.smootherstep(u1, 0, 1); camP.lerpVectors(a, tmpP, k); camL.lerpVectors(al, tmpL, k); roll = Math.sin(Math.PI * u1) * 0.05; }
  const u3 = clamp((t - TR3[0]) / (TR3[1] - TR3[0]));
  if (u3 > 0 && u3 < 1) { const k = THREE.MathUtils.smootherstep(u3 < 0.4 ? u3 / 0.4 : (1 - u3) / 0.6, 0, 1);
    camP.y += 2.8 * k; camL.y = lerp(camL.y, 26, k); camL.z = lerp(camL.z, -6.5, k); }
  cam.position.copy(camP); cam.lookAt(camL); cam.rotateZ(roll);
  const pk = Math.max(...KW.map(k => Math.sin(Math.PI * clamp((t - k + 0.15) / 0.9))));
  cam.fov = 40 - 2.2 * pk; cam.updateProjectionMatrix();
}
