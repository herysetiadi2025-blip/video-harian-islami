
// ================================================================ 2D overlay: comic text card synced to VO + impact bursts with speed lines (today's upgrade)
const ACC = ['#e3262f', '#1f7a8c', '#d9820f'];
function rrect(x, y, w, h, r) { g2.beginPath(); g2.moveTo(x + r, y); g2.arcTo(x + w, y, x + w, y + h, r); g2.arcTo(x + w, y + h, x, y + h, r); g2.arcTo(x, y + h, x, y, r); g2.arcTo(x, y, x + w, y, r); g2.closePath(); }
const layoutCache = {};
function layout(si) {
  if (layoutCache[si]) return layoutCache[si];
  const words = SN[si].words, maxW = 860; let fs = 76, lines;
  for (; fs >= 54; fs -= 2) {
    g2.font = `${fs}px Kalam`; lines = [[]]; let w = 0;
    for (const wd of words) { const ww = g2.measureText(wd.w + ' ').width; if (w + ww > maxW && lines.at(-1).length) { lines.push([]); w = 0; } lines.at(-1).push({ ...wd, ww }); w += ww; }
    if (lines.length <= 3) break;
  }
  return (layoutCache[si] = { fs, lh: fs * 1.28, lines, h: lines.length * fs * 1.28 });
}
function wavy(x0, x1, y, col, frac) { g2.strokeStyle = col; g2.lineWidth = 6; g2.lineCap = 'round'; g2.beginPath(); const xe = x0 + (x1 - x0) * frac;
  for (let x = x0; x <= xe; x += 4) { const yy = y + Math.sin((x - x0) / 14) * 3.5; x === x0 ? g2.moveTo(x, yy) : g2.lineTo(x, yy); } g2.stroke(); }
function comicBox(x, y, w, h, r, fill) {
  g2.save(); g2.fillStyle = '#1d1b1a'; rrect(x + 10, y + 12, w, h, r); g2.fill();
  rrect(x, y, w, h, r); g2.fillStyle = fill; g2.fill(); g2.lineWidth = 6; g2.strokeStyle = '#1d1b1a'; g2.stroke(); g2.restore();
}
function chip() {
  g2.save(); g2.shadowColor = 'rgba(0,0,0,0.3)'; g2.shadowBlur = 14; g2.shadowOffsetY = 4; g2.drawImage(logo, 50, 66, 104, 104); g2.restore();
  g2.save(); g2.font = '30px PopSB'; const lbl = 'Belajar Sejarah Islam'; const lw = g2.measureText(lbl).width;
  rrect(170, 94, lw + 44, 50, 25); g2.fillStyle = 'rgba(255,250,240,0.95)'; g2.fill(); g2.fillStyle = '#4a3121'; g2.fillText(lbl, 192, 130);
  g2.font = '28px PopXB'; const tag = 'HIKMAH PAGI'; const tw = g2.measureText(tag).width;
  rrect(W - 60 - tw - 40, 96, tw + 40, 46, 23); g2.fillStyle = '#2e7d4f'; g2.fill(); g2.fillStyle = '#fff'; g2.fillText(tag, W - 60 - tw - 20, 130); g2.restore();
}
// halftone corners (comic print feel)
const htC = document.createElement('canvas'); htC.width = W; htC.height = H; { const x = htC.getContext('2d');
  for (let yy = 0; yy < H; yy += 26) for (let xx = (yy / 26) % 2 ? 13 : 0; xx < W; xx += 26) {
    const dx = (xx - W / 2) / (W / 2), dy = (yy - H * 0.55) / (H * 0.55); const d = Math.sqrt(dx * dx * 0.8 + dy * dy);
    const r = clamp((d - 0.72) / 0.45) * 7; if (r > 0.3) { x.fillStyle = 'rgba(29,27,26,0.16)'; x.beginPath(); x.arc(xx, yy, r, 0, 7); x.fill(); } } }
