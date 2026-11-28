import { heightScale, heightBias } from './grid.js';

export const mountainLightGLSL = `
float mountainSample(ivec2 cell,int source){
 if(source==1)return deltaAt(cell);
 if(source==2)return texelFetch(reliefMap,clamp(cell,ivec2(0),textureSize(reliefMap,0)-1),0).r;
 return float(texelFetch(baseMap,clamp(cell,ivec2(0),textureSize(baseMap,0)-1),0).r)/${heightScale}.0-${heightBias}.0;
}
// 在测量格点上求坡向和凹凸，再在格点间插值。采样位置取决于地形坐标，和相机、三角形无关。
vec4 mountainFrame(vec2 grid,float spacing,int source){
 ivec2 p=ivec2(floor(grid));vec2 f=fract(grid);
 float a=mountainSample(p,source), b=mountainSample(p+ivec2(1,0),source);
 float c=mountainSample(p+ivec2(0,1),source), d=mountainSample(p+1,source);
 vec2 west=vec2(mountainSample(p+ivec2(-1,0),source),mountainSample(p+ivec2(-1,1),source));
 vec2 east=vec2(mountainSample(p+ivec2(2,0),source),mountainSample(p+ivec2(2,1),source));
 vec2 south=vec2(mountainSample(p+ivec2(0,-1),source),mountainSample(p+ivec2(1,-1),source));
 vec2 north=vec2(mountainSample(p+ivec2(0,2),source),mountainSample(p+ivec2(1,2),source));
 vec2 h=mix(vec2(a,c),vec2(b,d),f.x);
 float center=mix(h.x,h.y,f.y);
 vec2 left=mix(west,vec2(a,c),f.x),right=mix(vec2(b,d),east,f.x);
 vec2 down=mix(south,vec2(a,b),f.y),up=mix(vec2(c,d),north,f.y);
 float l=mix(left.x,left.y,f.y),r=mix(right.x,right.y,f.y);
 float s=mix(down.x,down.y,f.x),n=mix(up.x,up.y,f.x);
 return vec4(vec3(r-l,n-s,4.*center-l-r-s-n)*(.5/spacing),center);
}
vec2 mountainSurface(inout vec3 normal,float dist){
 float blend=smoothstep(140.,600.,dist)*max(smoothstep(.003,.028,1.-normal.y),smoothstep(45.,180.,altitude));
#if LOW_TERRAIN == 1
 // 近程道路残差与地标 DEM 已体现在顶点法线中，低档保留这部分坡形。
 blend*=mix(.38,1.,smoothstep(1800.,4000.,dist));
#endif
 vec2 frame=vec2(terrainBend,altitude);
 if(blend<.002)return frame;
 vec4 coarse;
#if LOW_TERRAIN == 1
 coarse=mountainFrame((xy-gridOrigin)/200.,200.,0);
#else
 vec2 region=(xy-reliefRegion.xy)/reliefRegion.w;
 float patchEdge=min(min(region.x,region.y),reliefRegion.z-1.-max(region.x,region.y));
 float patchWeight=smoothstep(.5,6.,patchEdge);
 if(patchWeight>=.999){
   coarse=mountainFrame(region,reliefRegion.w,2);
 }else{
   coarse=mountainFrame((xy-gridOrigin)/200.,200.,0);
   float residual=detailWeight(xy);
   if(residual>.001)coarse+=mountainFrame(xy/30.,30.,1)*residual;
   if(patchWeight>.001)coarse=mix(coarse,mountainFrame(region,reliefRegion.w,2),patchWeight);
 }
#endif
 vec3 measured=normalize(vec3(-coarse.x,1.,coarse.y));
 normal=normalize(mix(normal,measured,blend));
 return mix(frame,coarse.zw,blend);
}
// 倾斜地层中的局部露头；覆盖由坡度、地表植被与几组断裂共同决定。
void rockOutcrops(inout vec3 color,inout vec3 normal,vec2 point,float height,float bend,float slope,
                 float cover,float plants,float dist,vec4 regional){
 float reach=smoothstep(28.,95.,dist)*(1.-smoothstep(2600.,6200.,dist));
 float terrain=smoothstep(.018,.095,slope)*cover*reach;
 float sward=smoothstep(.006,.055,slope)*cover*plants*reach;
 const mat2 strike=mat2(.847,-.532,.532,.847);
 vec2 face=strike*(point-vec2(500000.,400000.));
 vec2 sx=dFdx(face),sy=dFdy(face);
 vec2 bedDx=vec2(sx.x*.0024,(dFdx(height)+.27*sx.y)*.0062);
 vec2 bedDy=vec2(sy.x*.0024,(dFdy(height)+.27*sy.y)*.0062);
 if(max(terrain,sward)<.002)return;
 vec2 bedUV=vec2(face.x*.0024,(height+.27*face.y)*.0062)+(regional.ra-.5)*.17;
 vec4 rockBed=textureGrad(field,bedUV,bedDx,bedDy);
 float shoulder=smoothstep(.008,.17,bend),hollow=smoothstep(.008,.17,-bend);
 float band=rockBed.r+.18*(regional.a-.5)+.115*shoulder-.055*hollow;
 vec2 seamScale=vec2(.018,.036);
 vec2 jointsUV=face*seamScale+(rockBed.ar-.5)*.23;
 vec2 dx=sx*seamScale,dy=sy*seamScale;
 float lod=clamp(log2(max(1.,256.*max(length(dx),length(dy)))),0.,6.);
 float texel=exp2(lod)/256.;
 vec4 block=textureLod(field,jointsUV,lod);
 vec4 rubble=textureLod(field,jointsUV*2.19+rockBed.ra*.39,min(7.,lod+1.13));
 float broken=smoothstep(.475,.67,band+.18*(block.r-.5));
 float bareRock=smoothstep(.30,.68,.59*block.r+.41*rubble.r+.12*(rockBed.a-.5));
 float stone=terrain*broken*bareRock*(.91-.12*plants);
 float grain=dot(color,vec3(.25,.61,.14));
 // 草皮在数米尺度上断续露出干梗与泥炭；与岩体共用取样尺度，远处自然并入平均色。
 float turfPatch=.31*rockBed.r+.17*regional.r+.30*block.r+.22*rubble.a;
 float straw=smoothstep(.22,.78,turfPatch+.12*shoulder-.10*hollow);
 vec3 heath=mix(vec3(.248,.296,.158),vec3(.661,.604,.318),straw);
 heath*=1.+.31*(rubble.r-.5)+.15*(block.a-.5);
 color=mix(color,heath*(.68+.76*grain),sward*(.60+.14*shoulder));
 vec2 west=textureLod(field,jointsUV-vec2(texel,0.),lod).rg;
 vec2 south=textureLod(field,jointsUV-vec2(0.,texel),lod).rg;
 vec2 along=(block.rg-west)*vec2(.58*sward,.88*stone);
 vec2 across=(block.rg-south)*vec2(.58*sward,.88*stone);
 vec2 gradient=transpose(strike)*(vec2(along.x+along.y,across.x+across.y)*seamScale/texel);
 normal=normalize(normal+clamp(vec3(-gradient.x,0.,gradient.y),vec3(-.36),vec3(.36))*(1.-smoothstep(650.,2350.,dist)));
 if(stone<.002)return;
 float joint=smoothstep(.11,.53,block.g+.25*(rubble.r-.5));
 float plane=clamp(.50*block.r+.26*rockBed.a+.24*rubble.r+.19*(rubble.g-.5),0.,1.);
 vec3 basalt=mix(vec3(.254,.266,.262),vec3(.52,.513,.469),plane);
 basalt*=.86+.22*joint+.16*(rubble.r-.5);
 float moss=smoothstep(.45,.78,.64*block.a+.36*rockBed.r+.14*shoulder)*joint;
 color=mix(color,mix(basalt,heath*(.74+.34*plane),moss*.65),stone);
}
float mountainShadow(float dist,float height){
 float visibility=ridgeLight;
#if LOW_TERRAIN != 1
 float blend=smoothstep(450.,1050.,dist);
 if(blend>.001 && (sun.y<.49 || ridgeLight<.98) && daylight>.05){
   vec2 ray=vec2(sun.x,-sun.z)/max(.1,length(sun.xz));
   float tangent=sun.y/max(.1,length(sun.xz)),horizon=-2.;
   const float steps[4]=float[4](360.,1140.,3250.,8100.);
   for(int i=0;i<4;i++){
     float stepM=steps[i];
     float h=baseHeight((xy+ray*stepM-gridOrigin)/200.);
     horizon=max(horizon,(h-height)/stepM);
   }
   visibility=mix(visibility,1.-smoothstep(-.023,.065,horizon-tangent),blend);
 }
#endif
 return visibility;
}
vec3 mountainLight(vec3 color,float diffuse,float visibility,float openSky){
 vec3 ambient=illuminate(color,0.,visibility);
 return illuminate(color,diffuse,visibility)+ambient*(openSky-1.);
}
`;
