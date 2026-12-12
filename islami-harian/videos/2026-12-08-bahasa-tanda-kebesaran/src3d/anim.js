
// ================================================================ timing anchors (all from the VO word times)
const T_VIDEO = wt(0, 1), T_INGGRIS = wt(0, 6), T_HEBOH = wt(0, 11), T_LANCAR = wt(1, 0), T_SANTAI = wt(1, 1), T_PD = wt(1, 2), T_KAGUM = wt(1, 7);
const T_TAHU = wt(2, 1), T_ILMU = wt(2, 8), T_SILA = wt(2, 11), T_BAHASA3 = wt(3, 1), T_SAUDARA = wt(3, 5), T_BANGSA = wt(3, 8);
const T_ALLAH = wt(4, 1), T_BEDA = wt(4, 3), T_BESAR = wt(4, 7), T_PILL = SN[4].pill_t, T_PELAJARI = wt(5, 5), T_KOMEN = wt(5, 10);
const T_THUMB = T_HEBOH + 0.6;
// four different transitions, each inside the pause between sentences
const TR1 = [SN[0].end + 0.05, SN[0].end + 1.1];     // whip-pan slide: phone -> stage
const TR2 = [SN[1].end - 0.1, SN[1].end + 1.85];     // crane up + dip, down into the doors
const TR3 = [SN[2].end + 0.05, SN[2].end + 1.2];     // letterbox (app sheet) closes and opens on the globe
const TR4 = [SN[3].end + 0.05, SN[3].end + 1.1];     // iris closes on the globe, opens in the night sky
const TR1M = (TR1[0] + TR1[1]) / 2, TR2M = TR2[0] + 0.4 * (TR2[1] - TR2[0]), TR3M = (TR3[0] + TR3[1]) / 2, TR4M = (TR4[0] + TR4[1]) / 2;
const setAt = t => t < TR1M ? 0 : t < TR2M ? 1 : t < TR3M ? 2 : t < TR4M ? 3 : 4;
const AY0 = T_ALLAH - 0.3, AY1 = SN[4].end + 0.45;               // Arabic ayat card on screen
const ayK = t => eo((t - AY0) / 0.6) * (1 - eo((t - AY1) / 0.6));

// ================================================================ Ustadz Rahman
const CHX = [0.95, 0.85, 0.95, 0.9, 0.85];
const PT = [
  [0, 'think', 0.01], [T_VIDEO - 0.3, 'fieldpoint', 0.5], [T_HEBOH - 0.3, 'shock', 0.4], [TR1[0] - 0.1, 'idle', 0.45],
  [T_LANCAR - 0.2, 'point', 0.5], [T_KAGUM - 0.35, 'joy', 0.45], [TR2[0] + 0.2, 'idle', 0.5],
  [T_TAHU - 0.3, 'think', 0.5], [T_ILMU - 0.35, 'fieldpoint', 0.45], [T_SILA - 0.3, 'point', 0.45], [SN[2].end - 0.2, 'idle', 0.5],
  [T_BAHASA3 - 0.3, 'fieldpoint', 0.5], [T_BANGSA - 0.3, 'joy', 0.45], [SN[3].end - 0.1, 'idle', 0.5],
  [SN[4].start - 0.1, 'think', 0.5], [T_ALLAH - 0.2, 'pray', 0.6], [SN[4].end - 0.2, 'idle', 0.5],
  [T_PELAJARI - 0.4, 'fieldpoint', 0.5], [T_KOMEN - 0.3, 'point', 0.5], [BE - 0.2, 'joy', 0.6],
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
  if (si === 0 && t > T_VIDEO - 0.5 && t < T_HEBOH) yaw = lerp(yaw, -0.7, ease((t - T_VIDEO + 0.5) / 0.6));     // looks at the phone
  if (si === 3 && t > T_BAHASA3 - 0.4 && t < T_BANGSA) yaw = lerp(yaw, -0.8, ease((t - T_BAHASA3 + 0.4) / 0.6));  // turns to the globe
  man.rotation.y = lerp(yaw, -0.08, ease((t - BE) / 0.6));
  const [a, b, k] = poseAt(t); applyPose(a, b, k, t);
  const hop = t0 => Math.max(0, Math.sin(Math.PI * clamp((t - t0) / 0.45))) * 0.1;
  hips.position.y = 1.35 + Math.sin(t * 2.0) * 0.012 + hop(T_KAGUM) + hop(BE + 0.1);
  torso.scale.y = 1 + Math.sin(t * 2.0) * 0.008;
  const wa = u1 > 0 && u1 < 1 ? Math.sin(Math.PI * u1) : 0;
  legs[0].rotation.x = Math.sin(t * 14) * 0.5 * wa; legs[1].rotation.x = -Math.sin(t * 14) * 0.5 * wa;
  const bl = [3.0, 8.2, 11.6, 15.3, 20.1, 24.0, 28.0, 31.0, 34.0].some(z => Math.abs(t - z) < 0.07); eyes.forEach(e => e.scale.y = bl ? 0.15 : 1);
}

