// 实拍式正射图集按米投影；悬挑外檐和朝上的湿岩使用不同苔盖。
export const heroSurface = `
vec3 sampleCell(sampler2D atlasMap,vec2 cell,vec2 uv){
  return textureGrad(atlasMap,(cell+.008+.984*fract(uv))*.5,dFdx(uv)*.492,dFdy(uv)*.492).rgb;
}
vec3 heroColor(float k,vec2 face,vec3 surfaceNormal,vec3 local,vec3 V,float grain){
  vec2 st=face*.12;
  vec3 stone=sampleCell(heroAtlas,vec2(step(20.5,k),1.),st);
  vec3 result=stone;
  if(k==37.){
    vec2 uv=local.xz*.39;
    vec3 pebbles=sampleCell(waterAtlas,vec2(0),uv);
    vec3 gravel=sampleCell(waterAtlas,vec2(0),uv*.43+grain*.27);
    result=mix(pebbles,gravel,.29)*mix(.66,1.03,grain);
  }
  else if(k==39.){
    float snow=smoothstep(170.,460.,local.y+grain*45.)*smoothstep(.18,.69,surfaceNormal.y);
    result=mix(stone*vec3(.70,.77,.85),vec3(.78,.85,.89),snow);
  }
  else if(k==40.){
    vec3 basalt=sampleCell(heroAtlas,vec2(1),face*vec2(.049,.075));
    float band=smoothstep(.15,.85,texture2D(field,face*vec2(.035,.16)).g);
    result=basalt*mix(vec3(1.02,.85,.68),vec3(1.28,1.03,.75),band);
  }
  else if(k==41.)result=vec3(.30,.38,.135)*(.74+.43*grain);
  else if(k==42.)result=vec3(.84,.72,.32);
  else if(k==38.){
    float ledge=smoothstep(.24,.68,surfaceNormal.y+.18*sin(local.y*.39+local.x*.013));
    result=mix(stone*vec3(.76,.74,.63),vec3(.30,.36,.13)*(.78+.45*grain),ledge);
  }
  else if(k<21.5 || k==26.){
    float moss=smoothstep(.05,.57,surfaceNormal.y+(grain-.5)*.47);
    if(k==26.)moss=.82;
    vec3 green=mix(vec3(.23,.30,.056),vec3(.56,.56,.14),grain);
    if(k==20. || k==26.){
      vec2 broad=face*vec2(.020,.024)+vec2(.27,.39);
      vec2 mirrored=1.-abs(2.*fract(broad*.5)-1.);
      vec3 cliff=textureGrad(photoGround,vec3(mirrored.x,1.-mirrored.y,4.),dFdx(broad),dFdy(broad)).rgb;
      stone=mix(stone,cliff,.88);
      green=mix(green,cliff*vec3(1.08,1.21,.88),.69);
      moss*=.65;
    }
    float wet=smoothstep(.34,.76,texture2D(field,face*vec2(.10,.022)).r)*(1.-moss);
    result=mix(stone*(1.-wet*.29),green*(.56+.85*stone.g),moss)+wet*.06*pow(1.-abs(dot(surfaceNormal,V)),3.);
  }
  else if(k==22.)result=sampleCell(heroAtlas,vec2(0),face*.19)*vec3(1.14,1.11,1.05);
  else if(k==23. || k==36.){
    vec3 ice=sampleCell(heroAtlas,vec2(1,0),face*(k==23.?.017:.45));
    float rim=pow(1.-abs(dot(surfaceNormal,V)),2.);
    vec3 glacial=mix(ice*vec3(.66,1.,1.08),vec3(.84,.94,.99),.22+.30*max(0.,surfaceNormal.y)+.32*rim);
    float bend=sin(local.z*.0018)*141.+sin(local.z*.0064)*26.;
    float moraine=min(abs(local.x-bend-234.),abs(local.x-bend+460.));
    float ash=(1.-smoothstep(7.,29.,moraine))*(.58+.29*grain);
    result=mix(glacial,vec3(.20,.23,.23),ash);
  }
  else if(k==24.){
    float angle=atan(local.z,local.y-1.39);
    vec2 skin=vec2(local.x*.59,angle*.76);
    vec3 metal=sampleCell(waterAtlas,vec2(0,1),skin);
    float seam=1.-smoothstep(.012,.048,abs(fract(skin.x+.5)-.5));
    float rivet=1.-smoothstep(.08,.24,length(vec2(seam>.04?abs(fract(skin.x+.5)-.5)*9.:1.,fract(angle*16.)-.5)));
    float oxide=texture2D(field,skin*.33+vec2(.06,.2)).r;
    result=mix(metal,metal*vec3(.66,.44,.33),smoothstep(.56,.86,oxide)*.48)*(.97-.22*seam-.28*rivet);
  }
  else if(k==25.)result=vec3(.41,.14,.092)*(.7+.45*grain);
  else if(k==34.)result=sampleCell(waterAtlas,vec2(0,0),face*.78)*(.78+.27*grain);
  else if(k==29.)result=mix(vec3(.087,.14,.17),horizonColor(reflect(-V,surfaceNormal)),.24);
  else if(k==33.)result=vec3(.29,.23,.15)*(.66+.55*grain);
  else if(k==35.)result=vec3(.27,.29,.29)*(.7+.41*grain);
  else {
    vec3 paint=k==27.?vec3(.57,.16,.095):k==28.?vec3(.90,.89,.84):k==30.?vec3(.115,.126,.12):
    k==31.?vec3(.52,.72,.78):vec3(.83,.84,.78);
    float boards=fract(face.y*5.2);
    result=paint*(.95-.20*(1.-smoothstep(.015,.07+fwidth(boards),boards))+.045*grain);
  }
  return result;
}`;
