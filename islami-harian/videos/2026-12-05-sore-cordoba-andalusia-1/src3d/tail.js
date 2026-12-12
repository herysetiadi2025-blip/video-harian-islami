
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
const w0 = SN[0].words;
const T_TERANG = w0[5].t, T_LAMPU = SN[2].words.at(-1).t, T_PUSTAKA = SN[3].start, T_400 = SN[3].words[7].t;
const T_HOLD = SN[4].words[2].t, T_RUNTUH = SN[6].words.at(-1).t;
const PT = [
  [0, 'think', 0.01], [T_TERANG - 0.25, 'joy', 0.6], [SN[1].start - 0.1, 'point', 0.6],
  [B[1] - 0.3, 'idle', 0.6], [T_LAMPU - 0.4, 'fieldpoint', 0.6],
  [T_PUSTAKA - 0.2, 'idle', 0.5], [T_PUSTAKA + 0.6, 'point', 0.6], [T_400 - 0.3, 'joy', 0.5], [SN[3].end - 0.1, 'idle', 0.6],
  [SN[4].start - 0.1, 'think', 0.5], [T_HOLD - 0.3, 'read', 0.6],
  [B[3] - 0.2, 'idle', 0.5], [T_RUNTUH - 0.25, 'shock', 0.35], [SN[7].words[3].t - 0.3, 'point', 0.6], [B[4] + 0.3, 'idle', 0.7],
];
function poseAt(t) {
  let i = 0; while (i < PT.length - 1 && t >= PT[i + 1][0]) i++;
  const prev = i > 0 ? PT[i - 1][1] : PT[0][1];
  const k = ease((t - PT[i][0]) / PT[i][2]);
  return [P[prev], P[PT[i][1]], k];
}
const WALK0 = B[1] + 0.2, WALK1 = WALK0 + 2.2;
function manAt(t) {
  const turnA = ease((t - (B[1] - 0.5)) / 1.0), turnB = ease((t - (T_PUSTAKA - 0.5)) / 0.9);
  man.rotation.y = lerp(lerp(0.12, Math.PI - 0.15, turnA), 0.1, turnB);
  const [a, b, k] = poseAt(t); applyPose(a, b, k, t);
  // walks a few steps down the street in scene 2, then comes back
  const wk = clamp((t - WALK0) / (WALK1 - WALK0)), wb = clamp((t - (T_PUSTAKA - 1.4)) / 1.3);
  man.position.z = -1.4 * THREE.MathUtils.smootherstep(wk, 0, 1) + 1.4 * THREE.MathUtils.smootherstep(wb, 0, 1);
  const walking = (wk > 0 && wk < 1 ? Math.sin(Math.PI * wk) : 0) + (wb > 0 && wb < 1 ? Math.sin(Math.PI * wb) : 0);
  const ph = t * 7.5;
  legs[0].rotation.x = Math.sin(ph) * 0.45 * walking; legs[1].rotation.x = -Math.sin(ph) * 0.45 * walking;
  const joy = (b === P.joy) ? Math.abs(Math.sin(t * 6)) * 0.05 * k : 0;
  hips.position.y = 1.35 + Math.sin(t * 2.2) * 0.012 + Math.abs(Math.sin(ph)) * 0.05 * walking + joy;
  torso.scale.y = 1 + Math.sin(t * 2.2) * 0.008;
  torso.position.y = 0;
  const bl = [2.4, 7.9, 12.1, 17.6, 23.2, 27.0, 31.0, 36.2, 40.5].some(x => Math.abs(t - x) < 0.07); eyes.forEach(e => e.scale.y = bl ? 0.15 : 1);
}

