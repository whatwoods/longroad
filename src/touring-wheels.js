import * as T from 'three';

const tau = Math.PI * 2;
const rubber = [24, 25, 26], tread = [32, 32, 31], iron = [58, 60, 61];
const silver = [156, 164, 167], charcoal = [27, 31, 35], bright = [195, 198, 194];

const styles = {
  box:     { width: .25, rim: .57, steel: 8, slots: .40, finish: [127, 119, 99], tread: 16 },
  buggy:   { width: .31, rim: .54, steel: 8, slots: .56, finish: silver, tread: 18 },
  camper:  { width: .22, rim: .58, steel: 10, slots: .39, finish: [157, 155, 146] },
  pickup:  { width: .265, rim: .60, spokes: 5, blade: [.32,.22,.16], finish: silver, tread: 16 },
  awd:     { width: .22, rim: .68, spokes: 5, blade: [.32,.195,.145], finish: [151,148,136] },
  open:    { width: .195, rim: .69, spokes: 5, blade: [.40,.205,.135], finish: bright },
  coupe:   { width: .205, rim: .65, steel: 5, slots: .58, cast: true, finish: [173,169,164] },
  classic: { width: .22, rim: .70, steel: 8, slots: .63, cast: true, finish: [193,192,181] },
  gt:      { width: .265, rim: .81, spokes: 10, blade: [.19,.078,.041], finish: silver },
  super:   { width: .295, rim: .82, spokes: 5, blade: [.25,.085,.045], finish: charcoal },
  ev:      { width: .245, rim: .82, spokes: 5, blade: [.48,.44,.34], finish: [128,135,138] },
};

// x 是轴向半宽倍率，r 是车轮半径倍率。两份网格分别交给原有胎胶和金属材质。
function wheelPart(radius, width) {
  const positions = [], colors = [], indices = [];
  function point(x,r,a) {
    return [x*width/2, r*radius*Math.cos(a), r*radius*Math.sin(a)];
  }
  function vertex(p, color) {
    positions.push(...p);
    colors.push(...color);
    return positions.length / 3 - 1;
  }
  function face(points, color, outward) {
    const [a,b,c] = points;
    const u = b.map((v,i) => v-a[i]), v = c.map((n,i) => n-a[i]);
    const dot = (u[1]*v[2]-u[2]*v[1])*outward[0] + (u[2]*v[0]-u[0]*v[2])*outward[1]
      + (u[0]*v[1]-u[1]*v[0])*outward[2];
    const ids = points.map(p => vertex(p,color));
    if (dot < 0) ids.reverse();
    for (let i = 1; i < ids.length-1; i++) indices.push(ids[0],ids[i],ids[i+1]);
  }
  function rings(profile, segments, color) {
    const base = positions.length/3;
    for (const [x,r] of profile) {
      for (let i=0; i<segments; i++) vertex(point(x,r,i*tau/segments),color);
    }
    for (let j=0; j<profile.length-1; j++) {
      for (let i=0; i<segments; i++) {
        const a=base+j*segments+i, b=base+j*segments+(i+1)%segments;
        indices.push(a,b,b+segments, a,b+segments,a+segments);
      }
    }
  }
  function disc(x,r,n,color) {
    const center=vertex([x*width/2,0,0],color), start=center+1;
    for (let i=0; i<n; i++) vertex(point(x,r,tau*i/n),color);
    for (let i=0; i<n; i++) indices.push(center,start+i,start+(i+1)%n);
  }
  function geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  return {point, face, rings, disc, geometry};
}

function shoulderTread(part, count, depth) {
  for (const side of [-1,1]) {
    for (let i=0; i<count; i++) {
      const step=tau/count, a=(i+(side>0 ? .40 : 0))*step;
      const lug=[[.055,1,-.39],[.44,1,-.16],[.72,.991,-.06],[.96,.941,-.13],
                 [.995,.911,.04],[.83,.976,.27],[.55,.998,.27],[.06,1,.05]];
      const outer=lug.map(([x,r,t])=>part.point(side*x,r,a+t*step));
      const lower=lug.map(([x,r,t])=>part.point(side*x*.98,r-depth,a+t*step));
      const center=outer.reduce((sum,p)=>sum.map((v,n)=>v+p[n]/outer.length),[0,0,0]);
      part.face(outer,tread,[0,Math.cos(a),Math.sin(a)]);
      for (let j=0; j<outer.length; j++) {
        const k=(j+1)%outer.length;
        const normal=outer[j].map((n,c)=>(n+outer[k][c])/2-center[c]);
        part.face([outer[j],outer[k],lower[k],lower[j]],rubber,normal);
      }
    }
  }
}

