// 地形和崖模按同一组世界米坐标取样，移动浮动原点时岩层保持连续。
export const basaltGLSL = `
vec3 basaltFace(vec3 world,vec3 normal){
  vec3 w=pow(abs(normal),vec3(4.));
  w/=max(.001,w.x+w.y+w.z);
  vec4 large=texture(field,world.xz*.0014);
  // 纵节理解理切过近水平的熔岩台阶，两者各自保持真实的米制尺度。
  vec2 cleavage=vec2(dot(world.xz,vec2(.033,-.029)),world.y*.0062);
  vec4 faults=texture(field,cleavage+large.ra*vec2(.38,.14));
  vec3 uv=world*vec3(.036,-.045,.036);
  uv+=vec3(large.r,large.a+faults.r*.23,large.a)*.77;
  vec3 face=texture(photoGround,vec3(uv.zy,4.)).rgb*w.x+
            texture(photoGround,vec3(uv.xz,4.)).rgb*w.y+
            texture(photoGround,vec3(uv.xy,4.)).rgb*w.z;
  float luma=dot(face,vec3(.30,.56,.14));
  float joint=1.-smoothstep(.058,.30,faults.g+.07*(large.a-.5));
  float phase=world.y*.068+dot(world.xz,vec2(.0013,-.00064))+1.4*large.r+.17*faults.r;
  float width=clamp(fwidth(phase),.012,.65);
  float bed=(1.-smoothstep(.045,.13+width,abs(fract(phase)-.45)))*(1.-smoothstep(.22,.65,width));
  bed*=smoothstep(.22,.67,large.a+.19*faults.a);
  float exposed=1.-smoothstep(.42,.84,abs(normal.y));
  vec3 stone=mix(face,vec3(luma)*vec3(.83,.88,.92),.59);
  stone*=1.-exposed*(.29*joint+.16*bed);
  stone*=mix(vec3(1.),vec3(1.18,1.025,.89),smoothstep(.40,.72,faults.r)*bed*exposed);
  float ledge=normal.y+.43*(faults.a-.5)+.49*(large.r-.5)+.24*bed;
  float moss=smoothstep(.16,.84,ledge)*(1.-joint*.48);
  vec3 turf=mix(vec3(.23,.267,.191),vec3(.432,.451,.305),large.r)*(.59+1.04*luma);
  return mix(stone,turf,moss);
}
`;
