from math import cos, pi, sin, sqrt

import numpy as np

import build as b
from cockpit import open_cockpit, shape_overhangs

BLACK = (.037,.043,.046)
GREY = (.19,.20,.20)
CREAM = (.83,.79,.68)
LENS = (.91,.89,.74)
RED = (.83,.16,.10)
AMBER = (.88,.37,.075)


def panel(group, points, color):
    b.mesh(group, points, [tuple(range(len(points)))], color)


def block(group, center, size, color):
    b.box(group, center, size, color, 0)


def plate(group, center, width, height, depth, color, *, side=False, radius=.025):
    # 前后附件向 Z 挤出，侧窗和车门向 X 挤出。八角外沿在小尺度下仍能读出倒角。
    x,y,z = center
    w,h = width/2, height/2
    r = min(radius,w*.7,h*.7)
    corners = [(-w+r,-h),(w-r,-h),(w,-h+r),(w,h-r),(w-r,h),(-w+r,h),(-w,h-r),(-w,-h+r)]
    rings = [[(x+d,y+v,z+u) if side else (x+u,y+v,z+d) for u,v in corners] for d in (-depth/2,depth/2)]
    b.surface(group,rings,color,smooth=False)


def disc(group, center, profile, color, n=16):
    x,y,z = center
    rings = [[(x+r*cos(i*2*pi/n), y+r*sin(i*2*pi/n), z+d) for i in range(n)] for r,d in profile]
    b.surface(group,rings,color)


def body(kind, dims):
    length,width,axle,r,_,_,_,_ = dims
    half, end = width/2, length/2
    sill = {'box':.46,'pickup':.43,'camper':.36}[kind]
    belt = {'box':1.23,'pickup':1.245,'camper':1.025}[kind]
    stations = [-end,-end+.09,-axle/2, .58 if kind=='camper' else 0, axle/2,end-.19,end]
    expand = {'box':[.93,.985,1,1,1,.98,.91], 'pickup':[.92,.985,1,.974,1,.96,.86],
              'camper':[.99,1,1,1,.94,.84,.80]}[kind]
    heights = [belt-.025,belt,belt,belt,belt-.025,belt-.10,belt-.14]
    zs = set(stations)
    arch = r+.072
    for hub in (-axle/2,axle/2):
        zs.update(hub+arch*cos(i*pi/10) for i in range(11))
        zs.update((hub-arch-.015,hub+arch+.015))
    if kind=='pickup':
        zs.update((-1.095,-1.065))
    rings = []
    for z in sorted(zs):
        broad=max(0,1-(min(abs(z-axle/2),abs(z+axle/2))/.74)**2)**2
        w = np.interp(z,stations,expand)*half*(1+(.036 if kind=='pickup' else .022)*broad)
        high = np.interp(z,stations,heights)
        dist = min(abs(z-axle/2),abs(z+axle/2))
        lip = r+sqrt(max(0,arch*arch-dist*dist)) if dist<arch+.0001 else sill
        shoulder = max(high,lip+.047)
        crown = .955 if kind=='pickup' and z<-1.08 else high+.025
        flared=min(1,max(0,(lip-sill)/.21))
        foot={'box':.96,'pickup':.915,'camper':.93}[kind]
        door=(w*(foot+(.978-foot)*flared),lip)
        side = [(w*.69,sill),(w*.71,lip),door,(door[0]+w*.013,lip+.029),
                (w*.989,shoulder*.43+lip*.57),(w,shoulder-.095),(w*.986,shoulder-.042),
                (w*.943,shoulder),(w*.863,high+.026),(w*.67,crown+.012),(0,crown+.025)]
        if kind=='pickup' and z<-1.08:
            side[-2:]=[(w*.81,crown),(0,crown)]
        if kind=='camper' and z>.9:
            side[-3:]=[(w*.837,high+.020),(w*.63,crown+.028),(0,crown+.049)]
        rings.append([(x,y,z) for x,y in side]+[(-x,y,z) for x,y in reversed(side[:-1])])
    b.surface('paint',rings,b.paint)
    # 轮眉的内径与漆面开口一致，包边和内衬沿同一组采样点接合。
    for side in (-1,1):
        for hub in (-axle/2,axle/2):
            rings = []
            for i in range(11):
                a = i*pi/10
                at = hub+arch*cos(a)
                w = np.interp(at,stations,expand)*half*(1+(.036 if kind=='pickup' else .022)*max(0,1-((at-hub)/.74)**2)**2)
                inner = arch+.006
                outer = inner+(.080 if kind=='box' else .055)
                rings.append([(side*(w+dx),r+radius*sin(a),hub+radius*cos(a))
                              for dx,radius in [(-.031,inner),(.034,inner),(.044,inner+.022),
                                               (.027,outer),(-.024,outer)]])
            b.surface('trim' if kind=='box' else 'paint',rings,BLACK if kind=='box' else b.paint)
    return belt


