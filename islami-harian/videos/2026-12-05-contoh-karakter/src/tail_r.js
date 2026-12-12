
function applyPose(a, b, k, t) {
  const m = (u, v) => u.map((x, i) => lerp(x, v[i], k));
  for (const [A, key] of [[AR, 'R'], [AL, 'L']]) {
    const q = m(a[key], b[key]);
    A.sh.rotation.set(q[0], 0, q[1]); A.el.rotation.set(q[2], 0, q[3]);
  }
  const hd = m(a.head, b.head); headG.rotation.set(hd[0] + Math.sin(t * 1.3) * 0.03, Math.sin(t * 0.7) * 0.06, hd[1]);
  const br = lerp(a.brow, b.brow, k); brow.forEach((x, i) => { x.position.y = 0.2 + br; x.rotation.z = Math.PI / 2 + (i ? -1 : 1) * br * 2; });
  const mo = k < 0.5 ? a.mouth : b.mouth; smile.visible = mo === 'smile'; oh.visible = mo === 'oh'; frown.visible = mo === 'frown';
  torso.rotation.x = lerp(a.lean, b.lean, k);
}
// pose timeline [time, pose, blend duration]
const w0 = SN[0].words, s1 = SN[1].words;
const PT = [
  [0, 'shrug', 0.01], [w0[5].t - 0.2, 'shrug', 0.01], // shrug on "ngeluh"
  [SN[1].start - 0.2, 'think', 0.7],
  [B[1] - 0.4, 'fieldpoint', 0.8], [SN[3].start + 3.0, 'idle', 0.8], [SN[3].words[10].t - 0.2, 'fieldpoint', 0.7],
  [B[2] + 0.1, 'idle', 0.6], [SN[4].words[2].t - 0.35, 'pray', 0.8], [SN[6].end - 0.2, 'idle', 0.8],
  [SN[7].start - 0.1, 'idle', 0.3], [SN[7].words[5].t - 0.3, 'thumbs', 0.6], [SN[8].start - 0.2, 'point', 0.6], [B[4] + 0.2, 'joy', 0.7],
];
function poseAt(t) {
  let i = 0; while (i < PT.length - 1 && t >= PT[i + 1][0]) i++;
  const prev = i > 0 ? PT[i - 1][1] : PT[0][1];
  const k = ease((t - PT[i][0]) / PT[i][2]);
  return [P[prev], P[PT[i][1]], k];
}
const WALK0 = SN[7].start - 0.6, WALK1 = WALK0 + 2.6;
function manAt(t) {
  // yaw: face camera; turn toward field in scene 2 (video scene index 1)
  const turnA = ease((t - (B[1] - 0.6)) / 1.0), turnB = ease((t - (B[2] - 0.3)) / 0.9);
  const turnC = ease((t - (B[3] - 0.7)) / 0.9);
  man.rotation.y = lerp(lerp(lerp(0.12, 0.0, turnA), 0.55, turnB), 0.05, turnC);
  const [a, b, k] = poseAt(t); applyPose(a, b, k, t);
  // walk out of the saung in scene 4
  const wk = clamp((t - WALK0) / (WALK1 - WALK0));
  const sm = THREE.MathUtils.smootherstep(wk, 0, 1);
  man.position.z = sm * 2.3; man.position.x = sm * 0.2;
  const walking = wk > 0 && wk < 1 ? Math.sin(Math.PI * wk) : 0;
  const ph = (t - WALK0) * 7.5;
  legs[0].rotation.x = Math.sin(ph) * 0.45 * walking; legs[1].rotation.x = -Math.sin(ph) * 0.45 * walking;
  const joyBob = PT.at(-1)[0] <= t ? Math.abs(Math.sin((t - PT.at(-1)[0]) * 5)) * 0.05 * k : 0;
  hips.position.y = 1.35 + Math.sin(t * 2.2) * 0.012 + Math.abs(Math.sin(ph)) * 0.05 * walking + joyBob;
  torso.scale.y = 1 + Math.sin(t * 2.2) * 0.008;
  // shrug bounce of shoulders
  if (t < SN[1].start) torso.position.y = Math.max(0, Math.sin((t - w0[5].t + 0.2) * 6)) * 0.04 * (t > w0[5].t - 0.2 && t < w0[5].t + 0.9 ? 1 : 0);
  else torso.position.y = 0;
  const bl = [2.3, 7.4, 11.9, 19.1, 24.9, 30.6, 35.2, 40.0, 43.9].some(x => Math.abs(t - x) < 0.07); eyes.forEach(e => e.scale.y = bl ? 0.15 : 1);
}

