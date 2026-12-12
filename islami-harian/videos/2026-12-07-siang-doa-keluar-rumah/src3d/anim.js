
// ================================================================ timing anchors (VO word times)
const T_JAGA = wt(0, 6), T_LANGKAH = wt(1, 6), T_BISM = wt(2, 0), T_PETUNJUK = wt(3, 6), T_CUKUP = wt(3, 7), T_LINDUNG = wt(3, 9), T_PILL = SN[3].pill_t, T_AMIN = wt(4, 6);
// four different transitions, each in the VO pause between sentences
const TR1 = [SN[0].end + 0.1, SN[0].end + 1.15];     // whip-pan slide: hallway -> terrace (the ustadz walks out)
const TR2 = [SN[1].end + 0.05, SN[1].end + 1.5];     // flat iris close/open -> street
const TR3 = [SN[2].end + 0.0, SN[2].end + 1.85];     // crane up into the sky with a soft dip, down into the town square
const TR4 = [SN[3].end + 0.05, SN[3].end + 1.5];     // letterbox bars close/open -> park
const TR1M = (TR1[0] + TR1[1]) / 2, TR2M = (TR2[0] + TR2[1]) / 2, TR3M = TR3[0] + 0.4 * (TR3[1] - TR3[0]), TR4M = (TR4[0] + TR4[1]) / 2;
const setAt = t => t < TR1M ? 0 : t < TR2M ? 1 : t < TR3M ? 2 : t < TR4M ? 3 : 4;
const AY0 = SN[2].start + 0.15, AY1 = SN[2].end + 0.05;               // Arabic doa card
const ayK = t => eo((t - AY0) / 0.55) * (1 - eo((t - AY1) / 0.45));

// ================================================================ Ustadz Rahman
const CHX = [0.95, 0.95, 0.95, 0.95, 0.85];
const PT = [
  [0, 'think', 0.01], [T_JAGA - 0.35, 'point', 0.45], [TR1[0] - 0.05, 'idle', 0.45],
  [SN[1].start, 'fieldpoint', 0.5], [T_LANGKAH - 0.3, 'idle', 0.5],
  [SN[2].start - 0.2, 'pray', 0.6], [SN[2].end - 0.2, 'idle', 0.5],
  [SN[3].start, 'point', 0.5], [T_PETUNJUK - 0.3, 'fieldpoint', 0.5], [T_LINDUNG - 0.2, 'joy', 0.5], [T_PILL + 0.2, 'idle', 0.6],
  [SN[4].start, 'point', 0.5], [T_AMIN - 0.25, 'thumbs', 0.5], [BE - 0.2, 'joy', 0.5],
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
  let x = SETX[si] + CHX[si], z = 0.65, walk = 0;
  const u1 = clamp((t - TR1[0]) / (TR1[1] - TR1[0])); if (u1 > 0 && u1 < 1) { x = lerp(SETX[0] + CHX[0], SETX[1] + CHX[1], sstep(u1)); walk = Math.sin(Math.PI * u1); }
  // B: small step forward on "melangkah"
  if (si === 1) { const s = clamp((t - T_LANGKAH + 0.3) / 0.9); z = 0.35 + 0.35 * sstep(s); walk = Math.max(walk, Math.sin(Math.PI * s) * 0.8); }
  man.position.set(x, STAGE_Y, z);
  let yaw = -0.3; for (const p of PT) { if (t < p[0]) break; const tg = ['point', 'fieldpoint', 'shock'].includes(p[1]) ? -0.55 : -0.22; yaw = lerp(yaw, tg, ease((t - p[0]) / 0.6)); }
  man.rotation.y = lerp(yaw, -0.08, ease((t - BE) / 0.6));
  const [a, b, k] = poseAt(t); applyPose(a, b, k, t);
  const hop = t0 => Math.max(0, Math.sin(Math.PI * clamp((t - t0) / 0.45))) * 0.11;
  hips.position.y = 1.35 + Math.sin(t * 2.1) * 0.012 + hop(T_AMIN) + hop(BE + 0.1);
  torso.scale.y = 1 + Math.sin(t * 2.1) * 0.008;
  legs[0].rotation.x = Math.sin(t * 14) * 0.5 * walk; legs[1].rotation.x = -Math.sin(t * 14) * 0.5 * walk;
  const bl = [2.2, 7.0, 12.4, 18.6, 23.9, 28.0, 32.5].some(zz => Math.abs(t - zz) < 0.07); eyes.forEach(e => e.scale.y = bl ? 0.15 : 1);
}

