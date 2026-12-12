// ---------------------------------------------------------------- the signature stickman (3D, ink outline, hatched body)
const INK = '#2a1f16';
const inkM = new THREE.MeshBasicMaterial({ color: INK });
const outlineM = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
const paperM = new THREE.MeshStandardMaterial({ color: '#fbf6ea', roughness: 0.95 });
const hatchTex = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#fbf6ea'; x.fillRect(0, 0, 256, 512); x.strokeStyle = 'rgba(42,31,22,0.85)'; x.lineCap = 'round';
  let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 70; y < 470; y += 34) { x.lineWidth = 3.2 + r() * 1.4; x.beginPath(); const a = -10 + r() * 30, b = 266 - r() * 30; x.moveTo(a, y + 6 + r() * 6); x.bezierCurveTo(a + 70, y - 8 + r() * 8, b - 80, y + 10 + r() * 8, b, y - 6 + r() * 6); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
})();
const bodyM = new THREE.MeshStandardMaterial({ color: '#ffffff', map: hatchTex, roughness: 0.95 });
function outlined(geo, m, parent, w = 0.035) {
  const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; parent.add(o);
  const h = new THREE.Mesh(geo, outlineM); h.scale.setScalar(1); h.onBeforeRender = () => {}; o.add(h);
  // inflate along normals via a cloned geometry
  const g2 = geo.clone(); const p = g2.attributes.position, n = g2.attributes.normal;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w);
  h.geometry = g2; return o;
}
const man = new THREE.Group(); S.add(man);
const hips = new THREE.Group(); hips.position.y = 1.35; man.add(hips);
const torso = new THREE.Group(); hips.add(torso);
outlined(new THREE.CapsuleGeometry(0.32, 0.95, 6, 20), bodyM, torso).position.y = 0.62;
const headG = new THREE.Group(); headG.position.y = 1.62; torso.add(headG);
outlined(new THREE.SphereGeometry(0.46, 32, 20), paperM, headG, 0.04);
const eyes = [];
for (const ex of [-0.15, 0.15]) { const e = mesh(new THREE.SphereGeometry(0.058, 12, 10), inkM, ex, 0.06, 0.43, headG, false); e.scale.z = 0.5; eyes.push(e); }
const brow = [];
for (const ex of [-0.15, 0.15]) { const b = mesh(new THREE.CapsuleGeometry(0.018, 0.1, 2, 6), inkM, ex, 0.2, 0.42, headG, false); b.rotation.z = Math.PI / 2; brow.push(b); }
const smile = mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 18, Math.PI), inkM, 0, -0.1, 0.43, headG, false); smile.rotation.z = Math.PI;
const frown = mesh(new THREE.TorusGeometry(0.1, 0.022, 6, 18, Math.PI), inkM, 0, -0.2, 0.43, headG, false);
const oh = mesh(new THREE.TorusGeometry(0.055, 0.02, 6, 16), inkM, 0, -0.13, 0.44, headG, false);
// legs
function limb(len, r) { const g = new THREE.Group(); const m = mesh(new THREE.CapsuleGeometry(r, len, 4, 10), inkM, 0, -len / 2, 0, g); return g; }
const legs = [-0.14, 0.14].map(x => { const l = limb(1.15, 0.055); l.position.set(x, 0.05, 0); hips.add(l);
  const foot = outlined(new THREE.SphereGeometry(0.12, 14, 10), paperM, l, 0.025); foot.position.set(0, -1.22, 0.07); foot.scale.set(1.1, 0.55, 1.5); return l; });
// arms: shoulder -> upper -> elbow -> fore -> mitten
function arm(side) {
  const sh = new THREE.Group(); sh.position.set(0.3 * side, 1.02, 0); torso.add(sh);
  const up = limb(0.5, 0.05); sh.add(up);
  const el = new THREE.Group(); el.position.y = -0.55; up.add(el);
  const fo = limb(0.48, 0.05); el.add(fo);
  const hand = outlined(new THREE.SphereGeometry(0.11, 14, 10), paperM, fo, 0.025); hand.position.y = -0.56; hand.scale.set(0.85, 1.15, 0.7);
  return { sh, el, side };
}
const AR = arm(-1), AL = arm(1);
// poses: [shoulder x, shoulder z, elbow x, elbow z] (radians). side sign mirrors z.
const P = {
  idle: { L: [0.05, 0.18, -0.25, 0], R: [0.05, -0.18, -0.25, 0], head: [0, 0], brow: 0, mouth: 'smile', lean: 0 },
  think: { L: [-0.15, 0.22, -0.3, 0], R: [-1.25, -0.55, -2.25, 0.35], head: [0.12, 0.13], brow: 0.07, mouth: 'oh', lean: 0.03 },
  point: { L: [0.05, 0.2, -0.25, 0], R: [-1.5, -0.3, -0.12, 0], head: [-0.1, 0.0], brow: 0.02, mouth: 'smile', lean: -0.02 },
  shrug: { L: [0.1, 1.05, -0.2, -1.6], R: [0.1, -1.05, -0.2, 1.6], head: [0.05, 0.12], brow: -0.04, mouth: 'frown', lean: 0.02 },
  pray: { L: [-0.45, 0.35, -1.75, -0.35], R: [-0.45, -0.35, -1.75, 0.35], head: [0.22, 0], brow: 0.0, mouth: 'smile', lean: 0.04 },
  fieldpoint: { L: [0.05, 0.2, -0.25, 0], R: [-1.15, -0.25, -0.1, 0], head: [0.0, 0.05], brow: 0.03, mouth: 'smile', lean: 0 },
  thumbs: { L: [0.05, 0.18, -0.25, 0], R: [-1.1, -0.25, -1.4, 0.2], head: [-0.06, 0], brow: 0.04, mouth: 'smile', lean: -0.01 },
  read: { L: [-0.75, 0.28, -1.3, -0.25], R: [-0.75, -0.28, -1.3, 0.25], head: [0.28, 0], brow: 0.02, mouth: 'smile', lean: 0.04 },
  shock: { L: [-0.65, 0.8, -1.45, -0.25], R: [-0.65, -0.8, -1.45, 0.25], head: [-0.08, 0], brow: 0.1, mouth: 'oh', lean: 0.06 },
  joy: { L: [-0.65, 0.75, -1.35, -0.25], R: [-0.65, -0.75, -1.35, 0.25], head: [-0.12, 0], brow: 0.05, mouth: 'smile', lean: -0.03 },
};