// ---------------------------------------------------------------- camera
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const KEYS = [ // [t, pos, look]; even index -> hold segment (linear drift), odd -> move
  [0.0, V(1.0, 2.9, 12.0), V(0.0, 2.55, 0)],
  [B[1] - 0.55, V(0.75, 2.8, 11.2), V(0.0, 2.5, 0)],
  [B[1] + 0.9, V(0.9, 3.9, 13.4), V(0.0, 1.9, 2.0)],
  [SN[3].start - 0.45, V(0.6, 3.75, 12.7), V(0.0, 1.85, 2.0)],
  [SN[3].start + 0.9, V(0.5, 3.0, 11.4), V(0.0, 3.3, 1.0)],
  [B[2] - 0.55, V(0.4, 2.95, 11.1), V(0.0, 3.25, 1.0)],
  [B[2] + 0.75, V(-2.2, 2.3, 8.6), V(0.0, 2.5, 0)],
  [B[3] - 0.55, V(-1.6, 2.35, 7.5), V(0.0, 2.5, 0)],
  [B[3] + 0.85, V(1.6, 3.0, 13.8), V(0.4, 3.5, -6)],
  [B[4] + 3.6, V(1.3, 2.95, 13.0), V(0.4, 3.45, -6)],
];
function camAt(t) {
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const [t0, p0, l0] = KEYS[i], [t1, p1, l1] = KEYS[i + 1];
  const u = clamp((t - t0) / (t1 - t0));
  const kk = i % 2 === 0 ? u : THREE.MathUtils.smootherstep(u, 0, 1);
  cam.position.lerpVectors(p0, p1, kk);
  cam.lookAt(new THREE.Vector3().lerpVectors(l0, l1, kk));
}