// ---------------------------------------------------------------- camera
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const KEYS = [ // even index -> hold segment (linear drift), odd -> eased move
  [-1.0, V(3.2, 7.4, 17.5), V(0.0, 3.6, -8)],
  [0.0, V(3.2, 7.4, 17.5), V(0.0, 3.6, -8)],
  [2.0, V(0.7, 3.1, 12.4), V(0.0, 2.8, -2)],
  [B[1] - 0.55, V(0.4, 2.8, 10.4), V(0.0, 2.7, -2)],
  [B[1] + 0.9, V(-1.6, 4.9, 11.2), V(0.3, 2.6, -26)],
  [T_PUSTAKA - 0.45, V(1.3, 4.3, 10.0), V(0.0, 2.6, -26)],
  [T_PUSTAKA + 0.9, V(0.8, 2.9, 10.8), V(0.0, 2.55, -1)],
  [B[2] - 0.55, V(-4.06, 2.9, 10.11), V(0.0, 2.55, -1)],
  [B[2] + 0.75, V(-1.3, 2.3, 8.6), V(0.0, 3.75, 0)],
  [B[3] - 0.55, V(-0.5, 2.3, 7.4), V(0.0, 3.7, 0)],
  [B[3] + 0.85, V(1.3, 3.3, 13.4), V(0.0, 2.8, -6)],
  [B[4] - 0.2, V(0.6, 3.2, 12.0), V(0.0, 2.8, -6)],
  [B[4] + 1.0, V(0.9, 3.6, 13.6), V(0.0, 4.6, -12)],
  [B[4] + 5.0, V(1.2, 3.8, 14.4), V(0.0, 4.8, -12)],
];
function camAt(t) {
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const [t0, p0, l0] = KEYS[i], [t1, p1, l1] = KEYS[i + 1];
  const u = clamp((t - t0) / (t1 - t0));
  const kk = i % 2 === 0 ? u : THREE.MathUtils.smootherstep(u, 0, 1);
  cam.position.lerpVectors(p0, p1, kk);
  // library: slow orbit around the hero
  if (t > T_PUSTAKA + 0.9 && t < B[2] - 0.55) {
    const u2 = (t - (T_PUSTAKA + 0.9)) / (B[2] - 0.55 - (T_PUSTAKA + 0.9));
    const ang = lerp(Math.atan2(0.8, 11.8), -0.35, u2), rad = Math.hypot(0.8, 11.8);
    cam.position.set(Math.sin(ang) * rad, lerp(2.9, 2.9, u2), -1 + Math.cos(ang) * rad);
  }
  // rumble on "runtuh" (smooth, low frequency)
  const env = clamp(1 - Math.abs(t - T_RUNTUH - 0.35) / 0.8);
  cam.position.x += Math.sin(t * 17) * 0.05 * env; cam.position.y += Math.sin(t * 13 + 1) * 0.04 * env;
  cam.lookAt(new THREE.Vector3().lerpVectors(l0, l1, kk));
  // gentle zoom punch on the big words
  const pk = Math.max(...[T_TERANG, T_CORDOBA, T_LAMPU, T_400, T_BACALAH, T_RUNTUH].map(k => Math.sin(Math.PI * clamp((t - k + 0.15) / 0.9))));
  cam.fov = 40 - 2.2 * pk; cam.updateProjectionMatrix();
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
  vg.addColorStop(0, 'rgba(15,25,30,0)'); vg.addColorStop(1, 'rgba(15,25,30,0.38)');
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

// ---------------------------------------------------------------- frame

// ================================================================ FESTIVE LAYER (user 5 Dec: "terlalu monoton, buat semeriah mungkin")
const T_MUSLIM = SN[0].words.at(-1).t, T_CORDOBA = SN[1].words.at(-1).t, T_BACALAH = SN[5].start;
const glowTex2 = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const prng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---- bunting (triangle flags strung across the street), pops in on "terang", falls on "runtuh"
const flags = [];
{
  const cols = ['#e0483e', '#f2b33d', '#2f9e8f', '#f7f0e2', '#3a6fc4', '#e56fa0'];
  const r = prng(41);
  [-4.5, -9.5, -14.5, -19.5, -24.5].forEach((z, si) => {
    const n = 11, x0 = -2.45, x1 = 2.45;
    const pts = [];
    for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push(new THREE.Vector3(lerp(x0, x1, u), 4.6 - Math.sin(Math.PI * u) * 0.55, z)); }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#3a2a20' })); S.add(line);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n; const x = lerp(x0, x1, u), y = 4.6 - Math.sin(Math.PI * u) * 0.55;
      const g = new THREE.Group(); g.position.set(x, y, z); S.add(g);
      const sh = new THREE.Shape(); sh.moveTo(-0.17, 0); sh.lineTo(0.17, 0); sh.lineTo(0, -0.42); sh.closePath();
      const f = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: cols[(i + si) % 6], side: THREE.DoubleSide, roughness: 0.8 }));
      g.add(f); flags.push({ g, f, x, y, z, d: si * 0.12 + i * 0.03, ph: r() * 6, fall: 0.6 + r() * 0.8, sp: (r() - 0.5) * 8 });
    }
  });
}

