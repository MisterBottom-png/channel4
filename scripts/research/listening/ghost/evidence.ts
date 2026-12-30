/** Full-band side channel. The transient detector always keeps the
 * same candidate centers, time base and independent class suppression. */
import {B,PLANE,PATCH,patches} from './patch.ts'
import {FIELDS} from '../quiet/fields.ts'
import type {OnsetInput} from '../../../../src/music/transients.ts'

export const ACOUSTIC=FIELDS+16*B
export function color(){
 const temp=new Float64Array(16*B)
 const rms=new Float64Array(5)
 function write(z:Float32Array,v:Float32Array,at=FIELDS){
    rms.fill(1e-14)
    for(let k=0;k<B;k++){
       const p=z[k],a=z[B+k],b=z[2*B+k],c=z[3*B+k],d=z[4*B+k]
       const past=.39*p+.61*a
       const onset=.23*b+.45*c+.32*d
       const later=.68*z[5*B+k]+.32*z[6*B+k]
       const j=PLANE+k
       const flat=.23*z[j+2*B]+.45*z[j+3*B]+.32*z[j+4*B]
       const prevflat=.39*z[j]+.61*z[j+B]
       const delta=Math.max(0,onset-past),excess=Math.max(0,flat-prevflat)
       const m=onset+past+later
       rms[0]+=m*m;rms[1]+=onset*onset;rms[2]+=flat*flat
       rms[3]+=delta*delta;rms[4]+=excess*excess
       temp[k]=onset;temp[B+k]=delta;temp[2*B+k]=excess
       temp[3*B+k]=past;temp[4*B+k]=flat;temp[5*B+k]=prevflat;temp[6*B+k]=later
    }
    const eps=.00046*Math.sqrt(rms[0])+1e-7
    const level=Math.sqrt(rms[1]),d0=Math.sqrt(rms[3])+.01*level,d1=Math.sqrt(rms[4])+.01*Math.sqrt(rms[2])
    for(let k=0;k<B;k++){
       const onset=temp[k],delta=temp[B+k],excess=temp[2*B+k],past=temp[3*B+k],flat=temp[4*B+k]
       const prevflat=temp[5*B+k],later=temp[6*B+k]
       const t=2*PLANE+k
       const surge=.25*z[t+2*B]+.48*z[t+3*B]+.27*z[t+4*B]
       const ref=.39*z[t]+.61*z[t+B]
       const tail=.4*z[t+5*B]+.6*z[t+6*B]
       const early=(z[3*B+k]+z[4*B+k])*.5
       const fall=.6*z[6*B+k]+.4*z[7*B+k]
       const pos=at+k
       v[pos]=Math.sqrt(onset/(level+eps))
       v[pos+B]=Math.sqrt(delta/(d0+eps))
       v[pos+2*B]=Math.sqrt(excess/(d1+eps))
       v[pos+3*B]=onset/(onset+past+eps)
       v[pos+4*B]=flat/(flat+prevflat+eps)
       v[pos+5*B]=z[3*B+k]/(z[3*B+k]+z[2*B+k]+eps)
       v[pos+6*B]=z[4*B+k]/(z[4*B+k]+z[3*B+k]+eps)
       v[pos+7*B]=later/(later+early+eps)
       v[pos+8*B]=fall/(fall+early+eps)
       v[pos+9*B]=z[7*B+k]/(z[7*B+k]+z[5*B+k]+eps)
       v[pos+10*B]=Math.min(1,flat/(onset+eps))
       v[pos+11*B]=Math.min(1,surge/(onset+eps))
       v[pos+12*B]=surge/(surge+ref+eps)
       v[pos+13*B]=surge/(surge+tail+eps)
       v[pos+14*B]=delta/(delta+(past+fall)+eps)
       v[pos+15*B]=excess/(excess+(prevflat+z[PLANE+6*B+k])+eps)
    }
 }
 return write
}
export function localEvidence(left:Float32Array,right=left){
 const measure=patches(left,right)
 const extend=color()
 const tmp=new Float32Array(PATCH)
 function read(input:OnsetInput,v:Float32Array){
    measure.write(input.frame,tmp)
    v.set(input.values)
    extend(tmp,v)
    return tmp
 }
 return read
}