function steelCenter(part, spec) {
  const holes=spec.steel, rr=spec.rim;
  part.rings([[.46,.35*rr],[.81,.49*rr]],holes*2,spec.finish);
  for (let i=0; i<holes; i++) {
    const angle=i*tau/holes, edge=[], opening=[];
    for (let k=0; k<8; k++) {
      const u=Math.cos(k*tau/8), v=Math.sin(k*tau/8), t=1/Math.max(Math.abs(u),Math.abs(v));
      edge.push(part.point(.84,rr*(.69+.20*v*t),angle+u*t*Math.PI/holes));
      const bevel=spec.cast ? .84*t+.16 : 1;
      opening.push(part.point(.848,rr*(.69+(spec.cast?.153:.10)*v*bevel),angle+u*bevel*spec.slots*Math.PI/holes));
    }
    for (let k=0; k<8; k++) {
      const j=(k+1)%8;
      part.face([edge[k],edge[j],opening[j],opening[k]],spec.finish,[1,0,0]);
      if (spec.cast) {
        const inset=p=>[p[0]*.63,p[1],p[2]];
        const towardsCenter=[0,rr*Math.cos(angle)*.69,rr*Math.sin(angle)*.69];
        const normal=opening[k].map((n,c)=>towardsCenter[c]*Math.hypot(edge[k][1],edge[k][2])/(rr*.89)-n);
        part.face([opening[k],opening[j],inset(opening[j]),inset(opening[k])],[103,107,108],normal);
      }
    }
  }
  part.rings([[.84,.89*rr],[.98,.93*rr]],holes*4,spec.finish);
}

function alloySpoke(part, rr, angle, widths, twist, color, start=.20, end=.94) {
  const fractions=[start,(start+end)/2,end], outer=[];
  for (let i=0; i<3; i++) {
    const a=angle+twist*i/2, r=fractions[i]*rr, x=.96-.035*i;
    outer.push([part.point(x,r,a-widths[i]),part.point(x+.055,r,a),part.point(x,r,a+widths[i])]);
  }
  for (let i=0; i<2; i++) {
    for (let j=0; j<2; j++) {
      part.face([outer[i][j],outer[i+1][j],outer[i+1][j+1],outer[i][j+1]],color,[1,0,0]);
    }
    for (const edge of [0,2]) {
      const a=outer[i][edge], b=outer[i+1][edge];
      const inner=p=>[p[0]*.80,p[1],p[2]], s=edge===0 ? -1 : 1;
      part.face([a,b,inner(b),inner(a)],color,[0,-s*Math.sin(angle),s*Math.cos(angle)]);
    }
  }
}

function bolt(part, x, y, z, r, color, n=6) {
  const points=[];
  for (let i=0; i<n; i++) points.push([x,y+r*Math.cos(tau*i/n),z+r*Math.sin(tau*i/n)]);
  part.face(points,color,[1,0,0]);
}

