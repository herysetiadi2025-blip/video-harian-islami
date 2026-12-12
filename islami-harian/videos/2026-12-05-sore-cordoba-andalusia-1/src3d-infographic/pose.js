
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
