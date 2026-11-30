from bisect import bisect_right
from math import cos, hypot, pi, sin, sqrt

import build as b
from cockpit import cut_panel, open_cockpit, shape_overhangs

# 纵向位置以半车长为单位；其余三项是半宽倍率、肩部离地高和中线离地高。
profiles = {
    'open': [(-1,.73,.67,.67),(-.94,.88,.76,.77),(-.84,.97,.84,.85),(-.61,1,.90,.86),
             (-.35,.988,.85,.83),(-.08,.962,.82,.79),(.29,.97,.85,.83),(.57,1,.89,.86),
             (.74,.966,.84,.79),(.87,.92,.75,.71),(.96,.82,.65,.60),(1,.73,.585,.57)],
    'classic': [(-1,.89,.95,.96),(-.91,.98,.98,.98),(-.59,1.01,.989,.976),
                (-.18,.987,.984,.973),(.36,.99,.981,.966),(.61,1.012,.964,.95),
                (.79,.985,.913,.91),(.93,.961,.87,.866),(1,.913,.817,.814)],
    'gt': [(-1,.825,.71,.74),(-.90,.95,.82,.83),(-.73,1,.88,.86),(-.56,1.025,.901,.844),
           (-.31,.982,.85,.826),(-.07,.944,.797,.79),(.27,.953,.797,.81),
           (.53,.992,.818,.850),(.68,.990,.822,.835),(.82,.977,.765,.753),
           (.93,.954,.680,.637),(1,.921,.621,.578)],
    'super': [(-1,.91,.72,.70),(-.87,1,.828,.768),(-.60,1.037,.88,.773),
              (-.37,1.01,.836,.714),(-.10,.931,.729,.663),(.20,.929,.697,.638),
              (.47,.975,.759,.634),(.61,1.011,.824,.64),(.77,.974,.753,.577),
              (.90,.926,.615,.469),(1,.831,.544,.378)],
}
dark = (.043,.049,.054)
white = (.98,.97,.88)
red = (.95,.14,.07)


def oval(x, y, rx, ry, slope=0, n=16):
    return [(x+rx*cos(i*2*pi/n), y+ry*sin(i*2*pi/n)+slope*cos(i*2*pi/n)) for i in range(n)]


def end_z(kind, x, z, half, nose):
    curve = {'open':.19,'classic':.052,'gt':.23,'super':.21}[kind]
    strength = max(0, (abs(z)/nose-.77)/.23)
    return z - (1 if z>0 else -1)*curve*(x/half)**2*strength**2


def bumper_openings(kind, front):
    def mirrored(shape):
        return [[(s*x,y) for x,y in shape] for s in (-1,1)]
    if front:
        if kind=='open':
            return [oval(0,.315,.445,.096,n=24)]
        if kind=='classic':
            return [[(-.514,.267),(.514,.267),(.531,.315),(-.531,.315)]]
        if kind=='gt':
            edge=[(0,.526),(.170,.520),(.340,.499),(.475,.462),(.581,.418),(.650,.359),
                  (.682,.293),(.681,.255),(.650,.232),(.545,.219),(.305,.211),(0,.208)]
            grille=edge+[(-x,y) for x,y in reversed(edge[1:-1])]
            ducts=[(.781,.235),(.826,.229),(.853,.239),(.860,.268),(.854,.337),(.837,.411),
                   (.816,.470),(.796,.491),(.774,.487),(.757,.462),(.754,.407),(.767,.322)]
            return [grille]+mirrored(ducts)
        return [[(-.36,.146),(.36,.146),(.29,.225),(-.29,.225)]]+mirrored([
            (.331,.223),(.729,.205),(.756,.234),(.799,.455),(.717,.433),(.442,.352)])
    if kind=='gt':
        return [[(-.77,.199),(.77,.199),(.729,.312),(.596,.365),(.337,.386),
                 (-.337,.386),(-.596,.365),(-.729,.312)]]
    if kind=='super':
        return [[(-.72,.162),(.72,.162),(.625,.303),(.412,.354),(.22,.363),
                 (-.22,.363),(-.412,.354),(-.625,.303)]]+mirrored([
                     (.397,.418),(.775,.397),(.815,.515),(.652,.544),(.454,.528)])
    return []


def point_normals(group, axis, sign):
    mesh=b.parts[group][-1][0]
    if sum(poly.area*poly.normal[axis]*sign for poly in mesh.polygons)<0:
        mesh.flip_normals();mesh.update();mesh.calc_loop_triangles()


