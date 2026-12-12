
// ================================================================ timing anchors (all from the Orus VO timeline)
const T_SERIBU = SN[0].words[0].t, T_TERANG = SN[0].words[5].t, T_MUSLIM = SN[0].words.at(-1).t, T_CORDOBA = SN[1].words.at(-1).t;
const T_GELAP = SN[2].words[5].t, T_LAMPU = SN[2].words.at(-1).t, T_PUSTAKA = SN[3].start, T_400 = SN[3].words[7].t;
const T_RAHASIA = SN[4].start, T_PERTAMA = SN[4].words[4].t, T_BACALAH = SN[5].start;
const T_TAPI = SN[6].start, T_RUNTUH = SN[6].words.at(-1).t, T_APA = SN[7].start, T_SIMAK = SN[7].words[3].t;
const MAN_X = 1.15;
man.position.set(MAN_X, STAGE_Y, 0.2);

const PT = [
  [0, 'think', 0.01], [T_TERANG - 0.3, 'fieldpoint', 0.6], [T_CORDOBA - 0.35, 'joy', 0.5],
  [B[1] - 0.3, 'idle', 0.5], [T_GELAP - 0.3, 'shrug', 0.6], [T_LAMPU - 0.35, 'joy', 0.5],
  [T_PUSTAKA - 0.2, 'fieldpoint', 0.6], [T_400 - 0.3, 'joy', 0.45], [SN[3].end - 0.1, 'idle', 0.5],
  [T_RAHASIA - 0.15, 'think', 0.5], [T_PERTAMA - 0.3, 'fieldpoint', 0.6], [T_BACALAH - 0.2, 'pray', 0.6],
  [B[3] - 0.2, 'idle', 0.5], [T_RUNTUH - 0.25, 'shock', 0.35], [T_APA - 0.1, 'think', 0.5], [T_SIMAK - 0.3, 'point', 0.5], [B[4] + 0.3, 'joy', 0.6],
];
function poseAt(t) {
  let i = 0; while (i < PT.length - 1 && t >= PT[i + 1][0]) i++;
  const prev = i > 0 ? PT[i - 1][1] : PT[0][1];
  return [P[prev], P[PT[i][1]], ease((t - PT[i][0]) / PT[i][2])];
}
function manAt(t) {
  const [a, b, k] = poseAt(t); applyPose(a, b, k, t);
  let yaw = -0.22;
  for (let i = 0; i < PT.length; i++) { const p = PT[i]; if (t < p[0]) break; const tgt = ['fieldpoint', 'shrug'].includes(p[1]) ? -0.55 : -0.2; yaw = lerp(yaw, tgt, ease((t - p[0]) / 0.6)); }
  man.rotation.y = yaw + Math.PI * 2 * ease((t - (T_CORDOBA - 0.45)) / 0.9);
  const hop = (kk, h, d) => h * Math.sin(Math.PI * clamp((t - kk + 0.1) / d));
  const joy = (b === P.joy) ? Math.abs(Math.sin(t * 6)) * 0.05 * k : 0;
  man.position.y = STAGE_Y + hop(T_TERANG, 0.4, 0.55) + hop(T_LAMPU, 0.3, 0.5) + hop(T_400, 0.4, 0.5) + hop(B[4] + 0.5, 0.35, 0.5) + hop(B[4] + 1.2, 0.3, 0.5);
  hips.position.y = 1.35 + Math.sin(t * 2.2) * 0.012 + joy;
  torso.scale.y = 1 + Math.sin(t * 2.2) * 0.008;
  // shoulders bounce while shrugging
  const sh = PT.find(p => p[1] === 'shrug'); torso.position.y = (t > sh[0] && t < sh[0] + 1.0) ? Math.max(0, Math.sin((t - sh[0]) * 9)) * 0.04 : 0;
  const bl = [2.4, 7.9, 12.1, 17.6, 23.2, 27.0, 31.0, 36.2, 40.5].some(x => Math.abs(t - x) < 0.07); eyes.forEach(e => e.scale.y = bl ? 0.15 : 1);
}

