import * as T from 'three'

import resonance from '../shaders/resonance.glsl?raw'

/** One world-space shadow map serves the water and nearby islands. Only
 * refresh on score-time changes. Seeks always sample the current geometry. */
export class SunShadows {
  private depth=new T.DepthTexture(1024,768,T.UnsignedIntType)
  private target=new T.WebGLRenderTarget(1024,768,{depthTexture:this.depth})
  private cam=new T.OrthographicCamera(-92,92,69,-69,1,306)
  private mat:T.ShaderMaterial
  constructor(uniforms:Record<string,T.IUniform>){
    this.mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,colorWrite:false,
      vertexShader:resonance+`
        void main(){
          vec4 sound;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(playStone(position,sound),1.);
        }`,
      fragmentShader:'void main(){gl_FragColor=vec4(0.);}'})
    Object.assign(this.mat.defaultAttributeValues,{fold:[0,0,0],fixedBase:[0]})
  }
  private origin=-500
  private last=-10
  uniforms={rocksDepth:{value:this.depth},rocksToLight:{value:new T.Matrix4()},rocksDrift:{value:0}}
  invalidate(){this.origin=-500}
  update(renderer:T.WebGLRenderer,scene:T.Scene,x:number,t:number,sun:T.Vector3,quality:number) {
    if(Math.abs(x-this.origin)>2/quality||t<this.last||t-this.last>1/(18*quality)){
      this.origin=x
      this.last=t
      const cam=this.cam
      // Follow the generated star across the sky. A slightly raised light
      // bounds shadow length at sunset, also on the eclipse and night routes.
      cam.position.set(31+133*sun.x,36+130*sun.y,-51+133*sun.z)
      cam.lookAt(31,2,-51)
      cam.updateMatrixWorld(true)
      cam.layers.set(3)
      this.uniforms.rocksToLight.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
      scene.overrideMaterial=this.mat
      renderer.setRenderTarget(this.target)
      renderer.render(scene,cam)
      renderer.setRenderTarget(null)
      scene.overrideMaterial=null
    }
    this.uniforms.rocksDrift.value=x-this.origin
  }
}
