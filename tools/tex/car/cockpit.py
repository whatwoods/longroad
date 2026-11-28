from math import cos, pi, sin

import build as b


def cut_panel(outline, openings, samples=()):
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt
    paths=[outline,*openings];coords=[];loops=[]
    for path in paths:
        loops.append(list(range(len(coords),len(coords)+len(path))))
        coords.extend(path)
    edges=[(j,loop[(i+1)%len(loop)]) for loop in loops for i,j in enumerate(loop)]
    coords.extend(samples)
    verts,_,triangles,_,_,_=delaunay_2d_cdt([Vector(p) for p in coords],edges,[],0,.000001)
    def inside(x,y,path):
        hit=False
        for i,(px,py) in enumerate(path):
            qx,qy=path[i-1]
            if (py>y)!=(qy>y) and x<(qx-px)*(y-py)/(qy-py)+px:
                hit=not hit
        return hit
    faces=[]
    for face in triangles:
        x=sum(verts[i].x for i in face)/len(face)
        y=sum(verts[i].y for i in face)/len(face)
        if inside(x,y,outline) and not any(inside(x,y,hole) for hole in openings):
            faces.append(tuple(face))
    return verts,faces


def shape_overhangs(dims, front_shift, rear_shift):
    # 压缩轴外钣金，轮拱与轴位不动；同一截面上的灯具、饰条和安装面随外壳同步。
    length,_,axle,radius=dims[:4]
    tangent=axle/2+radius+.04
    end=length/2-.045
    for batch in b.parts.values():
        for mesh,_ in batch:
            for vertex in mesh.vertices:
                z=vertex.co.z
                t=max(0,min(1,(abs(z)-tangent)/(end-tangent)))
                vertex.co.z+=t*(front_shift if z>0 else rear_shift)
            mesh.update()
            mesh.calc_loop_triangles()


def cockpit_outline(width, rear, front, y):
    corner = .09
    return [
        (width, y, rear + corner), (width - corner, y, rear),
        (-width + corner, y, rear), (-width, y, rear + corner),
        (-width, y, front - corner), (-width + corner, y, front),
        (width - corner, y, front), (width, y, front - corner),
    ]


def open_shell(stations, opening, floor, bevel):
    # 开口贯穿多个纵向截面，侧门槛可以在座舱中段保持平直，再向后桥上扬。
    from bisect import bisect_right
    keys=[s[0] for s in stations]
    rear,front=opening[1][2],opening[5][2]
    corner=opening[0][2]-rear
    width=max(p[0] for p in opening)
    rows=sorted(set(keys+[p[2] for p in opening]))
    vertices=[];faces=[];lips={}
    for row,z in enumerate(rows):
        i=min(len(keys)-2,max(0,bisect_right(keys,z)-1))
        t=(z-keys[i])/(keys[i+1]-keys[i])
        w,low,high=[stations[i][j]*(1-t)+stations[i+1][j]*t for j in (1,2,3)]
        mid=(high-low)*.17
        center_low=min(low,floor-.055) if rear-.12<=z<=front+.16 else low
        for x,y in [(-.865,center_low),(.865,center_low),(1,low+mid),(1,high-mid),(.87,high),
                    (-.87,high),(-1,high-mid),(-1,low+mid)]:
            vertices.append((x*w,y,z))
    for row,(z,zz) in enumerate(zip(rows,rows[1:])):
        for side in range(8):
            if side==4 and rear<=z and zz<=front:continue
            a=row*8+side;c=row*8+(side+1)%8
            faces.append((a,c,c+8,a+8))
    faces.extend([tuple(range(7,-1,-1)),tuple(range(8*len(rows)-8,8*len(rows)))])
    active=[i for i,z in enumerate(rows) if rear<=z<=front]
    for i in active:
        z=rows[i]; w=width-max(0,corner-min(z-rear,front-z))
        lips[i]=len(vertices)
        vertices.extend([(w,opening[0][1],z),(-w,opening[0][1],z),
                         (w*.92,floor-.012,z*.93),(-w*.92,floor-.012,z*.93)])
    for i,j in zip(active,active[1:]):
        a,c=lips[i],lips[j]
        faces.extend([(i*8+4,j*8+4,c,a),(a,c,c+2,a+2),
                      (i*8+5,a+1,c+1,j*8+5),(a+1,a+3,c+3,c+1),(a+2,c+2,c+3,a+3)])
    for i in (active[0],active[-1]):
        a=lips[i]
        faces.extend([(a,a+2,a+3,a+1),(i*8+4,i*8+5,a+1,a)])
    b.mesh('paint',vertices,faces,b.paint,bevel=bevel,smooth=bool(bevel))


