
// ================================================================ CHARACTERS (user 5 Dec 20:09 WIB, character sheet)
// Ustadz Rahman (dakwah) and Pak Hasan Tarikh (sejarah Islam). Cartoon 3D with ink outlines, faithful to the sheet palette.
const PAL = { green: '#2e7d4f', white: '#f6f3ea', gold: '#e2a92c', slate: '#2c3e50', maroon: '#8e2a2a', tweed: '#8b5a2b', cream: '#ecdcb0', paper: '#f4f1ea', skin: '#eab48a', skin2: '#d99a6c', ink: '#1d1b1a', hair: '#1c1a19', wbeard: '#f2f0ea' };
const INKM = new THREE.MeshBasicMaterial({ color: PAL.ink });
const OUTM = new THREE.MeshBasicMaterial({ color: PAL.ink, side: THREE.BackSide });
const tm = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, ...o });
const toonGrad = (() => { const d = new Uint8Array([90, 175, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const cm = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: toonGrad, ...o });
function part(geo, m, parent, x = 0, y = 0, z = 0, ow = 0.03) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o);
  if (ow > 0) { const g = geo.clone(); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * ow, p.getY(i) + n.getY(i) * ow, p.getZ(i) + n.getZ(i) * ow);
    const h = new THREE.Mesh(g, OUTM); o.add(h); }
  return o;
}
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t; }

// face expressions from the sheet: netral, senang, kaget, serius, berpikir, terharu
const EXPR = {
  netral: { mouth: 'smile', ms: 0.6, brow: 0, browTilt: 0, eye: 1, tear: 0 },
  senang: { mouth: 'grin', ms: 1, brow: 0.04, browTilt: 0, eye: 0.35, tear: 0 },
  kaget: { mouth: 'oh', ms: 1, brow: 0.09, browTilt: 0, eye: 1.25, tear: 0 },
  serius: { mouth: 'flat', ms: 1, brow: -0.02, browTilt: 0.35, eye: 0.7, tear: 0 },
  berpikir: { mouth: 'flat', ms: 0.8, brow: 0.03, browTilt: -0.3, eye: 1, tear: 0 },
  terharu: { mouth: 'frown', ms: 0.8, brow: 0.02, browTilt: -0.4, eye: 0.3, tear: 1 },
};