def open_bumper(kind,dims,silhouette,z,holes):
    nose,half=dims[0]/2,dims[1]/2
    sign=1 if z>0 else -1
    outer=[(x,y) for x,y,_ in silhouette]
    samples=[(x,y) for x in [-.69,-.48,-.26,0,.26,.48,.69] for y in (.185,.285,.393,.493,.585,.68)]
    verts,useful=cut_panel(outer,holes,samples)
    def point(x,y,depth=0):
        return (x,y,end_z(kind,x,z,half,nose)-sign*depth)
    b.mesh('paint',[point(x,y) for x,y in verts],useful,b.paint,smooth=True)
    point_normals('paint',2,sign)
    for hole in holes:
        cx=sum(x for x,y in hole)/len(hole);cy=sum(y for x,y in hole)/len(hole)
        def inset(sx,sy,depth):
            return [point(cx+(x-cx)*sx,cy+(y-cy)*sy,depth) for x,y in hole]
        front=inset(1,1,0);edge=inset(.974,.91,.016);back=inset(.899,.747,.089)
        n=len(hole)
        strip=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        b.mesh('paint',front+edge,strip,b.paint,smooth=True)
        point_normals('paint',2,sign)
        b.mesh('trim',edge+back,strip,b.rubber,smooth=True)
        point_normals('trim',2,sign)
        b.mesh('trim',back,[tuple(range(n))],(.034,.038,.04))
        point_normals('trim',2,sign)


