// 3D background + stickman renderer driven by a job (made by theme3d.py from a render2 spec + voice timeline).
// window.renderAt(t) draws one frame; window.moving(t) says whether the camera is in a fast move (driver adds a
// sub-frame there for motion blur). No text is drawn here: render2.py/theme3d.py composite all text, icons, ayat cards on top.
import { THREE, V, lerp, clamp, ease, easeSine, eo } from './lib.js';
import { SETS } from './sets.js';
import { Stickman } from './stickman.js';

const W = 1080, H = 1920;
const job = await (await fetch(new URLSearchParams(location.search).get('job') || 'job.json')).json();
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(R.domElement);
const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 500);

// one THREE.Scene per distinct set
const worlds = {};
for (const sc of job.scenes) if (!worlds[sc.set]) {
  const scene = new THREE.Scene(); const s = SETS[sc.set](scene);
  worlds[sc.set] = { scene, ...s, men: {} };
}
// shots: camera position + look target around the stage at the origin; each scene holds a shot with a slow drift
const SHOTS = {
  front:  [V(0.0, 2.7, 11.5), V(0.0, 3.25, 0), V(0.0, 2.6, 10.4), V(0.0, 3.2, 0)],
  low:    [V(0.8, 1.45, 10.8), V(0.3, 3.75, 0), V(0.5, 1.5, 10.0), V(0.3, 3.7, 0)],
  high:   [V(-1.6, 6.4, 13.2), V(0.4, 2.0, -2), V(-1.2, 6.0, 12.4), V(0.4, 2.0, -2)],
  side_r: [V(4.6, 3.0, 10.6), V(-0.2, 3.2, -1), V(3.9, 2.9, 10.0), V(-0.2, 3.2, -1)],
  side_l: [V(-4.6, 3.0, 10.6), V(0.2, 3.2, -1), V(-3.9, 2.9, 10.0), V(0.2, 3.2, -1)],
  wide:   [V(-1.4, 4.8, 17.5), V(1.4, 4.4, -10), V(-1.0, 4.5, 16.2), V(1.4, 4.4, -10)],
};
const TR = 0.5; // half-length of the camera move between scenes
function shotAt(i, t) {
  const sc = job.scenes[i]; const s = SHOTS[sc.shot] || SHOTS.front;
  const u = clamp((t - sc.start) / Math.max(1, sc.end - sc.start));
  return [s[0].clone().lerp(s[2], u), s[1].clone().lerp(s[3], u)];
}
function sceneIndex(t) { let i = 0; while (i < job.scenes.length - 1 && t >= job.scenes[i + 1].start) i++; return i; }
// camera: hold-drift inside a scene, eased move across a boundary when the set stays the same (a cut otherwise)
function camAt(t) {
  const i = sceneIndex(t), sc = job.scenes[i];
  let [p, l] = shotAt(i, t);
  const nx = job.scenes[i + 1], pv = job.scenes[i - 1];
  if (nx && nx.set === sc.set && t > nx.start - TR) {
    const k = easeSine((t - (nx.start - TR)) / (2 * TR)); const [p2, l2] = shotAt(i + 1, nx.start + TR);
    const [p1, l1] = shotAt(i, nx.start - TR); p = p1.lerp(p2, k); l = l1.lerp(l2, k);
  } else if (pv && pv.set === sc.set && t < sc.start + TR) {
    const k = easeSine((t - (sc.start - TR)) / (2 * TR)); const [p1, l1] = shotAt(i - 1, sc.start - TR);
    const [p2, l2] = shotAt(i, sc.start + TR); p = p1.lerp(p2, k); l = l1.lerp(l2, k);
  }
  if (sc.type === 'end') { const u = eo((t - sc.start) / 3); p.y += 2.5 * u; p.z += 3 * u; l.y += 1.5 * u; }
  cam.position.copy(p); cam.lookAt(l); cam.updateMatrixWorld();
  return { i, set: sc.set };
}
window.moving = t => job.scenes.some((s, i) => i > 0 && s.set === job.scenes[i - 1].set && Math.abs(t - s.start) < TR);

