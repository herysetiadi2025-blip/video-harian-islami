
// ================================================================ timing anchors (all from the VO word times)
const T_DUA = wt(0, 7), T_BUBAR = wt(1, 5), T_CORDOBA = wt(1, 3), T_MULUK = wt(2, 2), T_SERANG = wt(3, 5), T_SAUDARA = wt(3, 6);
const T_JANGAN = wt(4, 4), T_KEKUATAN = wt(4, 8), T_PILL = SN[4].pill_t, T_TOLONG = wt(5, 4), T_SIMAK = wt(5, 6);
// four different transitions, each inside the pause between sentences
const TR1 = [SN[0].end + 0.05, SN[0].end + 1.1];     // whip-pan slide: study -> throne hall
const TR2 = [SN[1].end - 0.1, SN[1].end + 1.85];     // crane up into the dark + dip, down into the valley of kingdoms
const TR3 = [SN[2].end + 0.05, SN[2].end + 1.5];     // cinema letterbox closes and opens on the two castles
const TR4 = [SN[3].end + 0.05, SN[3].end + 1.6];     // iris closes on the battle, opens in the moonlit courtyard
const TR1M = (TR1[0] + TR1[1]) / 2, TR2M = TR2[0] + 0.4 * (TR2[1] - TR2[0]), TR3M = (TR3[0] + TR3[1]) / 2, TR4M = (TR4[0] + TR4[1]) / 2;
const setAt = t => t < TR1M ? 0 : t < TR2M ? 1 : t < TR3M ? 2 : t < TR4M ? 3 : 4;
const AY0 = SN[4].start + 0.35, AY1 = SN[4].end + 0.5;               // Arabic ayat card on screen
const ayK = t => eo((t - AY0) / 0.6) * (1 - eo((t - AY1) / 0.6));

// ================================================================ Pak Hasan
const CHX = [0.95, 0.85, 0.8, 0.25, 0.6];
const PT = [
  [0, 'think', 0.01], [T_DUA - 0.35, 'shock', 0.45], [TR1[0] - 0.1, 'idle', 0.45],
  [SN[1].start - 0.1, 'point', 0.5], [T_BUBAR - 0.3, 'shrug', 0.5], [TR2[0] + 0.2, 'idle', 0.5],
  [T_MULUK - 0.35, 'fieldpoint', 0.55], [SN[2].end - 0.6, 'think', 0.5],
  [SN[3].start - 0.2, 'idle', 0.4], [T_SERANG - 0.3, 'shock', 0.4], [T_SAUDARA + 0.3, 'shrug', 0.6],
  [SN[4].start - 0.1, 'pray', 0.6], [T_KEKUATAN - 0.3, 'point', 0.5], [SN[4].end - 0.2, 'idle', 0.5],
  [T_TOLONG - 0.4, 'fieldpoint', 0.55], [T_SIMAK - 0.2, 'joy', 0.5], [BE - 0.2, 'idle', 0.6],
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
  if (si === 0 && t > T_DUA - 0.5) yaw = lerp(yaw, -0.75, ease((t - T_DUA + 0.5) / 0.6));       // looks at the map
  if (si === 4 && t > T_TOLONG - 0.6) yaw = lerp(yaw, -0.85, ease((t - T_TOLONG + 0.6) / 0.8));  // turns to the far castle
  man.rotation.y = lerp(yaw, -0.08, ease((t - BE) / 0.6));
  const [a, b, k] = poseAt(t); applyPose(a, b, k, t);
  const hop = t0 => Math.max(0, Math.sin(Math.PI * clamp((t - t0) / 0.45))) * 0.1;
  hips.position.y = 1.35 + Math.sin(t * 2.0) * 0.012 + hop(T_SERANG) + hop(BE + 0.1);
  torso.scale.y = 1 + Math.sin(t * 2.0) * 0.008;
  const wa = u1 > 0 && u1 < 1 ? Math.sin(Math.PI * u1) : 0;
  legs[0].rotation.x = Math.sin(t * 14) * 0.5 * wa; legs[1].rotation.x = -Math.sin(t * 14) * 0.5 * wa;
  const bl = [3.1, 9.4, 16.2, 22.0, 29.5, 33.0, 38.0, 41.0, 45.0, 48.5].some(z => Math.abs(t - z) < 0.07); eyes.forEach(e => e.scale.y = bl ? 0.15 : 1);
}

