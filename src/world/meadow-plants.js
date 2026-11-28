import * as T from 'three';

export function hash(x,y,k) {
  let n=Math.imul(x^Math.imul(y,374761393)^k,668265263);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
}
export function plantSpan(close) {return close ? 2.68 : 6.36;}

// 每片叶保留自己的根坐标。跨越细节档、风吹和季节压低枝叶时，根不会向实例中心滑动。
export function meadow(form,close) {
  const positions=[],uv=[],roots=[],indices=[];
  const span=plantSpan(close),sedge=form==='sedge';
  const tufts=close?(sedge?30:39):(sedge?14:18);
  const tuftX=k=>(hash(k,7,21)-.5)*span,tuftZ=k=>(hash(k,9,19)-.5)*span;
  let rx=0,rz=0;
  function vertex(x,y,z,tint,t,across=0) {
    positions.push(x,y,z);uv.push(tint,t);roots.push(rx,rz,across);
    return positions.length/3-1;
  }
  function ribbon(a,h,w,lean,curl,tint,folded,longLeaf) {
    const dx=Math.cos(a),dz=Math.sin(a),sx=-dz,sz=dx;
    const sections=close ? (longLeaf?4:3) : (longLeaf?2:1);
    const row=folded ? 3 : 2;
    const drop=Math.min(1.,lean/Math.max(.02,h));
    for(let j=0;j<=sections;j++){
      const t=j/sections,arc=t*t,bow=Math.sin(t*Math.PI);
      const reach=lean*(.20*t+.80*arc),twist=curl*t*(1.-t);
      const x=rx+dx*reach+sx*twist,z=rz+dz*reach+sz*twist;
      const y=-.028+h*(t-(.09+.18*drop)*arc-(.045+.17*drop)*arc*arc);
      const width=w*(.62+.68*bow)*(1.-.68*t);
      // 叶片根鞘较窄，中段展开，到了叶尖逐渐翻转并下垂。
      const twistX=sx+dx*t*.38,twistZ=sz+dz*t*.38,edgeH=width*(.17+.42*t);
      if(j===sections){
        const end=vertex(x,y,z,tint,1),last=end-row;
        indices.push(last,last+1,end);
        if(folded)indices.push(last+1,last+2,end);
      }else{
        const edge=vertex(x-width*twistX,y-edgeH,z-width*twistZ,tint,t,-1);
        if(folded)vertex(x+dx*width*.52,y+width*.45,z+dz*width*.52,tint+.055,t);
        vertex(x+width*twistX,y+edgeH,z+width*twistZ,tint,t,1);
        if(j)for(let k=0;k<row-1;k++){
          const v=edge+k;
          indices.push(v-row,v-row+1,v,v-row+1,v+1,v);
        }
      }
    }
  }
  function stem(rootX,rootZ,h,dx,dz,r,tint) {
    rx=rootX;rz=rootZ;
    // 三角截面不会像单面秆一样随观察方向消失。
    const start=positions.length/3;
    for(let j=0;j<2;j++) for(let i=0;i<3;i++){
      const a=i*2.0944,f=j?.49:1;
      vertex(rx+dx*j+r*Math.cos(a)*f,-.02+h*j,rz+dz*j+r*Math.sin(a)*f,tint,j);
    }
    for(let i=0;i<3;i++){
      const a=start+i,b=start+(i+1)%3;
      indices.push(a,b,a+3,b,b+3,a+3);
    }
  }
  // 将草穗、棉絮和花序放在索引前段，缩短均衡档的叶丛仍然能看到完整的花秆。
  for(let i=0;i<(close?8:4);i++){
    const clump=(i===1 && sedge ? 2 : i*11+2)%tufts;
    const x=tuftX(clump)+.035*Math.cos(i),z=tuftZ(clump)+.043*Math.sin(i);
    const a=hash(i,4,16)*6.283,dx=Math.cos(a),dz=Math.sin(a);
    const h=(sedge?.27:.20)+Math.pow(hash(clump,i,57),1.19)*(sedge?.44:.33);
    const reach=(.07+.20*hash(i,4,90))*h;
    const tint=3.08+.82*hash(i,3,65);
    const cotton=sedge && (i===0 || (close && (i===1 || i===5)));
    const seed=hash(clump,3,74);
    stem(x,z,h,dx*reach,dz*reach,close?.0032:.0052,cotton?7.08+seed*.70:tint);
    if(cotton){
      // 多面的小穗顶端散开，侧面和逆光都保留轮廓。
      const radius=close?.021:.029;
      const cx=x+dx*reach,cz=z+dz*reach;
      const first=positions.length/3;
      for(let level=0;level<3;level++)for(let k=0;k<5;k++){
        const az=k*1.2566+i*.71+.2*level;
        const r=radius*[.28,1,.52][level]*(.83+.23*hash(i,k,11));
        vertex(cx+Math.cos(az)*r,h-.036+level*.023+.007*hash(level,k,5),cz+Math.sin(az)*r,4.08+.70*seed,.89+level*.05);
      }
      for(let k=0;k<5;k++){
        const b=(k+1)%5;
        indices.push(first+k,first+b,first+k+5,first+b,first+b+5,first+k+5);
        indices.push(first+k+5,first+b+5,first+k+10,first+b+5,first+b+10,first+k+10);
      }
      indices.push(first+10,first+11,first+12,first+10,first+12,first+13,first+10,first+13,first+14);
    }else{
      for(let j=0;j<(close?7:4);j++){
        const t=.69+j*(close?.043:.084),side=j%2?1:-1;
        const awn=(sedge?.014:.021)*(1.-.075*j),x0=x+dx*reach*t,z0=z+dz*reach*t;
        const q=vertex(x0,h*t-.02,z0,tint,t);
        vertex(x0+side*dz*awn,h*t-.012,z0-side*dx*awn,tint+.03,t+.03);
        vertex(x0+side*dz*awn*.92+dx*.006,h*t+.018,z0-side*dx*awn*.92+dz*.006,tint+.07,t+.065);
        indices.push(q,q+1,q+2);
      }
    }
  }
  if(form==='lupin'){
    for(let k=0;k<(close?6:3);k++){
      const x=(hash(k,1,8)-.5)*span,z=(hash(k,5,34)-.5)*span;
      const h=.37+.26*hash(k,7,23),lean=.065*Math.sin(k*2.3);
      stem(x,z,h,lean,.017,.0045,.29);
      for(let j=0;j<(close?28:12);j++){
        const t=j/(close?28:12),a=j*2.399+k+.17*hash(k,j,6);
        const y=h*(.54+.46*t),r=(.025+.006*hash(k,3,7))*(1.-.74*t);
        const dx=Math.cos(a),dz=Math.sin(a),cx=x+lean*y/h,cz=z+.017*y/h;
        const tint=2+.89*hash(j,k,3),q=vertex(cx,y-r*.35,cz,2.+(tint-2.)*.48,y/h);
        vertex(cx+r*(dx-.53*dz),y+r*.07,cz+r*(dz+.53*dx),tint,y/h);
        vertex(cx+r*1.34*dx,y+r*.84,cz+r*1.34*dz,tint+.045,y/h);
        vertex(cx+r*(dx+.53*dz),y+r*.07,cz+r*(dz-.53*dx),tint,y/h);
        indices.push(q,q+1,q+2,q,q+2,q+3);
      }
      if(close) for(let k=0;k<6;k++){
        const a=1.0472*k+.4,len=.072+.029*hash(k,8,78),dx=Math.cos(a),dz=Math.sin(a);
        const cx=x+lean*.29,cz=z+.004,q=vertex(cx,h*.28,cz,.18,.26);
        vertex(cx+dx*len*.55-dz*.011,h*.28+.014,cz+dz*len*.55+dx*.011,.23,.31);
        vertex(cx+dx*len,h*.28-.019,cz+dz*len,.35,.30);
        vertex(cx+dx*len*.55+dz*.011,h*.28+.016,cz+dz*len*.55-dx*.011,.27,.31);
        indices.push(q,q+1,q+2,q,q+2,q+3);
      }
    }
  }
  if(form==='grass'){
    // 低伏的分枝从同一根颈伸出。椭圆叶跨过枝轴折出中脉，轮廓与禾草分开。
    for(let k=0;k<(close?3:1);k++){
      const x=(hash(k,16,59)-.5)*span,z=(hash(k,27,55)-.5)*span;
      for(let branch=0;branch<(close?3:2);branch++){
        const a=branch*2.39+k*.88,dx=Math.cos(a),dz=Math.sin(a);
        const len=.13+.15*hash(k,branch,67),h=.11+.14*hash(k,branch,89);
        stem(x,z,h,dx*len,dz*len,close?.005:.006,6.18);
        for(let j=0;j<(close?5:3);j++){
          const t=.30+j*(close?.15:.25),side=j%2?1:-1;
          const cx=x+dx*len*t,cy=h*t-.015,cz=z+dz*len*t;
          const az=a+side*1.19,ux=Math.cos(az),uz=Math.sin(az);
          const blade=.032+.033*hash(k,j,31),half=blade*.29;
          const tone=5.08+.80*hash(k,branch*6+j,20);
          const q=vertex(cx,cy,cz,tone,t);
          vertex(cx+ux*blade*.55-uz*half,cy+.014,cz+uz*blade*.55+ux*half,tone,t);
          vertex(cx+ux*blade*.51,cy+.006,cz+uz*blade*.51,tone,t);
          vertex(cx+ux*blade,cy+.03,cz+uz*blade,tone+.04,t+.06);
          vertex(cx+ux*blade*.55+uz*half,cy+.017,cz+uz*blade*.55-ux*half,tone,t);
          indices.push(q,q+1,q+2,q+2,q+1,q+3,q,q+2,q+4,q+2,q+3,q+4);
        }
      }
    }
  }
  const essential=indices.length;
  const blades=close?8:4;
  let balanced=essential;
  for(let k=0;k<tufts;k++){
    const cx=tuftX(k),cz=tuftZ(k);
    const bearing=hash(k,27,62)*6.283;
    const h=(sedge?.15:.12)+Math.pow(hash(k,4,31),1.25)*(sedge?.45:.34);
    const thickness=(close?.0048:.0105)*(sedge?1.24:1.);
    for(let j=0;j<blades;j++){
      const i=k*blades+j,a=bearing+j*2.399+hash(k,j,11)*1.22;
      const radius=.015+.065*hash(i,11,26);
      rx=cx+Math.cos(a)*radius;rz=cz+Math.sin(a)*radius;
      const basal=j%3===2 || j>=6;
      const height=h*((basal?.32:.61)+.56*hash(i,4,78));
      const tint=.08+.82*(.39*hash(k,10,17)+.61*hash(i,13,52));
      ribbon(a,height,thickness*(basal?.66:1)*(.65+1.17*hash(i,9,19)), height*(.25+.90*hash(i,5,45)),
        height*(hash(i,12,32)-.5)*.81,tint,close ? i%5===0 : i%7===0,close ? j===0 || j===3 : i%6===0);
    }
    if(k===Math.floor(tufts*(close?.47:.55)))balanced=indices.length;
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('grassRoot',new T.Float32BufferAttribute(roots,3));
  g.setIndex(indices);g.computeVertexNormals();g.userData.balancedCount=balanced;
  return g;
}

export function plantDeformation(close,sedge) {
  const width=(plantSpan(close)*.72).toFixed(4);
  return `
    vec3 root=(instanceMatrix*vec4(grassRoot.x,0.,grassRoot.y,1.)).xyz;
    vec2 uvRoot=grassRoot.xy/${width}+.5;
    float floorY=mix(mix(groundLift.x,groundLift.y,uvRoot.x),mix(groundLift.z,groundLift.w,uvRoot.x),uvRoot.y);
    vec2 center=1.-min(vec2(1.),pow(abs(uvRoot*2.-1.),vec2(2.)));
    root.y+=floorY-dot(groundLift,vec4(.25))*center.x*center.y;
    vec3 blade=mat3(instanceMatrix)*(position-vec3(grassRoot.x,0.,grassRoot.y));
    if(uv.x>=5. && uv.x<7.){
      float forest=1.-smoothstep(.16,.48,instanceColor.g);
      float natural=smoothstep(.69,.95,instanceColor.g)*smoothstep(.39,.79,instanceColor.r);
      float woody=max(forest,natural)*(1.-smoothstep(.15,.53,instanceColor.b));
      blade*=woody*(uv.x<6.?1.-winter*.97:1.);
    }
    ${sedge?`if(uv.x>=7. || (uv.x>=4. && uv.x<5.)){
      float mature=smoothstep(.16+fract(uv.x)*.47,.53+fract(uv.x)*.47,instanceColor.r);
      blade*=.13+.91*mature;
    }`:''}
    float winterStem=mix(.23,.64,step(2.,uv.x));
    float exposure=mix(1.,winterStem,winter)*mix(1.,.91,wetness);
    blade.y*=exposure;
    float top=max(0.,blade.y);
    float gust=sin(dot(root.xz,vec2(.092,.047))+windPhase.x-seconds*(.77+.53*wind));
    float ripple=sin(dot(root.xz,vec2(-.21,.16))+windPhase.y-seconds*(1.71+.61*wind));
    float bend=top*(.35+top)*wind*(.25+.29*gust+.10*ripple)*${sedge?'1.21':'1.'};
    blade.xz+=vec2(.92,.40)*bend;
    blade.y-=abs(bend)*(.14+.14*wind);
    vec3 p=root+blade*fade;
    leafCross=grassRoot.z;
  `;
}

export function plantPigment(sedge) {
  return `
    float tip=clamp(surfaceUV.y,0.,1.),seed=surfaceUV.x;
    if(seed>=7.){
      c=mix(vec3(.246,.327,.149),vec3(.527,.536,.277),tip);
    }else if(seed>=6.){
      c=vec3(.232,.202,.151)*(.84+.19*tip);
    }else if(seed>=5.){
      c=mix(vec3(.174,.278,.086),vec3(.348,.441,.177),clamp(seed-5.+tip*.12,0.,1.));
      c=mix(c,c*vec3(1.84,.91,.63),autumn*.84);
    }else if(seed>=4.){
      c=mix(vec3(.618,.609,.473),vec3(.871,.855,.718),clamp(seed-4.+.21*tip,0.,1.));
      c=mix(c,vec3(.457,.470,.307),smoothstep(29.,94.,length(pos-cameraPosition))*.74);
      c=mix(c,vec3(.50,.445,.315),.74*autumn);
    }else if(seed>=3.){
      if(tint.b>.57)discard;
      c=mix(vec3(.33,.321,.164),vec3(.751,.661,.393),clamp((seed-2.93)*.67+.30*tip,0.,1.));
    }else if(seed>1.5){
      c=mix(vec3(.331,.279,.475),vec3(.658,.563,.751),seed-2.)*(.87+.18*tip);
      c=mix(c,vec3(.402,.330,.209),max(autumn,winter));
    }else{
      float dry=smoothstep(.19,.85,seed*.64+.36*(1.-tint.r));
      vec3 fresh=${sedge?'vec3(.269,.387,.178)':'vec3(.235,.335,.129)'};
      vec3 amber=${sedge?'vec3(.524,.543,.256)':'vec3(.614,.555,.297)'};
      c=mix(fresh,amber,dry);
      c=mix(c,vec3(.397,.421,.234),tint.b*.58);
      c*=mix(.72,1.12,tip);
      c+=vec3(.044,.041,.020)*tip*(.4+dry);
      // 叶缘的透光与主脉只在有足够像素时显现，远处细叶回到平均亮度。
      float across=abs(leafCross),detail=1.-smoothstep(.30,1.2,fwidth(leafCross));
      float midrib=1.-smoothstep(.035,.26,across);
      c*=1.+detail*(.085*midrib+.076*smoothstep(.64,1.,across)+.057*leafCross-.046);
      c=mix(c,vec3(.228,.292,.128)*(.77+.31*tip),.42*(1.-smoothstep(.16,.46,tint.g)));
      c=mix(c,c*vec3(1.23,.89,.71),autumn*.71);
      c=mix(c,vec3(.462,.405,.294)*(.68+.32*tip),winter*.87);
    }
    float backlit=max(0.,dot(normalize(pos-cameraPosition),sun));
    c+=vec3(.075,.077,.043)*tip*daylight*(1.-cloud)*backlit;
    c*=1.-wetness*(.10+.048*(1.-tip));
  `;
}