// ---- townsfolk: small stickmen walking up and down the street behind the hero, waving; they run off on "runtuh"
const folk = [];
{
  const tints = ['#f6d7c3', '#d9ecf7', '#e9f2d4', '#f9e6b8', '#ead6f0', '#ffd9d2', '#d6f0ea', '#f3e1c7'];
  const r = prng(77);
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group(); S.add(g);
    const s = 0.72 + r() * 0.12; g.scale.setScalar(s);
    const hp = new THREE.Group(); hp.position.y = 1.35; g.add(hp);
    outlined(new THREE.CapsuleGeometry(0.32, 0.95, 4, 14), new THREE.MeshStandardMaterial({ color: tints[i % 8], map: hatchTex, roughness: 0.95 }), hp).position.y = 0.62;
    const hd = new THREE.Group(); hd.position.y = 1.62; hp.add(hd);
    outlined(new THREE.SphereGeometry(0.46, 20, 14), paperM, hd, 0.04);
    for (const ex of [-0.15, 0.15]) { const e = mesh(new THREE.SphereGeometry(0.058, 8, 6), inkM, ex, 0.06, 0.43, hd, false); e.scale.z = 0.5; }
    const sm = mesh(new THREE.TorusGeometry(0.11, 0.022, 5, 12, Math.PI), inkM, 0, -0.1, 0.43, hd, false); sm.rotation.z = Math.PI;
    const lg = [-0.14, 0.14].map(x => { const l = limb(1.15, 0.055); l.position.set(x, 0.05, 0); hp.add(l); return l; });
    const am = [-1, 1].map(sd => { const a = limb(1.0, 0.05); a.position.set(0.3 * sd, 1.02, 0); hp.add(a); a.rotation.z = sd * 0.25; return a; });
    // a book under the arm for some of them
    if (i % 3 === 0) { const b = mesh(new THREE.BoxGeometry(0.1, 0.42, 0.32), mat(['#a63d2f', '#2f6f8f', '#c99a3a'][i % 3]), 0.42, 1.25, 0, hp, false); }
    const lane = i % 2 ? 1.25 : -1.25;
    folk.push({ g, hp, lg, am, lane: lane + (r() - 0.5) * 0.3, z0: -4 - r() * 26, sp: (0.7 + r() * 0.5) * (r() < 0.5 ? 1 : -1), ph: r() * 6, wave: r() < 0.5 });
  }
}
function folkAt(T, dark) {
  const run = ease((T - (T_RUNTUH - 0.2)) / 0.6);
  folk.forEach((f, i) => {
    // ping-pong along z in [-31, -4]
    const span = 27, raw = f.z0 + 31 + f.sp * T;
    const m = ((raw % (2 * span)) + 2 * span) % (2 * span); const goingIn = m > span;
    let z = -31 + (goingIn ? 2 * span - m : m), dir = (goingIn ? -1 : 1) * Math.sign(f.sp);
    // on "runtuh" everybody runs away down the street (into the fog)
    const tr = Math.max(0, T - (T_RUNTUH - 0.2));
    z -= run * tr * 6.5; if (run > 0.5) dir = -1;
    f.g.position.set(f.lane, 0, z);
    f.g.rotation.y = dir > 0 ? 0 : Math.PI;
    f.g.visible = z > -45;
    const sp = 7 + run * 6, ph = T * sp + f.ph, amp = 0.42 + run * 0.25;
    f.lg[0].rotation.x = Math.sin(ph) * amp; f.lg[1].rotation.x = -Math.sin(ph) * amp;
    f.am[0].rotation.x = -Math.sin(ph) * amp * 0.8; f.am[1].rotation.x = Math.sin(ph) * amp * 0.8;
    // wave at the hero on the big words
    const wv = Math.max(...[T_TERANG, T_CORDOBA, T_400].map(k => clamp(1 - Math.abs(T - k - 0.4) / 0.9)));
    if (f.wave && run < 0.1) { f.am[1].rotation.x = lerp(f.am[1].rotation.x, 0, wv); f.am[1].rotation.z = 0.25 + wv * (2.6 + Math.sin(T * 14) * 0.35); }
    else f.am[1].rotation.z = 0.25;
    f.hp.position.y = 1.35 + Math.abs(Math.sin(ph)) * 0.05 + (f.wave ? wv * Math.abs(Math.sin(T * 7)) * 0.12 : 0);
  });
}

