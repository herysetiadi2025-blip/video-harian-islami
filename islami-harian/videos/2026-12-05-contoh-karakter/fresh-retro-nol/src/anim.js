
// ================================================================ character placement + pose timeline
man.position.set(0.62, STAGE_Y, 0.6);
MAP.position.set(-0.6, 3.15, -4.3); MAP.scale.setScalar(0.85);
const PT = [
  [0, 'think', 0.01], [T_NOL - 0.3, 'point', 0.5], [T_CERITA - 0.35, 'joy', 0.5],
  [B[1] - 0.2, 'idle', 0.5], [T_EROPA - 0.35, 'fieldpoint', 0.55], [T_KHW - 0.35, 'read', 0.55],
  [T_BAGHDAD - 0.35, 'point', 0.5], [B[4] - 0.1, 'joy', 0.5],
];
function poseAt(t) {
  let i = 0; while (i < PT.length - 1 && t >= PT[i + 1][0]) i++;
  const prev = i > 0 ? PT[i - 1][1] : PT[0][1];
  return [P[prev], P[PT[i][1]], ease((t - PT[i][0]) / PT[i][2])];
}
function applyPose(a, b, k, t) {
  const m = (u, v) => u.map((x, i) => lerp(x, v[i], k));
  for (const [A, key] of [[AR, 'R'], [AL, 'L']]) { const q = m(a[key], b[key]); A.sh.rotation.set(q[0], 0, q[1]); A.el.rotation.set(q[2], 0, q[3]); }
  const hd = m(a.head, b.head); headG.rotation.set(hd[0] + Math.sin(t * 1.3) * 0.03, Math.sin(t * 0.7) * 0.06, hd[1]);
  const br = lerp(a.brow, b.brow, k); brow.forEach((x) => { x.position.y = 0.2 + br; });
  const mo = k < 0.5 ? a.mouth : b.mouth; smile.visible = mo === 'smile'; oh.visible = mo === 'oh'; frown.visible = mo === 'frown';
  torso.rotation.x = lerp(a.lean, b.lean, k);
}
function manAt(t) {
  // yaw: faces the floating zero (left) in part 1, turns toward the map (back-left) for "Eropa", back to camera at the end
  const y1 = lerp(-0.25, -0.55, ease((t - T_NOL + 0.4) / 0.6));
  const y2 = lerp(y1, -0.85, ease((t - T_EROPA + 0.4) / 0.7));
  const y3 = lerp(y2, -0.2, ease((t - T_KHW + 0.4) / 0.6));
  const y4 = lerp(y3, -0.75, ease((t - T_BAGHDAD + 0.4) / 0.6));
  man.rotation.y = lerp(y4, -0.1, ease((t - B[4] + 0.2) / 0.6));
  const [a, b, k] = poseAt(t); applyPose(a, b, k, t);
  const hop = (t0) => Math.max(0, Math.sin(Math.PI * clamp((t - t0) / 0.45))) * 0.14;
  hips.position.y = 1.35 + Math.sin(t * 2.2) * 0.012 + hop(T_CERITA) + hop(B[4] + 0.1);
  torso.scale.y = 1 + Math.sin(t * 2.2) * 0.008;
  const bl = [2.0, 5.4, 8.9, 12.7].some(x => Math.abs(t - x) < 0.07); eyes.forEach(e => e.scale.y = bl ? 0.15 : 1);
}
// ================================================================ camera: never still, smootherstep moves + slow drift
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const KEYS = [
  [0, V(0.3, 3.0, 9.8), V(0.0, 3.25, 0)], [T_NOL - 0.3, V(0.25, 3.0, 9.5), V(0.0, 3.25, 0)],
  [T_NOL + 0.9, V(-0.05, 3.05, 8.9), V(-0.1, 3.25, 0.3)], [B[1] - 0.1, V(-0.1, 3.05, 8.6), V(-0.1, 3.25, 0.3)],
  [T_EROPA + 0.4, V(-0.45, 3.3, 9.6), V(-0.35, 3.55, -1.5)], [T_KHW - 0.1, V(-0.4, 3.3, 9.3), V(-0.35, 3.55, -1.5)],
  [T_BAGHDAD + 0.6, V(-0.2, 3.25, 9.0), V(-0.2, 3.55, -1.0)], [TL.dur, V(-0.1, 3.2, 8.7), V(-0.1, 3.55, -0.6)],
];
function camAt(t) {
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const [t0, p0, l0] = KEYS[i], [t1, p1, l1] = KEYS[i + 1];
  const u = clamp((t - t0) / (t1 - t0)); const kk = i % 2 === 0 ? u : THREE.MathUtils.smootherstep(u, 0, 1);
  cam.position.lerpVectors(p0, p1, kk); cam.position.x += Math.sin(t * 0.5) * 0.06; cam.position.y += Math.sin(t * 0.37) * 0.03;
  cam.lookAt(new THREE.Vector3().lerpVectors(l0, l1, kk));
  const pk = Math.max(...KW.map(k => Math.sin(Math.PI * clamp((t - k + 0.15) / 0.9))));
  cam.fov = 40 - 2.0 * pk; cam.updateProjectionMatrix();
}
// ================================================================ props
function propsAt(t) {
  const z = back((t - T_NOL + 0.1) / 0.55) * (1 - ease((t - B[1] + 0.3) / 0.8)); zero.visible = z > 0.002; ZERO.scale.setScalar(Math.max(0.001, z * 0.7));
  ZERO.rotation.y = t * 1.2; ZERO.position.y = 3.05 + Math.sin(t * 1.6) * 0.06;
  zLight.intensity = 3 * eo((t - T_NOL) / 0.4) * (1 - 0.6 * clamp((t - B[1]) / 0.8));
  NUMS.forEach((sp, i) => {
    const k = eo((t - T_NOL - 0.35 - i * 0.12) / 0.4); sp.visible = k > 0.01; sp.material.opacity = k * (1 - clamp((t - B[1] + 0.3) / 0.8));
    const a = t * 0.8 + i / 9 * Math.PI * 2; sp.position.set(ZERO.position.x + Math.cos(a) * 0.7 * k, ZERO.position.y + Math.sin(a * 2) * 0.15, ZERO.position.z + Math.sin(a) * 0.7 * k);
  });
  // route grows Baghdad -> Eropa on "Eropa", the dot travels along it
  const r = ease((t - T_EROPA + 0.5) / 1.3); const ic = route.geometry.index.count;
  route.geometry.setDrawRange(0, Math.floor(ic * r / 6) * 6); route.visible = r > 0.01;
  dot.visible = r > 0.01 && r < 0.999 || t > T_EROPA + 0.8; dot.position.copy(curve.getPoint(r)); dot.position.z = 0.12;
  dot.scale.setScalar(1 + 0.25 * Math.sin(t * 6));
  pinE.scale.setScalar(1 + 0.5 * Math.sin(Math.PI * clamp((t - T_EROPA - 0.6) / 0.5)));
  pinB.scale.setScalar(1 + 0.6 * Math.sin(Math.PI * clamp((t - T_BAGHDAD) / 0.5)) + 0.08 * Math.sin(t * 4));
  // book page turns on "Al-Khawarizmi"
  pgR.rotation.z = Math.PI * ease((t - T_KHW + 0.2) / 0.7) * 0 + Math.sin(Math.PI * ease((t - T_KHW + 0.2) / 0.8)) * 0.9;
  lampL.intensity = 6 + Math.sin(t * 7.3) * 0.35 + Math.sin(t * 3.1) * 0.25;
  dust.forEach(d => d.m.position.set(d.x + Math.sin(t * d.sp * 3 + d.ph) * 0.3, d.y + ((t * d.sp + d.ph) % 1.5) - 0.75, d.z));
}
// ================================================================ 2D overlay (text card synced to the VO, retro paper look)
const ACC = ['#b0322a', '#2e6b4f', '#b7831f'];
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
function wavy(x0, x1, y, col, frac) { g2.strokeStyle = col; g2.lineWidth = 6; g2.lineCap = 'round'; g2.beginPath(); const xe = x0 + (x1 - x0) * frac;
  for (let x = x0; x <= xe; x += 4) { const yy = y + Math.sin((x - x0) / 14) * 3.5; x === x0 ? g2.moveTo(x, yy) : g2.lineTo(x, yy); } g2.stroke(); }
