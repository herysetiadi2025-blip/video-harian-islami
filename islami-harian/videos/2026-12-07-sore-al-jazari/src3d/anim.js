
// ================================================================ timing anchors (all from the VO word times)
const T_GERAK0 = wt(0, 11), T_SENDIRI = wt(0, 12), T_JAZARI = wt(1, 1), T_DIYAR = wt(1, 6), T_ABAD = wt(1, 7);
const T_1206 = wt(2, 1), T_MENULIS = wt(2, 3), T_KITAB = wt(2, 4), T_50 = wt(2, 7), T_CERDIK = wt(2, 9);
const T_GAJAH = wt(3, 1), T_POMPA = wt(3, 3), T_BONEKA = wt(3, 6), T_GERAK = wt(3, 9);
const T_ILMU = wt(4, 3), T_ALLAH = wt(4, 4), T_TAHU = wt(4, 10), T_PILL = SN[4].pill_t, T_AMANAH = wt(5, 2), T_MUDAH = wt(5, 5);
const T_THUMB = T_SENDIRI + 0.45;
// four different transitions, each inside the pause between sentences
const TR1 = [SN[0].end + 0.05, SN[0].end + 1.1];     // whip-pan slide: workshop -> Diyarbakir
const TR2 = [SN[1].end - 0.1, SN[1].end + 1.85];     // crane up into the sky + dip, down into the scriptorium
const TR3 = [SN[2].end + 0.05, SN[2].end + 1.5];     // old-film letterbox closes and opens on the machine hall
const TR4 = [SN[3].end + 0.05, SN[3].end + 1.6];     // iris closes on the automaton, opens in the night library
const TR1M = (TR1[0] + TR1[1]) / 2, TR2M = TR2[0] + 0.4 * (TR2[1] - TR2[0]), TR3M = (TR3[0] + TR3[1]) / 2, TR4M = (TR4[0] + TR4[1]) / 2;
const setAt = t => t < TR1M ? 0 : t < TR2M ? 1 : t < TR3M ? 2 : t < TR4M ? 3 : 4;
const AY0 = T_ALLAH - 0.35, AY1 = SN[4].end + 0.45;               // Arabic ayat card on screen
const ayK = t => eo((t - AY0) / 0.6) * (1 - eo((t - AY1) / 0.6));

// ================================================================ Pak Hasan
const CHX = [0.95, 0.85, 0.9, 0.9, 0.75];
const PT = [
  [0, 'think', 0.01], [T_GERAK0 - 0.35, 'fieldpoint', 0.5], [TR1[0] - 0.1, 'idle', 0.45],
  [SN[1].start - 0.1, 'point', 0.5], [T_DIYAR - 0.3, 'fieldpoint', 0.5], [TR2[0] + 0.2, 'idle', 0.5],
  [T_1206 - 0.35, 'point', 0.5], [T_50 - 0.35, 'joy', 0.5], [SN[2].end - 0.4, 'idle', 0.5],
  [SN[3].start - 0.2, 'fieldpoint', 0.45], [T_BONEKA - 0.3, 'shock', 0.4], [SN[3].end - 0.2, 'idle', 0.5],
  [SN[4].start - 0.1, 'think', 0.5], [T_ALLAH - 0.3, 'pray', 0.6], [SN[4].end - 0.2, 'idle', 0.5],
  [T_AMANAH - 0.4, 'point', 0.5], [T_MUDAH - 0.3, 'fieldpoint', 0.5], [BE - 0.2, 'joy', 0.6],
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
  if (si === 0 && t > T_GERAK0 - 0.5) yaw = lerp(yaw, -0.7, ease((t - T_GERAK0 + 0.5) / 0.6));     // looks at the drummer
  if (si === 3 && t > T_GAJAH - 0.4 && t < T_BONEKA) yaw = lerp(yaw, -0.8, ease((t - T_GAJAH + 0.4) / 0.6));  // turns to the elephant clock
  man.rotation.y = lerp(yaw, -0.08, ease((t - BE) / 0.6));
  const [a, b, k] = poseAt(t); applyPose(a, b, k, t);
  const hop = t0 => Math.max(0, Math.sin(Math.PI * clamp((t - t0) / 0.45))) * 0.1;
  hips.position.y = 1.35 + Math.sin(t * 2.0) * 0.012 + hop(T_BONEKA) + hop(BE + 0.1);
  torso.scale.y = 1 + Math.sin(t * 2.0) * 0.008;
  const wa = u1 > 0 && u1 < 1 ? Math.sin(Math.PI * u1) : 0;
  legs[0].rotation.x = Math.sin(t * 14) * 0.5 * wa; legs[1].rotation.x = -Math.sin(t * 14) * 0.5 * wa;
  const bl = [3.1, 10.2, 13.0, 17.6, 22.2, 25.0, 31.6, 36.2, 41.2, 46.0].some(z => Math.abs(t - z) < 0.07); eyes.forEach(e => e.scale.y = bl ? 0.15 : 1);
}