// ---- fireworks over the city on the big words
const fireworks = [];
function addFirework(t0, x, y, z, col, n = 70, seedv = 1) {
  const r = prng(seedv * 97 + 13);
  const pos = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) { const th = r() * Math.PI * 2, ph = Math.acos(2 * r() - 1), v = 5 + r() * 2.5;
    vel.push([Math.sin(ph) * Math.cos(th) * v, Math.cos(ph) * v, Math.sin(ph) * Math.sin(th) * v]); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ map: glowTex2, color: col, size: 1.0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const p = new THREE.Points(geo, m); p.frustumCulled = false; S.add(p);
  // rising trail
  const tr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex2, color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  tr.scale.setScalar(0.9); S.add(tr);
  fireworks.push({ t0, x, y, z, vel, geo, m, tr, n });
}
[[T_TERANG - 0.9, -9, 22, -55, '#ffd27a'], [T_TERANG - 0.6, 10, 25, -60, '#ff7a6a'], [T_MUSLIM - 0.7, 0, 27, -58, '#7ee0d0'],
 [T_CORDOBA - 0.8, -12, 24, -62, '#ffe27a'], [T_CORDOBA - 0.55, 12, 21, -55, '#ff9be0'], [T_CORDOBA - 0.3, 2, 29, -65, '#9fd0ff'],
 [T_LAMPU - 0.6, -6, 23, -58, '#ffcf6a'], [T_400 - 0.6, 8, 24, -60, '#ffe27a'], [T_400 - 0.35, -9, 26, -62, '#7ee0d0'],
 [B[4] + 0.0, -8, 22, -55, '#ff7a6a'], [B[4] + 0.35, 9, 26, -60, '#ffd27a']].forEach((a, i) => addFirework(...a, 70, i + 1));
function fireworksAt(T) {
  fireworks.forEach(f => {
    const u = T - f.t0; // 0..0.7 rise, then burst for 2.2 s
    const rise = clamp(u / 0.7);
    f.tr.material.opacity = u > 0 && u < 0.7 ? 0.9 : 0;
    f.tr.position.set(f.x, lerp(f.y - 14, f.y, eo(rise)), f.z);
    const b = u - 0.7;
    if (b <= 0 || b > 2.4) { f.m.opacity = 0; return; }
    const p = f.geo.attributes.position.array, drag = (1 - Math.exp(-2.2 * b)) / 2.2;
    for (let i = 0; i < f.n; i++) { const v = f.vel[i];
      p[i * 3] = f.x + v[0] * drag; p[i * 3 + 1] = f.y + v[1] * drag - 1.6 * b * b; p[i * 3 + 2] = f.z + v[2] * drag; }
    f.geo.attributes.position.needsUpdate = true;
    f.m.opacity = (1 - clamp((b - 0.9) / 1.5)) * (0.7 + 0.3 * Math.sin(b * 40));
    f.m.size = 1.1 - b * 0.25;
  });
}