def seat(x, floor, back, buggy):
    # 靠背横截面先在肩部加宽，再收进头枕。
    leather = (.073, .078, .085) if buggy else (.43, .24, .14)
    def rings(profile):
        return [[(x + w*cos(t*pi/4), floor+y*(1.36 if buggy else 1), back+z + d*sin(t*pi/4)) for t in range(8)]
                for y, z, w, d in profile]
    b.surface('trim', rings([(.05,.27,.17,.23),(.13,.27,.21,.27),(.17,.27,.18,.23)]), leather)
    b.surface('trim', rings([(.12,.075,.17,.10),(.32,.042,.184,.108),(.48,.008,.204,.089),
                             (.53,-.003,.188,.07)]),leather)
    # 一体桶椅的肩部收进头枕，穿过靠背的孔在前后两个方向都能看到。
    outline=[(-.177,.505),(.177,.505),(.181,.544),(.158,.61),(.121,.712),
             (.090,.75),(.060,.759),(-.060,.759),(-.090,.75),(-.121,.712),
             (-.158,.61),(-.181,.544)]
    slot=[(-.061,.641),(.061,.641),(.076,.65),(.072,.670),(.053,.68),
          (-.053,.68),(-.072,.670),(-.076,.65)]
    points,faces=cut_panel(outline,[slot])
    def vertex(u,v,side):
        fore=-.073*(v-.54)/.22+.008
        return (x+u, floor+v*(1.36 if buggy else 1),back+fore+side*(.059-.024*(v-.51)/.25))
    front=[vertex(u,v,1) for u,v in points]
    aft=[vertex(u,v,-1) for u,v in points]
    count=len(points)
    indices=faces+[tuple(i+count for i in reversed(face)) for face in faces]
    verts=front+aft
    for path in (outline,slot):
        sequence=[min(range(count),key=lambda i:(points[i].x-u)**2+(points[i].y-v)**2) for u,v in path]
        for i,a in enumerate(sequence):
            c=sequence[(i+1)%len(sequence)]
            indices.append((a,c,c+count,a+count))
    b.mesh('trim',verts,indices,leather,smooth=True)
    if buggy:
        for side in [-1, 1]:
            b.pipe('trim', [(x+side*.095,floor+.70,back+.052),
                            (x+side*.076,floor+.45,back+.12),
                            (x+side*.055,floor+.25,back+.158)], .015, (.27,.21,.15), sides=5)


def open_cockpit(kind, dims, stations=None):
    length, width, _, radius, belt, roof, front, back = dims
    buggy = kind == 'buggy'
    half_width = width * (.277 if buggy else .37)
    opening = cockpit_outline(half_width, back, front-.09, belt)
    floor = radius*.62 + .13
    if stations is not None:
        open_shell(stations, opening, floor, 0 if buggy else .012)

    # 内饰边条在门槛上方翻边，向下收进脚部空间。
    inset = cockpit_outline(half_width-.02, back+.022, front-.114, belt+.007)
    lower = [(x*.914, floor, z*.927) for x, _, z in inset]
    liner = [(x*1.009, y-.019, z*1.011) for x, y, z in inset]
    liner += inset + lower + [(x*1.009, y-.006, z*1.009) for x, y, z in lower]
    faces = []
    for a, b_row in [(0,8), (8,16), (24,0)]:
        for i in range(8):
            k = (i+1) % 8
            faces.append((a+i, a+k, b_row+k, b_row+i))
    faces += [tuple(range(16,24)), tuple(range(31,23,-1))]
    b.mesh('trim', liner, faces, (.105,.109,.115))

    seat_x = half_width*.50
    seat_back = back + .28
    for x in [-seat_x, seat_x]:
        seat(x, floor, seat_back, buggy)
    dash_z = front-.21
    b.box('trim', (0,belt-.064,dash_z), (half_width*1.9,.145,.22), (.17,.17,.18), 0)
    wheel_z = dash_z-.21
    hub = (seat_x,belt+.012,wheel_z)
    b.pipe('trim', [(seat_x,belt-.077,dash_z),hub], .039, b.rubber)
    wheel_r = .146
    rim = [(seat_x + wheel_r*cos(i*pi/10), hub[1]+wheel_r*.91*sin(i*pi/10),
            wheel_z+wheel_r*.38*sin(i*pi/10)) for i in range(21)]
    grip=[]
    for i,center in enumerate(rim[:-1]):
        a=i*pi/10
        for k in range(6):
            co=.019*cos(k*pi/3);si=.019*sin(k*pi/3)
            grip.append((center[0]+co*cos(a),center[1]+co*.91*sin(a)-si*.38,
                         center[2]+co*.38*sin(a)+si*.91))
    faces=[(i*6+j,i*6+(j+1)%6,((i+1)%20)*6+(j+1)%6,((i+1)%20)*6+j)
           for i in range(20) for j in range(6)]
    b.mesh('trim',grip,faces,(.135,.14,.15),smooth=True)
    for i in [0, 10, 15]:
        b.pipe('trim', [hub,rim[i]], .014, (.26,.27,.28), sides=5)
