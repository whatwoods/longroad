// 本地 OSM 的雷尼斯主停车场轮廓，坐标为 ISN93 米。
const outline = [[497701,322147],[497713,322141],[497715,322148],[497772,322123],
  [497785,322102],[497784,322091],[497790,322087],[497785,322078],
  [497779,322079],[497773,322066],[497720,322085],[497701,322094],[497688,322125]];

export function inParking(x,y) {
  if (x<497688 || x>497790 || y<322066 || y>322148) return false;
  let inside=false;
  for(let i=0,j=outline.length-1;i<outline.length;j=i++){
    const [ax,ay]=outline[i],[bx,by]=outline[j];
    if((ay>y)!==(by>y) && x<ax+(bx-ax)*(y-ay)/(by-ay)) inside=!inside;
  }
  return inside;
}
export const parkingGLSL = `
bool reynisParking(vec2 p){
 if(p.x<497688. || p.x>497790. || p.y<322066. || p.y>322148.)return false;
 const vec2 pts[${outline.length}]=vec2[](${outline.map(([x,y])=>'vec2('+x+'.,'+y+'.)').join(',')});
 bool inside=false;vec2 b=pts[${outline.length-1}];
 for(int i=0;i<${outline.length};i++){
   vec2 a=pts[i];
   if((a.y>p.y)!=(b.y>p.y) && p.x<a.x+(b.x-a.x)*(p.y-a.y)/(b.y-a.y))inside=!inside;
   b=a;
 }
 return inside;
}`;