def shell(kind, dims):
    length,width,axle,radius,belt,_,front,back=dims
    half,nose=width/2,length/2
    sections=profiles[kind]
    keys=[k[0]*nose for k in sections]
    arch=radius+.039
    stations=set(keys)
    for z1,z2 in zip(keys,keys[1:]):
        stations.add((z1+z2)/2)
    for hub in (-axle/2,axle/2):
        stations.update(hub+arch*cos(i*pi/12) for i in range(13))
        stations.update((hub-arch-.025,hub+arch+.025))
    open_front=front-.09
    if kind=='open':
        stations.update((back,back+.09,open_front-.09,open_front))
    stations=sorted(stations)
    sill = {'open':.15,'classic':.235,'gt':.14,'super':.115}[kind]
    sides=[]
    for z in stations:
        k=min(len(keys)-2,max(0,bisect_right(keys,z)-1))
        t=(z-keys[k])/(keys[k+1]-keys[k])
        # 相邻断面共享切线，让轮肩到前后盖的反光带连续。
        def curve(col):
            a,b0=sections[k][col],sections[k+1][col]
            lo,hi=max(0,k-1),min(len(keys)-1,k+2)
            tangent0=(b0-sections[lo][col])*(keys[k+1]-keys[k])/(keys[k+1]-keys[lo])
            tangent1=(sections[hi][col]-a)*(keys[k+1]-keys[k])/(keys[hi]-keys[k])
            return a+(3*t*t-2*t**3)*(b0-a)+t*(1-t)**2*tangent0-t*t*(1-t)*tangent1
        w,shoulder,crown=[curve(col) for col in (1,2,3)]
        flare=.025 if kind=='gt' and z>0 else .072
        w*=half*(1+flare*max(0,1-(min(abs(z-axle/2),abs(z+axle/2))/.70)**2)**2)
        offset=min(abs(z-axle/2),abs(z+axle/2))
        lip=sill
        if offset<=arch+1e-8:
            lip=radius+sqrt(max(0,arch**2-offset**2))
            if kind=='classic':
                lip=min(lip,radius+arch*.93)
        shoulder=max(shoulder,lip+.047)
        inner=(w*(.43 if kind=='classic' else .47),crown+.014)
        if kind=='open' and back<=z<=open_front:
            inner=(width*.37-max(0,.09-min(z-back,open_front-z)),belt)
        edge=min(w*.80,half*.76)
        waist={'open':.975,'gt':.950,'super':.908,'classic':.99}[kind]
        foot={'open':.88,'gt':.89,'super':.86,'classic':.95}[kind]
        # 车轮以上的外沿保持饱满，门中部和门槛则分别向内收。
        wheel=min(1,max(0,(lip-sill)/.24))
        side=[(edge*.94,sill),(edge,lip),(w*(foot+(.98-foot)*wheel),lip),
              (w*(waist+(.997-waist)*wheel),lip+.033),
              (w*(.994+.006*wheel),lip*.46+shoulder*.54),(w*.977,shoulder),
              (w*(.79 if kind=='super' else .82),shoulder+.020),inner]
        if kind in ('gt','super'):
            center=max(0,1-(min(abs(z),1.15)/1.15)**2)
            side[3:5]=[
                (w*(.969+.029*wheel),lip+.028),
                (w*(.976-.094*center*(1-wheel)),lip*.71+shoulder*.29),
                (w*(.990-.03*center*(1-wheel)),lip*.38+shoulder*.62)]
        if kind!='open':
            x1,y1=side[-2]; x2,y2=inner
            crest={'gt':.007,'super':.047,'classic':.016}[kind]*max(0,min(1,(z-.22)/.58))
            side.insert(-1,(.55*x1+.45*x2,.55*y1+.45*y2+crest))
            side.insert(-1,(.29*x1+.71*x2,.29*y1+.71*y2-.34*crest))
        sides.append(side)
    points=[]; faces=[]
    for z,side in zip(stations,sides):
        middle=(0,side[-1][1]+.009)
        for x,y in side+[middle]+[(-x,y) for x,y in reversed(side)]:
            points.append((x,y,end_z(kind,x,z,half,nose)))
    ring=len(sides[0])*2+1
    for j,(z0,z1) in enumerate(zip(stations,stations[1:])):
        for i in range(ring):
            if kind=='open' and back<=z0 and z1<=open_front and i in (7,8):
                continue
            a=j*ring+i; c=j*ring+(i+1)%ring
            faces.append((a,c,c+ring,a+ring))
    for row in (0,len(stations)-1):
        z=stations[row]
        previous=[row*ring+i for i in range(ring)]
        silhouette=[points[j] for j in previous]
        holes=bumper_openings(kind,z>0)
        if holes:
            open_bumper(kind,dims,silhouette,z,holes)
            continue
        middle=(sill+sides[row][-1][1])*.5
        # 封口沿保险杠横向弧度铺面；单个非共面多边形会让中央格栅悬在钣金前方。
        for scale in (.75,.5,.25):
            inner=[]
            for x,y,_ in silhouette:
                inner.append(len(points))
                points.append((x*scale,middle+(y-middle)*scale,end_z(kind,x*scale,z,half,nose)))
            for i,j in enumerate(previous):
                k=(i+1)%ring
                faces.append((j,previous[k],inner[k],inner[i]))
            previous=inner
        center=len(points)
        points.append((0,middle,z))
        for i,j in enumerate(previous):
            faces.append((j,previous[(i+1)%ring],center))
    if kind=='open':
        start,end=stations.index(back),stations.index(open_front)
        loop=[j*ring+7 for j in range(start,end+1)]+[j*ring+9 for j in range(end,start-1,-1)]
        floor=radius*.62+.13
        base=len(points)
        points.extend((points[j][0]*.92,floor-.009,points[j][2]*.93) for j in loop)
        for i,j in enumerate(loop):
            k=(i+1)%len(loop)
            faces.append((j,loop[k],base+k,base+i))
        faces.append(tuple(range(base,len(points))))
    b.mesh('paint',points,faces,b.paint,smooth=True)
    mesh=b.parts['paint'][-1][0]
    # 低跑车的车顶面可能低于通用几何中心。外侧翼子板应永远朝向同侧车轮。
    if sum(f.area*f.center.x*f.normal.x for f in mesh.polygons if abs(f.center.x)>half*.78)<0:
        mesh.flip_normals();mesh.update();mesh.calc_loop_triangles()

    def flank(z,y,sign,bias=.006):
        j=min(len(stations)-2,max(0,bisect_right(stations,z)-1))
        t=(z-stations[j])/(stations[j+1]-stations[j])
        outer=[]
        for side in sides[j:j+2]:
            # 从外侧门槛沿车身上行，压线和凹槽都贴在相同的侧板上。
            x=side[2][0]
            for (x0,y0),(x1,y1) in zip(side[2:6+(kind in ('gt','super'))],side[3:7+(kind in ('gt','super'))]):
                if y<y0: break
                x=x1 if y>=y1 or y1<=y0 else x0+(x1-x0)*(y-y0)/(y1-y0)
                if y<=y1: break
            outer.append(x)
        x=sign*(outer[0]+(outer[1]-outer[0])*t+bias)
        return (x,y,end_z(kind,x,z,half,nose))
    def hood(x,z):
        j=min(len(stations)-2,max(0,bisect_right(stations,z)-1))
        t=(z-stations[j])/(stations[j+1]-stations[j])
        heights=[]
        for side in sides[j:j+2]:
            top=[(0,side[-1][1]+.009),*reversed(side[5+(kind in ('gt','super')):])]
            y=top[-1][1]
            for (xa,ya),(xb,yb) in zip(top,top[1:]):
                if abs(x)<=xb:
                    y=ya+(yb-ya)*(abs(x)-xa)/(xb-xa)
                    break
            heights.append(y)
        return (x,heights[0]+(heights[1]-heights[0])*t+.006,end_z(kind,x,z,half,nose))
    return flank,hood


