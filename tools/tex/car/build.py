from pathlib import Path
from math import sin, cos, pi, sqrt, hypot, floor, ceil
import base64
import json
from collections import defaultdict
import bpy
import bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3]
TAU = 2*pi


def surface(group, rings, color=(1,1,1), bevel=0, closed=True, smooth=True):
    n = len(rings[0])
    vertices = [p for row in rings for p in row]
    faces = [(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i)
             for j in range(len(rings)-1) for i in range(n if closed else n-1)]
    if closed:
        faces += [tuple(reversed(range(n))),tuple(range(len(vertices)-n,len(vertices)))]
    mesh(group, vertices, faces, color, bevel, smooth)


def fascia(group, shape, z, sign, color, depth, offset, thickness=.021, contour=None):
    outline=[(x,y,z) for x,y in shape]
    surface(group,[[(x,y,a-sign*thickness) for x,y,a in outline],outline],color,smooth=False)
    # 先切分平面，再让灯带和格栅的每段贴合保险杠，避免长灯面两端可见、中间穿模。
    mesh=parts[group][-1][0]
    bm=bmesh.new()
    bm.from_mesh(mesh)
    xs=[x for x,_ in shape]
    for i in range(floor(min(xs)/.14)+1,ceil(max(xs)/.14)):
        bmesh.ops.bisect_plane(bm,geom=[*bm.verts,*bm.edges,*bm.faces],dist=.000001,
                                 plane_co=(i*.14,0,0),plane_no=(1,0,0))
    if contour:
        for height in contour:
            bmesh.ops.bisect_plane(bm,geom=[*bm.verts,*bm.edges,*bm.faces],dist=.000001,
                                    plane_co=(0,height,0),plane_no=(0,1,0))
    for v in bm.verts:
        face_z=depth(v.co.x,v.co.y) if contour else depth(v.co.x)
        v.co.z+=face_z-z+sign*offset
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    mesh.calc_loop_triangles()


def mesh(group, points, faces, color, bevel=0, smooth=False):
    m = bpy.data.meshes.new(group)
    m.from_pydata(points,[],faces)
    bm = bmesh.new()
    bm.from_mesh(m)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    if bevel:
        bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bevel,segments=3,affect='EDGES',clamp_overlap=True)
    if any(e.is_boundary for e in bm.edges):
        bm.normal_update()
        f=max(bm.faces,key=lambda face:face.calc_area())
        if f.normal.dot(f.calc_center_median()-Vector((0,.78,0)))<0:
            bmesh.ops.reverse_faces(bm,faces=bm.faces[:])
    bm.to_mesh(m)
    bm.free()
    for f in m.polygons:
        f.use_smooth = smooth
    m.update()
    if hasattr(m,'calc_normals_split'):
        m.calc_normals_split()
    m.calc_loop_triangles()
    parts[group].append((m,color))


def box(group, center, dims, color, bevel=.016, tilt=0):
    x,y,z=center
    w,h,d=[k/2 for k in dims]
    def p(a,b,c):
        return (x+a,y+b*cos(tilt)-c*sin(tilt),z+b*sin(tilt)+c*cos(tilt))
    surface(group,[[p(a,b,c) for a,b in [(-w,-h),(w,-h),(w,h),(-w,h)]] for c in [-d,d]],color,bevel,smooth=False)


def pipe(group, line, radius, color, sides=7):
    rings=[]
    for i,p in enumerate(line):
        tangent=(Vector(line[min(i+1,len(line)-1)])-Vector(line[max(0,i-1)])).normalized()
        side=tangent.cross(Vector((0,1,0)) if abs(tangent.y)<.9 else Vector((1,0,0))).normalized()
        up=tangent.cross(side)
        rings.append([tuple(Vector(p)+radius*(side*cos(TAU*k/sides)+up*sin(TAU*k/sides))) for k in range(sides)])
    surface(group,rings,color)


def panel(group, fn, a,b,c,d, color=(1,1,1), rows=4, cols=10):
    points=[fn(a+(b-a)*i/cols,c+(d-c)*j/rows) for j in range(rows+1) for i in range(cols+1)]
    faces=[(j*(cols+1)+i,j*(cols+1)+i+1,(j+1)*(cols+1)+i+1,(j+1)*(cols+1)+i) for j in range(rows) for i in range(cols)]
    mesh(group,points,faces,color,smooth=True)


rubber=(.055,.06,.062)
chrome=(.57,.60,.61)
cloth=(.46,.43,.39)
paint=(1,1,1)


plate_heights = {'D': .865, 'C': .425, 'B': .615}

