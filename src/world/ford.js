import * as T from 'three';
import { localFords } from './objects.js';

export function fordUniforms(ground) {
  const u = {
    wakeStrength: { value: 0 },
    fordCenter: { value: new T.Vector2(1e6, 1e6) },
    fordAxis: { value: new T.Vector2() },
    fordWake: { value: new T.Vector4() },
  };
  let gx,
    gy,
    point = null;
  return {
    u,
    update(car, ox, oy) {
      const cx = Math.floor(car.x / 64),
        cy = Math.floor(car.y / 64);
      if (cx !== gx || cy !== gy) {
        gx = cx;
        gy = cy;
        point = null;
        let nearest = 220;
        for (const p of localFords(car.x, car.y, 240)) {
          const d = Math.hypot(car.x - p[0], car.y - p[1]);
          if (d > nearest) continue;
          const q = ground.roads.nearest(...p, 12);
          if (!q || q.s.edge.attr[4]) continue;
          const { s } = q;
          nearest = d;
          point = p;
          u.fordAxis.value.set(s.dy / s.len, s.dx / s.len);
        }
      }
      if (point) u.fordCenter.value.set(point[0] - ox, oy - point[1]);
      else u.fordCenter.value.set(1e6, 1e6);
      u.wakeStrength.value = Math.min(1, car.water * 16) * Math.min(1, Math.abs(car.speed) * 0.25);
      u.fordWake.value.set(car.x - ox, oy - car.y, Math.sin(car.heading), -Math.cos(car.heading));
    },
  };
}
export const fordGLSL = `
uniform highp sampler2DArray photoGround;
uniform float wakeStrength;uniform vec2 fordCenter,fordAxis;uniform vec4 fordWake;
vec3 fordWater(vec3 bed,vec3 pos,vec3 V){
 vec2 rel=pos.xz-fordCenter;
 if(dot(rel,rel)>2704.)return bed;
 float stream=dot(rel,fordAxis),crossing=dot(rel,vec2(-fordAxis.y,fordAxis.x));
 float edge=abs(crossing-1.4*sin(stream*.11))+.63*sin(stream*.58);
 float cover=(1.-smoothstep(2.2,6.2,edge))*(1.-smoothstep(32.,51.,abs(stream)));
 if(cover<=0.)return bed;
 vec2 course=vec2(stream,crossing);
 vec4 noise=texture2D(field,course*vec2(.031,.058));
 vec2 currentUV=course*vec2(.079,.133)+(noise.ar-.5)*.12;
 vec4 wave=texture2D(field,currentUV-vec2(seconds*.067,.008*seconds));
 vec2 slope=(wave.ra-.5)*vec2(.15,.095);
 vec2 sideAxis=vec2(-fordAxis.y,fordAxis.x);
 vec2 tilt=fordAxis*slope.x+sideAxis*slope.y;
 vec3 normal=normalize(vec3(-tilt.x,1.,-tilt.y));
 vec3 reflected=reflect(-V,normal);
 float angle=clamp(.57*max(V.y,0.)+.43*dot(V,normal),0.,1.);
 float fresnel=.034+.64*pow(1.-angle,4.1);
 float depth=(1.-smoothstep(.5,6.2,edge))*(.13+.32*noise.r);
 vec3 stone=texture(photoGround,vec3(rel*.61+tilt*.12,9.)).rgb;
 vec3 gravel=illuminate(stone*vec3(.66,.71,.64),max(0.,sun.y),1.);
 vec3 transmission=exp(-vec3(1.24,.80,.69)*depth/max(.24,angle));
 vec3 water=mix(vec3(.12,.205,.20)*(.16+.84*daylight),gravel,transmission);
 water=mix(water,horizonColor(reflected)*.87,fresnel);

 vec2 cell=floor(course/3.1);
 vec4 seed=texture2D(field,cell*.071+.23);
 vec2 pebble=(fract(course/3.1)-(.23+.54*seed.ra))*3.1;
 float radius=.11+.31*seed.g;
 float shape=length(pebble*vec2(.88,1.28));
 float rock=(1.-smoothstep(radius-.025,radius+.035,shape))*smoothstep(.35,.64,seed.a);
 water=mix(water,gravel*(.81+.31*stone.r),rock);
 // 涌水在砾石迎水面分流，泡沫沿下游散开，车轮的尾流跟随实际涉水方向。
 float split=abs(abs(pebble.y)-radius*.67-max(0.,pebble.x)*.23);
 float eddy=(1.-smoothstep(.025,.11,split))*smoothstep(-radius,0.,pebble.x)
   *(1.-smoothstep(.23,1.3,pebble.x))*smoothstep(.39,.67,seed.a)*smoothstep(.28,.71,wave.a);
 vec2 tail=pos.xz-fordWake.xy;
 float back=-dot(tail,fordWake.zw),side=abs(dot(tail,vec2(-fordWake.w,fordWake.z)));
 float wake=exp(-abs(side-.83-back*.26)*3.)*smoothstep(0.,1.3,back)*(1.-smoothstep(2.,10.,back));
 water+=vec3(.26,.29,.29)*(eddy+.76*wake*wakeStrength)*daylight;
 return mix(bed,water,cover);
}`;