// where on the ground a screen point lands for a scene's settled camera
const ray = new THREE.Raycaster(), ground = new THREE.Plane(V(0, 1, 0), 0);
function groundAt(i, sx, sy) {
  const sc = job.scenes[i]; const tm = (sc.start + sc.end) / 2; const [p, l] = shotAt(i, tm);
  cam.position.copy(p); cam.lookAt(l); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  ray.setFromCamera(new THREE.Vector2(sx / W * 2 - 1, -(sy / H * 2 - 1)), cam);
  const hit = new THREE.Vector3(); const ok = ray.ray.intersectPlane(ground, hit);
  if (!ok || hit.z < -3 || hit.z > 5) { // keep the man on the stage: take x where the ray crosses the stage line instead
    const zc = !ok ? 0 : clamp(hit.z, -3, 5); ray.ray.intersectPlane(new THREE.Plane(V(0, 0, 1), -zc), hit); hit.z = zc;
  }
  hit.y = 0; hit.x = clamp(hit.x, -5, 5); return { pos: hit, cam: p.clone() };
}
// build characters: one Stickman per id per set; each scene entry gives a position, entry time and pose track
const tracks = {}; // key -> {set, man, entries:[{i, pos, yaw, tin, tout, poses, talk}]}
job.scenes.forEach((sc, i) => (sc.chars || []).forEach((c, k) => {
  const key = sc.set + ':' + (c.id || `s${i}c${k}`);
  if (!tracks[key]) tracks[key] = { set: sc.set, man: new Stickman(worlds[sc.set].scene, { flip: !!c.flip, scale: c.scale || 1 }), entries: [], seed: k * 1.7 + i };
  const g = groundAt(i, c.x, (c.y || 1640) + 45 * (c.scale || 1));
  const toCam = Math.atan2(g.cam.x - g.pos.x, g.cam.z - g.pos.z);
  const yaw = toCam + (c.x < 540 ? 0.22 : -0.22) * (c.flip ? -1 : 1) + (c.yaw || 0);
  tracks[key].entries.push({ i, pos: g.pos, yaw, tin: c.t_in ?? sc.start, start: sc.start, end: job.scenes[i + 1]?.start ?? job.dur, poses: c.poses, talk: c.talk || [] });
}));
const easeBack = x => { x = clamp(x); const s = 1.7; return 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
function poseAt(poses, t) { // poses: [[t, pose, face], ...] sorted; 0.35 s blend between consecutive poses
  let a = poses[0], b = poses[0];
  for (let k = 1; k < poses.length; k++) if (t >= poses[k][0]) { a = poses[k - 1]; b = poses[k]; }
  const kk = b === a ? 1 : ease((t - b[0]) / 0.35);
  return { a: a[1], b: b[1], k: kk, face: kk < 0.5 ? a[2] : b[2] };
}
function updateMen(t, set) {
  for (const tr of Object.values(tracks)) {
    const m = tr.man; if (tr.set !== set) { m.root.visible = false; continue; }
    let e = tr.entries.find(e => t >= e.start - TR && t < e.end + 0.0001) || null;
    // keep showing the previous entry until the camera move finishes if the next one continues the same id
    if (!e) { m.root.visible = false; continue; }
    const idx = tr.entries.indexOf(e), prev = tr.entries[idx - 1], next = tr.entries[idx + 1];
    const contPrev = prev && prev.end >= e.start - 0.01 && prev.i === e.i - 1;
    const contNext = next && next.start <= e.end + 0.01 && next.i === e.i + 1;
    let pos = e.pos.clone(), yaw = e.yaw, sc = 1;
    if (contPrev && t < e.start + TR) { const k = easeSine((t - (e.start - TR)) / (2 * TR)); pos = prev.pos.clone().lerp(e.pos, k); yaw = lerp(prev.yaw, e.yaw, k); }
    else if (!contPrev) { const p = clamp((t - e.tin) / 0.45); if (p <= 0) { m.root.visible = false; continue; } sc = easeBack(p); }
    if (!contNext && next === undefined || (!contNext)) { const q = clamp((t - (e.end - 0.3)) / 0.3); sc *= 1 - eo(q); }
    if (contNext && t > e.end - TR) { const k = easeSine((t - (e.end - TR)) / (2 * TR)); pos = e.pos.clone().lerp(next.pos, k); yaw = lerp(e.yaw, next.yaw, k); }
    if (sc <= 0.001) { m.root.visible = false; continue; }
    m.root.visible = true; m.root.position.copy(pos); m.root.rotation.y = yaw; m.root.scale.setScalar(sc * (m._s0 ??= m.root.scale.x));
    const track = contPrev ? [[e.start - 0.25, prev.poses.filter(q => q[0] <= e.start).at(-1)[1], prev.poses.filter(q => q[0] <= e.start).at(-1)[2]], ...e.poses.map((q, j) => j === 0 ? [Math.max(q[0], e.start + 0.05), q[1], q[2]] : q)] : e.poses;
    const ps = poseAt(track, t); const talking = e.talk.some(([a, b]) => t >= a && t <= b);
    m.pose(ps.a, ps.b, ps.k, t, ps.face, talking ? 0.5 + 0.5 * Math.abs(Math.sin(t * 13 + tr.seed)) : 0, tr.seed);
  }
}
window.renderAt = (t) => {
  const { set } = camAt(t); const w = worlds[set];
  R.toneMappingExposure = w.exp; w.update(t); updateMen(t, set);
  R.render(w.scene, cam); return true;
};
window.__tracks = tracks; window.__cam = cam; window.__THREE = THREE;
window.ready = true;