// ---------------------------------------------------------------- 2D overlay
const ACC = ['#c8553d', '#2a8c9a', '#d19a2a'];
function rrect(x, y, w, h, r) { g2.beginPath(); g2.moveTo(x + r, y); g2.arcTo(x + w, y, x + w, y + h, r); g2.arcTo(x + w, y + h, x, y + h, r); g2.arcTo(x, y + h, x, y, r); g2.arcTo(x, y, x + w, y, r); g2.closePath(); }
const layoutCache = {};
function layout(si) {
  if (layoutCache[si]) return layoutCache[si];
  const words = SN[si].words, maxW = 860; let fs = 76, lines;
  for (; fs >= 54; fs -= 2) {
    g2.font = `${fs}px Kalam`; lines = [[]]; let w = 0;
    for (const wd of words) { const ww = g2.measureText(wd.w + ' ').width; if (w + ww > maxW && lines.at(-1).length) { lines.push([]); w = 0; } lines.at(-1).push({ ...wd, ww }); w += ww; }
    if (lines.length <= 4) break;
  }
  return (layoutCache[si] = { fs, lh: fs * 1.28, lines, h: lines.length * fs * 1.28 });
}
function wavy(x0, x1, y, col, frac) {
  g2.strokeStyle = col; g2.lineWidth = 6; g2.lineCap = 'round'; g2.beginPath();
  const xe = x0 + (x1 - x0) * frac;
  for (let x = x0; x <= xe; x += 4) { const yy = y + Math.sin((x - x0) / 14) * 3.5; x === x0 ? g2.moveTo(x, yy) : g2.lineTo(x, yy); }
  g2.stroke();
}
const AYAT = 'وَنَزَّلۡنَا مِنَ ٱلسَّمَآءِ مَآءٗ مُّبَٰرَكٗا فَأَنۢبَتۡنَا بِهِۦ جَنَّـٰتٖ'.replace(/ٞ/g, 'ࣱ');
function chip(t) {
  g2.save(); g2.globalAlpha = 1; g2.shadowColor = 'rgba(0,0,0,0.25)'; g2.shadowBlur = 14; g2.shadowOffsetY = 4;
  g2.drawImage(logo, 50, 66, 104, 104); g2.restore();
  g2.save(); g2.font = '30px PopSB';
  const lbl = 'Belajar Sejarah Islam'; const lw = g2.measureText(lbl).width;
  rrect(170, 94, lw + 44, 50, 25); g2.fillStyle = 'rgba(251,246,234,0.94)'; g2.fill();
  g2.fillStyle = '#4a3121'; g2.fillText(lbl, 192, 130);
  g2.font = '28px PopXB'; const tw = g2.measureText('HIKMAH PAGI').width;
  rrect(W - 60 - tw - 40, 96, tw + 40, 46, 23); g2.fillStyle = '#2f7d5b'; g2.fill();
  g2.fillStyle = '#fff'; g2.fillText('HIKMAH PAGI', W - 60 - tw - 20, 130); g2.restore();
}
function vignette() {
  const vg = g2.createRadialGradient(W / 2, H * 0.52, H * 0.3, W / 2, H * 0.52, H * 0.8);
  vg.addColorStop(0, 'rgba(15,25,30,0)'); vg.addColorStop(1, 'rgba(15,25,30,0.38)');
  g2.fillStyle = vg; g2.fillRect(0, 0, W, H);
}
function thumbOverlay() {
  vignette(); chip(0);
  const cx = 70, cy = 300, cw = W - 140;
  g2.save(); g2.shadowColor = 'rgba(0,0,0,0.35)'; g2.shadowBlur = 30; g2.shadowOffsetY = 10;
  rrect(cx, cy, cw, 520, 40); g2.fillStyle = 'rgba(252,247,236,0.97)'; g2.fill(); g2.restore();
  g2.save(); g2.textAlign = 'center'; g2.font = '108px PopXB';
  const L = [[['Hujan turun,', '#2a1f16']], [['kamu ', '#2a1f16'], ['ngeluh', '#c8553d']], [['atau ', '#2a1f16'], ['berdoa?', '#2a8c9a']]];
  L.forEach((ln, i) => {
    const tw = ln.reduce((s, [w]) => s + g2.measureText(w).width, 0); let x = W / 2 - tw / 2; g2.textAlign = 'left';
    ln.forEach(([w, c]) => { g2.fillStyle = c; g2.fillText(w, x, cy + 150 + i * 140); x += g2.measureText(w).width; });
  });
  g2.font = '38px PopSB'; const s = 'Hikmah Pagi  •  HR. Bukhari 1032'; const sw = g2.measureText(s).width + 70;
  rrect(W / 2 - sw / 2, cy + 560, sw, 76, 38); g2.fillStyle = '#2f7d5b'; g2.fill(); g2.fillStyle = '#fff'; g2.textAlign = 'center'; g2.fillText(s, W / 2, cy + 611);
  g2.restore();
}
function drawOverlay(t) {
  g2.clearRect(0, 0, W, H);
  if (t < B[0]) { thumbOverlay(); return; }
  vignette(); chip(t);
  let si = -1;
  for (let i = 0; i < SN.length; i++) if (t >= SN[i].start - 0.12) si = i;
  const cardTop = 230;
  if (si >= 0 && t < B[4] + 0.1) {
    const L = layout(si); const pad = 46, cw = 960, ch = L.h + pad * 2 - 10, cx = (W - cw) / 2, cy = cardTop;
    const st = SN[si].start - 0.12, en = si < SN.length - 1 ? SN[si + 1].start - 0.12 : B[4] + 0.1;
    const inn = eo((t - st) / 0.28), out = clamp((t - (en - 0.32)) / 0.3);
    const a = inn * (1 - out);
    g2.save(); g2.globalAlpha = a; g2.translate(0, (1 - inn) * -30 + out * -20);
    g2.shadowColor = 'rgba(20,30,35,0.35)'; g2.shadowBlur = 34; g2.shadowOffsetY = 12;
    rrect(cx, cy, cw, ch, 34); g2.fillStyle = 'rgba(252,247,236,0.96)'; g2.fill(); g2.shadowColor = 'transparent';
    g2.strokeStyle = 'rgba(74,49,33,0.18)'; g2.lineWidth = 3; rrect(cx + 12, cy + 12, cw - 24, ch - 24, 26); g2.stroke();
    g2.font = `${L.fs}px Kalam`; g2.textBaseline = 'alphabetic';
    let ki = 0;
    L.lines.forEach((ln, li) => {
      const tw = ln.reduce((s, w) => s + w.ww, 0) - g2.measureText(' ').width;
      let x = (W - tw) / 2; const y = cy + pad + L.fs * 0.95 + li * L.lh;
      ln.forEach((w) => {
        const t0 = w.t; const q = eo((t - t0) / 0.22);
        const col = w.key ? ACC[(si + ki++) % 3] : '#2a1f16';
        if (q > 0) {
          g2.save(); g2.globalAlpha = a * q; g2.fillStyle = col; g2.fillText(w.w, x, y + (1 - q) * 12); g2.restore();
          if (w.key) { const u = clamp((t - t0 - 0.12) / 0.35); if (u > 0) { g2.save(); g2.globalAlpha = a; wavy(x, x + g2.measureText(w.w).width, y + L.fs * 0.2, col, eo(u)); g2.restore(); } }
        }
        x += w.ww;
      });
    });
    g2.restore();
    const below = cy + ch + 40;
    // Qur'an card under the translation sentence
    if (si === 3) {
      const q = eo((t - (SN[3].start + 0.05)) / 0.45) * (1 - out);
      if (q > 0) {
        g2.save(); g2.globalAlpha = q; g2.translate(0, (1 - q) * 30);
        const ah = 250, ax = 90, aw = W - 180, ay = below + 20;
        g2.shadowColor = 'rgba(20,30,35,0.35)'; g2.shadowBlur = 30; g2.shadowOffsetY = 10;
        rrect(ax, ay, aw, ah, 28); g2.fillStyle = 'rgba(255,251,240,0.97)'; g2.fill(); g2.shadowColor = 'transparent';
        g2.strokeStyle = '#d19a2a'; g2.lineWidth = 5; g2.stroke();
        g2.font = '30px PopSB'; const lb = 'QS. Qaf : 9'; const lw = g2.measureText(lb).width + 60;
        rrect(W / 2 - lw / 2, ay - 27, lw, 54, 27); g2.fillStyle = '#2f7d5b'; g2.fill();
        g2.fillStyle = '#fff'; g2.textAlign = 'center'; g2.fillText(lb, W / 2, ay + 11);
        g2.direction = 'rtl'; g2.fillStyle = '#2a1f16';
        let fsA = 64; g2.font = `${fsA}px AmiriQ`;
        // split into two lines (4 + 4 words)
        const aw4 = AYAT.split(' '); const l1 = aw4.slice(0, 4).join(' '), l2 = aw4.slice(4).join(' ');
        while (Math.max(g2.measureText(l1).width, g2.measureText(l2).width) > aw - 80 && fsA > 40) { fsA -= 2; g2.font = `${fsA}px AmiriQ`; }
        g2.fillText(l1, W / 2, ay + 105); g2.fillText(l2, W / 2, ay + 205);
        g2.restore();
      }
    }
    // dalil pill after "diriwayatkan Bukhari"
    if (SN[si].pill) {
      const t0 = SN[si].end - 2.3; const q = clamp((t - t0) / 0.35) * (1 - out);
      if (q > 0) {
        const sp = q < 1 ? 1 + Math.sin(q * Math.PI) * 0.12 : 1;
        g2.save(); g2.font = '42px PopSB'; const pw = g2.measureText(SN[si].pill).width + 80, ph = 84;
        g2.translate(W / 2, below + 50); g2.scale(sp * eo(q), sp * eo(q));
        g2.shadowColor = 'rgba(0,0,0,0.25)'; g2.shadowBlur = 18; g2.shadowOffsetY = 6;
        rrect(-pw / 2, -ph / 2, pw, ph, 42); g2.fillStyle = '#2f7d5b'; g2.fill(); g2.shadowColor = 'transparent';
        g2.fillStyle = '#ffffff'; g2.textAlign = 'center'; g2.fillText(SN[si].pill, 0, 15); g2.restore();
      }
    }
  }
  // comment bubble on "Tulis di komentar"
  {
    const t0 = SN[8].words[5].t - 0.1, q = clamp((t - t0) / 0.4), out = clamp((t - (B[4] - 0.2)) / 0.3);
    if (q > 0 && out < 1) {
      const sp = (q < 1 ? 1 + Math.sin(q * Math.PI) * 0.15 : 1) * eo(q);
      g2.save(); g2.globalAlpha = 1 - out; g2.translate(760, 1080 + Math.sin(t * 2.4) * 8); g2.scale(sp, sp);
      g2.shadowColor = 'rgba(0,0,0,0.25)'; g2.shadowBlur = 18; g2.shadowOffsetY = 6;
      rrect(-150, -95, 300, 170, 40); g2.fillStyle = '#ffffff'; g2.fill();
      g2.beginPath(); g2.moveTo(-90, 70); g2.lineTo(-140, 130); g2.lineTo(-30, 72); g2.closePath(); g2.fill(); g2.shadowColor = 'transparent';
      for (let k = 0; k < 3; k++) { const bq = clamp((t - t0 - 0.3 - k * 0.15) / 0.2); g2.fillStyle = ACC[k]; g2.beginPath(); g2.arc(-70 + k * 70, -10 + Math.sin(t * 6 + k) * 6 * bq, 20 * eo(bq), 0, 7); g2.fill(); }
      g2.restore();
    }
  }
  // end card
  if (t > B[4]) {
    const q = eo((t - B[4]) / 0.5);
    g2.save(); g2.globalAlpha = q; g2.translate(0, (1 - q) * 40);
    const cw = 900, chh = 430, cx = (W - cw) / 2, cy = 330;
    g2.shadowColor = 'rgba(20,30,35,0.35)'; g2.shadowBlur = 34; g2.shadowOffsetY = 12;
    rrect(cx, cy, cw, chh, 40); g2.fillStyle = 'rgba(252,247,236,0.97)'; g2.fill(); g2.shadowColor = 'transparent';
    g2.drawImage(logo, W / 2 - 60, cy + 40, 120, 120);
    g2.textAlign = 'center'; g2.fillStyle = '#2a1f16'; g2.font = '64px Kalam'; g2.fillText('Terima kasih telah menyimak', W / 2, cy + 245);
    const q2 = eo((t - B[4] - 0.45) / 0.4);
    g2.globalAlpha = q * q2; g2.font = '40px PopSB'; const s = 'Tulis jawabanmu di komentar'; const sw = g2.measureText(s).width + 70;
    rrect(W / 2 - sw / 2, cy + 300, sw, 80, 40); g2.fillStyle = '#c8553d'; g2.fill(); g2.fillStyle = '#fff'; g2.fillText(s, W / 2, cy + 354);
    g2.restore();
  }
}

