
// ================================================================ timing anchors (all from the VO word times)
const T_KOPI = wt(0, 2), T_IBADAH = wt(0, 10), T_ABAD = wt(1, 1), T_SUFI = wt(1, 3), T_YAMAN = wt(1, 5), T_MINUM = wt(1, 6);
const T_TERJAGA = wt(2, 3), T_ZIKIR = wt(2, 5), T_SALAT = wt(2, 7), T_YAMAN2 = wt(3, 1), T_MAKKAH = wt(3, 5), T_KAIRO = wt(3, 6), T_DUNIA = wt(3, 10);
const T_ALLAH = wt(4, 3), T_BANGUN = wt(4, 4), T_PILL = SN[4].pill_t, T_BANGUN2 = wt(5, 3), T_TAHAJUD = wt(5, 6);
const T_THUMB = T_IBADAH + 0.7;
// four different transitions, each inside the pause between sentences
const TR1 = [SN[0].end + 0.05, SN[0].end + 1.1];     // whip-pan slide: cafe -> Yemen zawiya
const TR2 = [SN[1].end - 0.1, SN[1].end + 1.85];     // crane up + dip, down into the night prayer
const TR3 = [SN[2].end + 0.05, SN[2].end + 1.2];     // comic letterbox closes and opens on the map
const TR4 = [SN[3].end + 0.05, SN[3].end + 1.1];     // iris closes on the map, opens in the mosque courtyard
const TR1M = (TR1[0] + TR1[1]) / 2, TR2M = TR2[0] + 0.4 * (TR2[1] - TR2[0]), TR3M = (TR3[0] + TR3[1]) / 2, TR4M = (TR4[0] + TR4[1]) / 2;
const setAt = t => t < TR1M ? 0 : t < TR2M ? 1 : t < TR3M ? 2 : t < TR4M ? 3 : 4;
const AY0 = T_BANGUN - 0.35, AY1 = SN[4].end + 0.45;               // Arabic ayat card on screen
const ayK = t => eo((t - AY0) / 0.6) * (1 - eo((t - AY1) / 0.6));

// ================================================================ Pak Hasan
const CHX = [0.95, 0.9, 0.95, 0.95, 0.85];
const PT = [
  [0, 'think', 0.01], [T_KOPI - 0.3, 'fieldpoint', 0.5], [T_IBADAH - 0.3, 'shock', 0.4], [TR1[0] - 0.1, 'idle', 0.45],
  [T_ABAD - 0.3, 'point', 0.5], [T_YAMAN - 0.3, 'fieldpoint', 0.45], [TR2[0] + 0.2, 'idle', 0.5],
  [T_TERJAGA - 0.35, 'point', 0.45], [T_ZIKIR - 0.3, 'pray', 0.6], [SN[2].end - 0.1, 'idle', 0.5],
  [T_YAMAN2 - 0.3, 'fieldpoint', 0.5], [T_DUNIA - 0.35, 'joy', 0.45], [SN[3].end - 0.1, 'idle', 0.5],
  [SN[4].start - 0.1, 'think', 0.5], [T_ALLAH - 0.2, 'pray', 0.6], [SN[4].end - 0.2, 'idle', 0.5],
  [T_BANGUN2 - 0.4, 'fieldpoint', 0.5], [T_TAHAJUD - 0.3, 'point', 0.5], [BE - 0.2, 'joy', 0.6],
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
  if (si === 0 && t > T_KOPI - 0.5 && t < T_IBADAH) yaw = lerp(yaw, -0.7, ease((t - T_KOPI + 0.5) / 0.6));     // looks at the cup
  if (si === 3 && t > T_YAMAN2 - 0.4 && t < T_DUNIA) yaw = lerp(yaw, -0.8, ease((t - T_YAMAN2 + 0.4) / 0.6));  // turns to the map
  man.rotation.y = lerp(yaw, -0.08, ease((t - BE) / 0.6));
  const [a, b, k] = poseAt(t); applyPose(a, b, k, t);
  const hop = t0 => Math.max(0, Math.sin(Math.PI * clamp((t - t0) / 0.45))) * 0.1;
  hips.position.y = 1.35 + Math.sin(t * 2.0) * 0.012 + hop(T_DUNIA) + hop(BE + 0.1);
  torso.scale.y = 1 + Math.sin(t * 2.0) * 0.008;
  const wa = u1 > 0 && u1 < 1 ? Math.sin(Math.PI * u1) : 0;
  legs[0].rotation.x = Math.sin(t * 14) * 0.5 * wa; legs[1].rotation.x = -Math.sin(t * 14) * 0.5 * wa;
  const bl = [3.0, 8.5, 12.0, 16.4, 21.0, 24.0, 28.3, 32.5, 37.0].some(z => Math.abs(t - z) < 0.07); eyes.forEach(e => e.scale.y = bl ? 0.15 : 1);
}

