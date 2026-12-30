import * as T from 'three'
import type { Rider } from './rider.ts'
import { clamp } from '../math.ts'

/** One small crop of the live rig gives an unbroken outline around the whole
 * silhouette, including turns, the ears and the moving scarf. No edges across
 * interior seams, no screen-sized postprocessing, no changes to the showroom. */
export class Silhouette {
  private target=new T.WebGLRenderTarget(256,256,{depthBuffer:false})
  private camera=new T.PerspectiveCamera()
  private point=new T.Vector3()
  private rect={value:new T.Vector4()}
  private step={value:0}
  readonly mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,
    uniforms:{mask:{value:this.target.texture},rect:this.rect,texel:this.step},
    vertexShader:`
      uniform vec4 rect;
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=vec4(rect.xy+position.xy*rect.zw,0.,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D mask;
      uniform float texel;
      float ring(float r){
        vec2 s=vec2(r,0.);
        vec2 q=vec2(r*.7071);
        float lo=texture2D(mask,coord+s).a+texture2D(mask,coord-s).a
                +texture2D(mask,coord+s.yx).a+texture2D(mask,coord-s.yx).a;
        float hi=texture2D(mask,coord+q).a+texture2D(mask,coord-q).a
                +texture2D(mask,coord+vec2(q.x,-q.y)).a+texture2D(mask,coord+vec2(-q.x,q.y)).a;
        return smoothstep(.1,2.55,lo+hi);
      }
      void main(){
        float clear=1.-texture2D(mask,coord).a;
        float inner=ring(texel*1.16);
        float outer=ring(texel*2.56);
        vec3 color=mix(vec3(.026,.034,.127),vec3(.76,.966,1.),inner);
        gl_FragColor=vec4(color,clear*max(inner*.86,outer*.84));
      }`
  }))
  constructor(){
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=-2
  }
  update(gpu:T.WebGLRenderer,camera:T.PerspectiveCamera,rider:Rider,
         width:number,height:number,unit:number){
    const {root}=rider
    const center=this.point.copy(root.position)
    center.y+=root.scale.y*1.14
    center.project(camera)
    const extent=unit*8.6
    const x=(center.x+1)*.5*width-extent*.5
    const y=(1-center.y)*.5*height-extent*.5
    this.camera.copy(camera,false)
    this.camera.setViewOffset(width,height,x,y,extent,extent)
    this.rect.value.set(center.x,center.y,2*extent/width,2*extent/height)
    this.step.value=clamp(unit*.046,.92,1.56)/extent
    // Only the rig contributes alpha. Depth and the final lighting are
    // provided by the normal scene render, including its water and spray.
    const dest=gpu.getRenderTarget()
    rider.maskPass.value=true
    try {
      gpu.setRenderTarget(this.target)
      gpu.render(root,this.camera)
    }finally{
      rider.maskPass.value=false
      gpu.setRenderTarget(dest)
    }
  }
}
