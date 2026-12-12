
// ================================================================ 2D overlay: paper text card synced to VO, Arabic ayat card, 4 transitions (whip, crane dip, letterbox, iris)
const ACC = ['#b8322b', '#1f7a4a', '#c98a12'];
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
function comicBox(x, y, w, h, r, fill) {   // paper card: soft lifted shadow + slightly darker paper edge
  g2.save(); g2.shadowColor = 'rgba(70,50,30,0.35)'; g2.shadowBlur = 30; g2.shadowOffsetY = 14;
  rrect(x, y, w, h, r); g2.fillStyle = fill; g2.fill(); g2.restore();
  g2.save(); g2.lineWidth = 4; g2.strokeStyle = 'rgba(150,120,80,0.45)'; rrect(x, y, w, h, r); g2.stroke();
  g2.setLineDash([12, 10]); g2.strokeStyle = 'rgba(150,120,80,0.35)'; g2.lineWidth = 3; rrect(x + 14, y + 14, w - 28, h - 28, Math.max(4, r - 12)); g2.stroke(); g2.restore();
}
function chip() {
  g2.save(); g2.shadowColor = 'rgba(0,0,0,0.3)'; g2.shadowBlur = 14; g2.shadowOffsetY = 4; g2.drawImage(logo, 50, 66, 104, 104); g2.restore();
  g2.save(); g2.font = '30px PopSB'; const lbl = 'Belajar Sejarah Islam'; const lw = g2.measureText(lbl).width;
  rrect(170, 94, lw + 44, 50, 25); g2.fillStyle = 'rgba(255,250,240,0.95)'; g2.fill(); g2.fillStyle = '#4a3121'; g2.fillText(lbl, 192, 130);
  g2.font = '28px PopXB'; const tag = 'HIKMAH PAGI'; const tw = g2.measureText(tag).width;
  rrect(W - 60 - tw - 40, 96, tw + 40, 46, 23); g2.fillStyle = '#2f5bd8'; g2.fill(); g2.fillStyle = '#fff'; g2.fillText(tag, W - 60 - tw - 20, 130); g2.restore();
}
// retro grade: sepia vignette + soft film frame (static) and film grain / rare scratches stepped at 12 fps
const htC = document.createElement('canvas'); htC.width = W; htC.height = H; { const x = htC.getContext('2d');
  const g = x.createRadialGradient(W / 2, H * 0.55, H * 0.3, W / 2, H * 0.55, H * 0.78); g.addColorStop(0, 'rgba(60,35,10,0)'); g.addColorStop(1, 'rgba(20,30,60,0.32)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,255,255,0)'; x.fillRect(0, 0, W, H); }
const GRAIN = [0, 1, 2, 3].map(k => { const c = document.createElement('canvas'); c.width = 270; c.height = 480; const x = c.getContext('2d'); const im = x.createImageData(270, 480);
  let sd = 1234 + k * 999; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (rnd() - 0.5) * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); return c; });
function filmFx(t) { return; const f = Math.floor(t * 12);
  g2.save(); g2.globalAlpha = 0.07; g2.globalCompositeOperation = 'overlay'; g2.imageSmoothingEnabled = true; g2.drawImage(GRAIN[f % 4], 0, 0, W, H); g2.restore();
  const h = Math.sin(f * 12.9898) * 43758.5453 % 1; if (Math.abs(h) < 0.22) { g2.save(); g2.strokeStyle = 'rgba(250,235,200,0.16)'; g2.lineWidth = 2; const x = 80 + Math.abs(h) * 4 * (W - 160);
    g2.beginPath(); g2.moveTo(x, 0); g2.lineTo(x + 6, H); g2.stroke(); g2.restore(); } }