// ================================================================ props keyed to the VO
const _c = new THREE.Color(), FARC0 = new THREE.Color('#2b2b3a'), FARC1 = new THREE.Color('#ff9a3d');
function propsAt(t) {
  // A: the map of al-Andalus splits into 21 pieces on "dua puluh"; candles flicker
  MAP.forEach(p => { const k = sstep(clamp((t - T_DUA + 0.25 - p.k * 0.5) / 0.7));
    p.g.position.set(p.base.x + (p.i - 2) * 0.09 * k, p.base.y + (p.j - 1.5) * 0.09 * k, p.base.z + k * (0.08 + p.k * 0.12));
    p.g.rotation.z = k * Math.sin(p.i * 2.3 + p.j) * 0.18; });
  CANDLES.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 17 + i) * 0.12, 1.6 + Math.sin(t * 23 + i * 2) * 0.25, 1); });
  candleL.intensity = 3.2 + Math.sin(t * 19) * 0.35 + Math.sin(t * 7.3) * 0.25;
  // B: the crown topples off the throne on "dibubarkan", the green banner rolls up
  const ck = clamp((t - T_BUBAR + 0.15) / 0.8);
  const bounce = t > T_BUBAR + 0.65 ? Math.abs(Math.sin((t - T_BUBAR - 0.65) * 9)) * Math.exp(-(t - T_BUBAR - 0.65) * 5) * 0.12 : 0;
  CROWN.position.set(1.05 * eo(ck), lerp(1.12, -0.0, ck * ck) + bounce + (ck > 0 ? 0 : 0), 0.15 * ck);
  CROWN.rotation.set(0, t * 0.2 * (1 - ck), -1.9 * eo(ck));
  const bk = sstep(clamp((t - T_BUBAR - 0.1) / 0.9)); BANNER.scale.y = Math.max(0.06, 1 - 0.94 * bk); BANNER.rotation.z = Math.sin(t * 1.1) * 0.03 * (1 - bk);
  LAMPB.intensity = 2.4 + Math.sin(t * 13) * 0.2;
  // C: little kingdoms pop up one after another on "Muluk ath-Thawaif"; flags wave
  KING.forEach(({ c, n }) => { const k = back((t - T_MULUK + 0.2 - n * 0.045) / 0.5); c.visible = k > 0.003; c.scale.setScalar(Math.max(0.001, (0.42) * k)); c.userData.flag.rotation.y = Math.sin(t * 4 + n) * 0.35; });
  sunC.position.y = 3.6 - clamp((t - SN[2].start) / 7) * 0.6;
  // D: arrows fly both ways on "serang", smoke puffs, the ground cracks between the brothers
  ARROWS.forEach(a => { const st = T_SERANG - 0.15 + a.d; const u = ((t - st) % 1.05) / 0.9; const live = t >= st && t < st + 2.1 && u <= 1;
    a.g.visible = live; if (!live) return; const x0 = -2.0, x1 = 2.3; const xx = a.dir > 0 ? lerp(x0, x1, u) : lerp(x1, x0, u);
    const yy = 2.5 + a.y + Math.sin(Math.PI * u) * 1.3; a.g.position.set(xx, yy, -3.3 + a.y * 0.5); const dy = Math.cos(Math.PI * u) * 1.3 * Math.PI / (x1 - x0);
    a.g.rotation.set(0, a.dir > 0 ? 0 : Math.PI, Math.atan(dy)); });
  SMOKE.forEach(s => { const u = clamp((t - T_SERANG - 0.6 - s.ph * 0.8) / 1.6); s.m.material.opacity = Math.sin(Math.PI * u) * 0.55;
    s.m.position.set((s.side > 0 ? 2.6 : -2.3) + Math.sin(s.ph * 9) * 0.4, 2.2 + u * 1.6, -3.4); s.m.scale.setScalar(0.5 + u * 1.2); s.m.visible = u > 0 && u < 1; });
  const kk = sstep(clamp((t - T_SAUDARA + 0.2) / 1.0)); CRACK.scale.set(Math.max(0.001, kk), 1, Math.max(0.001, kk)); CRACK.visible = kk > 0.002;
  [CL, CR].forEach((c, i) => c.userData.flag.rotation.y = Math.sin(t * 4 + i * 2) * 0.35);
  // E: stars twinkle, lanterns sway, the far castle lights up on "minta tolong"
  STARS.forEach(s => s.m.material.opacity = 0.55 + Math.sin(t * 2.5 + s.ph) * 0.4);
  LANTERNS.forEach((g, i) => g.rotation.z = Math.sin(t * 1.4 + i) * 0.06);
  const fk = sstep(clamp((t - T_TOLONG + 0.2) / 0.8)); FARWIN.material.color.copy(FARC0).lerp(FARC1, fk); FAR.userData.flag.rotation.y = Math.sin(t * 4) * 0.35;
  MOON.rotation.z = Math.sin(t * 0.3) * 0.05;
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
    const f = sstep(clamp((t - T_TOLONG + 0.6) / 1.2)); out.z += 0.0 * f; }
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
  S.fog.color.set(['#2a1f1c', '#3a241c', '#6a4a5a', '#5a3a40', '#151a33'][si]); S.background.set(['#241a16', '#2a1a14', '#4b3a6b', '#3c2f4f', '#0e1430'][si]);
}