def original_faces(kind, hw, sill, belt, roof, front, rear, hi_front, hi_rear, stern, nose):
    jeep=kind=='B'
    dark=(.064,.069,.072)
    red=(.83,.17,.12)
    amber=(.95,.57,.16)
    lens=(.96,.95,.84)

    def insert(group, outline, depth, color, projection, thickness=.018):
        sign=1 if projection is nose else -1
        heights=[.31,.48,.62,.76,.89,1.05,1.22]
        fascia(group,outline,front if sign==1 else rear,sign,color,projection,
               abs(depth)+thickness/2,thickness,heights)

    def back(x,y):
        return stern(x/(hw*.94),(y-sill-.028)/(belt-sill+.024))[2]

    def circle(group,x,y,r,z,color,segments=16):
        angles=[i*TAU/segments for i in range(segments)]
        surface(group,[[(x+r*k*cos(a),y+r*k*sin(a),z+dz) for a in angles]
                       for k,dz in [(.91,-.025),(1,0),(.89,.008)]],color)

    if kind=='D':
        insert('trim',[(-.48,.79),(.48,.79),(.402,.688),(-.402,.688)],.008,dark,nose)
        insert('trim',[(-.50,.337),(.50,.337),(.41,.498),(-.41,.498)],.012,dark,nose)
        for y,width in [(.719,.83),(.758,.88),(.375,.86),(.419,.82),(.461,.78)]:
            insert('metal',[(-width/2,y),(width/2,y),(width/2,y+.009),(-width/2,y+.009)],.025,(.24,.26,.26),nose)
        for side in [-1,1]:
            def outer(shape): return [(side*x,y) for x,y in shape]
            housing=outer([(.45,.693),(.81,.718),(.787,.902),(.690,.885),(.532,.824)])
            insert('trim',housing,.015,dark,nose)
            insert('head',outer([(.47,.704),(.787,.732),(.767,.881),(.688,.865),(.546,.811)]),.028,lens,nose)
            insert('metal',outer([(.48,.707),(.70,.725),(.686,.744),(.493,.735)]),.044,(1,.82,.46),nose)
            for group,radius,depth,color in [('trim',.067,.051,dark),('head',.046,.058,lens)]:
                fog=[(side*(.657+radius*cos(a)),.390+radius*sin(a)) for a in np.arange(20)*TAU/20]
                insert(group,fog,depth,color,nose,.008)
            lamp=outer([(.664,.710),(.810,.745),(.816,.922),(.766,1.149),(.713,1.182),(.676,1.034)])
            surface('paint',[[(x,y,back(x,y)+dz) for x,y in lamp] for dz in [0,.21]],paint,smooth=False)
            insert('trim',lamp,-.012,dark,back)
            insert('tail',outer([(.681,.728),(.792,.756),(.801,.929),(.758,1.136),(.725,1.151),(.692,1.026)]),-.024,red,back)
            insert('metal',outer([(.694,.918),(.797,.909),(.786,.976),(.698,.983)]),-.040,(.82,.85,.82),back)
            insert('tail',outer([(.56,.333),(.73,.337),(.71,.359),(.57,.36)]),-.021,red,back)
        insert('paint',[(-.35,.944),(.35,.944),(.30,.975),(-.30,.975)],-.022,paint,back)
        surface('paint',[[(x,roof-.097+.070*(1-(x/(hw*.76))**2)+dy,hi_rear+dz)
                           for x in np.linspace(-hw*.76,hw*.76,11)] for dy,dz in [(0,.012),(.010,-.108),(-.019,-.124)]],paint,closed=False)
        pipe('trim',[(0,roof+.053,hi_rear+.29),(0,roof+.233,hi_rear+.09)],.011,dark,5)
        box('tail',(0,roof-.032,hi_rear-.123),(.32,.021,.016),red,0)

    elif kind=='C':
        insert('trim',[(-.77,.661),(.77,.661),(.77,.858),(-.77,.858)],.012,dark,nose)
        insert('trim',[(-.451,.306),(.451,.306),(.391,.542),(-.391,.542)],.014,dark,nose)
        for side in [-1,1]:
            def outer(shape): return [(side*x,y) for x,y in shape]
            insert('head',outer([(.474,.683),(.711,.686),(.713,.838),(.476,.839)]),.040,lens,nose)
            insert('metal',outer([(.732,.683),(.774,.683),(.774,.843),(.735,.843)]),.039,amber,nose)
            insert('trim',outer([(.52,.319),(.745,.324),(.752,.457),(.528,.469)]),.022,dark,nose)
            circle('trim',side*.278,.734,.112,front+.067,dark,18)
            circle('head',side*.278,.734,.087,front+.093,lens,18)
            for z in [1.01,1.06,1.11]:
                box('trim',(side*.46,belt+.025,z),(.165,.016,.018),dark,0)
            insert('trim',outer([(.49,.62),(.813,.63),(.805,.859),(.50,.876)]),-.011,dark,back)
            insert('tail',outer([(.508,.637),(.793,.645),(.788,.763),(.51,.77)]),-.026,red,back)
            insert('metal',outer([(.509,.781),(.786,.776),(.785,.845),(.51,.858)]),-.026,amber,back)
            surface('trim',[[(side*.58+dx,y,z) for y,z in [(roof-.04,hi_rear+.108),(roof-.017,hi_rear-.034),
                            (roof+.123,hi_rear-.145),(roof+.122,hi_rear-.036)]] for dx in [-.024,.024]],dark,smooth=False)
        surface('trim',[[(x,roof+.103,hi_rear+.014),(x,roof+.154,hi_rear-.230),
                          (x,roof+.100,hi_rear-.253),(x,roof+.069,hi_rear-.003)] for x in [-hw*.86,0,hw*.86]],dark,smooth=False)
        insert('trim',[(-.60,.23),(.60,.23),(.52,.335),(-.52,.335)],-.020,dark,back)

    else:
        insert('trim',[(-.438,.867),(.438,.867),(.460,1.184),(-.460,1.184)],.024,dark,nose)
        for i in range(-4,5):
            box('metal',(i*.088,1.027,nose(0,1.027)+.042),(.032,.269,.026),(.27,.29,.30),0)
        for side in [-1,1]:
            def outer(shape): return [(side*x,y) for x,y in shape]
            insert('trim',outer([(.488,.904),(.876,.906),(.883,1.174),(.484,1.172)]),.025,dark,nose)
            for x,r in [(.604,.093),(.785,.073)]:
                center_z=nose(x,1.044)+.047
                circle('metal',side*x,1.044,r,center_z,chrome,16)
                circle('head',side*x,1.044,r*.75,center_z+.019,lens,16)
            insert('metal',outer([(.846,.925),(.873,.926),(.871,.969),(.844,.968)]),.046,amber,nose)
            insert('trim',outer([(.77,.813),(.932,.817),(.932,1.237),(.764,1.234)]),-.023,dark,back)
            insert('tail',outer([(.791,.83),(.908,.83),(.911,1.205),(.790,1.205)]),-.040,red,back)
            for y in [.925,1.050]:
                insert('metal',outer([(.796,y),(.908,y),(.911,y+.025),(.794,y+.025)]),-.055,(.73,.73,.69),back)
        for z in [front+.038,rear-.115]:
            box('trim',(0,.644,z),(hw*1.88,.228,.146),dark,.023)
            box('metal',(0,.496,z),(.83,.125,.13),(.46,.49,.49),.013)
        box('trim',(0,1.18,rear-.127),(.30,.32,.24),dark,.026)
        spare=[[(.448*r*cos(a),1.192+.448*r*sin(a),rear+dz) for a in np.arange(32)*TAU/32]
               for r,dz in [(.84,-.035),(1,-.083),(1,-.278),(.94,-.324),(.79,-.331)]]
        surface('trim',spare,(.14,.15,.155))
        for side in [-1,1]:
            for z in [hi_rear+.16,(hi_rear+hi_front)*.5,hi_front-.10]:
                box('trim',(side*.71,roof+.075,z),(.062,.135,.083),dark,.005)
            for height in [.125,.247]:
                pipe('trim',[(side*.72,roof+height,hi_rear+.02),(side*.74,roof+height,hi_front-.04)],.024,dark,6)
        for z in [hi_rear+.02,hi_rear+.56,hi_front-.58,hi_front-.04]:
            pipe('trim',[(-.74,roof+.122,z),(.74,roof+.122,z)],.023,dark,6)
        for z in [hi_rear+.02,hi_front-.04]:
            pipe('trim',[(-.74,roof+.122,z),(-.69,roof+.245,z),(.69,roof+.245,z),(.74,roof+.122,z)],.025,dark,6)

    # 向两侧回包的保险杠和横向台阶，构成格栅前后的实际落差。
    for side in [-1,1]:
        for end,project in [(1,nose),(-1,back)]:
            if jeep:
                levels=[(.543,-.017),(.602,.049),(.710,.078),(.765,.039)]
                begin=.39
            elif kind=='C':
                levels=[(.231,.012),(.279,.052),(.528,.036),(.579,.082),(.612,.014)]
                begin=.46
            else:
                levels=[(.315,-.018),(.353,.013),(.478,.037),(.576,.024),(.615,-.005)]
                begin=.52
            rings=[]
            for lateral,retreat in [(begin,0),(.70,0),(.82,0),(.915,.035),(.968,.12),(.983,.235)]:
                x=side*hw*lateral
                loops=[(x,y,project(x,y)+end*(delta-retreat)) for y,delta in levels]
                rings.append(loops+[(x,yy,zz-end*.071) for x,yy,zz in reversed(loops)])
            surface('trim' if jeep else 'paint',rings,dark if jeep else paint,smooth=True)
    plate_y=.647 if jeep else .436 if kind=='C' else .576
    mount_z=front+.129 if jeep else nose(0,plate_y)+.044
    box('trim',(0,plate_y,mount_z),(.536,.150,.032),dark,.008)
    box('metal',(0,plate_y,mount_z+.019),(.505,.126,.009),(.90,.89,.81),.004)
    if kind=='C':
        x=.44;y=.262
        for rad,col,z in [(.075,(.39,.40,.39),rear-.029),(.054,dark,rear-.056)]:
            circle('metal',x,y,rad,z,col)
    height=plate_heights[kind]
    z=rear-.208 if kind=='B' else back(0,height)-.038
    box('trim',(0,height,z),(.505,.165,.056),dark,.009)