def face_panel(group, kind, dims, shape, z, color, offset=.008):
    half,nose=dims[1]/2,dims[0]/2
    sign=1 if z>0 else -1
    b.fascia(group, shape, z, sign, color, lambda x: end_z(kind,x,z,half,nose), offset)


def side_patch(flank,sign,shape,color=dark,group='trim',offset=.012):
    front=[flank(z,y,sign,offset) for z,y in shape]
    b.surface(group,[[(x-sign*.012,y,z) for x,y,z in front],front],color,smooth=False)


def side_seam(flank,sign,path,thickness=.011):
    pts=[]
    for i,(z,y) in enumerate(path):
        dz=path[min(i+1,len(path)-1)][0]-path[max(0,i-1)][0]
        dy=path[min(i+1,len(path)-1)][1]-path[max(0,i-1)][1]
        q=thickness*.5/(hypot(dz,dy) or 1)
        pts.extend([flank(z-dy*q,y+dz*q,sign),flank(z+dy*q,y-dz*q,sign)])
    faces=[(i,i+1,i+3,i+2) for i in range(0,len(pts)-2,2)]
    # 两侧薄片用一致的外侧绕序，转台从任意一面都可见。
    vertices=pts+[(x-sign*.003,y,z) for x,y,z in pts]
    n=len(pts)
    faces+=[tuple(k+n for k in reversed(face)) for face in faces]
    for i in range(0,n-2,2):
        faces.extend([(i,i+2,i+2+n,i+n),(i+1,i+1+n,i+3+n,i+3)])
    faces.extend([(0,n,n+1,1),(n-1,2*n-1,2*n-2,n-2)])
    b.mesh('trim',vertices,faces,(.078,.084,.087))


# 各断面的参数是纵向位置、窗台半宽与高度、车顶边缘半宽与高度，最后一项是向前一片的表面。
canopies={
    'classic':[(-1.91,.817,.953,.816,.955,'glass'),(-1.49,.818,.97,.689,1.502,'paint'),
               (-1.27,.82,.976,.691,1.548,'paint'),(-.66,.82,.976,.694,1.557,'paint'),
               (.09,.81,.97,.685,1.548,'paint'),(.22,.806,.965,.686,1.514,'glass'),
               (.80,.80,.958,.793,.971,None)],
    'gt':[(-1.92,.78,.76,.776,.77,'paint'),(-1.57,.79,.793,.704,.917,'glass'),
          (-1.13,.80,.808,.623,1.11,'glass'),(-.76,.80,.802,.60,1.197,'paint'),
          (-.47,.80,.795,.602,1.236,'paint'),(-.18,.80,.79,.605,1.241,'paint'),
          (.04,.80,.791,.622,1.209,'glass'),(.37,.793,.79,.682,1.083,'glass'),
          (.88,.778,.775,.773,.79,None)],
    'super':[(-1.58,.773,.766,.764,.77,'glass'),(-1.05,.792,.773,.63,.936,'glass'),
             (-.64,.80,.756,.589,1.068,'paint'),(-.36,.80,.741,.57,1.124,'paint'),
             (.03,.80,.712,.577,1.145,'paint'),(.32,.80,.697,.593,1.120,'glass'),
             (.72,.795,.67,.67,.976,'glass'),(1.41,.773,.61,.769,.623,None)],
}
# 每条侧窗的轮廓以 (车长方向，高度) 标注，内圈受外壳的横向曲率约束。
windows={
    'classic':[[(-.51,1.00),(.677,1.008),(.165,1.468),(.095,1.488),(-.47,1.489)],
               [(-1.415,1.005),(-.61,1.005),(-.57,1.488),(-1.11,1.487),(-1.18,1.452)]],
    'gt':[[(-.71,.83),(.659,.82),(.338,1.007),(.045,1.156),(-.155,1.184),(-.56,1.185)],
          [(-1.14,.865),(-.773,.833),(-.62,1.174),(-.872,1.105),(-1.158,.977),(-1.214,.928)]],
    'super':[[(-.26,.762),(1.028,.731),(.57,.978),(.305,1.056),(.123,1.072),(-.244,1.067)],
             [(-.795,.805),(-.342,.767),(-.333,1.057),(-.508,1.029),(-.701,.926)]],
}