def framed_window(corners, rim=.10):
    # 单片玻璃与车柱共边，透明处直接看到座舱。
    a,bottom,b_top,a_top = map(np.array,corners)
    def pos(u,v):
        return tuple((a*(1-u)+bottom*u)*(1-v)+(a_top*(1-u)+b_top*u)*v)
    metric_u=.5*(np.linalg.norm(bottom-a)+np.linalg.norm(b_top-a_top))
    metric_v=.5*(np.linalg.norm(a_top-a)+np.linalg.norm(b_top-bottom))
    r=.071
    def rectangle(mx,my,rad):
        rx,ry=rad/metric_u,rad/metric_v
        result=[]
        for u,v,start in [(mx+rx,my+ry,pi),(1-mx-rx,my+ry,1.5*pi),
                          (1-mx-rx,1-my-ry,0),(mx+rx,1-my-ry,.5*pi)]:
            for i in range(4):
                angle=start+.5*pi*i/3
                result.append(pos(u+rx*cos(angle),v+ry*sin(angle)))
        return result
    paint_edge=rectangle(rim/metric_u,rim*.83/metric_v,r)
    glass_edge=rectangle((rim+.020)/metric_u,(rim*.83+.020)/metric_v,r*.80)
    bounds=[pos(0,0),pos(1,0),pos(1,1),pos(0,1)]
    faces=[]
    for j in range(4):
        k=(j+1)%4
        faces.extend([(j,4+4*j+i,4+4*j+i+1) for i in range(3)])
        faces.append((j,4+4*j+3,4+4*k,k))
    b.mesh('paint',bounds+paint_edge,faces,b.paint,smooth=True)
    b.mesh('trim',paint_edge+glass_edge,[(i,(i+1)%16,(i+1)%16+16,i+16) for i in range(16)],BLACK)
    panel('glass',glass_edge,(.48,.62,.65))


def cab(kind, dims, belt):
    _,width,_,_,_,roof,_,_ = dims
    half = width/2
    # 平腰线下的车门接缝与窗柱共用纵向位置。
    rear, rear_top, front_top, front, split = {
        'box':(-1.98,-1.79,.184,.639,.53),
        'pickup':(-1.087,-.958,.675,1.211,.455),
        'camper':(.77,.81,1.49,2.225,None),
    }[kind]
    belt += .012
    roof += {'pickup':.035,'box':.053,'camper':-.078}[kind]
    loww,upw = half*.93, half*(.88 if kind=='box' else .80)
    z0,z1 = rear_top,front_top
    heights=[(rear,rear_top),(front,front_top)]
    for lower,upper in heights:
        framed_window([(-loww,belt,lower),(loww,belt,lower),(upw,roof,upper),(-upw,roof,upper)],.061)
    for s in [-1,1]:
        divs = [0,1] if split is None else [0,split if kind=='pickup' else .53,1]
        def corner(t,top):
            w,y,a,c = (upw,roof,z0,z1) if top else (loww,belt,rear,front)
            z = a+(c-a)*t
            if top and split is not None and 0 < t < 1:
                z = rear+(front-rear)*t-.028
            return (s*w,y,z)
        for start,end in zip(divs,divs[1:]):
            framed_window([corner(start,False),corner(end,False),corner(end,True),corner(start,True)],.06)
        if kind=='box':
            # 平腰线以上是深色驾驶室，浅色硬顶压住上沿。
            pos=lambda u,v: tuple((1-v)*a+v*c for a,c in zip(corner(u,False),corner(u,True)))
            q=.272
            b.pipe('trim',[pos(q,.09),pos(q,.91)],.014,BLACK,sides=6)
        for t in ([0,.53] if kind=='box' else [0,split,1] if kind=='pickup' else [0,1]):
            z = rear+(front-rear)*t
            if kind=='box' and t==0: continue
            bottom = .54 if kind=='box' else .52
            b.pipe('trim',[(s*half*.944,belt,z),(s*half*.987,belt-.08,z),
                           (s*half*.996,bottom+.06,z+.015)],.008,BLACK,sides=4)
        for handle in ([-.48] if kind=='box' else [-.82,.12] if kind=='pickup' else [.89]):
            plate('trim',(s*half*.995,belt-.105,handle),.17,.046,.022,BLACK,side=True,radius=.012)
        b.pipe('trim',[(s*loww,belt+.045,front-.13),(s*(half+.085),belt+.11,front-.16)],.023,BLACK)
        plate('trim',(s*(half+.105),belt+.155,front-.17),.17,.133,.095,BLACK,side=True)
    seat_z = (rear+front)/2
    for x in (-half*.43,half*.43):
        rings = [[(x+w*cos(i*pi/4),belt+y,seat_z+offset+d*sin(i*pi/4)) for i in range(8)] for y,offset,w,d in
                 [(-.11,.04,.19,.10),(.16,0,.19,.085),(.27,-.014,.17,.065),
                  (.28,-.016,.092,.048),(.40,-.029,.095,.047),(.43,-.034,.069,.038)]]
        b.surface('cabin',rings,b.cloth)
    block('trim',(0,belt+.041,front-.17),(width*.80,.115,.23),(.103,.115,.119))
    wheel_x=half*.43
    wheel_z=front-.35
    steering = [(wheel_x+.143*cos(i*pi/8),belt+.139+.132*sin(i*pi/8),wheel_z+.054*sin(i*pi/8)) for i in range(17)]
    b.pipe('trim',steering,.016,BLACK,sides=5)
    b.pipe('trim',[steering[0],(wheel_x,belt+.13,wheel_z),steering[8]],.014,BLACK,sides=4)
    roof_color = CREAM if kind=='box' else b.paint
    roof_group = 'metal' if kind=='box' else 'paint'
    rings=[]
    for z,f in [(z0-.061,.921),(z0-.041,.976),(z0+.014,1),(z0+.16,1.009),(z1-.14,1.009),(z1-.015,1),(z1+.031,.974),(z1+.050,.93)]:
        rings.append([(x*upw*f,y,z) for x,y in [(-1.02,roof-.014),(1.02,roof-.014),
                      (1.025,roof+.015),(.94,roof+.054),(0,roof+.069),(-.94,roof+.054),(-1.025,roof+.015)]])
    b.surface(roof_group,rings,roof_color)


