import * as THREE from 'three';
const W = 1080, H = 1920;
const TL = await (await fetch('timeline.json')).json();
await Promise.all(['40px Kalam', '40px PopSB', '40px PopXB'].map(f => document.fonts.load(f)));
const logo = new Image(); logo.src = 'logo.png'; await logo.decode();
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const eo = x => 1 - Math.pow(1 - clamp(x), 3);
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const back = x => { x = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const lerp = THREE.MathUtils.lerp;
const B = TL.bounds, SN = TL.sents;
const wt = (s, i) => SN[s].words[i].t;
const KW = SN.flatMap(s => s.words.filter(w => w.key).map(w => w.t));

// ---------------------------------------------------------------- COMIC x 3D: toon football pitch at sunrise, halftone sky, ink outlines
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.08; R.outputColorSpace = THREE.SRGBColorSpace;
R.domElement.style.filter = 'saturate(1.12) contrast(1.05)';
document.body.appendChild(R.domElement);
const ov = document.createElement('canvas'); ov.width = W; ov.height = H; document.body.appendChild(ov);
const g2 = ov.getContext('2d');
const S = new THREE.Scene();
S.fog = new THREE.Fog('#ffd9a8', 30, 70);
const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 300);
// halftone comic sky (canvas texture on a big sphere)
const skyTex = (() => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 1024); g.addColorStop(0, '#5bb8e8'); g.addColorStop(0.55, '#9fd8f0'); g.addColorStop(0.8, '#ffd9a8'); g.addColorStop(1, '#ffb877');
  x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
  for (let yy = 0; yy < 1024; yy += 22) for (let xx = (yy / 22) % 2 ? 11 : 0; xx < 1024; xx += 22) {
    const r = 1.2 + 4.5 * Math.pow(1 - yy / 1024, 2); x.fillStyle = 'rgba(255,255,255,0.35)'; x.beginPath(); x.arc(xx, yy, r, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); return t;
})();
S.add(new THREE.Mesh(new THREE.SphereGeometry(150, 48, 24), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })));
S.add(new THREE.HemisphereLight('#fff4e0', '#5f8f4a', 1.5));
const sun = new THREE.DirectionalLight('#fff0d6', 2.1); sun.position.set(7, 12, 8); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 }); S.add(sun, sun.target);
const fillL = new THREE.DirectionalLight('#cfe6ff', 0.45); fillL.position.set(-8, 5, 8); S.add(fillL);
const STAGE_Y = 0;
function mesh(geo, m, x = 0, y = 0, z = 0, parent = S, cast = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; }
// pitch: mowed stripes + white lines
{
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#5aa548' : '#4f9a3f'; x.fillRect(0, i * 128, 1024, 128); }
  x.strokeStyle = '#ffffff'; x.lineWidth = 10; x.beginPath(); x.moveTo(0, 512); x.lineTo(1024, 512); x.stroke();
  x.beginPath(); x.arc(512, 512, 150, 0, 7); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(512, 512, 12, 0, 7); x.fill();
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const f = mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshToonMaterial({ map: tx }), 0, 0, -4, S, false); f.rotation.x = -Math.PI / 2;
}
// stands with a bouncing crowd (instanced capsules) + flags
const crowd = [];
{
  const standM = new THREE.MeshToonMaterial({ color: '#2c3e50' });
  for (let r = 0; r < 4; r++) mesh(new THREE.BoxGeometry(30, 0.7, 1.2), standM, 0, 0.35 + r * 0.7, -13 - r * 1.2, S, false).scale.y = 1 + r;
  const cols = ['#e63946', '#f1faee', '#ffb703', '#219ebc', '#2e7d4f', '#fb8500'];
  const geo = new THREE.CapsuleGeometry(0.22, 0.35, 4, 8), hg = new THREE.SphereGeometry(0.18, 10, 8);
  let s = 5; const rr = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let r = 0; r < 4; r++) for (let i = 0; i < 34; i++) {
    const g = new THREE.Group(); g.position.set(-14 + i * 0.85 + rr() * 0.3, 1.0 + r * 1.4, -12.8 - r * 1.2); S.add(g);
    mesh(geo, new THREE.MeshToonMaterial({ color: cols[Math.floor(rr() * 6)] }), 0, 0, 0, g, false);
    mesh(hg, new THREE.MeshToonMaterial({ color: ['#e0a878', '#c98a5c', '#8d5a3b'][Math.floor(rr() * 3)] }), 0, 0.45, 0, g, false);
    crowd.push({ g, y: g.position.y, ph: rr() * 6, sp: 2 + rr() * 2 });
  }
}
// goal behind
const goal = new THREE.Group(); goal.position.set(-3.6, 0, -8.5); S.add(goal);
{
  const wm = new THREE.MeshToonMaterial({ color: '#ffffff' });
  mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 10), wm, -2.2, 1.2, 0, goal); mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 10), wm, 2.2, 1.2, 0, goal);
  mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.5, 10), wm, 0, 2.4, 0, goal).rotation.z = Math.PI / 2;
  const net = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.4, 16, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.45 }));
  net.position.set(0, 1.2, -0.8); goal.add(net);
}
// clouds drifting (toon puffs)
const clouds = [];
for (let i = 0; i < 5; i++) {
  const g = new THREE.Group(); const cm0 = new THREE.MeshToonMaterial({ color: '#ffffff' });
  for (let k = 0; k < 4; k++) mesh(new THREE.SphereGeometry(0.9 + k % 2 * 0.4, 16, 12), cm0, k * 1.0 - 1.5, (k % 2) * 0.35, 0, g, false);
  g.position.set(-14 + i * 7, 9 + (i % 3) * 1.6, -26); S.add(g); clouds.push(g);
}