// ---- confetti around the hero on the key words
const NC = 260;
const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.14), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, emissive: '#222222' }), NC);
conf.frustumCulled = false; S.add(conf);
const confD = [];
{
  const cols = ['#e0483e', '#f2b33d', '#2f9e8f', '#3a6fc4', '#e56fa0', '#ffffff', '#8bd35a'].map(c => new THREE.Color(c));
  const r = prng(5);
  const bursts = [T_TERANG - 0.05, T_CORDOBA - 0.05, T_400 - 0.05, B[4] + 0.1];
  for (let i = 0; i < NC; i++) {
    const bt = bursts[i % 4], th = r() * Math.PI * 2, v = 1.2 + r() * 2.2;
    confD.push({ bt, vx: Math.cos(th) * v, vz: Math.sin(th) * v * 0.6, vy: 3.5 + r() * 3, sx: r() * 6, sy: r() * 6, w: 4 + r() * 8, sw: 0.4 + r() * 0.5 });
    conf.setColorAt(i, cols[i % cols.length]);
  }
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
function confettiAt(T) {
  for (let i = 0; i < NC; i++) {
    const c = confD[i], u = T - c.bt;
    if (u < 0 || u > 4.5) { _s.set(0, 0, 0); _p.set(0, -50, 0); _q.identity(); }
    else {
      const fall = u < 0.8 ? 0 : (u - 0.8);
      const y = 3.7 + c.vy * Math.min(u, 0.8) - 4.9 * Math.min(u, 0.8) ** 2 * 0.6 - fall * 0.9;
      _p.set(man.position.x + c.vx * Math.min(u, 1.2) + Math.sin(u * c.w * 0.3 + c.sx) * 0.25 * c.sw, Math.max(0.02, y), man.position.z + 0.3 + c.vz * Math.min(u, 1.2));
      _e.set(u * c.w + c.sx, u * c.w * 0.7 + c.sy, 0); _q.setFromEuler(_e); _s.setScalar(y <= 0.03 ? 0.0001 : 1);
    }
    _m4.compose(_p, _q, _s); conf.setMatrixAt(i, _m4);
  }
  conf.instanceMatrix.needsUpdate = true;
}

// ---- sky lanterns rising from the city
const skyL = [];
{
  const r = prng(9);
  for (let i = 0; i < 34; i++) {
    const m = new THREE.MeshStandardMaterial({ color: '#f6c25a', emissive: '#ff9a3a', emissiveIntensity: 1.4, roughness: 0.5, flatShading: true, transparent: true, opacity: 1 });
    const b = mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.42, 6), m, 0, 0, 0, S, false);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex2, color: '#ffb257', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sp.scale.setScalar(1.3); S.add(sp);
    skyL.push({ b, m, sp, x: -9 + r() * 18, z: -6 - r() * 30, t0: T_LAMPU - 3 + r() * 14, v: 0.55 + r() * 0.4, ph: r() * 6 });
  }
}
function skyLanternsAt(T, dark) {
  skyL.forEach(l => {
    const u = T - l.t0; const on = u > 0;
    l.b.visible = on; l.sp.visible = on;
    if (!on) return;
    const y = 1.0 + u * l.v + u * u * 0.02;
    l.b.position.set(l.x + Math.sin(u * 0.8 + l.ph) * 0.4, y, l.z); l.b.rotation.y = u * 0.5;
    l.sp.position.copy(l.b.position);
    const a = clamp(u / 0.6) * (1 - dark * 0.85);
    l.m.emissiveIntensity = 1.6 * a; l.sp.material.opacity = 0.55 * a * (0.85 + 0.15 * Math.sin(T * 7 + l.ph));
  });
}