def grille(center_y, z, width, height, count, chrome=False):
    plate('trim',(0,center_y,z),width,height,.055,BLACK,radius=.032)
    for j in range(count):
        y = center_y+(j-(count-1)/2)*(height/(count+1))
        plate('metal' if chrome else 'trim',(0,y,z+.036),width*.93,.020 if chrome else .014,
              .022,b.chrome if chrome else GREY,radius=.005)


def bumpers(kind, half, nose):
    width = half*1.95
    for sign in [-1,1]:
        plate('trim',(0,.48 if kind=='camper' else .55,sign*(nose+.03)),width,.174,.18,
              (.155,.155,.15) if kind=='camper' else (.079,.084,.084),radius=.036)


def spare(x,y,z,r):
    def polar(rad, angle, depth):
        return (x+r*rad*cos(angle), y+r*rad*sin(angle), z+depth)

    # 胎壁围成闭合圆环，中心留空，让凹入轮胎的钢圈从正后可见。
    profile=[(.59,.075),(.83,.09),(.975,.046),(1,-.012),(.99,-.133),
             (.95,-.18),(.78,-.207),(.59,-.207)]
    segments=32
    points=[polar(rad,i*2*pi/segments,d) for rad,d in profile for i in range(segments)]
    faces=[]
    for ring in range(len(profile)):
        n=(ring+1)%len(profile)
        for i in range(segments):
            j=(i+1)%segments
            faces.append((ring*segments+i,ring*segments+j,n*segments+j,n*segments+i))
    b.mesh('trim',points,faces,BLACK,smooth=True)
    steel=(.47,.45,.39)
    for i in range(8):
        a=i*pi/4
        perimeter=[]; hole=[]
        for j in range(8):
            u,v=cos(j*pi/4),sin(j*pi/4)
            square=1/max(abs(u),abs(v))
            perimeter.append(polar(.483+.136*v*square,a+u*square*pi/8,-.202-.007*v*square))
            hole.append(polar(.483+.068*v,a+u*.17,-.202-.005*v))
        faces=[(j,(j+1)%8,8+(j+1)%8,8+j) for j in range(8)]
        b.mesh('metal',perimeter+hole,faces,steel)
    disc('metal',(x,y,z),[(r*.35,-.197),(r*.34,-.212),(r*.22,-.231)],steel,24)
    disc('trim',(x,y,z),[(r*.19,-.228),(r*.165,-.243)],GREY,16)
    for i in range(5):
        a=i*2*pi/5
        disc('metal',polar(.26,a,-.221),[(.014,0),(.014,-.010)],b.chrome,6)


