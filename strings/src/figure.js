// Puts the physics parts onto the skinned figure model.
import { qmul, qinv } from './math.js';

export function makeFigure(model, puppet) {
  const bones = puppet.parts.map((p) => {
    // The loader drops dots from names: "thigh.L" becomes "thighL".
    const bone = model.getObjectByName(p.name.replace('.', ''));
    if (!bone) throw new Error(`figure.glb has no joint called ${p.name}`);
    return bone;
  });
  return function update() {
    puppet.parts.forEach((p, k) => {
      const q = puppet.bodies[k].q;
      if (p.parent < 0) {
        bones[k].position.set(...puppet.jointAt(k));
        bones[k].quaternion.set(...q);
      } else bones[k].quaternion.set(...qmul(qinv(puppet.bodies[p.parent].q), q));
    });
  };
}
