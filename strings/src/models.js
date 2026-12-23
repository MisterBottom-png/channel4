// Loads the models. They are saved as glTF in .json files, because some hosts
// do not hand out .glb files to every visitor.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fileAt } from './files.js';
import { toGlb } from './glb.js';

export async function loadModel(name) {
  const answer = await fetch(fileAt(`models/${name}.json`));
  if (!answer.ok) throw new Error(`${name}.json did not load`);
  return (await new GLTFLoader().parseAsync(toGlb(await answer.json()), '')).scene;
}