// ---- transitions drawn on top of the 3D (today's upgrade: 3 different transitions)
function whipStreaks(t) {   // TR1: horizontal paper streaks while the camera slides to the street
  const u = clamp((t - TR1[0]) / (TR1[1] - TR1[0])); const s = Math.sin(Math.PI * u); if (s < 0.01) return;
  g2.save(); g2.globalAlpha = 0.55 * s;
  for (let i = 0; i < 22; i++) { const y = (i * 97) % H, w = 300 + (i * 131) % 500, x = ((i * 211) % W) - u * 900 + 300;
    g2.fillStyle = i % 3 ? 'rgba(255,255,255,0.9)' : 'rgba(120,150,220,0.6)'; rrect(x, y, w, 10 + (i % 4) * 6, 8); g2.fill(); }
  g2.restore();
}
function dip(t) {           // TR2: dip to dark at the top of the crane (hides the cut)
  const d = Math.abs(t - TR2M); const a = 1 - sstep(clamp(d / 0.45)); if (a <= 0) return;
  g2.save(); g2.fillStyle = `rgba(12,8,14,${a})`; g2.fillRect(0, 0, W, H); g2.restore();
}
function letterbox(t) {     // TR3: cinema bars close to the centre and open again
  const u = clamp((t - TR3[0]) / (TR3[1] - TR3[0])); if (u <= 0 || u >= 1) return;
  const c = u < 0.45 ? sstep(u / 0.45) : u > 0.55 ? 1 - sstep((u - 0.55) / 0.45) : 1; const h = (H / 2 + 4) * c;
  g2.save(); g2.fillStyle = '#0c0806'; g2.fillRect(0, 0, W, h); g2.fillRect(0, H - h, W, h);
  g2.strokeStyle = 'rgba(201,161,59,0.8)'; g2.lineWidth = 6; g2.beginPath(); g2.moveTo(0, h); g2.lineTo(W, h); g2.moveTo(0, H - h); g2.lineTo(W, H - h); g2.stroke();
  if (c > 0.8) { g2.globalAlpha = (c - 0.8) / 0.2; g2.drawImage(logo, W / 2 - 80, H / 2 - 80, 160, 160); }
  g2.restore();
}
function iris(t) {          // TR4: dark iris with a gold rim closes on the battle and opens in the courtyard
  const u = clamp((t - TR4[0]) / (TR4[1] - TR4[0])); if (u <= 0 || u >= 1) return;
  const c = u < 0.45 ? 1 - sstep(u / 0.45) : u > 0.55 ? sstep((u - 0.55) / 0.45) : 0; const r = 1150 * Math.sqrt(clamp(c));
  const cx = W * 0.5, cy = H * 0.5;
  g2.save(); g2.beginPath(); g2.rect(0, 0, W, H); g2.arc(cx, cy, Math.max(0.1, r), 0, Math.PI * 2, true); g2.fillStyle = '#0c0806'; g2.fill('evenodd');
  g2.strokeStyle = 'rgba(201,161,59,0.85)'; g2.lineWidth = 10; g2.beginPath(); g2.arc(cx, cy, Math.max(0.1, r), 0, Math.PI * 2); g2.stroke();
  if (r < 260) { g2.globalAlpha = 1 - r / 260; g2.drawImage(logo, cx - 90, cy - 90, 180, 180); }
  g2.restore();
}
// Arabic ayat card (QS. Ar-Rum: 22, exact Kemenag translation)
const AY_AR = 'وَمِنۡ ءَايَٰتِهِۦ خَلۡقُ ٱلسَّمَٰوَٰتِ وَٱلۡأَرۡضِ وَٱخۡتِلَٰفُ أَلۡسِنَتِكُمۡ وَأَلۡوَٰنِكُمۡۚ إِنَّ فِي ذَٰلِكَ لَأٓيَٰتٖ لِّلۡعَٰلِمِينَ';
const AY_TR = 'Dan di antara tanda-tanda (kebesaran)-Nya ialah penciptaan langit dan bumi, perbedaan bahasamu dan warna kulitmu. Sungguh, pada yang demikian itu benar-benar terdapat tanda-tanda bagi orang-orang yang mengetahui.';
function wrap(txt, font, maxW) { g2.font = font; const out = [[]]; let w = 0; for (const wd of txt.split(' ')) { const ww = g2.measureText(wd + ' ').width; if (w + ww > maxW && out.at(-1).length) { out.push([]); w = 0; } out.at(-1).push(wd); w += ww; } return out.map(l => l.join(' ')); }
let AYL = null;
function ayatCard(t) {
  const a = ayK(t); if (a <= 0) return;
  if (!AYL) AYL = { ar: wrap(AY_AR, '54px AmiriQ', 860), tr: wrap(AY_TR, '31px PopSB', 860) };
  const x = 60, w = W - 120, y = 760, h = 70 + AYL.ar.length * 96 + AYL.tr.length * 44 + 40;
  g2.save(); g2.globalAlpha = a; g2.translate(0, (1 - a) * 40);
  g2.shadowColor = 'rgba(0,0,0,0.5)'; g2.shadowBlur = 30; g2.shadowOffsetY = 12; rrect(x, y, w, h, 30); g2.fillStyle = 'rgba(22,16,24,0.88)'; g2.fill(); g2.shadowColor = 'transparent';
  g2.strokeStyle = 'rgba(201,161,59,0.9)'; g2.lineWidth = 4; rrect(x + 12, y + 12, w - 24, h - 24, 22); g2.stroke();
  g2.textAlign = 'center'; g2.direction = 'rtl'; g2.font = '54px AmiriQ'; g2.fillStyle = '#f6e7c1';
  AYL.ar.forEach((l, i) => g2.fillText(l, W / 2, y + 100 + i * 96)); g2.direction = 'ltr';
  g2.font = '31px PopSB'; g2.fillStyle = 'rgba(255,248,235,0.92)'; const ty = y + 100 + AYL.ar.length * 96 - 20;
  AYL.tr.forEach((l, i) => g2.fillText(l, W / 2, ty + i * 44));
  g2.restore();
}
function thumbOverlay() {
  g2.drawImage(htC, 0, 0); filmFx(0.05); chip();
  const cx = 70, cy = 170, cw = W - 140;
  comicBox(cx, cy, cw, 450, 40, '#fffaf0');
  g2.save(); g2.font = '96px PopXB';
  const L = [[['Jago ', '#1d1b1a'], ['bahasa', '#2f5bd8']], [['ternyata tanda', '#1d1b1a']], [['kebesaran Allah', '#1f7a4a']]];
  L.forEach((ln, i) => { const tw = ln.reduce((s, [w]) => s + g2.measureText(w).width, 0); let x = W / 2 - tw / 2;
    ln.forEach(([w, c]) => { g2.fillStyle = c; g2.fillText(w, x, cy + 140 + i * 128); x += g2.measureText(w).width; }); });
  g2.font = '38px PopSB'; const s = 'Hikmah Pagi  •  QS. Ar-Rum: 22'; const sw = g2.measureText(s).width + 70;
  rrect(W / 2 - sw / 2, cy + 480, sw, 76, 38); g2.fillStyle = '#2f5bd8'; g2.fill(); g2.fillStyle = '#fff'; g2.textAlign = 'center'; g2.fillText(s, W / 2, cy + 531);
  g2.restore();
}
function drawOverlay(t) {
  g2.clearRect(0, 0, W, H);
  if (t < B[0]) { thumbOverlay(); return; }
  g2.drawImage(htC, 0, 0); filmFx(t); ayatCard(t); whipStreaks(t); dip(t); letterbox(t); iris(t); chip();
  let si = -1; for (let i = 0; i < SN.length; i++) if (t >= SN[i].start - 0.3) si = i;
  const cardTop = 230;
  if (si >= 0 && t < BE) {
    const L = layout(si); const pad = 46, cw = 960, ch = L.h + pad * 2 - 10, cx = (W - cw) / 2, cy = cardTop;
    const st = SN[si].start - 0.3, en = si < SN.length - 1 ? SN[si + 1].start - 0.3 : BE - 0.05;
    const inn = eo((t - st) / 0.5), out = clamp((t - (en - 0.36)) / 0.36); const a = inn * (1 - out);
    g2.save(); g2.globalAlpha = a; g2.translate(0, (1 - inn) * -30 + out * -20);
    comicBox(cx, cy, cw, ch, 30, 'rgba(252,246,234,0.97)');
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
        g2.shadowColor = 'rgba(70,50,30,0.35)'; g2.shadowBlur = 18; g2.shadowOffsetY = 8;
        rrect(-pw / 2, -ph / 2, pw, ph, 43); g2.fillStyle = '#2e7d4f'; g2.fill(); g2.shadowColor = 'transparent';
        g2.fillStyle = '#ffffff'; g2.textAlign = 'center'; g2.fillText(SN[si].pill, 0, 16); g2.restore();
      }
    }
  }
  if (t > BE + 0.05) {
    const q = sstep(clamp((t - BE - 0.05) / 0.9));
    g2.save(); g2.globalAlpha = q; g2.translate(0, (1 - q) * 40);
    const cw = 900, chh = 430, cx = (W - cw) / 2, cy = 300;
    comicBox(cx, cy, cw, chh, 40, '#fffaf0');
    g2.drawImage(logo, W / 2 - 60, cy + 40, 120, 120);
    g2.textAlign = 'center'; g2.fillStyle = '#1d1b1a'; g2.font = '64px Kalam'; g2.fillText('Terima kasih telah menyimak', W / 2, cy + 245);
    const q2 = sstep(clamp((t - BE - 0.6) / 0.7)); g2.globalAlpha = q * q2; g2.font = '40px PopSB'; const s = 'Hikmah Pagi tiap hari 06.30'; const sw = g2.measureText(s).width + 70;
    rrect(W / 2 - sw / 2, cy + 300, sw, 80, 40); g2.fillStyle = '#2f5bd8'; g2.fill(); g2.fillStyle = '#fff'; g2.fillText(s, W / 2, cy + 354);
    g2.restore();
  }
}
window.renderAt = (t) => {
  const T = t < B[0] ? T_THUMB : t;
  charT = T; camAt(T); manAt(T); propsAt(T); if (t < B[0]) VIEWS.visible = false;
  R.render(S, cam); drawOverlay(t); return true;
};
window.ready = true;