def door_mirror(group, side, center, size, square, color):
    x,y,z=center;w,h,d=size
    def ring(scale,zoff):
        row=[]
        for i in range(16):
            a=TAU*i/16
            xx=np.sign(cos(a))*abs(cos(a))**square
            yy=np.sign(sin(a))*abs(sin(a))**square
            row.append((side*(x+w*xx*scale/2),y+h*(yy+.14*xx)*scale/2,z+zoff))
        return row
    surface(group,[ring(.80,-d*.48),ring(1.,-d*.30),ring(.94,d*.18),ring(.59,d*.48),ring(.12,d*.55)],color)
    surface('metal',[ring(.69,-d*.496),ring(.70,-d*.51)],(.56,.61,.62),smooth=False)


def original_wheel(kind, radius, width):
    steel=(.62,.64,.64) if kind!='C' else (.27,.29,.30)
    rubber=(.09,.094,.096)
    segments = 32
    def ring(group,profile,color,caps=False):
        angles=[i*TAU/segments for i in range(segments)]
        metal_scale=.80 if kind=='B' and group=='rim' else 1
        rings=[[(x*width,r*radius*metal_scale*cos(a),r*radius*metal_scale*sin(a)) for a in angles] for x,r in profile]
        faces=[(j*segments+i,j*segments+(i+1)%segments,(j+1)*segments+(i+1)%segments,(j+1)*segments+i)
               for j in range(len(rings)-1) for i in range(segments)]
        if caps:
            faces += [tuple(reversed(range(segments))),tuple(range((len(rings)-1)*segments,len(rings)*segments))]
        else:
            last=(len(rings)-1)*segments
            faces += [(last+i,last+(i+1)%segments,(i+1)%segments,i) for i in range(segments)]
        mesh(group,[v for row in rings for v in row],faces,color,smooth=True)

    bead=.535 if kind=='B' else .67
    ring('tyre',[(-.48,bead),(-.52,.84),(-.46,.965),(-.28,1),(.28,1),(.46,.965),(.52,.84),(.48,bead)],rubber)
    ring('rim',[(.46,.70),(.52,.70),(.54,.65),(.49,.60)],steel)
    ring('rim',[(.23,.62),(.34,.63),(.42,.595)],(.09,.10,.11),True)
    cap=.270 if kind=='D' else .18
    ring('rim',[(.49,cap),(.57,cap),(.59,cap*.76)],steel,True)
    count=10
    for i in range(count):
        a=TAU*i/count
        span=pi/count
        if kind=='B':
            # 冲压钢圈的每个扇区围住一个通孔，孔后是深色的轮辋内筒。
            outline=[(.17,-span),(.40,-span),(.665,-span),(.665,0),(.665,span),(.40,span),(.17,span),(.17,0)]
            boundary=[(r*cos(t),r*sin(t)) for r,t in outline]
            hole=[]
            for r,t in boundary:
                length=hypot(r-.47,t)
                hole.append((.47+.063*(r-.47)/length,.060*t/length))
            circles=[(.47,boundary),(.55,boundary),(.55,hole),(.47,hole)]
            pts=[(x*width,.80*radius*(r*cos(a)-t*sin(a)),.80*radius*(r*sin(a)+t*cos(a)))
                 for x,loop in circles for r,t in loop]
            mesh('rim',pts,[(row*8+k,row*8+(k+1)%8,((row+1)%4)*8+(k+1)%8,((row+1)%4)*8+k)
                            for row in range(4) for k in range(8)],steel)
            continue
        r0,r1,spread0,spread1=(.16,.675,.99,.67) if kind=='D' else (.16,.665,.21,.16)
        outline=[(r0,a-span*spread0),(r1,a-span*spread1),(r1,a+span*spread1),(r0,a+span*spread0)]
        surface('rim',[[(x*width,r*radius*cos(t),r*radius*sin(t)) for r,t in outline] for x in [.477,.541]],steel,smooth=False)
    if kind=='B':
        for i in range(24):
            a=TAU*i/24
            for side in [-1,1]:
                outline=[(side*.47,a-.065),(side*.47,a+.026),(side*.26,a+.084),(side*.24,a+.002)]
                surface('tyre',[[(x*width,r*radius*cos(t),r*radius*sin(t)) for x,t in outline] for r in [.973,1.013]],(.14,.146,.143),smooth=False)


