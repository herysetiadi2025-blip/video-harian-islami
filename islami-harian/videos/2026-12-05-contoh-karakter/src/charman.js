// ---------------------------------------------------------------- drop-in replacement for the stickman (man.js): same globals, real character
// CHAR_KIND: 'rahman' = Ustadz Rahman (dakwah) | 'hasan' = Pak Hasan Tarikh (sejarah Islam)
const CH = makeChar(CHAR_KIND);
const man = CH.root, hips = CH.hips, torso = CH.torso, headG = CH.headG, eyes = CH.eyes, legs = CH.legs;
const AR = CH.AR, AL = CH.AL;
// dummies the scene's applyPose() writes into; read back each frame to pick the face expression
const brow = [new THREE.Object3D(), new THREE.Object3D()];
const smile = new THREE.Object3D(), oh = new THREE.Object3D(), frown = new THREE.Object3D();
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
let charT = 0;
S.onBeforeRender = () => {
  const br = brow[0].position.y - 0.2;
  const ex = oh.visible ? (br > 0.085 ? 'kaget' : 'berpikir') : frown.visible ? 'serius' : (br >= 0.035 ? 'senang' : 'netral');
  // wider garments than the stickman: push sleeves out so they never sink into the gamis / coat
  for (const A of [AR, AL]) A.sh.rotation.z += A.side * 0.13;
  if (CH.scroll) CH.scroll.visible = headG.rotation.x > 0.2 && torso.rotation.x > 0.03;
  faceChar(CH, ex, charT, eyes[0].scale.y < 0.5);
};
