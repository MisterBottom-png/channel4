/** Decode one exact signed nibble matrix. Eight bytes of lengths for
 * sixteen symbols, then a prefix-coded stream with zero padding to a
 * whole byte. The original matrix shape bounds work and output. */
function check(v:boolean){
 if(!v)throw Error('Invalid compressed detector matrix')
}
export function unpackNibbles(raw:Uint8Array,start:number,count:number){
 check(start>=0&&start+8<=raw.length&&count>0&&count<=96*569)
 const length=Array.from({length:16},(_,i)=>(raw[start+(i>>1)]>>(4*(i&1)))&15)
 check(length.every(v=>v>0))
 const sorted=length.map((_,j)=>j).sort((a,b)=>length[a]-length[b]||a-b)
 const total=new Int32Array(16),first=new Int32Array(16),offset=new Int32Array(16)
 for(const j of sorted)total[length[j]]++
 for(let i=1;i<16;i++){
    first[i]=2*(first[i-1]+total[i-1])
    offset[i]=offset[i-1]+total[i-1]
    check(first[i]+total[i]<=1<<i)
 }
 check(first[15]+total[15]===32768)
 const data=new Uint8Array((count+1)>>1)
 let pos=start+8,t=0,bits=0
 for(let j=0;j<count;j++){
    let width=0,code=0
    do{
        if(!bits){
           check(pos<raw.length)
           t=raw[pos++]
           bits=8
        }
        code=2*code+((t>>--bits)&1)
        check(++width<=15)
    }while(code>=first[width]+total[width])
    check(code>=first[width])
    const idx=offset[width]+code-first[width]
    data[j>>1]|=sorted[idx]<<((j&1)*4)
 }
 check((t&((1<<bits)-1))===0)
 return {data,pos}
}
