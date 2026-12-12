// Shared helpers for the 3D studio (three.js). Everything is deterministic: a seeded RNG, no Math.random.
import * as THREE from 'three';
export { THREE };

export let _seed = 7;
export function reseed(s) { _seed = s; }
export const rnd = () => (_seed = (_seed * 16807) % 2147483647) / 2147483647;
export const lerp = THREE.MathUtils.lerp;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const ease = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const easeSine = x => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
export const eo = x => 1 - Math.pow(1 - clamp(x), 3);
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

const _mats = {};
export function mat(c, o = {}) {
  const k = c + JSON.stringify(o);
  if (_mats[k]) return _mats[k];
  const m = new THREE.MeshStandardMaterial({ color: c, roughness: o.rough ?? 0.92, metalness: o.metal ?? 0, flatShading: !!o.flat,
    emissive: o.emissive || '#000000', emissiveIntensity: o.ei ?? 1, side: o.double ? THREE.DoubleSide : THREE.FrontSide,
    transparent: !!o.opacity, opacity: o.opacity ?? 1 });
  return (_mats[k] = m);
}
export function mesh(geo, m, x = 0, y = 0, z = 0, parent, cast = true) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true;
  if (parent) parent.add(o); return o;
}
export function group(parent, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; if (parent) parent.add(g); return g;
}
// segment between two points (cylinder or capsule)
export function segment(a, b, r, m, parent, capsule = false) {
  const v = b.clone().sub(a); const L = v.length();
  const geo = capsule ? new THREE.CapsuleGeometry(r, L, 4, 8) : new THREE.CylinderGeometry(r, r, L, 8);
  const o = mesh(geo, m, 0, 0, 0, parent); o.position.copy(a).addScaledVector(v, 0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); return o;
}
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// gradient sky dome
export function skyDome(scene, { top, mid, hor, sunDir, sunCol = [1, 0.86, 0.6], sun = 1.0, stars = 0 }) {
  const c3 = c => new THREE.Color(c);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: c3(top) }, mid: { value: c3(mid) }, hor: { value: c3(hor) }, sd: { value: sunDir.clone().normalize() },
      sc: { value: new THREE.Vector3(...sunCol) }, sk: { value: sun }, st: { value: stars } },
    vertexShader: `varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `uniform vec3 top, mid, hor, sc, sd; uniform float sk, st; varying vec3 vp;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main(){ float h = clamp(vp.y,0.0,1.0);
        vec3 c = mix(hor, mid, smoothstep(0.0,0.14,h)); c = mix(c, top, smoothstep(0.12,0.7,h));
        float d = max(dot(normalize(vp), sd),0.0);
        c += sc*(pow(d,220.0)*1.4*sk + pow(d,8.0)*0.25*sk);
        if (st > 0.0) { vec2 g = floor(vec2(atan(vp.z, vp.x)*260.0, vp.y*260.0)); float r = h21(g);
          c += vec3(1.0,0.97,0.9) * step(0.9975, r) * st * smoothstep(0.05,0.35,h) * (0.6 + 0.4*h21(g+3.1)); }
        gl_FragColor = vec4(c,1.0); }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(380, 48, 24), m); o.renderOrder = -1; scene.add(o); return o;
}
// ground with flat stage around origin and dunes/hills further out
export function terrain(scene, color, { size = 300, seg = 150, stage = 14, amp = 1.6, flatAll = false, cx = 0, cz = -3 } = {}) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const far = flatAll ? 0 : THREE.MathUtils.smoothstep(Math.hypot(x - cx, z - cz), stage, stage * 2.6);
    p.setY(i, (Math.sin(x * 0.11 + 1.3) * amp + Math.cos(z * 0.09 + x * 0.05) * amp * 0.9 + amp * 0.75) * far
      + Math.sin(x * 0.7) * Math.cos(z * 0.6) * 0.04);
  }
  g.computeVertexNormals();
  return mesh(g, mat(color), 0, 0, 0, scene, false);
}
export function sprite(scene, tex, x, y, z, s, opacity = 1) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity, depthWrite: false, fog: false }));
  sp.position.set(x, y, z); sp.scale.set(s, s, s); scene.add(sp); return sp;
}
export const glowTex = () => canvasTex(64, 64, (x) => {
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,240,205,1)'); gr.addColorStop(1, 'rgba(255,240,205,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
});
