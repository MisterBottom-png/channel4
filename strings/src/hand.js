// Puts the hand math onto the skinned hand model.
export function makeHandModel(model, hand) {
  const bones = hand.joints.map((j) => {
    const bone = model.getObjectByName(j.name);
    if (!bone) throw new Error(`hand.json has no joint called ${j.name}`);
    return bone;
  });
  return function update({ wrist, local }) {
    bones.forEach((bone, k) => {
      if (k === 0) bone.position.set(...wrist);
      bone.quaternion.set(...local[k]);
    });
  };
}