def rounded_contour(points, radius):
    result=[]
    for i,(x,y) in enumerate(points):
        a,c=points[i-1],points[(i+1)%len(points)]
        la,lc=hypot(a[0]-x,a[1]-y),hypot(c[0]-x,c[1]-y)
        da,dc=min(radius,la*.32)/la,min(radius,lc*.32)/lc
        first=(x+(a[0]-x)*da,y+(a[1]-y)*da)
        last=(x+(c[0]-x)*dc,y+(c[1]-y)*dc)
        for t in (0,.5,1):
            result.append(tuple((1-t)**2*f+2*t*(1-t)*k+t*t*l for f,k,l in zip(first,(x,y),last)))
    return result


def cabin(kind):
    table=canopies[kind]
    for p,q in zip(table,table[1:]):
        z,_,_,wt,yt,material=p
        zz,_,_,wwt,yyt,_=q
        def face(u,v):
            x=2*u-1
            return (x*(wt+(wwt-wt)*v),yt+(yyt-yt)*v+.044*(1-x*x),z+(zz-z)*v)
        if material=='glass':
            b.panel('glass',face,.032,.968,0,1,(.45,.56,.60),rows=1,cols=8)
            for start,end in ((0,.021),(.979,1)):
                b.panel('paint',face,start,end,0,1,b.paint,rows=1,cols=1)
            for start,end in ((.021,.032),(.968,.979)):
                b.panel('trim',face,start,end,0,1,b.rubber,rows=1,cols=1)
        else:
            b.panel('paint',face,0,1,0,1,b.paint,rows=1,cols=8)
    boundary=[(p[0],p[2]) for p in table]+[(p[0],p[4]) for p in reversed(table)]
    # 一张连续的金属侧框有两个真开口，倾斜的门柱和后帆板由开口间剩余的钣金形成。
    panes=[rounded_contour(p,.053 if kind!='super' else .034) for p in windows[kind]]
    vertices,frame_faces=cut_panel(boundary,panes)
    for sign in (-1,1):
        def side_point(z,y,inset=0):
            j=min(len(table)-2,max(0,bisect_right([p[0] for p in table],z)-1))
            a,c=table[j:j+2]; t=(z-a[0])/(c[0]-a[0])
            wl,yl,wt,yt=[a[k]+(c[k]-a[k])*t for k in (1,2,3,4)]
            v=max(0,min(1,(y-yl)/max(.001,yt-yl)))
            return (sign*(wl+(wt-wl)*v+.016*4*v*(1-v)-inset),y,z)
        b.mesh('paint',[side_point(z,y) for z,y in vertices],frame_faces,b.paint,smooth=True)
        point_normals('paint',0,sign)
        for outline in panes:
            mz=sum(z for z,y in outline)/len(outline);my=sum(y for z,y in outline)/len(outline)
            inner=[(mz+(z-mz)*.971,my+(y-my)*.938) for z,y in outline]
            out=[side_point(z,y) for z,y in outline];inside=[side_point(z,y,.009) for z,y in inner]
            n=len(out)
            b.mesh('trim',out+inside,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],b.rubber,smooth=True)
            point_normals('trim',0,sign)
            glass=inside+[side_point(mz,my,.005)]
            b.mesh('glass',glass,[(i,(i+1)%n,n) for i in range(n)],(.42,.54,.57),smooth=True)
            point_normals('glass',0,sign)
    seat_z,head_y,dash_z,dash_y={
        'classic':(-.23,1.22,.61,.93), 'gt':(-.49,1.055,.60,.755), 'super':(-.20,.974,.81,.67),
    }[kind]
    for x in (-.345,.345):
        b.box('trim',(x,head_y-.15,seat_z),(.32,.31,.12),(.13,.14,.145),.034,-.12)
        b.box('trim',(x,head_y+.012,seat_z-.02),(.18,.14,.11),(.17,.16,.15),.028,-.12)
    b.box('trim',(0,dash_y,dash_z),(1.39,.096,.27),(.085,.09,.095),.020)
    if kind=='super':
        partition=[(-.72,.54),(.72,.54),(.65,.86),(.58,1.012),(.51,1.031),(-.51,1.031),(-.58,1.012),(-.65,.86)]
        b.surface('trim',[[(x,y,z) for x,y in partition] for z in (-.72,-.66)],(.067,.071,.075),smooth=False)


