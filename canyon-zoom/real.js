// What makes the first round look like a photograph.
// How the low sun and the sky light a surface in the first round, for the canyon's rock and the scans alike.
// The colours follow a photographed sunset: the light from near the sun is warm, the rest of the sky fills the shade with blue.
export const SUNLIT = `
vec3 sunlit(vec3 alb,vec3 N,vec3 n,vec3 V,float open,float bounce,float wet,float sh){
  float nl=dot(n,uSun),sun=max(nl,0.)*sh*smoothstep(-.12,.10,dot(N,uSun)),fw=.5+.5*dot(n,normalize(vec3(uSun.x,.12,uSun.z))),up=.5+.5*n.y;
  vec3 sky=mix(vec3(.44,.49,.70),vec3(1.22,.92,.70),fw*fw)*(.55+.45*up)+vec3(.14,.18,.28)*up;
  vec3 c=alb*(vec3(5.9,3.95,2.35)*sun+sky*open*(.62+.38*clamp(dot(n,N),0.,1.))*1.25+vec3(1.6,.98,.58)*bounce*2.+vec3(.046,.042,.044));
  vec3 h=normalize(uSun+V);float f=.04+.96*pow(1.-max(dot(n,V),0.),5.);
  c+=vec3(1.6,1.05,.62)*pow(max(dot(n,h),0.),mix(18.,90.,wet))*sh*max(nl,0.)*mix(.10,1.6,wet);
  return c+mix(vec3(.30,.36,.50),vec3(1.1,.86,.62),fw)*f*wet*open*.55;}      // wet stone mirrors a little of the sky
`;
