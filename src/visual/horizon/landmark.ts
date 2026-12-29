import type { World } from '../world.ts'
import { foundation } from './range.ts'
import { Form } from './form.ts'
import { harp, meridian, zenith } from './structures.ts'
import { crucible, everflower, pearl, vault } from './nature.ts'

export function landmarkModel(world:World){
  const g=new Form()
  const builders={arches:meridian,caldera:crucible,garden:everflower,city:zenith,glacier:vault,sails:harp,reef:pearl}
  builders[world.coast](g,world)
  foundation(g,world)
  return {stone:g.finish(),light:g.radiance()}
}