def windscreen(dims):
    _,width,_,_,belt,roof,front,_=dims
    lower,upper=width*.422,width*.357
    def pane(u,v):
        side=2*u-1
        return (side*(lower+(upper-lower)*v),.836+(roof+.051-.836)*v+.026*(1-side*side),
                front+.039-.603*v+.032*(1-side*side))
    rows=[]
    for j in range(4):
        outer=[pane(i/8,j/3) for i in range(9)]
        rows.append(outer+[(x,y,z-.009) for x,y,z in reversed(outer)])
    b.surface('glass',rows,(.55,.67,.66))
    for side in (0,1):
        b.pipe('paint',[pane(side,0),pane(side,.75),pane(side,1)],.029,b.paint,7)
    for v in (0,1):
        b.pipe('trim',[pane(i/6,v) for i in range(7)],.019,b.rubber,6)
    b.pipe('trim',[(-.64,belt+.024,-.66),(-.56,belt+.036,-.86),(-.34,belt+.041,-.92),
                   (.34,belt+.041,-.92),(.56,belt+.036,-.86),(.64,belt+.024,-.66)],.044,b.rubber,6)


def sides(kind,dims,flank):
    _,width,axle,r,belt,_,_,_=dims
    half=width/2
    paths={
        'open':[(.48,.75),(.50,.64),(.50,.34),(.45,.27),(-.35,.27),(-.47,.31),(-.58,.56),(-.56,.75)],
        'classic':[(.68,.89),(.70,.80),(.69,.32),(.66,.28),(-.36,.28),(-.43,.32),(-.45,.93)],
        'gt':[(.46,.72),(.445,.59),(.42,.26),(.39,.21),(-.28,.22),(-.46,.28),(-.61,.50),(-.67,.76)],
        'super':[(.93,.61),(.84,.50),(.58,.23),(-.22,.26),(-.33,.34),(-.58,.68)],
    }
    for sign in (-1,1):
        side_seam(flank,sign,paths[kind])
        zh,yh={'open':(-.39,.65),'classic':(-.30,.81),'gt':(-.48,.64),'super':(-.46,.65)}[kind]
        side_patch(flank,sign,[(zh-.09,yh),(zh-.072,yh+.024),(zh+.071,yh+.024),
                               (zh+.09,yh+.009),(zh+.073,yh-.008),(zh-.07,yh-.008)])
        mz,my={'open':(.45,.80),'classic':(.65,.94),'gt':(.61,.79),'super':(.76,.72)}[kind]
        b.pipe('trim',[(sign*(half*.84),my-.035,mz),(sign*(half+.027),my+.074,mz-.035)],.024,b.rubber,6)
        b.box('trim' if kind=='classic' else 'paint',(sign*(half+.052),my+.089,mz-.047),
              (.184,.092,.134),b.rubber if kind=='classic' else b.paint,.018 if kind=='classic' else .037)
        if kind=='gt':
            shape=[(.95,.62),(.90,.64),(.52,.61),(.50,.56),(.61,.50),(.80,.51)]
            side_patch(flank,sign,shape)
            side_seam(flank,sign,[ (.92,.614),(.72,.604),(.52,.59)],.014)
        elif kind=='super':
            side_patch(flank,sign,[(-.59,.62),(-.90,.68),(-1.03,.68),(-.97,.58),
                                   (-.68,.27),(-.48,.35)])
            side_patch(flank,sign,[(-.67,.26),(-.91,.53),(-.82,.33),(-.97,.19),(-.36,.18)],(.075,.077,.08))
        if kind=='classic':
            for hub in (-axle/2,axle/2):
                z_arc=[hub+(r+.056)*cos(i*pi/12) for i in range(13)]
                y_arc=[r+min(.94,sin(i*pi/12))*(r+.056) for i in range(13)]
                line=[(z_arc[0]+.01,.28)]+list(zip(z_arc,y_arc))+[(z_arc[-1]-.01,.28)]
                rings=[]
                for z,y in line:
                    rings.append([flank(z,y,sign,.025),flank(z,y+.044,sign,.024),
                                  flank(z,y+.062,sign,.002),flank(z,y+.058,sign,-.011),
                                  flank(z,y+.002,sign,-.011)])
                b.surface('paint',rings,b.paint)