// ---- library: books fly out of the shelves and orbit the hero, then fly home
const flyB = [];
{
  const r = prng(31); const cols = ['#a63d2f', '#2f6f8f', '#c99a3a', '#3f7d4f', '#7a4b8c', '#d1694a', '#295a6b'];
  for (let i = 0; i < 26; i++) {
    const g = new THREE.Group(); S.add(g);
    const c = mat(cols[i % 7]), pg = mat('#fbf4e2');
    for (const sd of [-1, 1]) { const h = new THREE.Group(); h.rotation.z = sd * 0.5; g.add(h);
      mesh(new THREE.BoxGeometry(0.26, 0.02, 0.34), c, sd * 0.13, 0, 0, h, false); mesh(new THREE.BoxGeometry(0.24, 0.03, 0.31), pg, sd * 0.12, 0.02, 0, h, false); }
    flyB.push({ g, wings: g.children, a0: r() * Math.PI * 2, rad: 1.25 + r() * 0.9, h: 0.8 + r() * 2.6, sp: 0.9 + r() * 0.6, side: i % 2 ? 1 : -1, d: r() * 0.8 });
  }
}
function booksAt(T) {
  const out0 = T_PUSTAKA + 0.5, back0 = SN[3].end + 0.2;
  flyB.forEach(b => {
    const k = eo((T - (out0 + b.d)) / 0.9), kb = ease((T - (back0 + b.d * 0.5)) / 0.9), v = k * (1 - kb);
    b.g.visible = v > 0.01;
    if (!b.g.visible) return;
    const home = new THREE.Vector3(1.75 * b.side, 1.2 + b.h * 0.3, -0.3);
    const a = b.a0 + (T - out0) * b.sp * 1.6;
    const orb = new THREE.Vector3(man.position.x + Math.cos(a) * b.rad, 0.9 + b.h + Math.sin(T * 1.7 + b.a0) * 0.25, man.position.z + Math.sin(a) * b.rad * 0.8);
    b.g.position.lerpVectors(home, orb, v);
    b.g.rotation.set(0.3 * Math.sin(T * 2 + b.a0), -a, 0.2);
    const flap = 0.25 + Math.abs(Math.sin(T * 11 + b.a0)) * 0.8;
    b.wings[0].rotation.z = -flap; b.wings[1].rotation.z = flap;
    b.g.scale.setScalar(Math.max(0.001, v));
  });
}

