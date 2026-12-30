/** Local isolated-view diagnostics. The frozen detector still owns its
 * anchors, matching, and output. Reconstruct only the acoustic references.
 */
import type {Signal} from '../../types.ts'
import {space, read, locate, compare, filter, width, pad, pre} from '../../matched.ts'
import {sites} from '../../rival.ts'

export const step = 240
export function patch(s:Signal, t:number, margin=pad) {
    const start = t*step-pre-margin
    const x = new Float32Array(width+2*margin)
    let side = s.left
    if (s.left !== s.right) {
        let l=0,r=0
        for(let i=Math.max(0,start+margin);i<Math.min(start+margin+width,s.left.length);i+=8){
            l+=s.left[i]**2
            r+=s.right[i]**2
        }
        if(r>l)side=s.right
    }
    for(let i=Math.max(0,1-start);i<Math.min(x.length,side.length-start);i++)
        x[i]=side[start+i]-.975*side[start+i-1]
    return x
}

export function match(a:Float32Array,b:Float32Array){
    const c=locate(filter(a),read(b),space())
    return {...c,...compare(a,b,c.at)}
}

export function references(s:Signal){
    return sites(s).banks.map((list,k)=>{
        for(let i=0;i<Math.min(3,list.length-1);i++){
            const t=list[i],a=patch(s,t,0)
            for(let j=i+1;j<list.length;j++){
                if(Math.abs(list[j]-t)<50)continue
                const b=patch(s,list[j])
                const q=match(a,b)
                if(q.contrast<6||q.corr<.74||q.held<.32||q.early<.12||q.late<.08||q.gain<.08||q.gain>12)continue
                const x=new Float32Array(width)
                for(let l=0;l<width;l++)x[l]=.5*(a[l]+b[l+q.at]/q.gain)
                return {k,t,u:list[j],q,x,shift:(q.at-pad)/2}
            }
        }
        return null
    })
}