// ================================================================ props keyed to the VO
const pop = (t, t0, d = 0.5) => back((t - t0) / d);
function showPop(g, k, base = 1) { g.visible = k > 0.003; g.scale.setScalar(Math.max(0.001, base * k)); }
function propsAt(t) {
  // A: phone floats, play button fades into the clip on "video", counter runs up and hearts/notifications burst on "heboh"
  PHONE.position.y = 2.75 + Math.sin(t * 1.3) * 0.05; PHONE.rotation.y = 0.28 + Math.sin(t * 0.7) * 0.05;
  const pk = clamp((t - T_VIDEO) / 0.5); PLAY.scale.setScalar(Math.max(0.001, 1 - sstep(pk) * 0.999)); PLAY.visible = pk < 1;
  const vk = sstep(clamp((t - T_INGGRIS) / (T_HEBOH + 0.6 - T_INGGRIS))); const n = Math.round(1 + vk * vk * 2400);
  showPop(VIEWS, pop(t, T_INGGRIS - 0.3)); if (VIEWS.userData.last !== n) { const { c, t: tx } = VIEWS.userData; const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
    x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(0, 0, c.width, c.height, 40); x.fill(); x.fillStyle = '#ff4d6d'; x.beginPath(); x.arc(70, 84, 34, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(60, 66); x.lineTo(88, 84); x.lineTo(60, 102); x.fill();
    x.fillStyle = '#20242e'; x.font = '46px PopXB'; x.textBaseline = 'middle'; x.fillText((n >= 1000 ? (n / 1000).toFixed(1).replace('.', ',') + ' rb' : String(n)) + ' ditonton', 130, 90); tx.needsUpdate = true; VIEWS.userData.last = n; }
  HEARTS.forEach((g, i) => { const u = (t - T_HEBOH + 0.2 - i * 0.12) / 1.8; const live = u > 0 && u < 1; g.visible = live; if (!live) return;
    g.position.set(-1.3 + (i % 3) * 0.45 + Math.sin(u * 6 + i) * 0.15, 1.8 + u * 3.2, -1.1); g.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * Math.min(1, u * 1.2)) * 1.0)); g.rotation.z = Math.sin(t * 3 + i) * 0.2; });
  NOTIF.forEach((g, i) => { const k = pop(t, T_HEBOH - 0.2 + i * 0.35, 0.45); showPop(g, k); g.position.x = -0.75 + (1 - Math.min(1, k)) * -1.2; });
  // B: bubbles pop on "lancar / santai / percaya diri", star rating + applause on "kagum"
  [T_LANCAR, T_SANTAI, T_PD].forEach((t0, i) => { const g = BUB_B[i]; showPop(g, pop(t, t0 - 0.25)); g.position.y = [4.4, 3.55, 2.7][i] + Math.sin(t * 1.5 + i) * 0.04; });
  MIC.rotation.z = Math.sin(t * 1.1) * 0.03;
  showPop(STAR, pop(t, T_KAGUM - 0.3)); STAR.rotation.y = Math.sin(t * 1.2) * 0.1;
  CLAP.forEach((g, i) => { const u = (t - T_KAGUM + 0.1 - i * 0.1) / 1.6; const live = u > 0 && u < 1; g.visible = live; if (!live) return;
    g.position.set(-2.0 + (i % 4) * 0.55, 1.2 + u * 2.6 + (i % 2) * 0.3, -0.9); g.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * Math.min(1, u * 1.2)))); });
  // C: the key floats; door "ILMU" opens on "ilmu", door "SILATURAHMI" on "silaturahmi", light rays inside
  [[DOOR1, T_ILMU], [DOOR2, T_SILA]].forEach(([d, t0]) => { const k = sstep(clamp((t - t0 + 0.2) / 0.8)); d.hinge.rotation.y = -1.25 * k; d.rays.forEach((r, i) => { r.material.opacity = 0.8 * k * (0.7 + 0.3 * Math.sin(t * 4 + i)); r.scale.y = 0.6 + 0.4 * k; }); });
  KEY.position.set(-0.9 + Math.sin(t * 1.2) * 0.1, 3.4 + Math.sin(t * 2) * 0.08, -1.2); KEY.rotation.z = Math.sin(t * 1.7) * 0.2;
  KEY.visible = t < T_ILMU + 0.1; const kz = clamp((t - T_TAHU) / 0.5); KEY.scale.setScalar(Math.max(0.001, back(kz)));
  // D: globe spins; greeting bubbles pop on "saudara ... bangsa"
  GLOBE.rotation.y = t * 0.5; GLOBE.position.y = 2.5 + Math.sin(t * 1.2) * 0.04;
  HELLO.forEach(({ g, i }) => { const k = pop(t, T_SAUDARA - 0.3 + i * 0.16, 0.45); showPop(g, k); g.rotation.z = Math.sin(t * 1.4 + i) * 0.04; });
  // E: stars twinkle, earth turns, language picker slides up on "pelajari"
  STARS.forEach(s => s.m.material.opacity = 0.55 + Math.sin(t * 2.5 + s.ph) * 0.4);
  EARTH.rotation.y = t * 0.35; EARTH.visible = true;
  const ek = sstep(clamp((t - T_PELAJARI + 0.3) / 0.6)); EARTH.scale.setScalar(Math.max(0.001, 1 - ek * 0.999)); EARTH.visible = ek < 1;
  const qk = pop(t, T_PELAJARI - 0.2, 0.55); showPop(PICK, qk); PICK.rotation.y = 0.15 + Math.sin(t * 0.9) * 0.05;
  LANTERNS.forEach((g, i) => g.rotation.z = Math.sin(t * 1.4 + i) * 0.06);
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
  S.fog.color.set(['#dfe9f5', '#f1e6f5', '#e3f3ea', '#e1eaf8', '#151c3a'][si]); S.background.set(['#cfdcf0', '#ead7f0', '#d5efe0', '#d6e3f7', '#0f1633'][si]);
}
