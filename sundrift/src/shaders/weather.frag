varying vec4 tintAlpha;
varying vec3 form;
void main(){
  vec2 uv=2.*gl_PointCoord-1.;
  float r=length(uv);
  vec3 color=tintAlpha.rgb;
  float m=1.-smoothstep(.14,1.,r);
  float kind=form.x;
  if(kind<.5){
    float billow=sin(uv.x*9.+form.y)*cos(uv.y*7.+form.y)*.063;
    m=1.-smoothstep(.04,1.,r+billow);
  }else if(kind<1.5){
    m*=.63+.9*(1.-smoothstep(.04,.44,abs(uv.x)));
  }else if(kind<2.5){
    float c=cos(form.y*2.),s=sin(form.y*2.);
    vec2 p=mat2(c,s,-s,c)*uv;
    float thickness=.21+.38*abs(cos(form.y));
    m=1.-smoothstep(.67,.89,length(vec2(p.x,p.y/thickness-.17*abs(p.x))));
    color+=.31*max(.0,p.x);
  }else if(kind<3.5){
    m*=.63+.49*(1.-smoothstep(.0,.26,min(abs(uv.y),abs(uv.x))));
  }else if(kind<4.5){
    float body=max(abs(uv.x)*1.83,abs(uv.y)*1.34);
    m=.79*(1.-smoothstep(.56,.82,body))+.52*m;
    color+=vec3(.42,.64,.41)*exp(-r*4.);
  }else if(kind<5.5){
    float dome=length(uv+vec2(.0,.19));
    float glow=1.-smoothstep(.02,.076,abs(dome-.5));
    float shade=1.-smoothstep(.47,.59,dome);
    float tendrils=.54*step(abs(uv.x),.39)*smoothstep(.19,.75,cos(uv.x*25.+sin(13.*uv.y+form.y)));
    m=.51*m+mix(shade*.5+glow*.52,tendrils*(1.-smoothstep(.13,.92,uv.y)),step(.0,uv.y));
  }else if(kind>6.5){
    float billow=sin(uv.x*8.+form.y)*cos(uv.y*5.+form.y)*.083;
    m=1.-smoothstep(.0,.94,r+billow);
  }else{
    float diamond=1.-smoothstep(.49,.58,abs(uv.x*1.43)+abs(uv.y+.35));
    float ribbon=abs(uv.x+.081*cos(form.y+uv.y*11.));
    m=max(diamond,(1.-smoothstep(.011,.074,ribbon))*step(.08,uv.y));
  }
  gl_FragColor=vec4(color,tintAlpha.w*m);
}