def shaped_headlights(nose,kind):
    from mathutils.bvhtree import BVHTree
    points=[];faces=[]
    for mesh,_ in b.parts['paint']:
        start=len(points);points.extend(v.co.copy() for v in mesh.vertices)
        faces.extend(tuple(start+i for i in f.vertices) for f in mesh.loop_triangles)
    skin=BVHTree.FromPolygons(points,faces,all_triangles=True)
    shape=[(.375,.515),(.407,.557),(.488,.615),(.595,.668),(.669,.686),
           (.712,.673),(.733,.637),(.722,.598),(.669,.555),(.584,.529),(.461,.506)]
    cx,cy=.569,.592
    if kind=='gt':
        shape=[(.521,.535),(.547,.558),(.600,.585),(.684,.622),(.775,.666),(.835,.696),
               (.855,.695),(.858,.680),(.848,.647),(.832,.619),(.794,.596),
               (.723,.571),(.629,.548),(.554,.530),(.529,.529)]
        cx,cy=.697,.607
    # 灯罩从前围弯到翼子板上表面。按该位置实际最外的钣金投射，避免曲面间互相穿入。
    for sign in (-1,1):
        def ring(scale,offset):
            row=[]
            for x,y in shape:
                x=sign*(cx+(x-cx)*scale);y=cy+(y-cy)*scale
                hit=skin.ray_cast((x,y,nose+.5),(0,0,-1))[0]
                row.append((x,y,hit.z+offset))
            return row
        n=len(shape)
        outer=ring(1,.017);glass=ring(.911,.026)
        strip=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        gasket=[ring(.917,-.012),ring(1,-.005),outer,glass]
        gasket_faces=[((i+row*n)% (4*n),((i+1)%n+row*n)% (4*n),
                       ((i+1)%n+(row+1)*n)% (4*n),(i+(row+1)*n)% (4*n)) for row in range(4) for i in range(n)]
        b.mesh('trim',[point for row in gasket for point in row],gasket_faces,b.rubber,smooth=True)
        rings=[glass,ring(.735,.031),ring(.48,.036),ring(.24,.035)]
        verts=[point for row in rings for point in row]
        faces=[tuple(v+row*n for v in face) for row in range(3) for face in strip]
        faces.append(tuple(range(3*n,4*n)))
        verts.extend((x,y,z-.035) for x,y,z in glass)
        faces.extend((i,4*n+i,4*n+(i+1)%n,(i+1)%n) for i in range(n))
        faces.append(tuple(range(4*n,5*n)))
        b.mesh('head',verts,faces,white,smooth=True)


