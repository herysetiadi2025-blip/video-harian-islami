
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
      const y = 3.0 + c.vy * Math.min(u, 0.8) - 4.9 * Math.min(u, 0.8) ** 2 * 0.6 - fall * 0.9;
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
const sparks = new THREE.Points(spG, spM); sparks.frustumCulled = false; S.add(sparks);
function ayatGlowAt(T) {
  const k = ease((T - (T_BACALAH - 0.3)) / 0.8) * (1 - ease((T - (B[3] - 0.5)) / 0.6));
  const k2 = Math.max(k, 0.5 * ease((T - (T_HOLD - 0.2)) / 0.8) * (1 - ease((T - (B[3] - 0.5)) / 0.6)));
  rays.material.opacity = 0.22 * k2 * (0.85 + 0.15 * Math.sin(T * 5));
  rays.position.set(bookG.position.x, bookG.position.y + 1.75, bookG.position.z); rays.scale.set(1, 1, 1);
  rays.rotation.y = T * 0.6;
  spM.opacity = 0.95 * k2;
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