// ================================================================ props keyed to the VO
function propsAt(t) {
  // A: door light breathes, clock ticks, a soft shield glows around the ustadz on "dijaga"
  const sk = clamp((t - T_JAGA + 0.2) / 0.5) * (1 - clamp((t - TR1[0] + 0.2) / 0.4));
  SHIELD.material.opacity = 0.32 * sstep(sk) + 0.05 * Math.sin(t * 6) * sk; SHIELD.scale.setScalar(0.6 + 0.4 * back(clamp((t - T_JAGA + 0.2) / 0.5)) + 0.001);
  LEAF.rotation.y = -0.35 - Math.sin(t * 0.8) * 0.08; HAND1.rotation.z = -t * 0.05; HAND2.rotation.z = -t * 0.6;
  // B: four footsteps appear one by one on "melangkah", leading out of the door
  STEPS.forEach((g, i) => { const k = back((t - T_LANGKAH + 0.25 - i * 0.16) / 0.35); g.visible = k > 0.002; g.scale.setScalar(Math.max(0.001, k)); });
  // C: a scooter passes behind on the street, clouds drift
  const sc = ((t - SN[2].start + 1.2) / 6.5); SCOOT.position.set(lerp(-6.5, 6.5, clamp(sc)), 0, -2.9); SCOOT.visible = sc > 0 && sc < 1;
  CLOUDS.forEach((g, i) => g.position.x = (i ? 2.5 : -3) + Math.sin(t * 0.2 + i) * 0.5);
  // D: compass, basket, shield icons pop on petunjuk / dicukupi / dilindungi
  [T_PETUNJUK, T_CUKUP, T_LINDUNG].forEach((t0, i) => { const g = ICONS[i]; const k = back((t - t0 + 0.2) / 0.45); g.visible = k > 0.002; g.scale.setScalar(Math.max(0.001, k) * 1.05);
    g.position.set(-1.35 + (i % 2) * 0.55, 1.75 + i * 0.85 + Math.sin(t * 2 + i) * 0.05, -0.5); g.rotation.y = Math.sin(t * 1.5 + i) * 0.3; });
  NEEDLE.rotation.z = Math.sin(t * 2.2) * 0.5 * Math.exp(-Math.max(0, t - T_PETUNJUK) * 0.8);
  // E: AMIN word blocks rise like comments on "amin"; the sun climbs
  AMIN.forEach((g, i) => { const k = back((t - T_AMIN + 0.2 - i * 0.2) / 0.45); g.visible = k > 0.002; g.scale.setScalar(Math.max(0.001, k));
    g.position.set(-1.05 + (i % 2) * 0.35, 2.3 + i * 0.75 + Math.sin(t * 2 + i) * 0.05, -0.6); g.rotation.y = Math.sin(t * 1.4 + i) * 0.25; });
  SUNE.position.y = 4.4 + clamp((t - SN[4].start + 1) / 5) * 0.5;
  DUST.forEach(d => { const yy = ((d.y + t * 0.035 + d.ph) % 1); d.m.position.set(SETX[d.set] - 4 + d.x * 8 + Math.sin(t * 0.5 + d.ph * 6) * 0.3, 0.4 + yy * 5, -2.2 + d.z * 3.6); });
}

// ================================================================ camera: drift + punch-ins, four distinct transitions
const camP = new THREE.Vector3(), camL = new THREE.Vector3();
function setCam(si, t, out, look) {
  const SX = SETX[si], wide = [0.6, 0.7, 0.4, 0.6, 0.4][si];
  const ph = t * 0.42 + si;
  out.set(SX + 0.25 + Math.sin(ph) * 0.5, 3.1 + Math.sin(ph * 0.7) * 0.1, 10.6 + wide - Math.sin(t * 0.3) * 0.6);
  look.set(SX - 0.1 + Math.sin(ph) * 0.15, 3.25, 0.2);
  if (si === 2) { const a = ayK(t); out.z += 3.4 * a; out.y += 0.3 * a; look.y += 2.5 * a; }
}
const tmpP = new THREE.Vector3(), tmpL = new THREE.Vector3();
function camAt(t) {
  const si = setAt(t); setCam(si, t, camP, camL);
  let roll = 0;
  const u1 = clamp((t - TR1[0]) / (TR1[1] - TR1[0]));
  if (u1 > 0 && u1 < 1) { setCam(0, t, tmpP, tmpL); const a = tmpP.clone(), al = tmpL.clone(); setCam(1, t, tmpP, tmpL);
    const k = sstep(u1); camP.lerpVectors(a, tmpP, k); camL.lerpVectors(al, tmpL, k); roll = Math.sin(Math.PI * u1) * 0.05; }
  const u3 = clamp((t - TR3[0]) / (TR3[1] - TR3[0]));
  if (u3 > 0 && u3 < 1) { const k = sstep(u3 < 0.4 ? u3 / 0.4 : (1 - u3) / 0.6); camP.y += 2.6 * k; camL.y = lerp(camL.y, 22, k); camL.z = lerp(camL.z, -6.5, k); }
  const u4 = clamp((t - TR4[0]) / (TR4[1] - TR4[0]));
  if (u4 > 0 && u4 < 1) { camP.z -= 1.2 * sstep(Math.sin(Math.PI * u4)); }
  cam.position.copy(camP); cam.lookAt(camL); cam.rotateZ(roll);
  const pk = Math.max(...KW.map(k => Math.sin(Math.PI * clamp((t - k + 0.15) / 0.9))));
  cam.fov = 40 - 2.0 * pk * (1 - ayK(t)); cam.updateProjectionMatrix();
  sun.position.set(camP.x + 5, 10, 8); sun.target.position.set(camP.x, 0, 0); rim.position.set(camP.x - 6, 6, -6); rim.target.position.set(camP.x, 1, 0);
  S.fog.color.set(['#f4e1c9', '#d8eef8', '#dff1f8', '#e6eef8', '#ffecd0'][si]); S.background.set(['#f4e1c9', '#a8d8ef', '#bfe6f5', '#d4e7f7', '#ffe2b8'][si]);
  hemi.intensity = 1.6;
}