def sport_model(kind,dims):
    flank,hood=shell(kind,dims)
    if kind=='open':
        open_cockpit(kind,dims)
        windscreen(dims)
    else:
        cabin(kind)
    sides(kind,dims,flank)
    nose=dims[0]/2
    def front(group,shape,color,offset=.008):
        face_panel(group,kind,dims,shape,nose,color,offset)
    def rear(group,shape,color,offset=.008):
        face_panel(group,kind,dims,shape,-nose,color,offset)
    if kind=='open':
        for y,w in ((.287,.33),(.315,.36),(.344,.32)):
            front('trim',[(-w,y),(w,y),(w,y+.008),(-w,y+.008)],(.095,.102,.099),-.037)
        shaped_headlights(nose,kind)
        b.box('paint',(0,.51,-nose+.009),(.505,.162,.049),b.paint,.008)
        for s in (-1,1):
            rear('tail',oval(s*.53,.565,.175,.079,.009*s),red)
            rear('metal',oval(s*.465,.57,.041,.041,n=12),(.77,.77,.70),.016)
        rear('trim',oval(.52,.22,.058,.048,n=12),dark)
    elif kind=='classic':
        front('trim',[(-.79,.50),(.79,.50),(.76,.74),(-.76,.74)],dark)
        for y in (.535,.585,.635,.685):
            front('metal',[(-.38,y),(.38,y),(.38,y+.008),(-.38,y+.008)],(.29,.30,.30),.015)
        for s in (-1,1):
            for x in (.48,.67):
                front('head',oval(s*x,.627,.087,.087,n=16),white,.026)
            for low,high,group,c in [(.49,.58,'tail',red),(.585,.66,'metal',(.92,.44,.055)),(.666,.76,'tail',red)]:
                rear(group,[(s*.62,low),(s*.82,low),(s*.82,high),(s*.62,high)],c)
            front('metal',[(s*.58,.347),(s*.73,.347),(s*.73,.391),(s*.58,.391)],(.80,.37,.038),.029)
        for z in (-nose,nose):
            face_panel('trim',kind,dims,[(-.84,.29),(.84,.29),(.84,.445),(-.84,.445)],z,b.rubber,.025)
        b.box('paint',(0,1.511,-1.50),(1.49,.056,.25),b.paint,.011)
    elif kind=='gt':

        shaped_headlights(nose,kind)
        for y,w in [(.252,.637),(.292,.633),(.335,.587),(.380,.53),(.424,.45),(.466,.325)]:
            front('metal',[(-w,y),(w,y),(w,y+.007),(-w,y+.007)],(.31,.34,.33),-.031)
        for s in (-1,1):
            for x,rx in [(.39,.098),(.655,.151)]:
                rear('tail',oval(s*x,.615,rx,.036,n=14),red)
            rear('metal',oval(s*.53,.27,.095,.048),(.55,.58,.58))
            rear('trim',oval(s*.53,.27,.083,.036),dark,.016)
        b.box('trim',(0,.50,-nose+.014),(.49,.165,.050),(.068,.070,.074),.007)
    elif kind=='super':
        for s in (-1,1):
            front('head',[(s*x,y) for x,y in [(.36,.405),(.80,.565),(.75,.422),(.73,.438),
                                                   (.762,.529),(.43,.42)]],white,.016)
            rear('tail',[(s*x,y) for x,y in [(0,.603),(.815,.612),(.863,.651),(.842,.611),
                                               (.878,.558),(.810,.59),(0,.58)]],red,.014)
        for i in range(5):
            z=-.81-i*.146
            table=canopies[kind]
            row=max(0,bisect_right([p[0] for p in table],z)-1)
            p,q=table[row:row+2]; t=(z-p[0])/(q[0]-p[0])
            y=p[4]+(q[4]-p[4])*t
            w=p[3]+(q[3]-p[3])*t
            def blade(u,v):
                x=u*2-1
                return (w*.92*x,y+.065-.027*x*x-.029*v,z-.067*v)
            b.panel('trim',blade,0,1,0,1,(.095,.098,.10),rows=1,cols=5)
        b.box('trim',(0,.49,-nose+.014),(.49,.16,.050),(.062,.065,.070),.006)
        # 后唇随保险杠向两侧收角，让四片导流片和底板共用一条安装边。
        def diffuser_edge(x):
            corner = (abs(x) / .86) ** 3
            height = .195 - .037 * (abs(x) / .64) ** 2 + .104 * corner ** 3
            depth = end_z(kind, x, -nose, dims[1] / 2, nose) - .087 + .045 * corner
            return height, depth

        sections = []
        for x in (-.86, -.78, -.67, -.56, -.31, 0, .31, .56, .67, .78, .86):
            y, z = diffuser_edge(x)
            sections.append([(x, y-.031, z+.008), (x, y-.015, z), (x, y, z+.014),
                             (x, y+.009, z+.049), (x, .123, z+.31), (x, .115, z+.31)])
        b.surface('trim', sections, (.18, .19, .195), smooth=False)

        for x in (-.56, -.28, .28, .56):
            y, z = diffuser_edge(x)
            outline = [(y-.045, z-.008), (y+.038, z+.016), (y+.085, z+.112),
                       (.137, z+.302), (.110, z+.242)]
            fin_sides = [[(x+dx, height, depth) for height, depth in outline] for dx in (-.014, .014)]
            b.surface('trim', fin_sides, (.105, .116, .122), smooth=False)
    if kind!='open':
        front_shift,rear_shift={'gt':(-.195,.213),'classic':(-.11,.156),'super':(.025,.265)}[kind]
        shape_overhangs(dims,front_shift,rear_shift)
