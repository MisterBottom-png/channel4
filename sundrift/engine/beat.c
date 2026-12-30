/*
 * Sundrift's CPU-only WebAssembly inference for the MIT Beat This! small0
 * weights. See Beat-This-LICENSE.txt. No framework, heap or runtime imports.
 * Layout: time x frequency x channels. Self-attention is computed one head
 * and 48 query rows at a time, never allocating the full attention tensor.
 */
#include <wasm_simd128.h>
typedef float vec __attribute__((vector_size(16),aligned(4)));
typedef int ivec __attribute__((vector_size(16),aligned(4)));
#define V(a) (*(vec*)(a))
#define F(x) ((vec){x,x,x,x})
#define OUT(name) __attribute__((export_name(#name)))
#define MAX_T 1500
#define PAD_T 1512
#define W 2099480
#define B 48
#define K 1536

static float weights[W], trig[MAX_T][32], input[MAX_T*128], result[MAX_T*2];
static float state[PAD_T*1024], packed[PAD_T*3072], mixed[PAD_T*1024], gate[PAD_T*32];
static float queries[PAD_T*32], keys[PAD_T*32], values[PAD_T*32], scores[B*PAD_T], head[32*B];
static float buf[B*K], unit[B*256], hidden[B*512], projected[B*256];
static float *next;
static inline const float *take(int n){float *p=next;next+=n;return p;}
OUT(params) float* params(void){return weights;}
OUT(rotations) float* rotations(void){return &trig[0][0];}
OUT(spectrum) float* spectrum(void){return input;}
OUT(output) float* output(void){return result;}