def bed(width, length):
    half,end = width/2,length/2
    # 车身内折至货斗底板，压条、筋条和尾门围合成真实货斗。
    for x in [-.62,-.42,-.21,0,.21,.42,.62]:
        block('trim',(x,.969,(-end-1.05)/2),(.047,.022,end-1.22),(.16,.17,.17))
    for s in [-1,1]:
        block('trim',(s*half*.90,1.276,(-end-1.084)/2),(.11,.051,end-1.12),BLACK)
        block('trim',(s*half,.421,.19),(.16,.087,2.21),(.075,.079,.083))
    # 尾门外板向中间鼓起，横向折线和两侧关节缝独立于货斗后围。
    w=half*.82
    def skin(u,v):
        t=2*u-1
        yy=.73+.523*v
        zz=-end-.026-.028*(1-t*t)-.018*sin(v*pi)+.004*abs(t)**5
        return (w*t,yy,zz)
    rings=[]
    for j in range(5):
        front=[skin(i/10,j/4) for i in range(11)]
        rings.append(front+[(x,y,z+.083) for x,y,z in reversed(front)])
    b.surface('paint',rings,b.paint)
    for s in (-1,1):
        pts=[skin(0 if s<0 else 1,t) for t in (0,.1,.73,1)]
        b.pipe('trim',pts,.009,BLACK,sides=5)
    b.pipe('trim',[skin(u,0) for u in (0,.10,.4,.6,.9,1)],.009,BLACK,sides=5)
    plate('trim',(0,1.165,-end-.066),.235,.062,.029,BLACK,radius=.018)
    plate('trim',(0,1.891,-.970),.22,.041,.025,RED,radius=.009)


def coach_glazing(x,y,z,w,h,side):
    # 旅居舱压框的圆角、密封胶和凸起玻璃分层，共用同一条圆角边。
    def contour(dw,dh,r,depth):
        result=[]
        for u,v,angle in [(-1,-1,pi),(1,-1,1.5*pi),(1,1,0),(-1,1,.5*pi)]:
            for k in range(4):
                a=angle+pi*k/6
                local_u=u*(dw/2-r)+r*cos(a)
                local_v=v*(dh/2-r)+r*sin(a)
                result.append((x+side*depth,y+local_v,z+local_u) if side else
                              (x+local_u,y+local_v,z-depth))
        return result
    lip=contour(w+.068,h+.068,.087,0)
    ring=contour(w+.055,h+.055,.079,.015)
    glass=contour(w,h,.061,.025)
    n=len(lip)
    faces=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    b.mesh('trim',lip+ring+glass,faces+[tuple(v+n for v in f) for f in faces],BLACK,smooth=True)
    panel('metal',contour(w-.002,h-.002,.060,.018),(.078,.093,.096))
    center=(x+.038*side,y,z) if side else (x,y,z-.038)
    b.mesh('glass',glass+[center],[(i,(i+1)%n,n) for i in range(n)],(.53,.57,.57),smooth=True)


