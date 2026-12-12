// The channel's signature stickman in 3D: hatched capsule body, white round head, thin ink limbs, mitten hands, ink outline.
// Pose names match render2.py POSES so a spec written for the 2D renderer drives the 3D one unchanged.
import { THREE, mesh, lerp, clamp, ease, canvasTex } from './lib.js';

const INK = '#2a1f16';
const inkM = new THREE.MeshBasicMaterial({ color: INK });
const outlineM = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
const paperM = new THREE.MeshStandardMaterial({ color: '#fbf6ea', roughness: 0.95 });
const hatch = canvasTex(256, 512, (x) => {
  x.fillStyle = '#fbf6ea'; x.fillRect(0, 0, 256, 512); x.strokeStyle = 'rgba(42,31,22,0.85)'; x.lineCap = 'round';
  let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 70; y < 470; y += 34) {
    x.lineWidth = 3.2 + r() * 1.4; x.beginPath(); const a = -10 + r() * 30, b = 266 - r() * 30;
    x.moveTo(a, y + 6 + r() * 6); x.bezierCurveTo(a + 70, y - 8 + r() * 8, b - 80, y + 10 + r() * 8, b, y - 6 + r() * 6); x.stroke();
  }
});
const bodyM = new THREE.MeshStandardMaterial({ color: '#ffffff', map: hatch, roughness: 0.95 });

function outlined(geo, m, parent, w = 0.035) {
  const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; parent.add(o);
  const g2 = geo.clone(); const p = g2.attributes.position, n = g2.attributes.normal;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w);
  o.add(new THREE.Mesh(g2, outlineM)); return o;
}
function limb(len, r) { const g = new THREE.Group(); mesh(new THREE.CapsuleGeometry(r, len, 4, 10), inkM, 0, -len / 2, 0, g); return g; }

// [shoulder rot x (neg = forward), shoulder rot z (outward +), elbow rot x, elbow rot z (outward +)] for the arm on the
// SCREEN-RIGHT (R) and SCREEN-LEFT (L) side when the man faces the camera. L values are mirrored automatically.
export const POSES = {
  idle:    { R: [0.05, 0.18, -0.25, 0], L: [0.05, 0.18, -0.25, 0] },
  wave:    { R: [-0.15, 2.45, 0, 0.45], L: [0.05, 0.18, -0.25, 0], wave: 'R' },
  cheer:   { R: [-0.1, 2.55, 0, 0.25], L: [-0.1, 2.55, 0, 0.25], hop: 1 },
  point:   { R: [-0.35, 1.5, -0.1, 0.05], L: [0.05, 0.18, -0.25, 0] },
  think:   { R: [-1.25, 0.55, -2.25, -0.35], L: [-0.55, 0.15, -1.45, -0.55], front: 1 },
  hips:    { R: [0.15, 0.85, 0.2, -1.75], L: [0.15, 0.85, 0.2, -1.75] },
  thumbs:  { R: [-1.0, 0.45, -1.3, 0], L: [0.15, 0.85, 0.2, -1.75] },
  crossed: { R: [-0.55, 0.2, -1.55, -1.25], L: [-0.45, 0.2, -1.6, -1.25], front: 1 },
  shock:   { R: [-0.25, 2.05, 0.2, -2.0], L: [-0.25, 2.05, 0.2, -2.0] },
  explain: { R: [-0.85, 0.75, -0.65, 0.1], L: [0.15, 0.85, 0.2, -1.75] },
  shrug:   { R: [-0.2, 0.9, -0.3, 1.45], L: [-0.2, 0.9, -0.3, 1.45] },
  sad:     { R: [0.05, 0.06, 0, 0], L: [0.05, 0.06, 0, 0], slump: 1 },
  dua:     { R: [-0.75, 0.3, -1.25, 0.1], L: [-0.75, 0.3, -1.25, 0.1] },
  joy:     { R: [-0.65, 0.75, -1.35, 0.25], L: [-0.65, 0.75, -1.35, 0.25] },
};
POSES.happy = POSES.cheer;

