/** A strong early entrance and an uninterrupted moving line can override
 * a short-lived register preference. Multiple measured trajectories need
 * not imply an identifiable principal melody. */
import { clamp, smooth } from '../math.ts'
import type { Strand } from './streams.ts'
import { direction,type Line } from './voices.ts'

function entrance(line:Strand,from:number){
  const n=14,a=from-n
  if(a<0)return false
  let size=0,rough=0
  for(let i=a;i<from;i++){
    if(!line.pitch[i]||line.presence[i]<.5)return false
    if(i===a)continue
    const d=line.pitch[i]-line.pitch[i-1]
    if(Math.abs(d)>.29)return false
    size+=Math.abs(d)
    if(i>a+1)rough+=Math.abs(d+line.pitch[i-2]-line.pitch[i-1])
  }
  return size>.145&&rough<size*.86&&Math.abs(line.pitch[from-1]-line.pitch[a])>.75*size
}
function established(lines:Strand[],n:number){
  const cue=new Int8Array(n).fill(-1)
  let solo=-1,length=0,examined=-1
  for(let f=0;f<n;f++){
    let first=-1,count=0
    for(let s=0;s<lines.length;s++)if(lines[s].pitch[f]){first=s;count++}
    if(count===1){
      length=first===solo?length+1:1
      solo=first;continue
    }
    const s=solo,span=length
    solo=-1;length=0
    if(s<0||span<14||count!==2||f<=examined)continue
    const v=lines[s]
    if(!entrance(v,f)||!v.pitch[f]||Math.abs(v.pitch[f]-v.pitch[f-1])>.19)continue
    let gap=0,prior=v.pitch[f-1],resolved=0,unaccompanied=0
    for(let j=f;j<n;j++){
      let m=0
      for(const row of lines)if(row.pitch[j])m++
      if(!m||m>2)break
      examined=j
      if(m===1)unaccompanied++
      else unaccompanied=0
      if(unaccompanied>42)break
      if(!v.pitch[j]){
        if(++gap>42)break
        cue[j]=-2
        continue
      }
      const d=Math.abs(v.pitch[j]-prior)
      if(d>.34+.129*gap){
        if(++gap>5)break
        cue[j]=-2;continue
      }
      prior=v.pitch[j];gap=0
      if(m===2&&v.confidence[j]>.32)resolved++
      if(resolved>=6)cue[j]=s
      if(resolved===6&&j-f<15)for(let k=f;k<j;k++)if(v.pitch[k])cue[k]=s
    }
  }
  return cue
}

export function prominence(lines:Strand[],lead:Line,rival:Line){
  const n=lead.pitch.length,anchor=established(lines,n)
  const role=new Int8Array(n).fill(-1),support=new Float32Array(n)
  const roleMotion=lines.map(l=>direction(l.pitch,l.presence))
  const pitch=lead.pitch.slice(),presence=lead.presence.slice()
  const other=rival.pitch.slice(),second=rival.presence.slice()
  const moved=new Uint8Array(n)
  let edits=0
  for(let f=0;f<n;f++){
    const known=anchor[f]
    if(known===-2)continue
    let best=-1,affinity=0,runner=0
    for(let j=0;j<lines.length;j++){
      const l=lines[j],q=l.pitch[f]
      if(!q||l.presence[f]<.12)continue
      const same=Math.abs(lead.pitch[f]-q)<.46
      const movement=smooth(.018,.075,Math.abs(roleMotion[j][f]))
      const vote=.34*l.presence[f]+.20*l.confidence[f]+.31*movement+(same?.13:0)
      if(vote>affinity){runner=affinity;affinity=vote;best=j}
      else runner=Math.max(runner,vote)
    }
    if(known>=0){
      const l=lines[known],q=l.pitch[f]
      if(l.confidence[f]>=.3){
        if(pitch[f]&&Math.abs(q-pitch[f])>.43){
          other[f]=pitch[f];second[f]=presence[f]
          pitch[f]=q;presence[f]=l.presence[f]
          moved[f]=1;edits++
        }
        role[f]=known;support[f]=clamp(.15+.84*l.confidence[f])
        continue
      }
    }
    if(best<0||Math.abs(pitch[f]-lines[best].pitch[f])>.46)continue
    // Competing sustained motions have no automatic principal role.
    // Avoid turning momentary prominence at a unison into a designation.
    let conflict=false
    for(let j=0;j<lines.length&&!conflict;j++)if(j!==best){
      let moving=0
      for(let d=Math.max(0,f-22);d<=Math.min(n-1,f+22);d+=3){
        if(lines[j].pitch[d]&&Math.abs(roleMotion[j][d])>.025&&Math.abs(roleMotion[best][d])>.025)moving++
      }
      conflict=moving>3
    }
    if(conflict)continue
    const strength=affinity*smooth(.115,.305,affinity-runner)
    support[f]=strength
    if(strength>=.42)role[f]=best
  }
  return {role,support,anchor,moved,
    lead:edits?{pitch,presence,direction:direction(pitch,presence)}:lead,
    rival:edits?{pitch:other,presence:second,direction:direction(other,second)}:rival}
}