def coach(dims):
    width = dims[1]
    wall = width/2+.018
    # 额头从驾驶室上方伸出，前缘、屋肩和尾上角沿圆弧过渡。
    contour = [(-2.925,.765),(.80,.765),(.815,1.890),(1.88,1.93),(2.25,1.997),
               (2.43,2.084),(2.46,2.166),(2.424,2.238),(2.28,2.37),(2.04,2.546),
               (1.82,2.655),(1.57,2.724),(1.24,2.775),(.98,2.732),(.76,2.704),
               (-2.62,2.704),(-2.775,2.688),(-2.886,2.617),(-2.932,2.493)]
    rings=[]
    for side in [-1,-.978,-.927,-.78,0,.78,.927,.978,1]:
        x=side*wall
        row=[]
        for z,y in contour:
            high=min(1,max(0,(y-1.88)/.49))
            roll=max(0,(abs(side)-.87)/.13)**1.4
            lead=max(0,(z-1.12)/1.32)
            corrected_z=z-.125*abs(side)**3*lead
            row.append((x,y-high*(.062*roll+.031*side**2),corrected_z))
        rings.append(row)
    b.surface('metal',rings,CREAM)
    for s in [-1,1]:
        x=s*(wall+.01)
        for z,y,w,h in [(1.45,2.399,.53,.255),(.00,1.87,1.03,.55),(-2.11,1.87,.90,.52)]:
            coach_glazing(x,y,z,w,h,s)
            block('trim',(x+s*.037,y,z+.02),(.015,h*.97,.016),BLACK)
        plate('trim',(x,1.42,-1.11),.654,1.82,.025,(.35,.34,.30),side=True,radius=.046)
        plate('metal',(x+s*.017,1.42,-1.11),.614,1.774,.013,CREAM,side=True,radius=.037)
        plate('trim',(x+s*.032,1.91,-1.11),.327,.421,.014,BLACK,side=True,radius=.052)
        plate('trim',(x+s*.035,1.40,-.887),.076,.117,.014,BLACK,side=True,radius=.010)
        block('trim',(x,.373,-1.11),(.125,.045,.63),BLACK)
        for i in range(5): block('trim',(x+s*.012,1.01+i*.027,.34),(.015,.010,.45),GREY)
    z=-2.944
    coach_glazing(-.20,1.91,z,.953,.47,0)
    for x in [.84,.54]:
        b.pipe('metal',[(x,.63,z-.012),(x,.68,z-.066),(x,2.561,z-.066),
                        (x,2.627,-2.85),(x,2.69,-2.67)],.018,(.42,.42,.40))
        for y in [.87,1.77,2.45]:
            block('metal',(x,y,z-.024),(.042,.04,.103),GREY)
    for i in range(9):
        block('metal',(.69,.69+i*.227,z-.060),(.31,.024,.031),(.44,.45,.43))
    for s in [-1,1]:
        block('metal',(s*(wall+.008),.797,-1.05),(.019,.065,3.69),(.44,.42,.37))
        plate('trim',(s*(wall+.011),1.00,-2.59),.36,.30,.012,(.41,.40,.35),side=True)
        plate('metal',(s*(wall+.020),1.00,-2.59),.336,.275,.011,CREAM,side=True)
        for support_z in [-2.44,-.62,.13]:
            block('metal',(s*.74,2.724,support_z),(.031,.079,.028),GREY)
        b.pipe('metal',[(s*.74,2.739,-2.54),(s*.74,2.767,-2.49),(s*.74,2.767,.13),
                        (s*.74,2.704,.18)],.011,GREY)
        plate('trim',(s*.919,1.03,z),.15,.48,.027,BLACK)
        plate('tail',(s*.919,1.03,z-.023),.118,.402,.028,RED,radius=.015)
        plate('metal',(s*.919,1.02,z-.043),.121,.067,.012,AMBER,radius=.005)


def front_and_rear(kind,dims):
    length,width,_,_,_,_,_,_ = dims
    end,half = length/2,width/2
    bumpers(kind,half,end)
    if kind=='box':
        grille(.946,end+.016,width*.92,.242,4)
        plate('trim',(.59,1.065,-end-.025),.115,.08,.037,BLACK,radius=.010)
        for s in [-1,1]:
            plate('metal',(s*half*.986,1.028,1.63),.139,.050,.020,AMBER,side=True,radius=.009)
            block('trim',(s*half*.988,.562,.05),(.013,.014,1.47),GREY)
            pos=(s*half*.73,.942,end+.056)
            disc('trim',pos,[(.144,-.035),(.144,.009),(.13,.018)],BLACK)
            disc('head',pos,[(.119,.015),(.114,.025),(.089,.031)],LENS)
            plate('metal',(s*half*.73,.71,end+.031),.168,.061,.035,AMBER,radius=.009)
            plate('trim',(s*half*.852,.869,-end-.016),.152,.35,.05,BLACK)
            plate('tail',(s*half*.852,.91,-end-.045),.130,.199,.024,RED,radius=.012)
            plate('metal',(s*half*.852,.756,-end-.045),.128,.089,.024,AMBER,radius=.009)
        spare(-.16,1.04,-end-.078,.418)
    else:
        is_rv=kind=='camper'
        lamp_y = .866 if is_rv else .973
        grille(lamp_y,end+.018,width*(.50 if is_rv else .53),.178 if is_rv else .233,4 if is_rv else 2,not is_rv)
        grille(.551,end+.132,width*.43,.072,1)
        for s in [-1,1]:
            center=(s*half*(.659 if is_rv else .72),lamp_y,end+.029)
            plate('head',center,.263 if is_rv else .316,.145 if is_rv else .204,.048,LENS)
            plate('metal',(center[0]+s*.118,lamp_y,end+.057),.045,.130,.018,AMBER,radius=.007)
            if not is_rv:
                disc('head',(s*.745,.562,end+.126),[(.053,0),(.05,.012)],LENS,12)
                plate('trim',(s*half*.864,1.015,-end-.017),.147,.412,.055,BLACK)
                plate('tail',(s*half*.864,1.02,-end-.048),.121,.366,.026,RED)
                plate('metal',(s*half*.864,1.005,-end-.063),.121,.065,.013,(.68,.68,.64))


