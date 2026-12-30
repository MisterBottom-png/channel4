export interface Motion {
  time:number
  x:number
  y:number
  vx:number
  vy:number
  angle:number
  grounded:boolean
  diving:boolean
  lastLand:number
  trickTime:number
}
/** Fixed-duration history shared by the water spray and free-flight trail.
 * Sampling physics ticks keeps the wake the same length at 30 and 120 fps. */
export class MotionHistory {
  readonly capacity=96
  private samples:Motion[]=Array.from({length:this.capacity},()=>({
    time:0,x:0,y:0,vx:0,vy:0,angle:0,grounded:true,diving:false,lastLand:-100,trickTime:100
  }))
  private head=0
  count=0
  record(source:Motion){
    const dst=this.samples[this.head]
    dst.time=source.time; dst.x=source.x; dst.y=source.y
    dst.vx=source.vx;dst.vy=source.vy;dst.angle=source.angle
    dst.grounded=source.grounded;dst.diving=source.diving
    dst.lastLand=source.lastLand;dst.trickTime=source.trickTime
    this.count=Math.min(this.count+1,this.capacity)
    this.head=(this.head+1)%this.capacity
  }
  recent(ageInTicks:number) {
    return this.samples[(this.head-1-ageInTicks+this.capacity)%this.capacity]
  }
}