// ================================================================ props keyed to the VO
const pop = (t, t0, d = 0.5) => back((t - t0) / d);
function showPop(g, k, base = 1) { g.visible = k > 0.003; g.scale.setScalar(Math.max(0.001, base * k)); }
function burstPop(g, t, t0, hold = 99) { const k = pop(t, t0 - 0.2, 0.45) * (1 - sstep(clamp((t - t0 - hold) / 0.4))); showPop(g, k); g.rotation.z = Math.sin(t * 3 + t0) * 0.05; }
function propsAt(t) {
  // A: cup bounces on "kopi", steam rises, sun burst turns, IBADAH?! burst
  const ck = Math.max(0, Math.sin(Math.PI * clamp((t - T_KOPI + 0.1) / 0.5))) * 0.25; CUPA.position.y = 1.02 + ck; CUPA.rotation.y = Math.sin(t * 0.8) * 0.2;
  STEAMA.forEach((m, i) => { const u = ((t * 0.5 + i / 3) % 1); m.material.opacity = Math.sin(Math.PI * u) * 0.85; m.position.set(-0.9 - 0.1 + Math.sin(u * 6 + i) * 0.08, 2.0 + u * 1.1, -1.3); m.scale.setScalar(0.7 + u * 0.6); });
  SUNA.rotation.z = t * 0.2; burstPop(BURST_A, t, T_IBADAH);
  // B: ABAD 15 burst, YAMAN burst, dallah pours on "meminum" (tilts), lamp sways, stars twinkle
  burstPop(BURST_B1, t, T_ABAD, 1.6); burstPop(BURST_B2, t, T_YAMAN);
  const pk = sstep(clamp((t - T_MINUM + 0.2) / 0.6)) * (1 - sstep(clamp((t - T_MINUM - 1.2) / 0.6))); DALLAH.rotation.z = -0.55 * pk; DALLAH.position.y = 0.04 + 0.25 * pk;
  FIN.forEach((f, i) => f.position.y = 0.04 + Math.max(0, Math.sin(Math.PI * clamp((t - T_SUFI - i * 0.15) / 0.4))) * 0.12);
  LAMPB.rotation.z = Math.sin(t * 1.3) * 0.06; lampB.intensity = 3.0 + Math.sin(t * 17) * 0.3;
  [STARS_B, STARS_C, STARS_E].forEach(L => L.forEach(s => s.m.material.opacity = 0.55 + Math.sin(t * 2.5 + s.ph) * 0.4));
  // C: Zzz float and pop away, the eye snaps open on "terjaga", MELEK! burst; tasbih beads tick on "zikir"
  ZZZ.forEach((z, i) => { const gone = sstep(clamp((t - T_TERJAGA + 0.1) / 0.3)); const k = (1 - gone); z.visible = k > 0.01; z.scale.setScalar(Math.max(0.001, k)); z.position.y = 4.2 + i * 0.35 + Math.sin(t * 2 + i) * 0.08; });
  const ek = sstep(clamp((t - T_TERJAGA + 0.15) / 0.35)); LID.scale.y = 0.9 * (1 - ek) + 0.001; LID.visible = ek < 0.99; LID.rotation.x = 0;
  EYE.scale.setScalar(1 + 0.12 * Math.max(0, Math.sin(Math.PI * clamp((t - T_TERJAGA) / 0.5)))); EYE.position.y = 3.4 + Math.sin(t * 1.4) * 0.05;
  burstPop(BURST_C, t, T_TERJAGA + 0.1);
  TASBIH.forEach((b, i) => { const n = Math.floor(clamp((t - T_ZIKIR) / 1.8) * 16); b.material.emissive && b.material.emissive.set(i < n ? '#5a3a10' : '#000000'); });
  MOONC.rotation.z = Math.sin(t * 0.3) * 0.05;
  // D: pins pop on Yaman / Makkah / Kairo, dashed route grows, globe + DUNIA! on "dunia"
  [T_YAMAN2, T_MAKKAH, T_KAIRO].forEach((t0, i) => showPop(PINS[i], pop(t, t0 - 0.2, 0.45)));
  ROUTE.forEach(({ m, s, i }) => { const t0 = [T_YAMAN2, T_MAKKAH][s] + 0.1, t1 = [T_MAKKAH, T_KAIRO][s] - 0.1; m.visible = t > t0 + (t1 - t0) * (i / 6); });
  showPop(GLOBED, pop(t, T_DUNIA - 0.25, 0.5)); GLOBED.rotation.y = t * 0.8; BURST_D.visible = false;
  // E: moon, lanterns; the mat glows and TAHAJUD burst on "tahajud"
  MOONE.rotation.z = Math.sin(t * 0.3) * 0.05; LANTERNS.forEach((g, i) => g.rotation.z = Math.sin(t * 1.4 + i) * 0.06);
  const gk = sstep(clamp((t - T_TAHAJUD + 0.25) / 0.7)); GLOWE.material.opacity = 0.9 * gk * (0.85 + 0.15 * Math.sin(t * 3));
  burstPop(BURST_E, t, T_TAHAJUD);
  DUST.forEach(d => { const yy = ((d.y + t * 0.035 + d.ph) % 1); d.m.position.set(SETX[d.set] - 4 + d.x * 8 + Math.sin(t * 0.5 + d.ph * 6) * 0.3, 0.4 + yy * 5, -2.2 + d.z * 3.6); d.m.rotation.y = t; });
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
  S.fog.color.set(['#ffe7a8', '#3b2f5a', '#2f3a7a', '#bfe3ff', '#232a66'][si]); S.background.set(['#ffd36b', '#4a3a7a', '#2f3a7a', '#9cd8ff', '#232a66'][si]);
}