// ================================================================ camera
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const KEYS = [ // even index -> hold (linear drift), odd -> eased move
  [-1, V(3.6, 8.5, 15.5), V(-0.1, 2.6, -0.5)],
  [0.0, V(3.6, 8.5, 15.5), V(-0.1, 2.6, -0.5)],
  [2.0, V(0.8, 3.3, 12.6), V(-0.15, 2.75, -0.5)],
  [B[1] - 0.55, V(0.3, 3.2, 11.9), V(-0.15, 2.75, -0.5)],
  [B[1] + 0.9, V(-2.2, 3.5, 11.6), V(-0.2, 2.7, -0.5)],
  [T_PUSTAKA - 0.45, V(-1.7, 3.4, 11.2), V(-0.2, 2.7, -0.5)],
  [T_PUSTAKA + 0.9, V(2.0, 3.6, 11.9), V(-0.2, 2.8, -0.5)],
  [B[2] - 0.55, V(1.3, 3.5, 11.3), V(-0.2, 2.8, -0.5)],
  [B[2] + 0.75, V(0.2, 2.8, 11.4), V(-0.15, 2.8, -0.5)],
  [B[3] - 0.55, V(-0.3, 2.9, 10.9), V(-0.15, 2.8, -0.5)],
  [B[3] + 0.85, V(-2.1, 3.9, 12.3), V(-0.2, 2.7, -0.5)],
  [B[4] - 0.2, V(-1.3, 3.7, 11.8), V(-0.2, 2.7, -0.5)],
  [B[4] + 1.0, V(0.6, 3.6, 13.0), V(0.4, 3.0, -0.6)],
  [B[4] + 5.0, V(0.9, 3.7, 13.6), V(0.4, 3.0, -0.6)],
];
function camAt(t) {
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const [t0, p0, l0] = KEYS[i], [t1, p1, l1] = KEYS[i + 1];
  const u = clamp((t - t0) / (t1 - t0)); const kk = i % 2 === 0 ? u : THREE.MathUtils.smootherstep(u, 0, 1);
  cam.position.lerpVectors(p0, p1, kk);
  const env = clamp(1 - Math.abs(t - T_RUNTUH - 0.35) / 0.8);
  cam.position.x += Math.sin(t * 17) * 0.04 * env; cam.position.y += Math.sin(t * 13 + 1) * 0.03 * env;
  cam.lookAt(new THREE.Vector3().lerpVectors(l0, l1, kk));
  const pk = Math.max(...[T_TERANG, T_CORDOBA, T_LAMPU, T_400, T_BACALAH, T_RUNTUH].map(k => Math.sin(Math.PI * clamp((t - k + 0.15) / 0.9))));
  cam.fov = 40 - 2.0 * pk; cam.updateProjectionMatrix();
}