// ================================================================ props keyed to the VO
let lastCnt = -1;
function propsAt(t) {
  // A: gears turn slowly, speed up on "bergerak"; the drummer automaton drums on "sendiri"
  const spin = t * 0.35 + 1.6 * sstep(clamp((t - T_GERAK0 + 0.2) / 1.2)) * Math.max(0, t - T_GERAK0 + 0.2);
  GEARS.forEach((g, i) => g.g.rotation.z = spin * (i ? g.ratio : 1));
  TOOLS.forEach((g, i) => g.rotation.z = t * (0.4 + i * 0.2) * (i % 2 ? -1 : 1));
  const dk = clamp((t - T_SENDIRI + 0.1) / 0.3); dArm.rotation.z = dk * (0.25 + 0.45 * Math.abs(Math.sin((t - T_SENDIRI) * 7)));
  dHead.rotation.y = dk * Math.sin(t * 3.5) * 0.4; dBody.rotation.y = dHead.rotation.y * 0.5;
  LAMPS_A.forEach((g, i) => { g.rotation.z = Math.sin(t * 1.3 + i) * 0.05; g.userData.f.scale.y = 1.7 + Math.sin(t * 19 + i) * 0.25; });
  lampA.intensity = 3.0 + Math.sin(t * 17) * 0.3 + Math.sin(t * 6.1) * 0.2;
  // B: the name scroll unrolls on "Al-Jazari"; a pin drops on the palace on "Diyarbakir"; flags wave
  const sk = sstep(clamp((t - T_JAZARI + 0.15) / 0.9)); SCRP.scale.y = Math.max(0.001, sk); SCRP.position.y = 0.75 * (1 - sk) * 0; SCRB.position.y = -1.5 * sk - 0.0;
  SCRP.visible = sk > 0.002; SCROLL.rotation.z = Math.sin(t * 1.1) * 0.02;
  const pk = clamp((t - T_DIYAR + 0.1) / 0.55); PIN.visible = pk > 0; const pb = pk >= 1 ? Math.abs(Math.sin((t - T_DIYAR - 0.45) * 8)) * Math.exp(-(t - T_DIYAR - 0.45) * 5) * 0.25 : 0;
  PIN.position.y = 2.9 + lerp(3.0, 0, pk * pk) + pb; PIN.rotation.y = t * 1.5;
  FLAGS_B.forEach((f, i) => f.rotation.y = Math.sin(t * 4 + i * 2) * 0.35);
  sunB.position.y = 5.2 - clamp((t - SN[1].start) / 7) * 0.5;
  // C: the year plaque flips in on "1206", the quill writes on "menulis", the kitab opens on "kitab", ~50 gear sketches fly out on "50"
  const yk = back((t - T_1206 + 0.15) / 0.6); PLAQ.rotation.x = (1 - Math.min(1, yk)) * -1.5; PLAQ.scale.setScalar(Math.max(0.001, yk)); PLAQ.visible = yk > 0.003;
  qf.rotation.set(Math.sin(t * 9) * 0.12 * clamp((t - T_MENULIS + 0.3) / 0.3) * (1 - clamp((t - T_KITAB) / 0.4)), 0, -0.35 + Math.sin(t * 2) * 0.05);
  const ck = sstep(clamp((t - T_KITAB + 0.2) / 0.8)); COVER.rotation.z = Math.PI * ck * 0.98; COVER.position.x = 0;
  const fu = clamp((t - T_KITAB - 0.5) / 0.7); FLIP.rotation.z = Math.PI * sstep(fu) * 0.97; FLIP.visible = fu < 1 || true;
  const pf = t > T_CERDIK ? sstep(clamp(((t - T_CERDIK) % 1.6) / 0.7)) : 0; if (t > T_CERDIK) FLIP.rotation.z = Math.PI * 0.97 * (1 - pf) + 0.001;
  SKETCH.forEach(({ g, i }) => { const u = clamp((t - T_50 + 0.35 - i * 0.07) / 1.3); g.visible = u > 0;
    const a = -0.9 + i * 0.2; g.position.set(-0.85 + Math.sin(a) * 1.2 * eo(u), 1.4 + 1.2 * eo(u) + Math.sin(t * 2 + i) * 0.05 * u, -1.1 + 0.3 * eo(u)); g.rotation.z = t * (1 + i % 3) * (i % 2 ? 1 : -1); g.scale.setScalar(Math.max(0.001, eo(u * 2))); });
  const cnt = Math.round(50 * sstep(clamp((t - T_50 + 0.35) / 1.0)));
  COUNT.visible = false;
  lampC.intensity = 3.0 + Math.sin(t * 17) * 0.3; LAMP_C.rotation.z = Math.sin(t * 1.2) * 0.05; LAMP_C.userData.f.scale.y = 1.7 + Math.sin(t * 21) * 0.25;
  // D: elephant clock rises on "jam gajah", water wheel on "pompa", servant automaton on "boneka", pours on "bergerak"
  const ek = back((t - T_GAJAH + 0.3) / 0.7); ELE.scale.setScalar(Math.max(0.001, 0.78 * ek)); ELE.visible = ek > 0.003;
  BIRD.rotation.y = t * 1.6; HAND.rotation.z = -t * 0.8; EL.rotation.z = Math.sin(t * 1.2) * 0.015;
  const wk = back((t - T_POMPA + 0.3) / 0.6); WHEEL.scale.setScalar(Math.max(0.001, wk)); WHEEL.visible = wk > 0.003; WR.rotation.z = -t * 0.9;
  const sk2 = back((t - T_BONEKA + 0.3) / 0.6); SV.scale.setScalar(Math.max(0.001, sk2)); SV.visible = sk2 > 0.003;
  const pv = sstep(clamp((t - T_GERAK + 0.2) / 0.5)); SV.rotation.y = pv * Math.sin((t - T_GERAK) * 2.2) * 0.6; JUG.rotation.z = -1.1 * pv;
  DROPS.forEach((d, i) => { const u = ((t - T_GERAK - 0.3 + i * 0.18) % 1.0); d.visible = pv > 0.9 && t > T_GERAK + 0.3 - i * 0.18 + 0.18 * i;
    const jp = new THREE.Vector3(); JUG.getWorldPosition(jp); d.position.set(jp.x - Ds.position.x + 0.12, jp.y - 0.05 - u * 0.6, jp.z); });
  lampD.intensity = 2.6 + Math.sin(t * 13) * 0.2;
  // E: stars twinkle, the open book glows on "ilmu"; canal fills on "memudahkan", seedlings grow
  STARS.forEach(s => s.m.material.opacity = 0.55 + Math.sin(t * 2.5 + s.ph) * 0.4);
  LANTERNS.forEach((g, i) => g.rotation.z = Math.sin(t * 1.4 + i) * 0.06);
  const gk = sstep(clamp((t - T_ILMU + 0.2) / 0.8)); GLOW.material.opacity = 0.6 * gk * (0.85 + 0.15 * Math.sin(t * 3)); glowL.intensity = 2.4 * gk;
  const mk = sstep(clamp((t - T_MUDAH + 0.2) / 0.9)); CANAL.scale.x = Math.max(0.001, mk); CANAL.position.x = -0.4 - 1.7 * (1 - mk);
  SPROUT.forEach((g, i) => { const u = back((t - T_MUDAH - 0.2 - i * 0.14) / 0.6); g.scale.setScalar(Math.max(0.001, 1.2 * u)); g.rotation.z = Math.sin(t * 1.6 + i) * 0.06; });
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
  S.fog.color.set(['#3a2a1e', '#a08a68', '#3e2c20', '#4a3a2c', '#2a2430'][si]); S.background.set(['#2e2118', '#8a7458', '#30231a', '#3a2c22', '#1c1a2a'][si]);
}