// Degree six exponential after base-2 range reduction. Inputs are nonpositive.
static inline vec exponential(vec x){
    x=(vec)wasm_f32x4_pmax((v128_t)x,(v128_t)F(-80.f));
    vec q=(vec)wasm_f32x4_nearest((v128_t)(x*1.44269504089f));
    vec r=x-q*.69314718056f;
    vec y=1.f+r*(1.f+r*(.5f+r*(.16666667f+r*(.0416666667f+r*(.0083333333f+r*.0013888889f)))));
    ivec n=(ivec)wasm_i32x4_trunc_sat_f32x4((v128_t)q);
    return y*(vec)((n+127)<<23);
}
static inline vec gelu(vec x){
    vec a=(vec)wasm_f32x4_abs((v128_t)x);
    vec t=1.f/(1.f+.2316419f*a);
    vec p=t*(.31938153f+t*(-.356563782f+t*(1.781477937f+t*(-1.821255978f+t*1.330274429f))));
    vec c=.39894228040f*exponential(-.5f*x*x)*p;
    return x*(vec)wasm_v128_bitselect((v128_t)c,(v128_t)(1.f-c),(v128_t)(x<0.f));
}
static inline float sum4(vec v){return (v[0]+v[1])+(v[2]+v[3]);}
static inline float dot(const float *a,const float *b,int d){
    vec v={0};
    for(int i=0;i<d;i+=4)v+=V(a+i)*V(b+i);
    return sum4(v);
}
static inline void normalize(const float *x,float *y,const float *gamma,int n,int d){
    for(int j=0;j<n;j++,x+=d,y+=d){
        float r=__builtin_sqrtf((float)d)/__builtin_fmaxf(1e-12f,__builtin_sqrtf(dot(x,x,d)));
        for(int i=0;i<d;i+=4)V(y+i)=V(x+i)*r*V(gamma+i);
    }
}
// Weights and KV are stored as contiguous stripes of 8 columns. This
// makes the entire inner loop sequential, including 1500-key attention.
// 6x8 register block. Last row tile is padded in all callers. n % 8 == 0.
static __attribute__((noinline)) void mm(float *restrict c,const float *restrict a,
                                   const float *restrict b,int m,int k,int n){
    for(int r=0;r<m;r+=6,a+=6*k,c+=6*n){
        for(int j=0;j<n;j+=8){
#define INIT(i) vec c##i##l={0},c##i##r={0};
            INIT(0) INIT(1) INIT(2) INIT(3) INIT(4) INIT(5)
            const float *b0=b+j*k;
            for(int t=0;t<k;t++,b0+=8){
                vec u=V(b0),v=V(b0+4);
#define MAC(i) {float w=a[t+i*k]; c##i##l+=u*w; c##i##r+=v*w;}
                MAC(0) MAC(1) MAC(2) MAC(3) MAC(4) MAC(5)
            }
#define WRITE(i) V(c+i*n+j)=c##i##l;V(c+i*n+j+4)=c##i##r;
            WRITE(0) WRITE(1) WRITE(2) WRITE(3) WRITE(4) WRITE(5)
        }
    }
}
static inline void softmax(float *x,int n,int pad){
    for(int i=n;i<pad;i++)x[i]=-1e8f;
    vec a=V(x),total={0};
    for(int j=4;j<pad;j+=4)a=(vec)wasm_f32x4_pmax((v128_t)a,(v128_t)V(x+j));
    float high=__builtin_fmaxf(__builtin_fmaxf(a[0],a[1]),__builtin_fmaxf(a[2],a[3]));
    for(int j=0;j<pad;j+=4){
        vec y=exponential((V(x+j)-high)*.17677669530f);
        V(x+j)=y;
        total+=y;
    }
    float inv=1.f/sum4(total);
    for(int j=0;j<pad;j+=4)V(x+j)*=inv;
}
static inline vec rotate(vec x,vec c,vec s){
    vec y=(vec)wasm_i32x4_shuffle((v128_t)x,(v128_t)x,1,0,3,2);
    return x*c+y*s;
}
static void attention(int offset,int stride,int n,int d,int h){
    int pad=(n+7)&~7;
    // Q, K, V packed per head. The K matrix is transposed for Q K^T.
    for(int i=0;i<n;i++){
        const float *p=packed+(offset+i*stride)*d*3+h*32;
        for(int j=0;j<32;j+=4){
            vec t=V(trig[i]+j);
            vec c=(vec)wasm_i32x4_shuffle((v128_t)t,(v128_t)t,0,0,2,2);
            vec s=(vec)wasm_i32x4_shuffle((v128_t)t,(v128_t)t,1,1,3,3)*(vec){-1.f,1.f,-1.f,1.f};
            V(queries+i*32+j)=rotate(V(p+j),c,s);
            vec k=rotate(V(p+d+j),c,s);
            for(int u=0;u<4;u++)keys[(i>>3)*256+(j+u)*8+(i&7)]=k[u];
            V(values+(j&~7)*pad+i*8+(j&7))=V(p+2*d+j);
        }
    }
    for(int j=n;j<pad;j++)for(int k=0;k<32;k+=4)V(values+(k&~7)*pad+j*8+(k&7))=F(0.f);
    for(int j=0;j<n;j+=B){
        int rows=n-j<B?n-j:B;
        mm(scores,queries+j*32,keys,rows,32,pad);
        for(int r=0;r<rows;r++)softmax(scores+r*pad,n,pad);
        mm(head,scores,values,rows,pad,32);
        for(int r=0;r<rows;r++){
            int idx=offset+(j+r)*stride;
            float g=gate[idx*(d/32)+h];
            float *target=mixed+idx*d+h*32;
            for(int k=0;k<32;k+=4)V(target+k)=V(head+32*r+k)*g;
        }
    }
}
static void transformer(int T,int Freq,int d,int time_axis){
    const int count=T*Freq,H=d/32;
    const float *gamma=take(d),*qkv=take(3*d*d),*gw=take(H*d),*gb=take(H);
    const float *wo=take(d*d),*fgamma=take(d),*w1=take(d*4*d),*b1=take(4*d),*w2=take(4*d*d),*b2=take(d);
    for(int i=0;i<count;i+=B){
        int m=count-i<B?count-i:B;
        normalize(state+i*d,unit,gamma,m,d);
        mm(packed+i*d*3,unit,qkv,m,d,3*d);
        for(int j=0;j<m;j++)for(int k=0;k<H;k++){
            float z=dot(unit+j*d,gw+k*d,d)+gb[k];
            float e=exponential(F(-__builtin_fabsf(z)))[0];
            gate[(i+j)*H+k]=(z>=0?1.f:e)/(1.f+e);
        }
    }
    int rows=time_axis?Freq:T;
    for(int r=0;r<rows;r++)for(int h=0;h<H;h++)
        attention(time_axis?r:r*Freq,time_axis?Freq:1,time_axis?T:Freq,d,h);
    for(int i=0;i<count;i+=B){
        int m=count-i<B?count-i:B;
        float *x=state+i*d;
        mm(projected,mixed+i*d,wo,m,d,d);
        for(int j=0;j<m*d;j+=4)V(x+j)+=V(projected+j);
        normalize(x,unit,fgamma,m,d);
        mm(hidden,unit,w1,m,d,d*4);
        for(int j=0;j<m;j++)for(int k=0;k<4*d;k+=4){
            float *p=hidden+j*4*d+k;
            V(p)=gelu(V(p)+V(b1+k));
        }
        mm(projected,hidden,w2,m,d*4,d);
        for(int j=0;j<m;j++)for(int k=0;k<d;k+=4)
            V(x+j*d+k)+=V(projected+j*d+k)+V(b2+k);
    }
}
static void convolution(int T,int Freq,int channels,int stride,int d){
    const int width=channels*stride,k=width*3,rows=T*Freq;
    const float *kernel=take(k*d),*bias=take(d);
    for(int i=0;i<rows;i+=B){
        int m=rows-i<B?rows-i:B;
        for(int j=0;j<m;j++)for(int r=-1;r<=1;r++){
            int idx=i+j+r*Freq;
            float *dst=buf+j*k+(r+1)*width;
            if(idx<0||idx>=rows){for(int u=0;u<width;u+=4)V(dst+u)=F(0.f);}
            else {for(int u=0;u<width;u+=4)V(dst+u)=V(state+idx*width+u);}
        }
        mm(projected,buf,kernel,m,k,d);
        for(int j=0;j<m;j++)for(int c=0;c<d;c+=4)
            V(mixed+(i+j)*d+c)=gelu(V(projected+j*d+c)+V(bias+c));
    }
    for(int i=0;i<rows*d;i+=4)V(state+i)=V(mixed+i);
}
OUT(infer) int infer(int T){
    if(T<1||T>MAX_T)return -1;
    next=weights+16;
    const float *scale=take(128),*bias=take(128);
    for(int i=0;i<T;i++)for(int j=0;j<128;j+=4)
        V(state+i*128+j)=V(input+i*128+j)*V(scale+j)+V(bias+j);
    convolution(T,32,1,4,32);
    for(int d=32;d<=128;d*=2){
        int f=1024/d;
        transformer(T,f,d,0);
        transformer(T,f,d,1);
        convolution(T,f/2,d,2,2*d);
    }
    const float *linear=take(1024*128),*shift=take(128);
    mm(mixed,state,linear,T,1024,128);
    for(int i=0;i<T;i++)for(int j=0;j<128;j+=4)
        V(state+128*i+j)=V(mixed+128*i+j)+V(shift+j);
    for(int i=0;i<6;i++)transformer(T,1,128,1);
    const float *gamma=take(128),*w=take(256),*b=take(2);
    normalize(state,mixed,gamma,T,128);
    for(int i=0;i<T;i++){
        float beat=dot(mixed+128*i,w,128)+b[0];
        float down=dot(mixed+128*i,w+128,128)+b[1];
        result[i]=beat+down;result[T+i]=down;
    }
    return next-weights;
}

// Reuse inference scratch before computing log-mels. One block is 30 s plus
// reflection margins. 147 distinct phases, 544 taps. 'packed' at this stage
// holds the 48 kHz samples and 'mixed' receives the resampling result.
static float fir[147*544];
OUT(filter) float *filter(void){return fir;}
OUT(source) float *source(void){return packed;}
OUT(samples) float *samples(void){return mixed;}
OUT(resample) int resample(int count){
    if(count<=0||count>1500*441+1024)return -1;
    for(int j=0;j<count;j++){
        int p=320*j,idx=p/147;
        const float *row=fir+(p%147)*544;
        const float *x=packed+idx;
        vec l={0},m={0},n={0},o={0};
        for(int i=0;i<544;i+=16){
            l+=V(x+i)*V(row+i);
            m+=V(x+i+4)*V(row+i+4);
            n+=V(x+i+8)*V(row+i+8);
            o+=V(x+i+12)*V(row+i+12);
        }
        mixed[j]=sum4(l+m+n+o);
    }
    return count;
}