// impact bursts: [time, text, fill, x, y, rot]
const BURSTS = [
  [T_KARTU, 'KARTU MERAH!', '#e3262f', 330, 1060, -0.12], [T_KETAWA, 'HAHAHA!', '#ffb703', 330, 1050, 0.1],
  [T_EMOSI, 'EMOSI!', '#e3262f', 300, 1020, -0.1], [T_HILANG + 0.05, 'BRUKK!', '#fb8500', 340, 1240, 0.08],
  [T_KUAT, 'KUAT?', '#219ebc', 310, 1010, -0.08], [T_BUKAN, 'BUKAN!', '#e3262f', 330, 1060, 0.1],
  [T_MENGUASAI, 'TENANG', '#2e9e6b', 300, 1000, -0.06], [T_MELEDAK, 'BOOM?', '#e3262f', 320, 1040, 0.1],
  [T_10 - 0.1, '10 DETIK', '#219ebc', 330, 1000, -0.08],
];
function star(cx, cy, r1, r2, n, rot) { g2.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i / (n * 2) * Math.PI * 2, r = i % 2 ? r2 : r1; g2.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.78); } g2.closePath(); }
function bursts(t) {
  for (const [t0, txt, col, bx, by, rot] of BURSTS) {
    const dt = t - t0; if (dt < -0.05 || dt > 1.45) continue;
    const kin = back(dt / 0.32), kout = 1 - clamp((dt - 1.0) / 0.45), a = clamp(dt / 0.12 + 0.4) * kout;
    // speed lines radiating from the burst (fade in/out, never a hard cut)
    const sl = Math.sin(Math.PI * clamp(dt / 0.7));
    if (sl > 0.01) { g2.save(); g2.globalAlpha = 0.35 * sl; g2.strokeStyle = '#1d1b1a'; g2.lineCap = 'round';
      for (let i = 0; i < 26; i++) { const ang = i / 26 * Math.PI * 2 + 0.11 * i, r0 = 220 + (i * 37) % 70, r1 = r0 + 90 + (i * 53) % 120 + 60 * sl;
        g2.lineWidth = 3 + (i % 3) * 2; g2.beginPath(); g2.moveTo(bx + Math.cos(ang) * r0, by + Math.sin(ang) * r0 * 0.85); g2.lineTo(bx + Math.cos(ang) * r1, by + Math.sin(ang) * r1 * 0.85); g2.stroke(); }
      g2.restore(); }
    g2.save(); g2.globalAlpha = a; g2.translate(bx, by + Math.sin(t * 6) * 4); g2.rotate(rot + Math.sin(t * 3) * 0.02); const s = Math.max(0.001, kin); g2.scale(s, s);
    g2.font = '64px PopXB'; const tw = g2.measureText(txt).width; const r1 = Math.max(150, tw * 0.62 + 40);
    g2.fillStyle = '#1d1b1a'; star(10, 12, r1, r1 * 0.78, 14, 0.2); g2.fill();
    g2.fillStyle = '#fff3b0'; star(0, 0, r1, r1 * 0.78, 14, 0.2); g2.fill(); g2.lineWidth = 6; g2.strokeStyle = '#1d1b1a'; g2.stroke();
    g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.lineJoin = 'round'; g2.lineWidth = 12; g2.strokeStyle = '#1d1b1a'; g2.strokeText(txt, 0, 4);
    g2.fillStyle = col; g2.fillText(txt, 0, 4); g2.restore();
  }
}
function thumbOverlay() {
  g2.drawImage(htC, 0, 0); chip();
  const cx = 70, cy = 200, cw = W - 140;
  comicBox(cx, cy, cw, 470, 40, '#fffaf0');
  g2.save(); g2.font = '96px PopXB';
  const L = [[['Baru ', '#1d1b1a'], ['10 detik,', '#d9820f']], [['langsung', '#1d1b1a']], [['KARTU MERAH?', '#e3262f']]];
  L.forEach((ln, i) => { const tw = ln.reduce((s, [w]) => s + g2.measureText(w).width, 0); let x = W / 2 - tw / 2;
    ln.forEach(([w, c]) => { g2.fillStyle = c; g2.fillText(w, x, cy + 140 + i * 128); x += g2.measureText(w).width; }); });
  g2.font = '38px PopSB'; const s = 'Hikmah Pagi  •  HR. Bukhari 6114'; const sw = g2.measureText(s).width + 70;
  rrect(W / 2 - sw / 2, cy + 510, sw, 76, 38); g2.fillStyle = '#2e7d4f'; g2.fill(); g2.fillStyle = '#fff'; g2.textAlign = 'center'; g2.fillText(s, W / 2, cy + 561);
  g2.restore();
}
function drawOverlay(t) {
  g2.clearRect(0, 0, W, H);
  if (t < B[0]) { thumbOverlay(); return; }
  g2.drawImage(htC, 0, 0); chip();
  bursts(t);
  let si = -1; for (let i = 0; i < SN.length; i++) if (t >= SN[i].start - 0.3) si = i;
  const cardTop = 230;
  if (si >= 0 && t < B[4]) {
    const L = layout(si); const pad = 46, cw = 960, ch = L.h + pad * 2 - 10, cx = (W - cw) / 2, cy = cardTop;
    const st = SN[si].start - 0.3, en = si < SN.length - 1 ? SN[si + 1].start - 0.3 : B[4] - 0.05;
    const inn = eo((t - st) / 0.5), out = clamp((t - (en - 0.36)) / 0.36); const a = inn * (1 - out);
    g2.save(); g2.globalAlpha = a; g2.translate(0, (1 - inn) * -30 + out * -20);
    comicBox(cx, cy, cw, ch, 30, 'rgba(255,250,240,0.97)');
    g2.font = `${L.fs}px Kalam`; g2.textBaseline = 'alphabetic'; let ki = 0;
    L.lines.forEach((ln, li) => {
      const tw = ln.reduce((s, w) => s + w.ww, 0) - g2.measureText(' ').width; let x = (W - tw) / 2; const y = cy + pad + L.fs * 0.95 + li * L.lh;
      ln.forEach((w) => {
        const t0 = w.t; const q = eo((t - t0) / 0.22); const col = w.key ? ACC[(si + ki++) % 3] : '#1d1b1a';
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
    if (SN[si].pill) {
      const q = clamp((t - SN[si].pill_t) / 0.35) * (1 - out);
      if (q > 0) {
        const sp = q < 1 ? 1 + Math.sin(q * Math.PI) * 0.12 : 1;
        g2.save(); g2.font = '44px PopXB'; const pw = g2.measureText(SN[si].pill).width + 80, ph = 86;
        g2.translate(W / 2, cy + ch + 80); g2.scale(sp * eo(q), sp * eo(q)); g2.globalAlpha = Math.min(1, q * 2);
        g2.fillStyle = '#1d1b1a'; rrect(-pw / 2 + 8, -ph / 2 + 10, pw, ph, 43); g2.fill();
        rrect(-pw / 2, -ph / 2, pw, ph, 43); g2.fillStyle = '#2e7d4f'; g2.fill(); g2.lineWidth = 5; g2.strokeStyle = '#1d1b1a'; g2.stroke();
        g2.fillStyle = '#ffffff'; g2.textAlign = 'center'; g2.fillText(SN[si].pill, 0, 16); g2.restore();
      }
    }
  }
  if (t > B[4] + 0.05) {
    const q = eo((t - B[4] - 0.05) / 0.5);
    g2.save(); g2.globalAlpha = q; g2.translate(0, (1 - q) * 40);
    const cw = 900, chh = 430, cx = (W - cw) / 2, cy = 300;
    comicBox(cx, cy, cw, chh, 40, '#fffaf0');
    g2.drawImage(logo, W / 2 - 60, cy + 40, 120, 120);
    g2.textAlign = 'center'; g2.fillStyle = '#1d1b1a'; g2.font = '64px Kalam'; g2.fillText('Terima kasih telah menyimak', W / 2, cy + 245);
    const q2 = eo((t - B[4] - 0.5) / 0.4); g2.globalAlpha = q * q2; g2.font = '40px PopSB'; const s = 'Tulis jawabanmu di komentar'; const sw = g2.measureText(s).width + 70;
    rrect(W / 2 - sw / 2, cy + 300, sw, 80, 40); g2.fillStyle = '#e3262f'; g2.fill(); g2.fillStyle = '#fff'; g2.fillText(s, W / 2, cy + 354);
    g2.restore();
  }
}
window.renderAt = (t) => {
  const T = t < B[0] ? T_KARTU + 0.9 : t;
  charT = T; camAt(T); manAt(T); propsAt(T);
  R.render(S, cam); drawOverlay(t); return true;
};
window.ready = true;
