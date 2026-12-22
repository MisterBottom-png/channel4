// Puts the hand math onto the skinned hand model.
export function makeHandModel(model, hand) {
  const bones = hand.joints.map((j) => {
    const bone = model.getObjectByName(j.name);
    if (!bone) throw new Error(`hand.glb has no joint called ${j.name}`);
    return bone;
  });
  return function update() {
    bones.forEach((bone, k) => {
      if (k === 0) bone.position.set(...hand.pos[0]);
      bone.quaternion.set(...hand.local[k]);
    });
  };
}