// ================================================================ props
const inOut = (t, a, b, d = 0.55) => eo((t - a) / d) * (1 - ease((t - (b - d)) / d));
function grp(g, k) { g.visible = k > 0.002; g.scale.setScalar(Math.max(0.001, back(k))); }
const wpos = (g, x, y, z) => new THREE.Vector3(g.position.x + x, g.position.y + y, g.position.z + z);
let lastCount = -1;
function propsAt(T) {
  // ---- scene 1: map + pins
  const k1 = inOut(T, B[0] + 0.1, B[1] + 0.25); grp(G1, k1);
  G1.rotation.y = 0.25 * Math.sin(T * 0.35);
  pins.forEach(p => { const q = eo((T - (T_SERIBU + 0.1 + p.d)) / 0.4); p.g.scale.setScalar(Math.max(0.001, back(q))); p.head.position.y = 0.6 + Math.sin(T * 2 + p.d * 20) * 0.03; });
  const cg = eo((T - (T_TERANG - 0.25)) / 0.6);
  cordPin.scale.set(1, Math.max(0.001, 0.25 + 0.75 * back(cg)), 1);
  cordHead.material.emissiveIntensity = 2.2 * cg * (0.85 + 0.15 * Math.sin(T * 6)); cordLight.intensity = 5 * cg;
  cordRings.forEach(r => { const u = ((T * 0.8) + r.ph) % 1; r.r.scale.setScalar(1 + u * 3.5); r.m.opacity = cg * (1 - u) * 0.7; });
  lbl1000.position.copy(wpos(G1, 0, 2.35, 0)); sizeSprite(lbl1000, inOut(T, T_SERIBU - 0.1, T_MUSLIM - 0.1, 0.4) * k1);
  lblMuslim.position.copy(wpos(G1, 0, 2.35, 0)); sizeSprite(lblMuslim, inOut(T, T_MUSLIM - 0.2, B[1] + 0.2, 0.4) * k1);
  lblCord.position.copy(wpos(G1, -0.25, 1.9, 0.05)); sizeSprite(lblCord, inOut(T, T_CORDOBA - 0.35, B[1] + 0.2, 0.4) * k1);

  // ---- scene 2a: lamps comparison
  const k2 = inOut(T, B[1] - 0.05, T_PUSTAKA - 0.05); grp(G2, k2);
  G2.rotation.y = -0.15 + 0.12 * Math.sin(T * 0.4);
  isoL.forEach((l, i) => { const q = eo((T - (B[1] + 0.2 + i * 0.1)) / 0.4); l.g.scale.setScalar(Math.max(0.001, back(q))); l.m.emissiveIntensity = 0; });
  isoR.forEach((l, i) => { const q = eo((T - (B[1] + 0.3 + i * 0.1)) / 0.4); l.g.scale.setScalar(Math.max(0.001, back(q)));
    const on = eo((T - (T_LAMPU - 0.45 + i * 0.14)) / 0.3); l.m.emissiveIntensity = 2.4 * on; l.m.color.set(on > 0.5 ? '#fff1c2' : '#d9dfe3'); });
  lampGlow.intensity = 4 * eo((T - (T_LAMPU - 0.3)) / 0.5);
  lblLain.position.copy(wpos(G2, -0.62, 1.45, 0.75)); sizeSprite(lblLain, inOut(T, B[1] + 0.4, T_PUSTAKA - 0.1, 0.4));
  lblCordB.position.copy(wpos(G2, 0.62, 1.45, 0.75)); sizeSprite(lblCordB, inOut(T, B[1] + 0.5, T_PUSTAKA - 0.1, 0.4));

  // ---- scene 2b: library bars + counter
  const k3 = inOut(T, T_PUSTAKA - 0.1, B[2] + 0.2); grp(G3, k3);
  G3.rotation.y = 0.18 * Math.sin(T * 0.4);
  const grow = ease((T - (T_PUSTAKA + 0.35)) / (T_400 + 0.25 - (T_PUSTAKA + 0.35)));
  bookStacks.forEach((s, b) => { const n = s.h * 16 * clamp(grow * 1.15 - b * 0.05);
    s.books.forEach((bk, i) => { const q = clamp(n - i); bk.scale.set(1, Math.max(0.001, q), 1); bk.visible = q > 0.01; }); });
  const cnt = Math.round(400 * grow) * 1000;
  if (cnt !== lastCount) { lblCount.userData.draw(cnt === 0 ? '0' : cnt.toLocaleString('id-ID')); lastCount = cnt; }
  lblCount.position.copy(wpos(G3, 0, 2.5, 0)); sizeSprite(lblCount, inOut(T, T_PUSTAKA + 0.2, B[2] + 0.2, 0.4));
  lblBuku.position.copy(wpos(G3, 0.7, 2.12, 0.1)); sizeSprite(lblBuku, inOut(T, T_400 + 0.2, B[2] + 0.2, 0.4));
  const pulse = 1 + 0.08 * Math.sin(Math.PI * clamp((T - T_400 + 0.1) / 0.5));
  lblCount.scale.multiplyScalar(pulse);

  // ---- scene 3: podium + book
  const k4 = inOut(T, B[2] - 0.05, B[3] + 0.2); grp(G4, k4);
  G4.rotation.y = 0.3 * Math.sin(T * 0.45);
  const op = eo((T - (T_BACALAH - 0.35)) / 0.7);
  pagesL.rotation.z = lerp(-0.7, 0.12, op); pagesR.rotation.z = lerp(0.7, -0.12, op);
  bigBook.position.y = 1.45 + Math.sin(T * 1.6) * 0.06 + 0.2 * op; bigBook.rotation.y = T * 0.3;
  bookLight.intensity = 4 * op;
  lblNo1.position.copy(wpos(G4, 0, 0.35, 0.95)); sizeSprite(lblNo1, inOut(T, T_PERTAMA - 0.2, B[3] + 0.2, 0.4));

  // ---- scene 4: bars rise, then crumble on "runtuh"
  const k5 = inOut(T, B[3] - 0.05, B[4] + 0.35); grp(G5, k5);
  G5.rotation.y = 0.12 * Math.sin(T * 0.4);
  const fall = ease((T - (T_RUNTUH - 0.15)) / 0.7);
  bars5.forEach(b => { const up = eo((T - (B[3] + 0.2 + b.i * 0.15)) / 0.5);
    const h = Math.max(0.02, b.h * up * (1 - fall * (0.55 + b.i * 0.08)));
    b.m.scale.set(1, h, 1); b.m.position.y = h / 2; b.m.rotation.z = fall * (b.i % 2 ? 0.25 : -0.2);
    b.m.material.color.set(fall > 0.5 ? '#8d99a3' : [C.teal, C.teal, C.yellow, C.orange, C.yellow][b.i]); });
  const ad = eo((T - (T_RUNTUH - 0.1)) / 0.5);
  arrowDown.visible = ad > 0.01; arrowDown.scale.setScalar(Math.max(0.001, back(ad))); arrowDown.position.y = 2.1 - 0.35 * ad + Math.sin(T * 5) * 0.05 * ad;
  crumbs.forEach(c => { const u = T - (T_RUNTUH - 0.1); if (u < 0 || u > 2.5 || k5 < 0.05) { c.c.visible = false; return; }
    c.c.visible = true; const p = wpos(G5, -0.8 + c.i * 0.4, 0, 0);
    c.c.position.set(p.x + c.vx * u * 0.6, Math.max(STAGE_Y + 0.05, p.y + 0.8 + c.vy * u - 4.9 * u * u), p.z + c.vz * u * 0.6); c.c.rotation.set(u * 6, u * 4, 0); });
  lblRuntuh.position.copy(wpos(G5, -0.3, 2.4, 0)); sizeSprite(lblRuntuh, inOut(T, T_RUNTUH - 0.1, T_APA - 0.1, 0.4));
  qMark.position.copy(wpos(G5, -0.3, 2.35 + Math.sin(T * 3) * 0.06, 0)); sizeSprite(qMark, inOut(T, T_APA - 0.2, B[4] + 0.4, 0.45));
  qMark.material.rotation = 0.15 * Math.sin(T * 2.5);

  // background shapes always float and spin
  deco.forEach(d => { d.m.position.set(d.x + Math.sin(T * d.sp + d.ph) * 0.6, d.y + Math.sin(T * d.sp * 1.3 + d.ph) * 0.5, d.z); d.m.rotation.set(T * d.sp, T * d.sp * 0.7, 0); d.m.scale.setScalar(d.sc); });
  const dark = ease((T - (T_RUNTUH - 0.3)) / 1.2) * (1 - ease((T - (B[4] + 0.2)) / 1.0));
  skyU.uD.value = 0.55 * dark; hemi.intensity = 1.7 * (1 - 0.35 * dark); sun.intensity = 2.0 * (1 - 0.35 * dark);
  S.fog.color.copy(BG0).lerp(BG1, 0.55 * dark);
}