function makeChar(kind, HY = 1.35) {
  const R = kind === 'rahman';
  const C = { root: new THREE.Group(), kind };
  const root = C.root; S.add(root);
  const hips = new THREE.Group(); hips.position.y = HY; root.add(hips); C.hips = hips;
  const torso = new THREE.Group(); hips.add(torso); C.torso = torso;
  // legs + shoes (trousers dark slate)
  C.legs = [-0.13, 0.13].map(x => { const l = new THREE.Group(); l.position.set(x, 0.05, 0); hips.add(l);
    part(new THREE.CapsuleGeometry(0.07, HY - 0.3, 4, 10), cm(PAL.slate), l, 0, -(HY - 0.15) / 2, 0, 0.02);
    const sh = part(new THREE.SphereGeometry(0.13, 16, 10), cm('#3a2a20'), l, 0, -(HY - 0.07), 0.06, 0.02); sh.scale.set(1, 0.6, 1.5); return l; });
  // body garment
  if (R) {
    part(new THREE.CylinderGeometry(0.31, 0.46, 1.95, 28), cm(PAL.white), torso, 0, 0.3, 0, 0.03);        // gamis
    part(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6), cm(PAL.gold), torso, 0, 0.75, 0.355, 0);          // button placket
    for (let i = 0; i < 3; i++) part(new THREE.SphereGeometry(0.03, 8, 6), cm(PAL.gold), torso, 0, 0.95 - i * 0.18, 0.36, 0);
    // green sorban hanging over both shoulders (front strips with gold tips)
    for (const sx of [-1, 1]) {
      const s = part(new THREE.BoxGeometry(0.13, 1.05, 0.05), cm(PAL.green), torso, sx * 0.2, 0.68, 0.33, 0.015); s.rotation.z = sx * 0.06; s.rotation.x = -0.12;
      part(new THREE.BoxGeometry(0.14, 0.06, 0.06), cm(PAL.gold), s, 0, -0.5, 0.0, 0);
      const b = part(new THREE.BoxGeometry(0.13, 0.6, 0.05), cm(PAL.green), torso, sx * 0.2, 0.9, -0.33, 0.015); b.rotation.x = 0.1;
    }
    part(new THREE.TorusGeometry(0.27, 0.07, 10, 28), cm(PAL.green), torso, 0, 1.28, 0, 0.015).rotation.x = Math.PI / 2;
  } else {
    part(new THREE.CylinderGeometry(0.31, 0.45, 1.6, 28), cm(PAL.tweed), torso, 0, 0.47, 0, 0.03);         // tweed coat
    const tw = canvasTex(64, 64, (x) => { x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); });
    part(new THREE.BoxGeometry(0.03, 1.15, 0.03), cm('#6e4520'), torso, 0.03, 0.62, 0.38, 0);              // coat opening
    for (let i = 0; i < 3; i++) part(new THREE.SphereGeometry(0.03, 8, 6), cm('#3a2a20'), torso, 0.09, 1.0 - i * 0.2, 0.37, 0);
    part(new THREE.TorusGeometry(0.26, 0.08, 10, 28), cm(PAL.cream), torso, 0, 1.28, 0, 0.015).rotation.x = Math.PI / 2; // scarf
    const sc = part(new THREE.BoxGeometry(0.11, 0.55, 0.05), cm(PAL.cream), torso, -0.15, 1.0, 0.34, 0.015); sc.rotation.z = 0.12;
    // satchel strap + bag
    const st = part(new THREE.BoxGeometry(0.05, 1.05, 0.03), cm('#4a2f1a'), torso, 0.02, 0.85, 0.37, 0); st.rotation.z = 0.55;
    part(new THREE.BoxGeometry(0.34, 0.27, 0.12), cm('#5a3820'), torso, -0.3, 0.34, 0.33, 0.02);
    // manuscript scrolls on the back
    for (const [dx, h, rz] of [[-0.12, 1.05, 0.18], [0.08, 0.95, 0.1]]) {
      const s = part(new THREE.CylinderGeometry(0.08, 0.08, h, 16), cm(PAL.cream), torso, dx, 1.25, -0.42, 0.02); s.rotation.z = rz;
      part(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 16), cm('#a3402f'), s, 0, h / 2 - 0.08, 0, 0);
    }
  }
  // head
  const headG = new THREE.Group(); headG.position.y = 1.8; headG.scale.setScalar(1.17); torso.add(headG); C.headG = headG;
  part(new THREE.SphereGeometry(0.42, 32, 22), cm(PAL.skin), headG, 0, 0, 0, 0.03).scale.set(1, 1.06, 0.98);
  for (const sx of [-1, 1]) part(new THREE.SphereGeometry(0.09, 12, 8), cm(PAL.skin2), headG, sx * 0.41, -0.02, 0, 0.02);
  // eyes, brows, mouths
  C.eyes = [-0.14, 0.14].map(x => { const e = part(new THREE.SphereGeometry(0.05, 12, 10), INKM, headG, x, 0.04, 0.39, 0); e.scale.z = 0.5; return e; });
  C.brows = [-0.14, 0.14].map(x => { const b = part(new THREE.CapsuleGeometry(R ? 0.028 : 0.022, 0.11, 2, 6), R ? INKM : cm('#e8e6e0'), headG, x, 0.15, 0.4, 0); b.rotation.z = Math.PI / 2; return b; });
  const mouthY = R ? -0.13 : -0.17;
  C.mouths = {
    smile: part(new THREE.TorusGeometry(0.07, 0.018, 6, 16, Math.PI), INKM, headG, 0, mouthY + 0.03, 0.4, 0),
    grin: part(new THREE.SphereGeometry(0.075, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), cm('#7a2222'), headG, 0, mouthY + 0.03, 0.385, 0),
    oh: part(new THREE.SphereGeometry(0.05, 12, 8), cm('#7a2222'), headG, 0, mouthY, 0.39, 0),
    flat: part(new THREE.CapsuleGeometry(0.016, 0.09, 2, 6), INKM, headG, 0, mouthY, 0.4, 0),
    frown: part(new THREE.TorusGeometry(0.065, 0.018, 6, 16, Math.PI), INKM, headG, 0, mouthY - 0.03, 0.4, 0),
  };
  C.mouths.smile.rotation.z = Math.PI; C.mouths.grin.rotation.x = 0; C.mouths.flat.rotation.z = Math.PI / 2; C.mouths.oh.scale.set(0.8, 1.2, 0.5);
  C.blush = [-1, 1].map(sx => { const b = part(new THREE.CircleGeometry(0.05, 16), new THREE.MeshBasicMaterial({ color: '#f08a8a', transparent: true, opacity: 0 }), headG, sx * 0.22, -0.04, 0.385, 0); return b; });
  C.tear = part(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: '#58a8e8' }), headG, 0.2, -0.05, 0.38, 0); C.tear.scale.y = 1.4;
  if (R) {
    // spade beard + moustache + hair at the sides
    const bd = part(new THREE.SphereGeometry(0.33, 24, 16), cm(PAL.hair), headG, 0, -0.3, 0.13, 0.02); bd.scale.set(1.12, 1.0, 0.75);
    const bt = part(new THREE.ConeGeometry(0.22, 0.32, 20), cm(PAL.hair), headG, 0, -0.6, 0.13, 0.02); bt.rotation.x = Math.PI;
    const ms = part(new THREE.CapsuleGeometry(0.035, 0.2, 2, 8), cm(PAL.hair), headG, 0, -0.08, 0.39, 0.01); ms.rotation.z = Math.PI / 2;
    // mouth sits on the beard: move mouths forward
    Object.values(C.mouths).forEach(m => { m.position.z = 0.44; });
    for (const sx of [-1, 1]) { const h = part(new THREE.SphereGeometry(0.17, 14, 10), cm(PAL.hair), headG, sx * 0.33, 0.08, -0.08, 0.015); h.scale.set(0.6, 1.1, 1.1); }
    // tall white peci with gold zigzag embroidery
    const zig = canvasTex(512, 128, (x, w, h) => { x.fillStyle = '#fbf8ef'; x.fillRect(0, 0, w, h); x.strokeStyle = PAL.gold; x.lineWidth = 9; x.beginPath();
      for (let i = 0; i <= 16; i++) x.lineTo(i * w / 16, i % 2 ? 30 : 74); x.stroke(); x.fillStyle = PAL.gold; for (let i = 0; i < 16; i++) { x.beginPath(); x.arc(i * w / 16 + w / 32, 22, 5, 0, 7); x.fill(); } x.fillRect(0, 96, w, 8); });
    const peci = part(new THREE.CylinderGeometry(0.4, 0.42, 0.42, 36, 1, false), cm('#ffffff', { map: zig }), headG, 0, 0.43, -0.02, 0.025);
    part(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 36), cm('#fbf8ef'), headG, 0, 0.65, -0.02, 0.02);
  } else {
    // white side hair + bald crown, big curled white moustache, round gold glasses + chain, maroon tarbush with tassel
    for (const sx of [-1, 1]) { const h = part(new THREE.SphereGeometry(0.15, 14, 10), cm(PAL.wbeard), headG, sx * 0.36, -0.02, -0.06, 0.015); h.scale.set(0.6, 1.0, 1.2); }
    for (const sx of [-1, 1]) {
      const m = part(new THREE.CapsuleGeometry(0.055, 0.2, 4, 10), cm(PAL.wbeard), headG, sx * 0.12, -0.09, 0.4, 0.015); m.rotation.z = sx * 1.25;
      const c = part(new THREE.TorusGeometry(0.06, 0.03, 8, 14, Math.PI * 1.3), cm(PAL.wbeard), headG, sx * 0.25, -0.05, 0.36, 0.01); c.rotation.z = sx > 0 ? -0.6 : Math.PI + 0.6; c.rotation.y = sx * 0.5;
    }
    const goldM = cm(PAL.gold);
    for (const sx of [-1, 1]) {
      part(new THREE.TorusGeometry(0.105, 0.018, 8, 28), goldM, headG, sx * 0.145, 0.04, 0.42, 0);
      const lens = part(new THREE.CircleGeometry(0.1, 24), new THREE.MeshBasicMaterial({ color: '#d8ecf4', transparent: true, opacity: 0.35 }), headG, sx * 0.145, 0.04, 0.425, 0);
      const arm = part(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), goldM, headG, sx * 0.26, 0.05, 0.22, 0); arm.rotation.x = Math.PI / 2;
    }
    part(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 6), goldM, headG, 0, 0.05, 0.43, 0).rotation.z = Math.PI / 2;
    // glasses chain hanging down to the coat
    const chainPts = []; for (let i = 0; i <= 12; i++) { const u = i / 12; chainPts.push(new THREE.Vector3(0.26 + u * 0.05, 0.03 - u * 0.55 + Math.sin(u * Math.PI) * -0.05, 0.3 - u * 0.05)); }
    const chain = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chainPts), 20, 0.01, 5), goldM); headG.add(chain);
    const tar = part(new THREE.CylinderGeometry(0.3, 0.38, 0.5, 32), cm(PAL.maroon), headG, 0, 0.42, -0.03, 0.025);
    const tq = new THREE.Group(); tq.position.set(0, 0.68, -0.03); headG.add(tq); C.tassel = tq;
    const cord = part(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6), INKM, tq, 0.1, -0.12, -0.1, 0); cord.rotation.z = 0.7;
    part(new THREE.ConeGeometry(0.05, 0.16, 10), INKM, tq, 0.2, -0.26, -0.18, 0);
  }
  // arms: shoulder -> upper sleeve -> elbow -> fore sleeve -> hand
  const sleeve = R ? PAL.white : PAL.tweed;
  function arm(side) {
    const sh = new THREE.Group(); sh.position.set(0.4 * side, 1.22, 0); torso.add(sh);
    part(new THREE.CapsuleGeometry(0.085, 0.36, 4, 10), cm(sleeve), sh, 0, -0.22, 0, 0.02);
    const el = new THREE.Group(); el.position.y = -0.45; sh.add(el);
    part(new THREE.CapsuleGeometry(0.08, 0.32, 4, 10), cm(sleeve), el, 0, -0.2, 0, 0.02);
    const hand = part(new THREE.SphereGeometry(0.09, 14, 10), cm(PAL.skin), el, 0, -0.45, 0, 0.02); hand.scale.set(0.9, 1.1, 0.8);
    return { sh, el, hand, side };
  }
  C.AR = arm(-1); C.AL = arm(1);
  // signature hand props
  if (R) {
    const tas = new THREE.Group(); C.AL.hand.add(tas); tas.position.set(0, -0.16, 0.02);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; part(new THREE.SphereGeometry(0.03, 8, 6), cm('#7a4a22'), tas, Math.cos(a) * 0.11, Math.sin(a) * 0.15, 0, 0); }
    part(new THREE.ConeGeometry(0.03, 0.08, 6), cm(PAL.gold), tas, 0, -0.2, 0, 0).rotation.x = Math.PI;
    C.tasbih = tas;
  } else {
    const mg = new THREE.Group(); C.AR.hand.add(mg); mg.position.set(0, -0.08, 0.05);
    part(new THREE.CylinderGeometry(0.025, 0.03, 0.22, 8), cm('#5a3820'), mg, 0, -0.05, 0, 0.01);
    const rim = part(new THREE.TorusGeometry(0.11, 0.022, 8, 24), cm('#6e4520'), mg, 0, 0.14, 0, 0.01); rim.rotation.y = Math.PI / 2;
    part(new THREE.CircleGeometry(0.1, 20), new THREE.MeshBasicMaterial({ color: '#cfe8f4', transparent: true, opacity: 0.55, side: THREE.DoubleSide }), mg, 0, 0.14, 0, 0).rotation.y = Math.PI / 2;
    C.magnifier = mg; mg.visible = false;
    const rs = new THREE.Group(); C.AL.hand.add(rs); rs.position.set(0, -0.05, 0.12); rs.rotation.x = 1.2;
    part(new THREE.BoxGeometry(0.4, 0.01, 0.3), cm(PAL.cream), rs, 0.12, 0, 0, 0.01);
    for (const dx of [-0.08, 0.32]) part(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 10), cm(PAL.cream), rs, dx, 0, 0, 0.01).rotation.x = Math.PI / 2;
    C.scroll = rs; rs.visible = false;
  }
  C.expr = 'netral';
  return C;
}

