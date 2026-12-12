import * as THREE from 'three';
const W = 1080, H = 1920;
const TL = await (await fetch('timeline.json')).json();
await Promise.all(['40px Kalam', '40px PopSB', '40px PopXB', '40px AmiriQ'].map(f => document.fonts.load(f)));
const logo = new Image(); logo.src = 'logo.png'; await logo.decode();
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const eo = x => 1 - Math.pow(1 - clamp(x), 3);
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const lerp = THREE.MathUtils.lerp;
const B = TL.bounds;
const SN = TL.sents;

// ---------------------------------------------------------------- renderer
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(R.domElement);
const ov = document.createElement('canvas'); ov.width = W; ov.height = H; document.body.appendChild(ov);
const g2 = ov.getContext('2d');

const S = new THREE.Scene();
const FOG0 = new THREE.Color('#3b3558'), FOG1 = new THREE.Color('#1c1a2a');
S.fog = new THREE.Fog(FOG0.clone(), 30, 110);
const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 400);

// sky: dusk (golden horizon, violet top, stars); uD = darkening for the fall (0..1)
const skyU = { uD: { value: 0 } };
{
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: `varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `uniform float uD; varying vec3 vp;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main(){ float h = clamp(vp.y,0.0,1.0);
      vec3 hor = mix(vec3(0.98,0.62,0.38), vec3(0.45,0.14,0.10), uD);
      vec3 mid = mix(vec3(0.55,0.36,0.55), vec3(0.20,0.08,0.12), uD);
      vec3 top = mix(vec3(0.13,0.14,0.32), vec3(0.05,0.04,0.08), uD);
      vec3 c = mix(hor, mid, smoothstep(0.0,0.16,h)); c = mix(c, top, smoothstep(0.14,0.6,h));
      vec2 g = floor(vp.xz/(vp.y+0.3)*120.0);
      float st = step(0.996, h2(g)) * smoothstep(0.25,0.6,h);
      c += vec3(1.0,0.95,0.85)*st*0.9*(1.0-uD*0.7);
      gl_FragColor = vec4(c,1.0); }` });
  S.add(new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), m));
}
const hemi = new THREE.HemisphereLight('#9fa6d8', '#5a4030', 1.25); S.add(hemi);
const sun = new THREE.DirectionalLight('#ffb27a', 1.6); sun.position.set(-12, 10, -16);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
sun.target.position.set(0, 0, -4); S.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#aab8ff', 0.45); fill.position.set(8, 8, 14); S.add(fill);
const warm = new THREE.PointLight('#ffb54a', 0, 16, 1.5); warm.position.set(0, 3.2, 2.5); S.add(warm);

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0, flatShading: !!o.flat, ...o.extra });
function mesh(geo, m, x = 0, y = 0, z = 0, parent = S, cast = true) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o;
}
let seed = 23; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---------------------------------------------------------------- ground: stone plaza + street
{
  const g = new THREE.PlaneGeometry(260, 260, 120, 120); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const far = THREE.MathUtils.smoothstep(Math.hypot(x, z + 10), 30, 60);
    p.setY(i, (Math.sin(x * 0.07) * 2.5 + Math.cos(z * 0.06) * 2 + 2) * far);
  }
  g.computeVertexNormals();
  mesh(g, mat('#b89a74'), 0, 0, 0, S, false);
  // paving: a slightly lighter street strip
  const st = mesh(new THREE.PlaneGeometry(4.6, 60), mat('#cdb48c'), 0, 0.012, -22, S, false); st.rotation.x = -Math.PI / 2;
  const pl = mesh(new THREE.CircleGeometry(4.2, 40), mat('#d4bc95'), 0, 0.014, 1.2, S, false); pl.rotation.x = -Math.PI / 2;
}

// ---------------------------------------------------------------- houses along the street (white walls, terracotta roofs)
const winM = [];
{
  const wallC = ['#f3ebdc', '#efe2cb', '#f7f0e2'], roofM = mat('#b5563a', { flat: true }), roof2 = mat('#a24a31', { flat: true });
  for (const side of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      const z = -5 - k * 5.2, w = 4.4, d = 4.6, h = 3.4 + rnd() * 2.6, x = side * (2.3 + 2.4 + rnd() * 0.3);
      mesh(new THREE.BoxGeometry(w, h, d), mat(wallC[k % 3]), x, h / 2, z);
      const r = mesh(new THREE.ConeGeometry(3.3, 1.1, 4), k % 2 ? roofM : roof2, x, h + 0.55, z); r.rotation.y = Math.PI / 4; r.scale.set(1, 1, 1.05);
      // glowing windows facing the street
      for (let j = 0; j < 2; j++) {
        const wm = new THREE.MeshStandardMaterial({ color: '#3b2a1e', emissive: '#ffb347', emissiveIntensity: 0 });
        const wdw = mesh(new THREE.PlaneGeometry(0.7, 1.0), wm, x - side * (w / 2 + 0.01), 1.6 + (j ? 1.4 : 0) * (h > 4.5 ? 1 : 0), z + (j ? 0.9 : -0.9), S, false);
        wdw.rotation.y = -side * Math.PI / 2; winM.push({ m: wm, d: k / 7 + rnd() * 0.08 });
      }
    }
  }
  // distant city: minaret + mosque silhouette
  const sil = mat('#4b3f55', { flat: true });
  mesh(new THREE.BoxGeometry(2.4, 14, 2.4), sil, 9, 7, -58, S, false);
  mesh(new THREE.BoxGeometry(3.0, 0.6, 3.0), sil, 9, 14.3, -58, S, false);
  mesh(new THREE.BoxGeometry(1.6, 3, 1.6), sil, 9, 16, -58, S, false);
  mesh(new THREE.BoxGeometry(26, 6, 10), sil, -6, 3, -62, S, false);
  for (let i = 0; i < 12; i++) { const h = 4 + rnd() * 7; mesh(new THREE.BoxGeometry(4 + rnd() * 4, h, 4), sil, -40 + i * 7, h / 2, -70 - rnd() * 6, S, false); }
}

// ---------------------------------------------------------------- Mezquita-style arcade behind the stickman (red/white horseshoe arches)
{
  const stone = mat('#e9dcc3'), red = mat('#b4472f'), cream = mat('#f2e6cf'), dark = mat('#2b1d18');
  const Z = 0; const ARC = new THREE.Group(); ARC.position.set(0, 0, -41); ARC.scale.setScalar(2.1); S.add(ARC);
  mesh(new THREE.BoxGeometry(8.6, 0.4, 1.0), stone, 0, 4.9, Z, ARC);
  mesh(new THREE.BoxGeometry(8.6, 0.9, 0.9), cream, 0, 5.5, Z, ARC);
  for (let k = 0; k < 4; k++) mesh(new THREE.BoxGeometry(0.35, 0.5, 0.35), cream, -4 + 0.3 + k * (7.4 / 3) + 0.2, 6.15, Z, ARC);
  for (let i = 0; i < 4; i++) {
    const cx = -3.3 + i * 2.2;
    // back fill (dark interior)
    mesh(new THREE.PlaneGeometry(2.0, 3.6), dark, cx, 2.6, Z - 0.35, ARC, false);
    // horseshoe arch of voussoirs
    const n = 13, r = 0.95, cy = 3.55;
    for (let k = 0; k < n; k++) {
      const a = -0.35 + (Math.PI + 0.7) * (k + 0.5) / n;
      const v = mesh(new THREE.BoxGeometry(0.34, 0.24, 0.5), k % 2 ? red : cream, cx + Math.cos(a) * r, cy + Math.sin(a) * r, Z, ARC);
      v.rotation.z = a + Math.PI / 2;
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = -4.4 + i * 2.2;
    mesh(new THREE.CylinderGeometry(0.17, 0.2, 3.3, 10), mat('#8f6f5a'), x, 1.65, Z, ARC);
    mesh(new THREE.BoxGeometry(0.55, 0.3, 0.55), cream, x, 3.4, Z, ARC);
  }
}

// ---------------------------------------------------------------- street lamps (light up one by one)
const lamps = [];
{
  const post = mat('#3a2f2a', { flat: true });
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,220,150,1)'); gr.addColorStop(0.35, 'rgba(255,190,110,0.45)'); gr.addColorStop(1, 'rgba(255,170,80,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const spots = [[-2.1, 3.5], [2.1, 3.5], [-2.1, -1.5], [2.1, -1.5], [-2.1, -7], [2.1, -7], [-2.1, -12.5], [2.1, -12.5], [-2.1, -18], [2.1, -18], [-2.1, -24], [2.1, -24], [-2.1, -30], [2.1, -30], [-2.1, -36], [2.1, -36]];
  spots.forEach(([x, z], i) => {
    mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.0, 7), post, x, 1.5, z);
    mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 6), post, x, 3.02, z);
    const lm = new THREE.MeshStandardMaterial({ color: '#f6d28a', emissive: '#ffb347', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
    const head = mesh(new THREE.OctahedronGeometry(0.22, 0), lm, x, 3.3, z, S, false); head.scale.y = 1.4;
    mesh(new THREE.ConeGeometry(0.22, 0.2, 6), post, x, 3.62, z, S, false);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sp.position.set(x, 3.3, z); sp.scale.set(2.2, 2.2, 2.2); S.add(sp);
    lamps.push({ lm, sp, order: Math.floor(i / 2), ph: rnd() * 6 });
  });
}

// ---------------------------------------------------------------- library shelves (rise up on "Perpustakaan")
const shelves = [];
{
  const wood = mat('#6b4528', { flat: true }), wood2 = mat('#563620', { flat: true });
  const bookC = ['#a63d2f', '#2f6f8f', '#c99a3a', '#3f7d4f', '#7a4b8c', '#d1694a', '#295a6b'];
  [[-1.75, -0.3, 0.3], [1.75, -0.3, -0.3]].forEach(([x, z, ry], si) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; S.add(g);
    mesh(new THREE.BoxGeometry(1.7, 3.0, 0.12), wood2, 0, 1.5, -0.3, g);
    for (const sx of [-0.85, 0.85]) mesh(new THREE.BoxGeometry(0.1, 3.0, 0.7), wood, sx, 1.5, 0, g);
    const books = [];
    for (let r = 0; r < 4; r++) {
      mesh(new THREE.BoxGeometry(1.7, 0.08, 0.7), wood, 0, 0.1 + r * 0.75, 0, g);
      let bx = -0.75;
      while (bx < 0.7) {
        const bw = 0.08 + rnd() * 0.07, bh = 0.42 + rnd() * 0.2;
        const b = mesh(new THREE.BoxGeometry(bw, bh, 0.42), mat(bookC[Math.floor(rnd() * 7)]), bx + bw / 2, 0.14 + r * 0.75 + bh / 2, 0.05, g, false);
        b.rotation.z = (rnd() - 0.5) * 0.06; books.push({ b, y: b.position.y, d: rnd() }); bx += bw + 0.012;
      }
    }
    shelves.push({ g, books, si });
  });
}

// ---------------------------------------------------------------- open book in the stickman's hands (scene 3)
const bookG = new THREE.Group();
{
  const pg = mat('#fbf4e2'), cov = mat('#2f6f5a');
  for (const s of [-1, 1]) {
    const p = mesh(new THREE.BoxGeometry(0.34, 0.02, 0.46), pg, s * 0.18, 0, 0, bookG, false); p.rotation.z = -s * 0.22;
    const c = mesh(new THREE.BoxGeometry(0.36, 0.015, 0.48), cov, s * 0.18, -0.015, 0, bookG, false); c.rotation.z = -s * 0.22;
  }
  bookG.visible = false; S.add(bookG);
}

// floating light motes / dust
const dust = [];
{
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,225,170,1)'); gr.addColorStop(1, 'rgba(255,225,170,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  for (let i = 0; i < 70; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
    s.userData = { x: -7 + rnd() * 14, y: 0.4 + rnd() * 5, z: -12 + rnd() * 16, sp: 0.08 + rnd() * 0.2, ph: rnd() * 6 };
    const sc = 0.05 + rnd() * 0.07; s.scale.set(sc, sc, sc); S.add(s); dust.push(s);
  }
}
