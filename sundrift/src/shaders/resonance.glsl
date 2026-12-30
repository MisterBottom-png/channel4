attribute float materialId;
attribute vec3 fold;
attribute float fixedBase;
uniform float coastalBands[16];
uniform vec4 coastalTone;
uniform vec4 coastalFront;
uniform float coastalPhrase;
uniform float coastalTime;
uniform float coastalMotion;

// The same function runs in the eye, reflected camera and light camera.
// Components are local band, traveling accent, total level, motion allowance.
vec3 playStone(vec3 p, out vec4 sound) {
  float depth=-modelMatrix[3].z;
  float floating=step(3.,modelMatrix[3].y);
  float ridge=step(175.,depth);
  float k=materialId;
  int lane=int(mod(floor(depth*2.35+.5),16.));
  float local=coastalBands[lane];
  float pulse=mix(coastalFront.x,coastalFront.y,smoothstep(21.,96.,depth));
  pulse=mix(pulse,coastalFront.z,smoothstep(96.,193.,depth));
  pulse=mix(pulse,coastalFront.w,smoothstep(193.,347.,depth));
  float pressure=coastalTone.x;
  float body=coastalTone.y;
  float air=coastalTone.z;
  float level=coastalTone.w;
  float drive=.48*local+.29*level+.23*body;
  sound=vec4(local,pulse,level,coastalMotion);
  if(coastalMotion<.5||fixedBase>.5)return p;
  // No changes to the intersecting shore. Neighbouring ridge tiles use
  // exactly the same deformation at the two copies of a seam vertex.
  if(ridge>.5){
    float slope=smoothstep(.35,11.,p.y);
    p.y+=slope*(.052*pressure+.043*coastalPhrase+.023*pulse)*p.y;
    p.x+=slope*.028*p.y*coastalPhrase;
    return p;
  }
  float anchor=max(floating,smoothstep(.27,2.1,p.y));
  float amount=anchor*(.12*drive+.064*pressure+.052*pulse);
  float wind=sin(.76*coastalTime+depth*1.6);
  float lean=.028*coastalPhrase+.024*body*wind;
  // Spires rise from the same shelf, without disconnecting the lamps.
  p.y+=p.y*amount;
  p.x+=anchor*p.y*lean;
  if((k>4.5&&k<5.5)||(k>8.5&&k<9.5)||(k>12.5&&k<13.5)){
    vec3 arm=fold*6.;
    if(k>12.5||k>8.5&&arm.x==0.&&arm.y==0.){
      // A sewn edge and its trim curve together between two fixed stays.
      p.z+=anchor*arm.z*(.8*body+.39*local-.17+.19*wind);
      p.x+=anchor*arm.z*.16*wind;
    }else{
      // Open the corolla about the stem, rather than translating the flower.
      float lift=anchor*(.57*air+.53*local+.19*pulse-.26);
      p.xz+=arm.xz*(.28*lift);
      p.y+=length(arm.xz)*(.42*lift)+arm.y*.13*coastalPhrase*anchor;
    }
  }
  if(k>13.5&&k<14.5||k>5.5&&k<6.5){
    float glint=anchor*(.15*air+.1*local);
    p.y+=p.y*glint;
    p.x+=glint*(.27*p.x+.15*p.y);
  }
  if(k>6.5&&k<7.5)p.y+=.16*local+.11*pulse;
  if(k>15.5){
    float t=fold.y*1.2;
    float swell=sin(clamp(t,.0,1.)*3.141593);
    float band=coastalBands[int(clamp(round(fold.z*6.)*4.-3.,.0,15.))];
    sound.x=band;
    p.x+=swell*(.81*band+.31*pressure+.26*pulse)*fold.x;
    p.z+=swell*(.28*body+.48*band+.12*sin(coastalTime*3.74+12.*t));
  }
  return p;
}