// poses from the sheet: diam, ceramah, menunjuk, jalan, berdoa, salam (Rahman) / bercerita, membaca, meneliti (Hasan)
// [shoulder x, shoulder z, elbow x, elbow z] per side; side sign mirrors z
const POSE = {
  diam: { L: [0.05, 0.12, -0.15, 0], R: [0.05, -0.12, -0.15, 0], head: [0, 0], lean: 0 },
  ceramah: { L: [0.05, 0.12, -0.15, 0], R: [-0.25, -0.25, -2.1, 0.0], head: [-0.05, 0.05], lean: -0.02 },
  menunjuk: { L: [0.05, 0.12, -0.15, 0], R: [-1.45, -0.25, -0.1, 0], head: [-0.05, 0], lean: -0.02 },
  berdoa: { L: [-0.55, 0.3, -1.6, -0.3], R: [-0.55, -0.3, -1.6, 0.3], head: [0.18, 0], lean: 0.03 },
  salam: { L: [0.05, 0.12, -0.15, 0], R: [-0.3, -0.75, -1.9, 0.6], head: [0, 0.06], lean: 0 },
  bercerita: { L: [-0.35, 0.65, -0.9, -0.2], R: [-0.35, -0.65, -0.9, 0.2], head: [-0.05, 0], lean: -0.02 },
  membaca: { L: [-0.75, 0.25, -1.1, -0.2], R: [-0.75, -0.25, -1.1, 0.2], head: [0.25, 0], lean: 0.04 },
  meneliti: { L: [0.05, 0.12, -0.15, 0], R: [-0.6, -0.35, -2.0, 0.55], head: [0.05, 0.05], lean: 0.04 },
  senang: { L: [-0.5, 0.8, -1.2, -0.2], R: [-0.5, -0.8, -1.2, 0.2], head: [-0.1, 0], lean: -0.03 },
};
function poseChar(C, a, b, k, t, expr) {
  const m = (u, v) => u.map((x, i) => lerp(x, v[i], k));
  for (const [A, key] of [[C.AR, 'R'], [C.AL, 'L']]) { const q = m(a[key], b[key]); A.sh.rotation.set(q[0], 0, q[1]); A.el.rotation.set(q[2], 0, q[3]); }
  const hd = m(a.head, b.head); C.headG.rotation.set(hd[0] + Math.sin(t * 1.3) * 0.025, Math.sin(t * 0.7) * 0.05, hd[1]);
  C.torso.rotation.x = lerp(a.lean, b.lean, k);
  faceChar(C, expr, t);
}
function faceChar(C, expr, t, blinkOverride) {
  const E = EXPR[expr];
  Object.entries(C.mouths).forEach(([n, o]) => o.visible = n === E.mouth);
  C.brows.forEach((x, i) => { x.position.y = 0.15 + E.brow; x.rotation.z = Math.PI / 2 + (i ? -1 : 1) * E.browTilt * 0.5; });
  C.blush.forEach(b => b.material.opacity = E.mouth === 'grin' ? 0.7 : 0);
  C.tear.visible = E.tear > 0; C.tear.position.y = -0.05 - ((t * 0.6) % 0.3);
  const blink = blinkOverride !== undefined ? blinkOverride : (t % 3.7) < 0.08;
  C.eyes.forEach(e => e.scale.y = blink ? 0.12 : E.eye);
  if (C.tassel) C.tassel.rotation.z = Math.sin(t * 2.4) * 0.15;
  if (C.tasbih) C.tasbih.rotation.z = Math.sin(t * 1.7) * 0.2;
  if (blinkOverride !== undefined) return;
  C.hips.position.y = 1.35 + Math.sin(t * 2.2) * 0.01;
  C.torso.scale.y = 1 + Math.sin(t * 2.2) * 0.006;
}
function walkChar(C, ph, amt) { C.legs[0].rotation.x = Math.sin(ph) * 0.45 * amt; C.legs[1].rotation.x = -Math.sin(ph) * 0.45 * amt; C.hips.position.y += Math.abs(Math.sin(ph)) * 0.04 * amt; }