// ---- ayat: golden light from the open book + rising sparkles
const rays = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.4, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd77a', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
rays.rotation.x = Math.PI; S.add(rays);
const NS = 90, spPos = new Float32Array(NS * 3), spD = [];
{ const r = prng(17); for (let i = 0; i < NS; i++) spD.push({ a: r() * 6.28, rr: 0.2 + r() * 1.0, v: 0.5 + r() * 0.9, ph: r() * 4 }); }
const spG = new THREE.BufferGeometry(); spG.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
const spM = new THREE.PointsMaterial({ map: glowTex2, color: '#ffe08a', size: 0.22, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
const bookGlow = new THREE.PointLight('#ffd27a', 0, 6, 1.5); S.add(bookGlow);
const sparks = new THREE.Points(spG, spM); sparks.frustumCulled = false; S.add(sparks);
function ayatGlowAt(T) {
  const k = ease((T - (T_BACALAH - 0.3)) / 0.8) * (1 - ease((T - (B[3] - 0.5)) / 0.6));
  const k2 = Math.max(k, 0.5 * ease((T - (T_HOLD - 0.2)) / 0.8) * (1 - ease((T - (B[3] - 0.5)) / 0.6)));
  rays.material.opacity = 0; warm.intensity = Math.max(warm.intensity, 0);
  rays.position.set(bookG.position.x, bookG.position.y + 1.75, bookG.position.z); rays.scale.set(1, 1, 1);
  rays.rotation.y = T * 0.6;
  spM.opacity = 0.95 * k2; bookGlow.intensity = 2.5 * k2; bookGlow.position.set(bookG.position.x, bookG.position.y + 0.3, bookG.position.z + 0.4);
  for (let i = 0; i < NS; i++) { const s = spD[i], u = ((T * s.v + s.ph) % 4) / 4;
    spPos[i * 3] = bookG.position.x + Math.cos(s.a + T) * s.rr * (0.4 + u); spPos[i * 3 + 1] = bookG.position.y + u * 3.2; spPos[i * 3 + 2] = bookG.position.z + Math.sin(s.a + T) * s.rr * (0.4 + u); }
  spG.attributes.position.needsUpdate = true;
}

function flagsAt(T) {
  flags.forEach(f => {
    const k = eo((T - (T_TERANG - 0.2 + f.d)) / 0.45);
    const u = T - (T_RUNTUH - 0.1 + f.d * 0.5);
    f.g.scale.setScalar(Math.max(0.001, k));
    if (u > 0) { const y = Math.max(0.03, f.y - 0.5 * 9.8 * u * u * f.fall * 0.5); f.g.position.y = y;
      f.g.rotation.set(y > 0.04 ? u * f.sp : -Math.PI / 2, u * 2, y > 0.04 ? u * f.sp * 0.7 : 0); }
    else { f.g.position.y = f.y; f.g.rotation.set(Math.sin(T * 3.2 + f.ph) * 0.35, 0, Math.sin(T * 2.1 + f.ph) * 0.12); }
  });
}

function festAt(T, dark) { folkAt(T, dark); fireworksAt(T); confettiAt(T); skyLanternsAt(T, dark); booksAt(T); ayatGlowAt(T); flagsAt(T); }

const lampLevel = (o) => ease((t_ - (o === 0 ? T_TERANG - 0.3 : T_LAMPU - 0.7 + o * 0.15)) / 0.7) * (1 - ease((t_ - (T_RUNTUH - 0.45 + (7 - o) * 0.1)) / 0.6));
let t_ = 0;
window.renderAt = (t) => {
  const T = t < B[0] ? T_TERANG + 1.1 : t; t_ = T;
  camAt(T); manAt(T);
  const hop = (k, h, d) => h * Math.sin(Math.PI * clamp((T - k + 0.1) / d));
  man.position.y = hop(T_TERANG, 0.45, 0.55) + hop(T_400, 0.4, 0.5) + hop(B[4] + 0.4, 0.35, 0.5) + hop(B[4] + 1.1, 0.3, 0.5);
  man.rotation.y += Math.PI * 2 * ease((T - (T_CORDOBA - 0.4)) / 0.9);
  const dark = ease((T - (T_RUNTUH - 0.3)) / 1.6);
  skyU.uD.value = dark * 0.9;
  S.fog.color.copy(FOG0).lerp(FOG1, dark);
  sun.intensity = 1.6 * (1 - 0.65 * dark); hemi.intensity = 1.25 * (1 - 0.45 * dark);
  lamps.forEach(l => { const v = lampLevel(l.order) * (0.93 + 0.07 * Math.sin(T * 9 + l.ph)); l.lm.emissiveIntensity = 2.2 * v; l.sp.material.opacity = 0.85 * v; });
  winM.forEach(w => { const v = eo((T - (T_LAMPU - 0.3 + w.d * 1.2)) / 0.7) * (1 - eo((T - (T_RUNTUH - 0.3 + w.d * 0.6)) / 0.6)); w.m.emissiveIntensity = 1.6 * v; });
  warm.intensity = 7 * Math.max(lampLevel(0), lampLevel(1));
  shelves.forEach(s => {
    const up = eo((T - (T_PUSTAKA - 0.1 + s.si * 0.15)) / 0.9), down = ease((T - (T_RUNTUH + 0.1)) / 1.1);
    s.g.position.y = -3.3 * (1 - up) - 3.3 * down;
    const bump = T > T_400 - 0.1 && T < T_400 + 0.6 ? Math.sin((T - T_400 + 0.1) / 0.7 * Math.PI) * 0.05 : 0;
    s.g.scale.setScalar(1 + bump);
    s.books.forEach(b => { const q = eo((T - (T_PUSTAKA + 0.4 + b.d * 1.6)) / 0.3); b.b.scale.set(1, Math.max(0.001, q), 1); b.b.position.y = b.y - (1 - q) * 0.2; });
  });
  // the open book in his hands while the verse is read
  const bq = eo((T - (T_HOLD - 0.1)) / 0.4) * (1 - eo((T - (B[3] - 0.1)) / 0.35));
  bookG.visible = bq > 0.01; bookG.scale.setScalar(Math.max(0.001, bq));
  bookG.position.set(man.position.x + 0.02, 2.02 + Math.sin(T * 1.8) * 0.01, man.position.z + 0.62);
  bookG.rotation.set(0.75, 0.1, 0);
  festAt(T, dark);
  dust.forEach(s => { const u = s.userData; s.position.set(u.x + Math.sin(T * 0.4 + u.ph) * 0.4, u.y + ((T * u.sp + u.ph) % 3) * 0.5, u.z); s.material.opacity = 0.5 * (1 - 0.6 * dark); });
  R.render(S, cam); drawOverlay(t); return true;
};
window.ready = true;