function superBrake(rim, radius, width, rr) {
  const rotor=[37, 39, 41], outward=[1,0,0], barrel=[13,15,16];
  rim.rings([[.83,.91*rr],[-.75,.70*rr]],20,barrel);
  rim.disc(-.76,.705*rr,20,barrel);
  rim.rings([[.34,.74*rr],[.40,.74*rr],[.40,.64*rr]],20,rotor);
  rim.rings([[.40,.48*rr],[.40,.27*rr]],20,rotor);
  for (let i=0; i<12; i++) {
    const a=tau*i/12, b=tau*(i+1)/12-.09;
    rim.face([rim.point(.40,.48*rr,a),rim.point(.40,.64*rr,a+.13),
              rim.point(.40,.64*rr,b+.13),rim.point(.40,.48*rr,b)],rotor,outward);
  }
  // 卡钳包住后侧盘缘，轴向位于制动盘和辐条之间。
  const cal=wheelPart(radius,width), scarlet=[198,17,12], side=[112,12,11];
  const profile=[[-.69,.60,.68],[-.50,.50,.79],[-.24,.47,.82],
                 [.12,.46,.83],[.40,.50,.80],[.62,.59,.70]];
  for (let i=0; i<profile.length-1; i++) {
    const [a,ri,ro]=profile[i], [b,si,so]=profile[i+1];
    const p=(x,r,t)=>cal.point(x,rr*r,t-Math.PI/2);
    cal.face([p(.735,ri,a),p(.735,ro,a),p(.735,so,b),p(.735,si,b)],scarlet,outward);
    cal.face([p(.735,ro,a),p(.37,ro,a),p(.37,so,b),p(.735,so,b)],side,[0,Math.sin(a),-Math.cos(a)]);
    if (i===0 || i===profile.length-2) {
      const [t,inner,outer]=i===0?profile[0]:profile[profile.length-1];
      cal.face([p(.735,inner,t),p(.735,outer,t),p(.37,outer,t),p(.37,inner,t)],side,
               [0,(i===0?-1:1)*Math.cos(t),Math.sin(t)]);
    }
  }
  return cal.geometry();
}

// 生成器：每做完一段就交还帧预算，开局建车时单片不超过 3 ms
export function* touringWheels(id, radius) {
  const spec=styles[id], rr=spec.rim, n=spec.tread ? 32 : 40;
  const tyre=wheelPart(radius,spec.width), rim=wheelPart(radius,spec.width);
  const treadDepth=spec.tread ? (id==='pickup'?.018:.045) : 0;
  tyre.rings([[-.95,rr*.98],[-1,.885],[-.88,.94-treadDepth/2],[-.60,1-treadDepth],
              [.60,1-treadDepth],[.88,.94-treadDepth/2],[1,.885],[.95,rr*.98]],n,rubber);
  yield;
  if (spec.tread) shoulderTread(tyre,spec.tread*2,treadDepth+.01);
  yield;

  const lip=spec.finish;
  rim.rings([[-.85,rr*.95],[.90,rr],[1,rr*.97],[.90,rr*.90]],n,lip);
  const cal=id==='super'?superBrake(rim,radius,spec.width,rr):null;
  if (!cal) rim.disc(.30,rr*.90,n,id==='ev' ? [26,29,31] : iron);
  if (spec.steel) {
    steelCenter(rim,spec);
  } else {
    for (let i=0; i<spec.spokes; i++) {
      if (i % 3 === 2) yield;
      const a=i*tau/spec.spokes;
      if (id==='super') {
        alloySpoke(rim,rr,a,spec.blade,-.09,lip);
        alloySpoke(rim,rr,a+.04,[.05,.045,.032],.23,lip,.43);
      } else {
        alloySpoke(rim,rr,a,spec.blade,id==='ev' ? -.47 : 0,lip);
        if (id==='ev') alloySpoke(rim,rr,a+.50,[.17,.16,.135],-.39,[42,47,49]);
      }
    }
  }
  yield;
  const hub=(spec.steel ? .33 : id==='classic' ? .39 : .27)*rr;
  const hubColor=id==='box'||id==='buggy' ? iron : lip;
  rim.rings([[.79,hub],[1.04,hub],[1.08,hub*.90]],16,hubColor);
  rim.disc(1.08,hub*.90,16,hubColor);
  const boltCount=spec.cast ? (id==='classic'?4:5) : spec.steel ? 6 : 5;
  for (let i=0;i<boltCount;i++) {
    const a=i*tau/boltCount;
    bolt(rim,.545*spec.width,.70*hub*radius*Math.cos(a),.70*hub*radius*Math.sin(a),.028*radius,
         id==='super' ? iron : [75,76,75]);
  }
  if (id==='buggy') {
    for (let i=0;i<14;i++) {
      const a=i*tau/14;
      bolt(rim,.503*spec.width,.96*rr*radius*Math.cos(a),.96*rr*radius*Math.sin(a),.016*radius,bright,5);
    }
  }
  yield;
  const tyreGeometry=tyre.geometry();
  yield;
  const result={tyre:tyreGeometry,rim:rim.geometry()};
  if (cal) result.cal=cal;
  return result;
}