def car(kind):
    jeep = kind=='B'
    rally = kind=='C'
    hw = 1.00 if jeep else .88 if rally else .858
    front, rear = (2.35,-2.32) if jeep else (1.98,-1.91)
    ax = 1.56 if jeep else 1.33 if rally else 1.32
    radius = .588 if jeep else .37 if rally else .352
    width = .34 if jeep else .24 if rally else .215
    track = 1.005 if jeep else .844 if rally else .802
    sill = .42 if jeep else .205
    belt = 1.30 if jeep else .995
    roof = 2.08 if jeep else 1.43 if rally else 1.628
    def half(z):
        lead=min(1,max(0,(front-z)/(.52 if jeep else .63)))
        tail=min(1,max(0,(z-rear)/.47))
        tip=.965 if jeep else .965 if rally else .943
        corner=min(lead,tail)
        return hw*(tip+(1-tip)*sin(pi/2*corner))
    def shoulder(z):
        lead=max(0,(z-.89)/(front-.89))
        trail=max(0,(-1.39-z)/(-rear-1.39))
        drop=.076 if jeep else .094 if rally else .190
        return belt-drop*lead**1.7-(.075 if not jeep else .04)*trail**1.5
    def bottom(z):
        q=min(abs(z-ax),abs(z+ax))
        rad=radius+(.092 if jeep else .052)
        over=max(0,(abs(z)-1.56)/(.81 if jeep else .44))
        low=sill+(.105 if jeep else .082 if rally else .125)*min(1,over)**1.7
        return max(low,radius+sqrt(max(0,rad*rad-q*q))) if q<rad else low
    def nose(x,y):
        profile=([(.35,-.19),(.61,.032),(.74,.044),(.86,-.01),(1.16,-.038),(1.35,-.135)]
                 if jeep else [(.20,-.12),(.315,.01),(.51,.042),(.62,.022),(.72,-.011),(.88,-.045),(.98,-.13)]
                 if rally else [(.20,-.185),(.32,-.036),(.45,.049),(.58,.066),(.68,.036),(.77,-.036),(.95,-.218)])
        return front+np.interp(y,*zip(*profile))-(.105 if jeep else .119 if rally else .263)*(abs(x)/hw)**3
    def back_depth(x,y):
        a=abs(x)/hw
        lip=np.interp(y,[sill,sill+.12,sill+.24,belt-.25,belt-.15,belt-.04,belt+.25],
                          [.085,-.067,-.040,-.012,-.050,-.058,.038])
        return rear+lip+(.115 if jeep else .146 if rally else .235)*a**3
    def panel_width(z,y):
        sh=shoulder(z)
        t=max(0,min(1,(y-sill)/(sh-sill)))
        hub_dist=min(abs(z-ax),abs(z+ax))
        flare=max(0,1-(hub_dist/(radius+.34))**2)**2
        width=np.interp(t,[0,.09,.24,.43,.60,.72,.84,.935,1],
                          [.889,.945,.970,.976,.964,.974,1.006,1.002,.945])
        return half(z)*(width+(.052 if jeep else .037 if rally else .043)*flare*sin(pi*t)**.68)
    rings=[]
    rad=radius+(.092 if jeep else .052)
    stations=set(np.linspace(rear,front,37))
    for hub in (-ax,ax):
        stations.update(hub+rad*cos(k*pi/15) for k in range(16))
        stations.update([hub-rad-.014,hub+rad+.014])
    for z in sorted(stations):
        w=half(z); bot=bottom(z); sh=max(shoulder(z),bot+.058)
        profile=[(panel_width(z,y),y) for y in [bot+(sh-bot)*t for t in (0,.09,.24,.43,.60,.72,.84,.935,1)]]
        center=sh+(.084 if jeep else .058 if rally else .065)
        if z>.82: center+=(.055 if jeep else .028)*max(0,1-((z-1.45)/.67)**2)
        wall=[(.68*w,bot+.008)]+profile+[(.83*w,sh+.022),(.65*w,center-.013),(.45*w,center-.010)]
        cross=wall+[(0,center)]+[(-x,y) for x,y in reversed(wall)]
        lead=max(0,1-(front-z)/.65)**2
        trail=max(0,1-(z-rear)/.52)**2
        rings.append([(x,y,z+lead*(nose(x,y)-front)+trail*(back_depth(x,y)-rear+.038)) for x,y in cross])
    # 钣金端面也按保险杠曲面取样，上下收口的弧度延续到车灯和格栅。
    rs=len(rings[0]); verts=[v for row in rings for v in row]
    faces=[(j*rs+i,j*rs+(i+1)%rs,(j+1)*rs+(i+1)%rs,(j+1)*rs+i)
           for j in range(len(rings)-1) for i in range(rs)]
    for j,front_end in ((0,False),(len(rings)-1,True)):
        ring=rings[j]; previous=list(range(j*rs,(j+1)*rs))
        cy=(max(y for x,y,z in ring)+min(y for x,y,z in ring))/2
        for scale in (.78,.55,.31,.11):
            inner=[]
            for x,y,z in ring:
                xx=x*scale; yy=cy+(y-cy)*scale
                inner.append(len(verts));verts.append((xx,yy,nose(xx,yy) if front_end else back_depth(xx,yy)+.038))
            faces.extend((previous[i],previous[(i+1)%rs],inner[(i+1)%rs],inner[i]) for i in range(rs))
            previous=inner
        faces.append(tuple(previous))
    mesh('paint',verts,faces,paint,smooth=True)
    loRear=rear+(.075 if jeep else .137);loFront=1.11 if jeep else .96 if rally else 1.115
    hiRear=rear+(.17 if jeep else .50 if rally else .45);hiFront=.72 if jeep else .30 if rally else .295
    def glassSide(side,u,v):
        curve=sin(pi*v)
        back=loRear+(hiRear-loRear)*v-(.018 if jeep else .055 if rally else .118)*curve
        nose_z=loFront+(hiFront-loFront)*v+(.018 if jeep else .038 if rally else .09)*curve
        z=back+(nose_z-back)*u
        arch=1-(2*u-1)**4
        w=hw*(.951-(.065 if jeep else .125 if rally else .19)*v+.022*curve)
        w*=1-(.018 if jeep else .038 if rally else .067)*(2*u-1)**4
        waist=belt+.03+(.018 if jeep else .019 if rally else .102)*(1-u)**2
        top=roof-(.025 if jeep else .040 if rally else .104)*(1-arch)
        return (side*w,waist*(1-v)+(top-.020)*v,z)
    for side in [-1,1]:
        fun=lambda u,v:glassSide(side,u,v)
        def waist_panel(u,v):
            x,y,z=glassSide(side,u,0)
            return (x*v+side*panel_width(z,shoulder(z))*(1-v),
                    y*v+(shoulder(z)-.026)*(1-v),z)
        panel('paint',waist_panel,0,1,0,1,rows=2,cols=15)
        if jeep:
            panes = [(0,.064,'paint'),(.064,.348,'glass'),(.348,.387,'paint'),(.387,.649,'glass'),(.649,.681,'paint'),(.681,.956,'glass'),(.956,1,'paint')]
        elif rally:
            panes = [(0,.099,'paint'),(.099,.405,'glass'),(.405,.458,'trim'),(.458,.951,'glass'),(.951,1,'paint')]
        else:
            panes = [(0,.142,'paint'),(.142,.252,'glass'),(.252,.272,'trim'),(.272,.480,'glass'),(.480,.520,'trim'),(.520,.938,'glass'),(.938,1,'paint')]
        for a,b,group in panes:
            panel(group,fun,a,b,.073,.920,rubber if group=='trim' else paint,rows=2,cols=4)
        panel('paint',fun,0,1,0,.074,rows=1,cols=8)
        panel('paint',fun,0,1,.918,1,rows=1,cols=8)
        for v in [.073,.919]:
            pipe('trim',[fun(u,v) for u in np.linspace(.07,.966,11)],.011 if jeep else .007,rubber,5)
    def endglass(end,u,v):
        x,y,z=glassSide(1,end,v)
        k=1-u*u
        crown=.060 if jeep else .050 if rally else .076
        return (x*u,y+(.041+(crown-.041)*v)*k,z+(-1 if end==0 else 1)*(.055+.035*(1-v))*k)
    for end in [0,1]:
        fun=lambda u,v:endglass(end,u,v)
        panel('glass',fun,-.86,.86,.085,.88,rows=5,cols=12)
        for a,b,c,d in [(-1,-.86,0,1),(.86,1,0,1),(-.86,.86,0,.085),(-.86,.86,.88,1)]:
            panel('paint',fun,a,b,c,d,rows=2,cols=6)
        for v in [.085,.88]:
            pipe('trim',[fun(u,v) for u in np.linspace(-.86,.86,13)],.011,rubber)
    def roofline(u,v):
        x,y,z=glassSide(1,v,1)
        return (x*u,y+(.060 if jeep else .050 if rally else .076)*(1-u*u),z+(.055*(-1+2*v))*(1-u*u))
    panel('paint',roofline,-1,1,0,1,rows=6,cols=10)
    for side in [-1,1]:
        for za in [-ax,ax]:
            well_r=radius+(.13 if jeep else .065)
            arch=[(radius+well_r*sin(t),za+well_r*cos(t)) for t in np.linspace(0,pi,16)]
            # 轮罩内壁挡住远侧路面，但为悬挂行程保留空间。
            liner=[(side*(track-.135),y,z) for y,z in arch]+[(side*(track-.135),sill,za-well_r),(side*(track-.135),sill,za+well_r)]
            mesh('trim',liner,[tuple(range(len(liner)))],rubber)
            if jeep or rally:
                inner=radius+(.101 if jeep else .042)
                corners=[(1.10,-.48),(1.07,.35),(.78,.89),(.45,1.05),(-.46,1.05),(-.81,.88),(-1.07,.36),(-1.11,-.48)]
                sections=[]
                for zoff,h in corners:
                    z=za+inner*zoff
                    y=radius+inner*h
                    out=half(z)+(.145 if jeep else .093)
                    y=max(y,sill+.035)
                    sections.append([(side*(out-.16),y+.034,z),(side*(out-.091),y+.079,z),
                                     (side*(out-.026),y+.054,z),(side*out,y+.022,z),
                                     (side*(out-.008),y-.035,z),(side*(out-.070),y-.050,z)])
                surface('trim' if jeep else 'paint',sections,rubber if jeep else paint,smooth=False)
            else:
                arch=[]
                for t,leg in [(0.,sill+.040-radius),(0.,-.052)]+[(t,0.) for t in np.linspace(0,pi,21)]+[(pi,-.052),(pi,sill+.04-radius)]:
                    rings=[]
                    for dr,dx in [(0,-.020),(.006,.004),(.023,.012),(.044,.003),(.060,-.012)]:
                        r=radius+.052+dr;y=radius+r*sin(t)+leg;z=za+r*cos(t)
                        rings.append((side*(panel_width(z,y)+dx),y,z))
                    arch.append(rings)
                surface('paint',arch,paint,closed=False)
        seams = [(.77,.65),(-.51,-.64)] if rally else [(.79,.64),(-.24,-.39),(-1.27,-.85)]
        for ztop,zfoot in seams:
            path=[(sill+.09,zfoot),(.58*belt,zfoot+.018),(.81*belt,ztop-.024),(belt-.021,ztop)]
            if ztop<-1:
                path=[(sill+.095,-.78),(.52*belt,-.80),(.69*belt,-.907),(.78*belt,-1.13),(belt-.023,ztop)]
            line=[]
            for y in np.linspace(path[0][0],path[-1][0],18):
                z=np.interp(y,*zip(*path))
                line.append((side*(panel_width(z,y)+.012),y,z))
            pipe('trim',line,.0055,rubber,4)
        for z in ([-.43] if rally else [-.82,.24]):
            box('trim' if jeep or rally else 'paint',(side*(panel_width(z,belt-.087)+.013),belt-.087,z),(.051,.043,.176),rubber if jeep or rally else paint,.010)
        if jeep:
            pipe('metal',[(side*hw,.44,-.92),(side*(hw+.12),.43,-.77),(side*(hw+.12),.43,.74),(side*hw,.44,.91)],.044,chrome,8)
        elif rally:
            box('trim',(side*(hw+.021),.253,-.02),(.135,.107,1.52),rubber,.012)
            pipe('trim',[(side*.62,belt+.016,-1.13),(side*.60,roof-.063,-.34)],.025,rubber,6)
        else:
            pipe('trim',[(side*(panel_width(z,y)+.012),y,z) for z,y in [(-.85,.49),(-.65,.484),(.59,.48),(.86,.484)]],.019,rubber,5)
        zm=.735 if jeep else .71 if rally else .81
        reach=.134 if jeep or rally else .055
        pipe('trim',[(side*(hw*.905),belt+.044,zm+.03),(side*(hw+.34*reach),belt+.095,zm),
                     (side*(hw+reach-.016),belt+.14,zm-.015)],.029,rubber)
        door_mirror('trim' if jeep or rally else 'paint',side,(hw+reach,belt+.155,zm-.026),
                    (.203,.225 if jeep else .121,.153 if jeep else .196),.35 if jeep else .72,
                    rubber if jeep or rally else paint)
    if jeep:
        for z in [-ax,ax]:
            pipe('trim',[(-track+.09,radius,z),(-.23,radius,z),(.23,radius,z),(track-.09,radius,z)],.061,rubber,10)
            surface('trim',[[(x,.52+y,z+dz) for x,y in [(-.18,-.045),(-.104,-.105),(.12,-.129),(.20,-.014),(.12,.076),(-.10,.084)]]
                            for dz in [-.105,.105]],(.18,.19,.19),smooth=True)
            for side in [-1,1]:
                pipe('metal',[(side*.59,radius+.032,z),(side*.58,.75,z*.65)],.028,chrome,7)
                pipe('metal',[(side*.76,radius+.01,z),(side*.76,.83,z+.073)],.034,(.44,.41,.27),7)
        for side in [-1,1]:
            box('trim',(side*.48,.69,0),(.12,.15,3.27),rubber,.010)
        for x in [-.29,-.145,0,.145,.29]:
            box('trim',(x,.496,front+.111),(.043,.075,.007),rubber,.006)
    # 尾门、灯罩和后围在纵向错开，近看有钣金折边和灯腔深度。
    def stern(u,v):
        w=hw*(.914+.071*sin(pi*v)-.034*(1-v)**5)
        yy=sill+.028+(belt-sill+.024)*v-.016*abs(u)**4
        return (u*w,yy,back_depth(u*w,yy))
    panel('rear',stern,-1,1,0,1,rows=6,cols=16)
    # 后窗下沿比尾门肩线高，两者之间的钣金沿玻璃底边连续收口。
    def hatch_belt(u,v):
        lower=np.array(stern(u,.98))
        upper=np.array(endglass(0,u,.005))
        return tuple(lower+(upper-lower)*v)
    panel('rear',hatch_belt,-1,1,0,1,rows=3,cols=16)
    for side in [-1,1]:
        pipe('trim',[stern(side*.94,v) for v in np.linspace(.14,.87,7)],.006,rubber,4)
    box('cabin',(0,belt+.054,loRear+.36),(hw*1.55,.064,.63),(.15,.16,.155),.012)
    pipe('trim',[endglass(0,.34,.127),endglass(0,-.32,.19)],.011,rubber,5)
    original_faces(kind,hw,sill,belt,roof,front,rear,hiFront,hiRear,stern,nose)
    for row in [hiRear+.35,.26]:
        for x in [-hw*.48,hw*.48]:
            chair=[]
            for dy,w,d in [(-.21,.182,.098),(-.04,.210,.094),(.091,.204,.082),(.175,.185,.071),
                           (.213,.116,.057),(.222,.096,.054),(.293,.097,.053),(.351,.081,.047),(.369,.052,.038)]:
                ring=[]
                for i in range(12):
                    a=TAU*i/12
                    xx=np.sign(cos(a))*abs(cos(a))**.55
                    zz=np.sign(sin(a))*abs(sin(a))**.57
                    ring.append((x+w*xx,belt+dy,row-.17*dy+d*zz))
                chair.append(ring)
            surface('cabin',chair,cloth)
    box('cabin',(0,belt+.021,loFront-.17),(hw*1.68,.13,.31),(.21,.22,.23),.046)
    pipe('trim',[(.37+.15*cos(t),belt+.12+.14*sin(t),.52+.045*sin(t)) for t in np.linspace(0,TAU,29)],.016,rubber)
    original_wheel(kind,radius,width)
    return [[s*track,radius,z] for z in [ax,-ax] for s in [1,-1]]


