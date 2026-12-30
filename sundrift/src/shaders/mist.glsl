// Ragged intervals of salt mist in world space. Land and sea see the
// same banks and drift, including in the reflected camera.
float bank(sampler2D map,vec2 xz,float height,float clock){
  float depth=-xz.y;
  if(depth<43.||height>33.)return 0.;
  float behind= smoothstep(44.,137.,depth);
  vec2 p=xz*vec2(.042,.071)+vec2(-.076,.042)*clock;
  float roll=texture2D(map,p/256.).r;
  float silver=texture2D(map,(p*2.9+roll*1.63+vec2(.061*clock,.0))/256.).r;
  float fall=1.-smoothstep(1.3,4.+18.*roll+6.*silver,height);
  return behind*fall*(.086+.196*smoothstep(.35,.91,.7*roll+.3*silver));
}
