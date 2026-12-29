import * as T from 'three'
import type { Ocean } from '../ocean.ts'
import { cloudVolume } from './noise.ts'
import skyVert from '../../shaders/sky.vert?raw'
import clouds from '../../shaders/clouds.frag?raw'
import column from '../../shaders/column.frag?raw'

/** The shells only delimit the fragment work and depth test. Within each
 * layer samples travel along world-space rays, including in the sea. */
export function cloudLayer(ocean:Ocean,low:boolean){
  const radius=low?503:1620
  const g=new T.SphereGeometry(radius,48,8,0,Math.PI*2,Math.PI/2-(low?.19:.36),low?.29:.46)
  const mat=new T.ShaderMaterial({
    uniforms:{...ocean.uniforms,density:{value:cloudVolume()}},
    defines:low?{MIST:1}:{},
    vertexShader:skyVert,fragmentShader:clouds,side:T.BackSide,transparent:true,depthWrite:false
  })
  const layer=new T.Mesh(g,mat)
  layer.renderOrder=low?-204:-206
  return layer
}

/** A volume in local mountain coordinates. Its root follows the crater
 * through every turn and the light and wind follow the score clock. */
export function eruption(ocean:Ocean,height:number){
  const geo=new T.BoxGeometry(347,195,198)
  geo.translate(0,89,0)
  const mat=new T.ShaderMaterial({
    uniforms:{...ocean.uniforms,density:{value:cloudVolume()}},
    vertexShader:`
      varying vec3 vLocal;
      varying vec3 vEye;
      void main(){
        vLocal=position;
        vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:column,transparent:true,depthWrite:false
  })
  const plume=new T.Mesh(geo,mat)
  plume.position.y=height
  plume.renderOrder=-205
  return plume
}