export class Stickman {
  constructor(scene, opts = {}) {
    this.root = new THREE.Group(); scene.add(this.root);
    const s = opts.scale || 1; this.root.scale.setScalar(s);
    this.hips = new THREE.Group(); this.hips.position.y = 1.35; this.root.add(this.hips);
    this.torso = new THREE.Group(); this.hips.add(this.torso);
    outlined(new THREE.CapsuleGeometry(0.32, 0.95, 6, 20), bodyM, this.torso).position.y = 0.62;
    this.head = new THREE.Group(); this.head.position.y = 1.62; this.torso.add(this.head);
    outlined(new THREE.SphereGeometry(0.46, 32, 20), paperM, this.head, 0.04);
    this.eyes = [-0.15, 0.15].map(ex => { const e = mesh(new THREE.SphereGeometry(0.058, 12, 10), inkM, ex, 0.06, 0.43, this.head, false); e.scale.z = 0.5; return e; });
    this.brows = [-0.15, 0.15].map(ex => { const b = mesh(new THREE.CapsuleGeometry(0.018, 0.1, 2, 6), inkM, ex, 0.2, 0.42, this.head, false); b.rotation.z = Math.PI / 2; return b; });
    this.smile = mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 18, Math.PI), inkM, 0, -0.1, 0.43, this.head, false); this.smile.rotation.z = Math.PI;
    this.frown = mesh(new THREE.TorusGeometry(0.1, 0.022, 6, 18, Math.PI), inkM, 0, -0.19, 0.43, this.head, false);
    this.oh = mesh(new THREE.TorusGeometry(0.055, 0.02, 6, 16), inkM, 0, -0.13, 0.44, this.head, false);
    const open = new THREE.Shape(); open.absarc(0, 0, 0.12, Math.PI, 2 * Math.PI, false); open.lineTo(-0.12, 0);
    this.grin = mesh(new THREE.ShapeGeometry(open, 12), inkM, 0, -0.08, 0.445, this.head, false);
    this.legs = [-0.14, 0.14].map(x => {
      const l = limb(1.15, 0.055); l.position.set(x, 0.05, 0); this.hips.add(l);
      const f = outlined(new THREE.SphereGeometry(0.12, 14, 10), paperM, l, 0.025); f.position.set(0, -1.22, 0.07); f.scale.set(1.1, 0.55, 1.5);
      return l;
    });
    this.arms = { L: this.arm(-1), R: this.arm(1) };
    this.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.flip = !!opts.flip;
  }
  arm(side) {
    const sh = new THREE.Group(); sh.position.set(0.3 * side, 1.02, 0); this.torso.add(sh);
    const up = limb(0.5, 0.05); sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.55; up.add(el);
    const fo = limb(0.48, 0.05); el.add(fo);
    const hand = outlined(new THREE.SphereGeometry(0.11, 14, 10), paperM, fo, 0.025); hand.position.y = -0.56; hand.scale.set(0.85, 1.15, 0.7);
    return { sh, el, side };
  }
  // a, b: pose names; k: blend 0..1; face: smile|shock|sad|angry|happy|neutral; talk: mouth flap amount 0..1
  pose(a, b, k, t, face = 'smile', talk = 0, seed = 0) {
    const A = POSES[a] || POSES.idle, B = POSES[b] || POSES.idle;
    for (const sideKey of ['R', 'L']) {
      const real = this.flip ? (sideKey === 'R' ? 'L' : 'R') : sideKey; // flip mirrors which side does the gesture
      const qa = A[real], qb = B[real]; const q = qa.map((x, i) => lerp(x, qb[i], k));
      const arm = this.arms[sideKey], sg = arm.side;
      let ez = q[3];
      const wv = (k > 0.5 ? B : A).wave === real ? Math.sin(t * 9 + seed) * 0.35 : 0;
      arm.sh.rotation.set(q[0], 0, q[1] * sg);
      arm.el.rotation.set(q[2], 0, (ez + wv) * sg);
    }
    const slump = lerp(A.slump || 0, B.slump || 0, k);
    const hop = lerp(A.hop || 0, B.hop || 0, k);
    this.torso.rotation.x = 0.12 * slump;
    this.head.rotation.set(0.28 * slump + Math.sin(t * 1.3 + seed) * 0.03, Math.sin(t * 0.7 + seed) * 0.06, Math.sin(t * 0.9 + seed) * 0.04);
    this.hips.position.y = 1.35 + Math.sin(t * 2.2 + seed) * 0.012 + hop * Math.abs(Math.sin(t * 5 + seed)) * 0.06;
    this.torso.scale.y = 1 + Math.sin(t * 2.2 + seed) * 0.008;
    // face
    const f = face;
    this.smile.visible = (f === 'smile' || f === 'neutral') && !talk;
    this.grin.visible = (f === 'happy') || (talk > 0 && f !== 'shock');
    this.grin.scale.y = talk > 0 ? 0.35 + 0.65 * talk : 1;
    this.oh.visible = f === 'shock' && !talk; this.frown.visible = (f === 'sad' || f === 'angry') && !talk;
    if (f === 'shock' && talk) { this.oh.visible = true; }
    this.smile.scale.set(f === 'neutral' ? 0.7 : 1, f === 'neutral' ? 0.35 : 1, 1);
    const browY = f === 'shock' ? 0.27 : 0.2, tilt = f === 'sad' ? 0.35 : f === 'angry' ? -0.4 : 0;
    this.brows.forEach((b, i) => { b.position.y = browY; b.rotation.z = Math.PI / 2 + (i ? -1 : 1) * tilt; });
    const blink = (Math.sin(t * 0.9 + seed * 3) > 0.996);
    this.eyes.forEach(e => { e.scale.y = blink ? 0.15 : (f === 'shock' ? 1.25 : 1); });
  }
}