// ---------------------------------------------------------------- frame
window.renderAt = (t) => {
  const tt = Math.max(t, B[0] + 1.6); // thumbnail shows the scene as it looks a moment in
  const T = t < B[0] ? tt : t;
  charT = T; camAt(T); manAt(T);
  // weather: heavy rain -> gentler during the doa -> stops, sun + rainbow in the last scene
  const rainAmt = 1 - 0.45 * ease((T - (B[2] + 0.5)) / 2.5) - 0.55 * ease((T - (B[3] - 0.4)) / 2.6);
  const clear = ease((T - (B[3] - 0.6)) / 3.2);
  skyU.uC.value = clear;
  S.fog.color.copy(FOG0).lerp(FOG1, clear);
  sun.intensity = 0.7 + 2.0 * clear; hemi.intensity = 1.35 + 0.25 * clear;
  R.toneMappingExposure = 1.0 + 0.1 * clear;
  rainM.opacity = 0.75 * clamp(rainAmt);
  rain.visible = rainAmt > 0.01;
  for (let i = 0; i < NR; i++) {
    const d = rainD[i]; const y = 14 - ((T * d.sp + d.ph * d.sp) % 15);
    const o = i * 6; rainPos[o] = d.x; rainPos[o + 1] = y; rainPos[o + 2] = d.z;
    rainPos[o + 3] = d.x + 0.04; rainPos[o + 4] = y + d.len; rainPos[o + 5] = d.z;
  }
  rainG.attributes.position.needsUpdate = true;
  ripples.forEach(r => { const u = (T * 0.9 + r.ph) % 1; r.ring.scale.setScalar(0.05 + u * r.r); r.m.opacity = (1 - u) * 0.6 * clamp(rainAmt); });
  // sprouts grow in scene 2, then fuller on "Kami tumbuhkan"
  const grow2 = SN[3].words[10].t - 0.2;
  sprouts.forEach(s => {
    const g1 = eo((T - (B[1] + 0.3 + s.d * 1.6)) / 0.9), g2_ = eo((T - (grow2 + s.d * 1.0)) / 0.9);
    const sc = 0.05 + 0.6 * g1 + 0.35 * g2_;
    s.g.scale.set(sc, sc, sc); s.g.rotation.z = Math.sin(T * 1.6 + s.ph) * 0.06 * g1;
  });
  trees.forEach(tr => {
    tr.crown.rotation.z = Math.sin(T * 1.2 + tr.ph) * 0.025; tr.crown.rotation.x = Math.cos(T * 0.9 + tr.ph) * 0.02;
    if (tr.grow) { const k = eo((T - (grow2 + 0.4 + tr.ph * 0.08)) / 1.4); const s = 0.35 + 0.65 * k; tr.g.scale.set(s, s, s); }
  });
  bow.forEach((m, i) => m.opacity = 0.42 * ease((T - (B[3] + 0.8 + i * 0.06)) / 2.2));
  R.render(S, cam); drawOverlay(t); return true;
};
window.ready = true;
