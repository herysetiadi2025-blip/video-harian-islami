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
const AYAT = 'ٱقۡرَأۡ بِٱسۡمِ رَبِّكَ ٱلَّذِي خَلَقَ'.replace(/\u065e/g, '\u08f1');
function chip(t) {
  g2.save(); g2.globalAlpha = 1; g2.shadowColor = 'rgba(0,0,0,0.25)'; g2.shadowBlur = 14; g2.shadowOffsetY = 4;
  g2.drawImage(logo, 50, 66, 104, 104); g2.restore();
  g2.save(); g2.font = '30px PopSB';
  const lbl = 'Belajar Sejarah Islam'; const lw = g2.measureText(lbl).width;
  rrect(170, 94, lw + 44, 50, 25); g2.fillStyle = 'rgba(251,246,234,0.94)'; g2.fill();
  g2.fillStyle = '#4a3121'; g2.fillText(lbl, 192, 130);
  g2.font = '28px PopXB'; const tw = g2.measureText('SERI ANDALUSIA').width;
  rrect(W - 60 - tw - 40, 96, tw + 40, 46, 23); g2.fillStyle = '#2f7d5b'; g2.fill();
  g2.fillStyle = '#fff'; g2.fillText('SERI ANDALUSIA', W - 60 - tw - 20, 130); g2.restore();
}
function vignette() {
  const vg = g2.createRadialGradient(W / 2, H * 0.52, H * 0.3, W / 2, H * 0.52, H * 0.8);
  vg.addColorStop(0, 'rgba(15,25,30,0)'); vg.addColorStop(1, 'rgba(20,40,60,0.22)');
  g2.fillStyle = vg; g2.fillRect(0, 0, W, H);
}
function thumbOverlay() {
  vignette(); chip(0);
  const cx = 70, cy = 300, cw = W - 140;
  g2.save(); g2.shadowColor = 'rgba(0,0,0,0.35)'; g2.shadowBlur = 30; g2.shadowOffsetY = 10;
  rrect(cx, cy, cw, 520, 40); g2.fillStyle = 'rgba(252,247,236,0.97)'; g2.fill(); g2.restore();
  g2.save(); g2.textAlign = 'center'; g2.font = '100px PopXB';
  const L = [[['Kota paling', '#2a1f16']], [['terang', '#c99a3a'], [' di Eropa', '#2a1f16']], [['itu kota ', '#2a1f16'], ['Muslim', '#2a8c9a']]];
  L.forEach((ln, i) => {
    const tw = ln.reduce((s, [w]) => s + g2.measureText(w).width, 0); let x = W / 2 - tw / 2; g2.textAlign = 'left';
    ln.forEach(([w, c]) => { g2.fillStyle = c; g2.fillText(w, x, cy + 150 + i * 140); x += g2.measureText(w).width; });
  });
  g2.font = '38px PopSB'; const s = 'Runtuhnya Andalusia  •  Bagian 1'; const sw = g2.measureText(s).width + 70;
  rrect(W / 2 - sw / 2, cy + 560, sw, 76, 38); g2.fillStyle = '#2f7d5b'; g2.fill(); g2.fillStyle = '#fff'; g2.textAlign = 'center'; g2.fillText(s, W / 2, cy + 611);
  g2.restore();
}
function drawOverlay(t) {
  g2.clearRect(0, 0, W, H);
  if (t < B[0]) { thumbOverlay(); return; }
  vignette(); chip(t);
  let si = -1;
  for (let i = 0; i < SN.length; i++) if (t >= SN[i].start - 0.35) si = i;
  const cardTop = 230;
  if (si >= 0 && t < B[4] + 0.1) {
    const L = layout(si); const pad = 46, cw = 960, ch = L.h + pad * 2 - 10, cx = (W - cw) / 2, cy = cardTop;
    const st = SN[si].start - 0.35, en = si < SN.length - 1 ? SN[si + 1].start - 0.25 : B[4] + 0.1;
    const inn = eo((t - st) / 0.5), out = clamp((t - (en - 0.6)) / 0.6);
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
          g2.save(); g2.globalAlpha = a * q; g2.fillStyle = col;
          if (w.key) { g2.translate(0, -16 * Math.sin(Math.PI * clamp((t - t0) / 0.5))); }
          g2.fillText(w.w, x, y + (1 - q) * 12); g2.restore();
          if (w.key) { const u = clamp((t - t0 - 0.12) / 0.35); if (u > 0) { g2.save(); g2.globalAlpha = a; wavy(x, x + g2.measureText(w.w).width, y + L.fs * 0.2, col, eo(u)); g2.restore(); } }
        }
        x += w.ww;
      });
    });
    g2.restore();
    const below = cy + ch + 40;
    // Qur'an card under the translation sentence
    if (si === 5) {
      const q = ease((t - (SN[5].start + 0.05)) / 0.7) * (1 - out);
      if (q > 0) {
        g2.save(); g2.globalAlpha = q; g2.translate(0, (1 - q) * 30);
        const ah = 190, ax = 90, aw = W - 180, ay = below + 20;
        g2.shadowColor = 'rgba(20,30,35,0.35)'; g2.shadowBlur = 30; g2.shadowOffsetY = 10;
        rrect(ax, ay, aw, ah, 28); g2.fillStyle = 'rgba(255,251,240,0.97)'; g2.fill(); g2.shadowColor = 'transparent';
        g2.strokeStyle = '#d19a2a'; g2.lineWidth = 5; g2.stroke();
        g2.font = '30px PopSB'; const lb = "QS. Al-'Alaq : 1"; const lw = g2.measureText(lb).width + 60;
        rrect(W / 2 - lw / 2, ay - 27, lw, 54, 27); g2.fillStyle = '#2f7d5b'; g2.fill();
        g2.fillStyle = '#fff'; g2.textAlign = 'center'; g2.fillText(lb, W / 2, ay + 11);
        g2.direction = 'rtl'; g2.fillStyle = '#2a1f16';
        let fsA = 64; g2.font = `${fsA}px AmiriQ`;
        while (g2.measureText(AYAT).width > aw - 80 && fsA > 40) { fsA -= 2; g2.font = `${fsA}px AmiriQ`; }
        g2.fillText(AYAT, W / 2, ay + 120);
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
    g2.globalAlpha = q * q2; g2.font = '40px PopSB'; const s = 'Bagian 2 besok 18.30'; const sw = g2.measureText(s).width + 70;
    rrect(W / 2 - sw / 2, cy + 300, sw, 80, 40); g2.fillStyle = '#c8553d'; g2.fill(); g2.fillStyle = '#fff'; g2.fillText(s, W / 2, cy + 354);
    g2.restore();
  }
}