def encode(kind, hubs):
    # 对整车不透明网格投射余弦半球射线，把遮蔽随顶点颜色一起量化。
    verts=[];tri=[]
    for group,batch in parts.items():
        if group in ('glass','tyre','rim'):
            continue
        for m,_ in batch:
            start=len(verts);verts.extend(v.co.copy() for v in m.vertices)
            tri.extend(tuple(start+k for k in t.vertices) for t in m.loop_triangles)
    tree=BVHTree.FromPolygons(verts,tri,all_triangles=True)
    out={}
    for group,batch in parts.items():
        records=[];indices=[];seen={}
        for m,col in batch:
            for t in m.loop_triangles:
                for loop in t.loops:
                    p=m.vertices[m.loops[loop].vertex_index].co
                    n=(m.corner_normals[loop].vector if hasattr(m,'corner_normals') else m.loops[loop].normal).normalized()
                    key=tuple(round(f*1800) for f in p)+tuple(round(f*127) for f in n)+col
                    if key not in seen:
                        seen[key]=len(records)
                        axis=n.cross(Vector((0,1,0)) if abs(n.y)<.9 else Vector((1,0,0))).normalized()
                        side=n.cross(axis);hit=0
                        if group not in ('rim','tyre','glass'):
                            for i in range(16):
                                r=sqrt((i+.5)/16);a=i*2.39996
                                ray=n*sqrt(1-r*r)+r*(cos(a)*axis+sin(a)*side)
                                dist=tree.ray_cast(p+.004*n,ray,1.3)[3]
                                if dist is not None: hit+=1-dist/1.3
                        shade=1-.69*hit/16
                        records.append((*key[:6],*(round(255*v*shade) for v in col)))
                    indices.append(seen[key])
        arr=np.array(records)
        def stream(values,dtype):
            rows=np.asarray(values,dtype=dtype).reshape(len(values),-1)
            delta=rows.copy()
            delta[1:]-=rows[:-1]
            return base64.b64encode(delta.T.copy().tobytes()).decode()
        out[group]=[stream(arr[:,:3],'<i2'),stream(arr[:,3:6],'i1'),stream(arr[:,6:],'u1'),stream(indices,'<u2')]
        assert len(records)<65536
    return {'parts':out,'hubs':hubs}


def original_models():
    global parts
    models={}
    for kind in ['D','C','B']:
        parts=defaultdict(list)
        models[kind]=encode(kind,car(kind))
        models[kind]['plateHeight']=plate_heights[kind]
        for batch in parts.values():
            for m,_ in batch:
                bpy.data.meshes.remove(m)
    (ROOT/'src/generated/fleet.js').write_text('export default '+json.dumps(models,separators=(',',':'))+';\n')

if __name__ == '__main__':
    original_models()