def rear_powertrain():
    # 后轮正侧会遮住轮心附近的零件，缸盖在胎冠上方，两根排气歧管从缸头向下汇集。
    casing = []
    for z,w,h,y in [(-1.992,.082,.067,.765),(-1.967,.139,.106,.755),(-1.929,.215,.127,.752),
                    (-1.878,.220,.139,.755),(-1.850,.189,.123,.760),(-1.70,.243,.147,.78),
                    (-1.55,.199,.145,.789),(-1.37,.261,.153,.80),(-1.08,.228,.152,.83)]:
        casing.append([(w*cos(i*pi/8),y+h*sin(i*pi/8),z) for i in range(16)])
    b.surface('metal',casing,(.28,.28,.26))
    for z,w,h,y in [(-1.924,.222,.134,.752),(-1.873,.227,.146,.756),(-1.707,.249,.153,.78)]:
        loops=[[(w*k*cos(i*pi/8),y+h*k*sin(i*pi/8),z+dz) for i in range(16)]
               for dz,k in [(-.007,.96),(-.004,1),(.004,1),(.007,.96)]]
        b.surface('metal',loops,(.40,.39,.36),closed=True)
    for side in [-1,1]:
        for z in [-1.62,-1.18]:
            bank = [[(side*x,1.038+y*sin(i*pi/4),z+d*cos(i*pi/4)) for i in range(8)]
                    for x,y,d in [(.19,.109,.138),(.37,.123,.143),(.46,.102,.121)]]
            b.surface('metal',bank,(.31,.32,.31))
            for x in [.29,.37,.43]:
                rib = [[(side*(x+dx),1.038+.131*sin(i*pi/4),z+.151*cos(i*pi/4))
                       for i in range(8)] for dx in [-.009,.009]]
                b.surface('metal',rib,(.43,.43,.40))
            b.pipe('metal',[(side*.44,1.019,z),(side*.55,.956,z+.038),
                            (side*.55,.831,z-.012),(side*.43,.765,-1.77)],.034,(.37,.30,.24),sides=7)
        b.pipe('metal',[(side*.20,.66,-1.74),(side*.48,.57,-1.62),(side*.89,.48,-1.48)],
               .046,(.23,.24,.23),sides=7)
    plenum=[]
    for x,ry,rz in [(-.205,.037,.039),(-.169,.057,.062),(-.07,.063,.072),
                     (.085,.060,.068),(.168,.055,.060),(.206,.036,.038)]:
        plenum.append([(x,1.143+ry*cos(i*pi/6),-1.625+rz*sin(i*pi/6)) for i in range(12)])
    b.surface('metal',plenum,(.32,.32,.30))
    for s in [-1,1]:
        b.pipe('metal',[(s*.194,1.143,-1.625),(s*.233,1.119,-1.613),(s*.248,1.082,-1.600)],.031,(.42,.42,.39))
    for x in [-.070,-.012,.046,.104]:
        b.pipe('metal',[(x,1.095,-1.665),(x,1.117,-1.691),(x,1.159,-1.693),(x,1.186,-1.676)],.007,(.45,.45,.41),5)
    # 两只裸露带轮高低错开，圆形端盖前方留出皮带，能看见气缸与变速箱之间的空隙。
    disc('metal',(.012,.794,-1.979),[(.111,.020),(.126,-.015),(.102,-.027),(.061,-.033)],(.49,.48,.43),18)
    disc('metal',(.012,.794,-2.014),[(.040,0),(.031,-.006)],(.29,.30,.29),12)
    disc('metal',(.146,1.017,-1.882),[(.080,.084),(.078,.018),(.066,-.083),(.063,-.116)],(.38,.39,.36))
    disc('metal',(.146,1.017,-2.001),[(.057,.004),(.061,-.011),(.030,-.015)],(.47,.47,.44),14)
    for x,y,r,start,stop in [(.012,.794,.116,pi*.89,pi*1.93),(.146,1.017,.058,-pi*.09,pi*.91)]:
        b.pipe('trim',[(x+r*cos(t),y+r*sin(t),-2.005) for t in np.linspace(start,stop,13)],.008,BLACK,5)
    for x0,y0,x1,y1 in [(-.097,.835,.091,1.032),(.125,.769,.201,1.000)]:
        b.pipe('trim',[(x0,y0,-2.005),(x1,y1,-2.005)],.008,BLACK,5)
    for i in range(6):
        a=i*pi/3
        disc('metal',(.012+.086*cos(a),.794+.086*sin(a),-2.008),[(.011,0),(.010,-.006)],(.23,.24,.23),6)
    for side in [-1,1]:
        b.pipe('trim',[(side*.21,.475,-1.949),(side*.51,.844,-1.957)],.022,BLACK,sides=6)
        block('metal',(side*.365,.855,-1.79),(.18,.156,.18),(.23,.23,.22))
        for j in range(3):
            block('metal',(side*.365,.80+.047*j,-1.872),(.21,.016,.063),(.39,.40,.39))
    b.pipe('metal',[(-.43,.765,-1.77),(-.08,.714,-1.88),(.125,.729,-1.938)],.048,(.37,.30,.24))
    # 尾消声器沿车尾斜向外伸，卷边后的内壁和孔底面能从车后看见。
    a=np.array([.125,.729,-1.938]); axis=np.array([-.634,.277,-.229])
    direction=axis/np.linalg.norm(axis)
    u=np.cross(direction,[0,1,0]);u/=np.linalg.norm(u);v=np.cross(direction,u)
    def ring(offset,radius):
        return [tuple(a+axis*offset+radius*(u*cos(i*pi/6)+v*sin(i*pi/6))) for i in range(12)]
    profile=[(0,.046),(.12,.055),(.16,.063),(.84,.066),(.89,.069),(.92,.065),(1,.058),(1,.045),(.88,.044)]
    b.surface('metal',[ring(t,r) for t,r in profile],(.30,.29,.27))
    panel('trim',ring(.899,.045),BLACK)