function chip() {
  g2.save(); g2.shadowColor = 'rgba(0,0,0,0.3)'; g2.shadowBlur = 14; g2.shadowOffsetY = 4; g2.drawImage(logo, 50, 66, 104, 104); g2.restore();
  g2.save(); g2.font = '30px PopSB'; const lbl = 'Belajar Sejarah Islam'; const lw = g2.measureText(lbl).width;
  rrect(170, 94, lw + 44, 50, 25); g2.fillStyle = 'rgba(244,232,204,0.95)'; g2.fill(); g2.fillStyle = '#4a3121'; g2.fillText(lbl, 192, 130);
  g2.font = '28px PopXB'; const tag = 'TAHUKAH KAMU'; const tw = g2.measureText(tag).width;
  rrect(W - 60 - tw - 40, 96, tw + 40, 46, 23); g2.fillStyle = '#8e2a2a'; g2.fill(); g2.fillStyle = '#fff'; g2.fillText(tag, W - 60 - tw - 20, 130); g2.restore();
}
// film look: warm vignette + per-frame grain + soft gate flicker (deterministic per frame)
const grainC = document.createElement('canvas'); grainC.width = 270; grainC.height = 480; const gx = grainC.getContext('2d'); const gid = gx.createImageData(270, 480);
function film(t) {
  const vg = g2.createRadialGradient(W / 2, H * 0.5, H * 0.28, W / 2, H * 0.5, H * 0.78);
  vg.addColorStop(0, 'rgba(40,22,8,0)'); vg.addColorStop(1, 'rgba(40,22,8,0.42)'); g2.fillStyle = vg; g2.fillRect(0, 0, W, H);
  let s = (Math.floor(t * 30) * 7919 + 13) % 2147483647; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < gid.data.length; i += 4) { const v = r() * 255; gid.data[i] = gid.data[i + 1] = gid.data[i + 2] = v; gid.data[i + 3] = 255; }
  gx.putImageData(gid, 0, 0); g2.save(); g2.globalAlpha = 0.05; g2.globalCompositeOperation = 'overlay'; g2.drawImage(grainC, 0, 0, W, H); g2.restore();
  g2.fillStyle = `rgba(255,236,200,${0.025 + 0.02 * Math.sin(t * 23)})`; g2.fillRect(0, 0, W, H);
}
function thumbOverlay() {
  film(0); chip();
  const cx = 70, cy = 200, cw = W - 140;
  g2.save(); g2.shadowColor = 'rgba(0,0,0,0.4)'; g2.shadowBlur = 30; g2.shadowOffsetY = 10;
  rrect(cx, cy, cw, 520, 40); g2.fillStyle = 'rgba(246,236,212,0.97)'; g2.fill(); g2.restore();
  g2.save(); g2.font = '100px PopXB';
  const L = [[['Angka ', '#2a1f16'], ['NOL', '#b7831f']], [['punya cerita', '#2a1f16']], [['dari ', '#2a1f16'], ['Baghdad?', '#b0322a']]];
  L.forEach((ln, i) => { const tw = ln.reduce((s, [w]) => s + g2.measureText(w).width, 0); let x = W / 2 - tw / 2;
    ln.forEach(([w, c]) => { g2.fillStyle = c; g2.fillText(w, x, cy + 150 + i * 140); x += g2.measureText(w).width; }); });
  g2.font = '38px PopSB'; const s = 'Tahukah Kamu  •  Sejarah Ilmu'; const sw = g2.measureText(s).width + 70;
  rrect(W / 2 - sw / 2, cy + 560, sw, 76, 38); g2.fillStyle = '#8e2a2a'; g2.fill(); g2.fillStyle = '#fff'; g2.textAlign = 'center'; g2.fillText(s, W / 2, cy + 611);
  g2.restore();
}
function drawOverlay(t) {
  g2.clearRect(0, 0, W, H);
  if (t < B[0]) { thumbOverlay(); return; }
  film(t); chip();
  let si = -1; for (let i = 0; i < SN.length; i++) if (t >= SN[i].start - 0.35) si = i;
  const cardTop = 230;
  if (si >= 0 && t < B[4]) {
    const L = layout(si); const pad = 46, cw = 960, ch = L.h + pad * 2 - 10, cx = (W - cw) / 2, cy = cardTop;
    const st = SN[si].start - 0.35, en = si < SN.length - 1 ? SN[si + 1].start - 0.25 : B[4] - 0.05;
    const inn = eo((t - st) / 0.5), out = clamp((t - (en - 0.6)) / 0.6); const a = inn * (1 - out);
    g2.save(); g2.globalAlpha = a; g2.translate(0, (1 - inn) * -30 + out * -20);
    g2.shadowColor = 'rgba(30,18,8,0.45)'; g2.shadowBlur = 34; g2.shadowOffsetY = 12;
    rrect(cx, cy, cw, ch, 34); g2.fillStyle = 'rgba(246,236,212,0.97)'; g2.fill(); g2.shadowColor = 'transparent';
    g2.strokeStyle = 'rgba(110,70,35,0.35)'; g2.lineWidth = 3; g2.setLineDash([14, 10]); rrect(cx + 12, cy + 12, cw - 24, ch - 24, 26); g2.stroke(); g2.setLineDash([]);
    g2.font = `${L.fs}px Kalam`; g2.textBaseline = 'alphabetic'; let ki = 0;
    L.lines.forEach((ln, li) => {
      const tw = ln.reduce((s, w) => s + w.ww, 0) - g2.measureText(' ').width; let x = (W - tw) / 2; const y = cy + pad + L.fs * 0.95 + li * L.lh;
      ln.forEach((w) => {
        const t0 = w.t; const q = eo((t - t0) / 0.22); const col = w.key ? ACC[(si + ki++) % 3] : '#2a1f16';
        if (q > 0) {
          g2.save(); g2.globalAlpha = a * q; g2.fillStyle = col;
          if (w.key) g2.translate(0, -16 * Math.sin(Math.PI * clamp((t - t0) / 0.5)));
          g2.fillText(w.w, x, y + (1 - q) * 12); g2.restore();
          if (w.key) { const u = clamp((t - t0 - 0.12) / 0.35); if (u > 0) { g2.save(); g2.globalAlpha = a; wavy(x, x + g2.measureText(w.w).width, y + L.fs * 0.2, col, eo(u)); g2.restore(); } }
        }
        x += w.ww;
      });
    });
    g2.restore();
  }
  if (t > B[4] + 0.05) {
    const q = eo((t - B[4] - 0.05) / 0.5);
    g2.save(); g2.globalAlpha = q; g2.translate(0, (1 - q) * 40);
    const cw = 900, chh = 430, cx = (W - cw) / 2, cy = 330;
    g2.shadowColor = 'rgba(30,18,8,0.45)'; g2.shadowBlur = 34; g2.shadowOffsetY = 12;
    rrect(cx, cy, cw, chh, 40); g2.fillStyle = 'rgba(246,236,212,0.97)'; g2.fill(); g2.shadowColor = 'transparent';
    g2.drawImage(logo, W / 2 - 60, cy + 40, 120, 120);
    g2.textAlign = 'center'; g2.fillStyle = '#2a1f16'; g2.font = '64px Kalam'; g2.fillText('Terima kasih telah menyimak', W / 2, cy + 245);
    const q2 = eo((t - B[4] - 0.45) / 0.4); g2.globalAlpha = q * q2; g2.font = '40px PopSB'; const s = 'Follow untuk kisah berikutnya'; const sw = g2.measureText(s).width + 70;
    rrect(W / 2 - sw / 2, cy + 300, sw, 80, 40); g2.fillStyle = '#8e2a2a'; g2.fill(); g2.fillStyle = '#fff'; g2.fillText(s, W / 2, cy + 354);
    g2.restore();
  }
}
window.renderAt = (t) => {
  const T = t < B[0] ? T_BAGHDAD + 0.5 : t;
  charT = T; camAt(T); manAt(T); propsAt(T);
  R.render(S, cam); drawOverlay(t); return true;
};
window.ready = true;