def sand_rail(dims):
    length,width,axle,r,belt,roof,front,back = dims
    half,end = width/2,length/2
    roof+=.172
    # 中置座舱至前防撞管收成楔形；后桥、变速箱和减振器外露。
    back = -.91
    cockpit_dims = (*dims[:7],back)
    stations = [(-1.105,.49,.742,1.05),(-.952,.65,.695,.973),(-.486,.68,.373,.905),
                (.24,.676,.358,.882),(.76,.666,.354,.877),(.806,.586,.478,.816)]
    open_cockpit('buggy',cockpit_dims,stations)
    nose = []
    for z,w,lo,hi in [(.74,.602,.833,.978),(1.09,.547,.775,.91),(1.46,.448,.663,.787),(1.76,.265,.554,.656),(1.90,.162,.53,.573)]:
        nose.append([(-w*.8,lo,z),(w*.8,lo,z),(w,lo+.027,z),(w*.82,hi-.022,z),
                     (w*.57,hi,z),(0,hi+.011,z),(-w*.57,hi,z),(-w*.82,hi-.022,z),(-w,lo+.027,z)])
    b.surface('paint',nose,b.paint)
    for s in [-1,1]:
        x=s*half*.77
        b.pipe('trim',[(s*.63,.39,.78),(s*.703,.91,.74),(x,roof-.05,.17),
                       (x,roof-.05,-.69),(s*.63,.83,-1.47),(s*.55,.46,-1.88)],.043,BLACK)
        b.pipe('trim',[(s*.61,.39,-.98),(x,roof-.05,-.69)],.043,BLACK)
        b.pipe('trim',[(s*.59,.49,-1.89),(s*.78,.90,-1.33),(s*.67,.86,-.74)],.035,BLACK)
        b.pipe('trim',[(s*.663,.38,.76),(s*.675,.414,-.464),(s*.652,.706,-.975),(s*.57,.77,-1.84)],.033,BLACK)
        for z in [-axle/2,axle/2]:
            for dz in [-.26,.26]:
                b.pipe('trim',[(s*.28,.40,z+dz),(s*half*.93,r-.025,z)],.025,GREY,sides=6)
                b.pipe('trim',[(s*.45,.58,z+dz*.7),(s*half*.89,r+.07,z)],.021,BLACK,sides=6)
            top=np.array([s*.61,1.065 if z>0 else 1.19,z+(-.38 if z>0 else .54)])
            down=np.array([s*.845,r+.017,z if z>0 else z+.25])
            for mount in [(s*.53,.78,z+(-.48 if z>0 else .47)),(s*.52,.63,z)]:
                b.pipe('trim',[mount,tuple(top)],.030,BLACK,sides=6)
            b.pipe('metal',[tuple(top),tuple(down)],.030,b.chrome,sides=7)
            if z<0:
                direction=(top-down)/np.linalg.norm(top-down)
                u=np.cross(direction,[1,0,0]);u/=np.linalg.norm(u);v=np.cross(direction,u)
                spring=[]
                for j in range(25):
                    t=j/24
                    spring.append(tuple(down+(top-down)*(.29+.62*t)+.053*(u*cos(t*8*pi)+v*sin(t*8*pi))))
                b.pipe('metal',spring,.016,(.34,.35,.35),sides=4)
            else:
                for j in range(5):
                    point=down+(top-down)*(.29+j*.14)
                    b.pipe('trim',[tuple(point),tuple(point+(top-down)*.050)],.050,GREY,sides=7)
        disc('trim',(s*.385,.661,1.57),[(.121,-.05),(.124,.065)],BLACK)
        disc('head',(s*.385,.661,1.57),[(.104,.064),(.101,.079),(.069,.086)],LENS)
        disc('trim',(s*.43,1.145,-1.987),[(.092,.018),(.094,-.038)],BLACK)
        disc('tail',(s*.43,1.145,-1.987),[(.071,-.038),(.068,-.049)],RED)
        b.pipe('trim',[(s*.58,.45,-1.97),(s*.61,.85,-1.96),(s*.53,1.35,-1.80)],.034,BLACK)
    for z,h,w in [(.77,.90,.70),(-.69,roof-.05,.76),(.17,roof-.05,.76),(-1.96,.46,.58)]:
        b.pipe('trim',[(-w,h,z),(w,h,z)],.038,BLACK)
    for s in [-1,1]:
        b.pipe('trim',[(s*.668,.89,-.868),(-s*.762,roof-.05,-.69)],.026,BLACK)
    roof_rings = [[(x*w,y,z) for x,y in [(-1,roof-.028),(1,roof-.028),(.99,roof+.007),
                   (.84,roof+.030),(-.84,roof+.030),(-.99,roof+.007)]] for z,w in [(-.77,.68),(-.68,.79),(.16,.79),(.25,.71)]]
    b.surface('paint',roof_rings,b.paint)
    # 顶管窄于座舱护肩，形成正前和正后都可读的外扩防滚架。
    for batch in b.parts.values():
        for mesh,_ in batch:
            for vertex in mesh.vertices:
                t=max(0,min(1,(vertex.co.y-1.37)/(roof-1.37)))
                vertex.co.x*=1-.237*t
            mesh.update()
            mesh.calc_loop_triangles()
    # 发动机位于后防撞架内，排气尾管开口朝后。
    rear_powertrain()
    plate('trim',(0,.732,-1.106),.89,.365,.016,(.077,.081,.079),radius=.041)
    for i in range(4):
        block('trim',(0,.663+i*.052,-1.118),(.78,.021,.015),(.15,.16,.15))
    plate('trim',(0,.56,-1.985),.50,.165,.035,BLACK,radius=.017)
    for x in [-.145,.145]:
        block('metal',(x,.506,-1.964),(.040,.097,.039),GREY)
    engine = [[(-w,lo,z),(w,lo,z),(w,hi-.035,z),(w*.87,hi,z),(-w*.87,hi,z),(-w,hi-.035,z)]
              for z,w,lo,hi in [(-1.98,.51,1.225,1.337),(-1.75,.565,1.32,1.549),(-1.22,.49,1.34,1.594)]]
    b.surface('paint',engine,b.paint)
    for i in range(3):
        for s in [-1,1]:
            plate('trim',(s*.24,1.306+i*.044,-1.978+i*.033),.35,.018,.032,BLACK,radius=.006)
    for s in [-1,1]:
        for i in range(3):
            plate('trim',(s*.546,1.365+i*.053,-1.491),.394-i*.022,.024,.009,BLACK,side=True,radius=.009)
    b.pipe('trim',[(-.35,.50,1.83),(-.34,.41,1.97),(0,.38,2.01),(.34,.41,1.97),(.35,.50,1.83)],.035,BLACK)
    plate('metal',(0,.43,1.971),.50,.17,.048,(.29,.30,.30),radius=.043)


def undercarriage(dims):
    _, width, axle, r = dims[:4]
    for z in [-axle/2,axle/2]:
        b.pipe('trim',[(-width*.47,r-.042,z),(width*.47,r-.042,z)],.047,BLACK,sides=8)
        housing = [[(x,r-.046+radius*cos(i*pi/4),z+radius*sin(i*pi/4)) for i in range(8)]
                   for x,radius in [(-.16,.066),(-.092,.118),(.074,.123),(.165,.071)]]
        b.surface('trim',housing,(.071,.077,.080))
    for side in [-1,1]:
        block('trim',(side*width*.29,r+.013,0),(.097,.11,axle+.41),BLACK)


def utility_model(kind, dims):
    if kind == 'buggy':
        sand_rail(dims)
        return
    belt = body(kind,dims)
    undercarriage(dims)
    cab(kind,dims,belt)
    if kind == 'pickup':
        bed(dims[1],dims[0])
    elif kind == 'camper':
        coach(dims)
    front_and_rear(kind,dims)
    front_shift,rear_shift={'box':(-.11,.127),'pickup':(-.267,0),'camper':(-.535,0)}[kind]
    shape_overhangs(dims,front_shift,rear_shift)
