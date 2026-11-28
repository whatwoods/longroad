from math import copysign, cos, pi, sin, sqrt
import numpy as np
import build as b

# 从三视图读取纵向剪影。每列依次为半车长比例、半宽比例、翼子板高度、引擎盖或行李厢中线高度。
SECTIONS = {
    'awd': [(-1,.91,.838,.903),(-.91,.98,.94,1.005),(-.66,1,.998,.985),
            (-.42,.990,.982,.984),(-.12,.964,.946,.989),(.28,.966,.928,.986),
            (.57,1,.923,.926),(.79,.984,.859,.830),(.92,.951,.778,.749),(1,.903,.710,.720)],
    'coupe': [(-1,.895,.76,.796),(-.93,.968,.846,.862),(-.76,.999,.880,.916),
              (-.60,1,.888,.951),(-.37,.974,.856,.929),(.18,.969,.855,.952),(.43,.98,.869,.961),
              (.63,1,.882,.932),(.85,.986,.845,.867),(.95,.953,.815,.821),(1,.911,.754,.765)],
    'ev': [(-1,.86,.786,.888),(-.94,.947,.931,.948),(-.77,.993,.960,.975),(-.64,1,.981,.981),
           (-.39,.987,.948,.977),(-.14,.963,.877,.940),(.13,.961,.858,.899),(.45,.988,.890,.868),
           (.64,1,.902,.824),(.81,.973,.817,.755),(.93,.933,.695,.678),(1,.865,.627,.622)],
}
# 纵向窗顶边线，肩线与车顶分别取样以保留掀背、三厢与溜背的差别。
CABINS = {
    'awd': [(-1.49,.808,.976),(-1.29,.772,1.106),(-1.05,.714,1.326),(-.885,.690,1.418),(-.65,.680,1.452),
            (-.26,.673,1.465),(.19,.680,1.460),(.405,.692,1.442),(.575,.721,1.383),(.83,.762,1.213),(1.17,.848,.970)],
    'coupe': [(-1.31,.762,.927),(-1.04,.714,1.086),(-.80,.678,1.261),(-.61,.662,1.330),(-.32,.654,1.350),
              (.11,.660,1.352),(.345,.681,1.335),(.492,.701,1.279),(.715,.742,1.104),(.93,.801,.926)],
    'ev': [(-2.05,.783,.956),(-1.88,.770,1.018),(-1.52,.744,1.158),(-1.14,.713,1.301),(-.78,.694,1.406),
           (-.42,.684,1.468),(-.15,.686,1.479),(.20,.698,1.472),(.48,.718,1.417),(.70,.750,1.326),
           (.945,.786,1.171),(1.34,.848,.889)],
}
CHROME=(.69,.73,.75)
RUBBER=(.045,.048,.05)
AMBER=(.90,.37,.047)
WHITE=(1,.97,.92)
RED=(.87,.105,.080)


def saloon_model(kind, dims):
    length,width,axle,radius = dims[:4]
    half, end = width/2, length/2
    table=np.array(SECTIONS[kind]); keys=table[:,0]*end
    sill={'awd':.20,'coupe':.23,'ev':.15}[kind]
    inset={'awd':.125,'coupe':.115,'ev':.215}[kind]

    def section(z):
        return tuple(np.interp(z,keys,col) for col in table.T[1:])

    def wrapped(z,x,y=None):
        sign=np.sign(z); edge=max(0,(abs(z)-end+.53)/.53)**2
        corner=inset*min(1,abs(x)/half)**3
        shape=0
        if y is not None:
            if sign<0:
                profile=[(.15,-.166),(.27,-.067),(.34,.012),(.40,.018),(.65,.018),(.77,.032),(.87,.010),(.99,-.071)]
            elif kind=='coupe':
                profile=[(.17,-.23),(.29,-.145),(.40,-.034),(.50,-.005),(.63,.006),(.75,.029),(.85,-.008)]
            elif kind=='awd':
                profile=[(.18,-.082),(.256,.032),(.35,.027),(.48,.004),(.55,.034),(.66,.015),(.79,-.052)]
            else:
                profile=[(.13,-.042),(.21,.029),(.33,-.046),(.45,-.024),(.56,.051),(.65,.040),(.79,-.064)]
            shape=np.interp(y,*zip(*profile))
        return z+sign*edge*(shape-corner)

    def outer_width(z,y):
        w,shoulder,_=section(z)
        t=min(1,max(0,(y-sill)/(shoulder-sill)))
        d=min(abs(z-axle/2),abs(z+axle/2))
        fender=max(0,1-(d/(radius+.33))**2)**2
        if kind=='ev':
            profile=[(0,.915),(.085,.976),(.21,.986),(.31,.960),(.43,.930),(.56,.928),(.72,.971),(.84,1.005),(.92,.997),(1,.923)]
            flare=.062
        elif kind=='awd':
            profile=[(0,.902),(.10,.952),(.24,.960),(.39,.980),(.50,.998),(.55,.989),(.64,.974),(.83,1.000),(.92,1.007),(1,.945)]
            flare=.050
        else:
            profile=[(0,.895),(.11,.935),(.26,.958),(.55,.969),(.72,.992),(.82,1.012),(.915,.994),(1,.926)]
            flare=.045
        return w*half*(np.interp(t,*zip(*profile))+flare*fender*sin(pi*t)**.74)

    arch=radius+.045
    stations=set(keys)
    for hub in [-axle/2,axle/2]:
        stations.update(hub+arch*cos(i*pi/12) for i in range(13))
        stations.update([hub-arch-.017,hub+arch+.017])
    rings=[]
    for z in sorted(stations):
        w, shoulder, crown=section(z)
        d=min(abs(z-axle/2),abs(z+axle/2))
        opening=radius+sqrt(max(0,arch**2-d**2)) if d<=arch+1e-7 else sill
        shoulder=max(opening+.047,shoulder)
        heights=[opening+(shoulder-opening)*t for t in [0,.086,.215,.31,.43,.54,.64,.73,.84,.92,1]]
        side=[(.77*half,sill),(.77*half,opening)] + [(outer_width(z,y),y) for y in heights]
        side += [(w*half*.843,shoulder+.021),(w*half*.715,.44*shoulder+.56*crown+.023),
                 (w*half*.505,.23*shoulder+.77*crown+.017)]
        outline=side+[(0,crown+.018)]+[(-x,y) for x,y in reversed(side)]
        rings.append([(x,y,wrapped(z,x,y)) for x,y in outline])
    n=len(rings[0])
    vertices=[p for ring in rings for p in ring]
    faces=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i)
           for j in range(len(rings)-1) for i in range(n)]
    # 端面的中线向外凸，格栅、保险杠和牌照都贴在同一曲面。
    for j,direction in [(0,-1),(len(rings)-1,1)]:
        ring=rings[j]; previous=list(range(j*n,(j+1)*n))
        cy=(max(y for x,y,z in ring)+sill)/2
        for scale in (.82,.62,.42,.21):
            inner=[]
            for x,y,_ in ring:
                inner.append(len(vertices))
                vertices.append((x*scale,cy+(y-cy)*scale,wrapped(direction*end,x*scale,cy+(y-cy)*scale)))
            faces.extend((previous[i],previous[(i+1)%n],inner[(i+1)%n],inner[i]) for i in range(n))
            previous=inner
        faces.append(tuple(previous))
    b.mesh('paint',vertices,faces,b.paint,smooth=True)

    def face(group, outline, direction, color, offset=.008):
        z=direction*end
        b.fascia(group, outline, z, direction, color, lambda x,y: wrapped(z,x,y), offset, .022,
                 [.256,.34,.40,.48,.55,.65,.77,.87])

    def rectangle(group,x0,x1,y0,y1,direction,color,offset=.008):
        face(group,[(x0,y0),(x1,y0),(x1,y1),(x0,y1)],direction,color,offset)

    def line(group,pts,rad,color):
        b.pipe(group,pts,rad,color,6)

    anchors=CABINS[kind]
    stations=anchors
    def sidepoint(row, fraction, sign):
        z,top_x,top_y=row
        side_y=min(top_y-.004,section(z)[1]+(.021 if kind=='ev' else .010))
        return (sign*((.942*half)*(1-fraction)+top_x*fraction+.017*sin(pi*fraction)),
                side_y+(top_y-side_y)*fraction,z)
    def roof(row,u):
        z,x,y=row
        return (x*u,y+(.052 if kind=='awd' else .046 if kind=='coupe' else .062)*(1-u*u),z)
    for i,(a,c) in enumerate(zip(stations,stations[1:])):
        mid=(a[0]+c[0])/2
        glass=(mid<(-.91 if kind=='awd' else -.66) or mid>(.535 if kind=='awd' else .42) or kind=='ev')
        def roof_patch(u,v):
            return tuple(np.array(roof(a,2*u-1))*(1-v)+np.array(roof(c,2*u-1))*v)
        if glass:
            b.panel('glass',roof_patch,.032,.968,0,1,(.43,.52,.54),rows=1,cols=8)
            for start,stop in [(0,.032),(.968,1)]:
                b.panel('paint',roof_patch,start,stop,0,1,b.paint,rows=1,cols=1)
        else:
            b.panel('paint',roof_patch,0,1,0,1,b.paint,rows=1,cols=8)
        for sign in [-1,1]:
            def window(u,v):
                return tuple(np.array(sidepoint(a,v,sign))*(1-u)+np.array(sidepoint(c,v,sign))*u)
            b.panel('glass',window,0,1,0,1,(.43,.52,.54),rows=2,cols=2)
    for sign in [-1,1]:
        rail=[sidepoint(s,1,sign) for s in stations]
        belt=[sidepoint(s,.015,sign) for s in stations]
        bright=kind=='coupe'
        line('metal' if bright else 'trim',belt,.016,CHROME if bright else RUBBER)
        line('metal' if bright else 'paint',rail,.022,CHROME if bright else b.paint)
        line('paint',rail[:4],.033 if kind!='ev' else .024,b.paint)
        line('paint',rail[-2:],.029,b.paint)
        pillar_z=-.35 if kind=='coupe' else -.18
        def at(z,v):
            row=(z,np.interp(z,[s[0] for s in stations],[s[1] for s in stations]),
                 np.interp(z,[s[0] for s in stations],[s[2] for s in stations]))
            return sidepoint(row,v,sign)
        line('metal' if bright else 'trim',[at(pillar_z,0),at(pillar_z-.04,1)],
             .014 if bright else .033,CHROME if bright else RUBBER)
        if kind=='ev':
            line('trim',[at(-1.15,0),at(-.96,1)],.031,RUBBER)
        front_door=.66 if bright else .91
        rear_door=-.44 if bright else -.12
        for top_z,foot_z in [(front_door,front_door+.02),(rear_door,rear_door+.02)] + ([] if bright else [(-1.13,-.78)]):
            path=[(sill+.078,foot_z),(.42,foot_z),(.69,top_z-.018),(section(top_z)[1]-.025,top_z)]
            if top_z<-.9:
                path=[(sill+.085,foot_z),(.43,foot_z-.06),(.65,top_z+.065),(.78,top_z-.065),(section(top_z)[1]-.025,top_z)]
            p=[]
            for y in np.linspace(path[0][0],path[-1][0],19):
                z=np.interp(y,*zip(*path))
                p.append((sign*(outer_width(z,y)+.009),y,z))
            line('trim',p,.0065,(.11,.105,.099))
        handle_z=[rear_door+.13] if bright else [rear_door+.12,-1.04]
        for z in handle_z:
            y=section(z)[1]-.083
            b.box('metal' if bright else 'trim',(sign*(outer_width(z,y)+.017),y,z),
                  (.026,.027 if kind=='ev' else .039,.195), CHROME if bright else (.18,.19,.20),0)
        line('metal' if bright else 'trim',[(sign*(outer_width(z,sill+.073)+.012),sill+.073,z)
              for z in [-axle/2+arch+.025,0,axle/2-arch-.025]],.021,CHROME if bright else RUBBER)
        zm=.68 if bright else .82
        line('trim',[(sign*half*.88,.99,zm),(sign*(half+.075),1.04,zm)],.029,RUBBER)
        b.door_mirror('metal' if bright else 'paint',sign,(half+.09,1.058,zm-.032),
                      (.176,.100,.170),.72 if bright else .81,CHROME if bright else b.paint)

    # 轮拱外圈与门槛共用外板的横向曲率，凸肩在轮胎前后逐渐收回车门。
    for sign in [-1,1]:
        for hub in (-axle/2,axle/2):
            arch_skin=[]
            for t,leg in [(0.,sill+.055-radius),(0.,-.054)]+[(t,0.) for t in np.linspace(0,pi,23)]+[(pi,-.054),(pi,sill+.055-radius)]:
                row=[]
                for dr,dx in [(0,-.016),(.001,.006),(.016,.014),(.042,.006),(.062,-.009)]:
                    r=arch+dr;z=hub+r*cos(t);y=radius+r*sin(t)+leg
                    row.append((sign*(outer_width(z,y)+dx),y,z))
                arch_skin.append(row)
            b.surface('paint',arch_skin,b.paint,closed=False)
        if kind=='ev':
            rocker=[]
            for z,lift in [(-.99,.080),(-.82,.046),(-.38,.019),(.25,.009),(.70,.022),(.98,.067)]:
                row=[]
                for y,dx in [(sill+.005,-.012),(sill+.030,.022),(sill+.086+lift,.011),(sill+.112+lift,-.013)]:
                    row.append((sign*(outer_width(z,y)+dx),y,z))
                rocker.append(row)
            b.surface('trim',rocker,(.13,.14,.15),closed=False)
        if kind=='coupe':
            for end_sign in [-1,1]:
                tail=end_sign*end
                line('metal',[(sign*x,.42+h,wrapped(tail,sign*x,.42+h)+end_sign*(.059-setback))
                            for x,h,setback in [(.67,0,0),(.78,.002,0),(.83,.004,.05),(.85,.007,.14),(.847,.013,.23)]],.032,CHROME)
    for end_sign in [-1,1]:
        if kind=='coupe' and end_sign==1:
            continue
        z0=end_sign*end
        bumper=[]
        for x in np.linspace(-.87*half,.87*half,19):
            row=[]
            arch_lift=.052*(abs(x)/half)**2
            levels=([(.19,-.013),(.239,.018),(.268,.036),(.39,.018),(.42,-.014)] if kind!='awd'
                    else [(.225,-.012),(.277,.035),(.32,.052),(.394,.026),(.418,-.009)])
            for y,dz in levels:
                yy=y+arch_lift
                row.append((x,yy,wrapped(z0,x,yy)+end_sign*dz))
            bumper.append(row)
        b.surface('trim' if kind=='ev' else 'paint',bumper,(.13,.14,.15) if kind=='ev' else b.paint,closed=False)
    if kind in ('awd','coupe'):
        x=.47 if kind=='awd' else .44;y=.238
        for r,dz,col in [(.079,.026,(.53,.55,.55)),(.058,.033,(.055,.06,.06))]:
            face('metal',[(x+r*cos(i*pi/9),y+r*sin(i*pi/9)) for i in range(18)],-1,col,dz)
    # 玻璃后方留出深色座椅和仪表台，避免沿侧窗直接透到另一侧车漆。
    for z in [-.68,.27]:
        for x in [-.38,.38]:
            rings=[]
            for y,w,d in [(.85,.17,.095),(.98,.195,.083),(1.045,.16,.070),(1.06,.10,.055),
                          (1.085,.094,.050),(1.16,.087,.044),(1.18,.06,.035)]:
                ring=[]
                for i in range(12):
                    a=2*pi*i/12
                    ring.append((x+w*copysign(abs(cos(a))**.56,cos(a)),y,
                                 z-.16*(y-.85)+d*copysign(abs(sin(a))**.56,sin(a))))
                rings.append(ring)
            b.surface('cabin',rings,(.25,.27,.28))
    b.box('cabin',(0,.943,.68),(1.42,.085,.27),(.19,.20,.21),.016)
    b.box('cabin',(0,.952,-.87),(1.38,.048,.30),(.15,.15,.15),0)
    rim=[(.37+.135*cos(a),1.01+.113*sin(a),.43+.05*sin(a)) for a in np.arange(21)*pi/10]
    line('trim',rim,.015,RUBBER)
    for u in [-1,1]:
        line('trim',[(.37,1.007,.43),(.37+u*.125,1.033,.442)],.012,RUBBER)
    # 车窗底部和 C 柱有实体包边，正对风挡时能区分窗框和天空。
    for row in [stations[0],stations[-1]]:
        line('trim',[roof(row,u) for u in np.linspace(-1,1,13)],.018,RUBBER)
    for sign in [-1,1]:
        a,z=anchors[3],anchors[0]
        def pillar(u,v):
            roof_edge=np.array(sidepoint(a,1,sign))
            lip=np.array(sidepoint(z,.04,sign))
            pt=lip*(1-v)+roof_edge*v
            pt[0]+=sign*.008
            pt[2]+=u*(.115 if kind=='ev' else .105)
            return tuple(pt)
        b.panel('paint',pillar,0,1,0,1,b.paint,rows=2,cols=1)

    if kind=='awd':
        face('trim',[(-.47,.63),(.47,.63),(.41,.78),(-.41,.78)],1,RUBBER,.02)
        rectangle('trim',-.50,.50,.31,.51,1,RUBBER)
        for y in (.351,.412,.472,.680,.730):
            w=.485 if y<.6 else .41
            rectangle('trim',-w,w,y,y+.014,1,(.18,.19,.19),.030)
        for sign in [-1,1]:
            rectangle('head',sign*.48,sign*.79,.63,.78,1,WHITE,.026)
            rectangle('metal',sign*.77,sign*.85,.63,.77,1,AMBER,.03)
            rectangle('trim',sign*.64,sign*.79,.34,.48,1,RUBBER,.025)
            rectangle('tail',sign*.53,sign*.81,.57,.78,-1,RED,.022)
            rectangle('metal',sign*.56,sign*.79,.53,.60,-1,AMBER,.027)
            rectangle('metal',sign*.47,sign*.55,.53,.60,-1,(.74,.75,.70),.027)
            b.surface('paint',[[(sign*.64+dx,y,z) for dx,z in
                       [(-.057,rear),(.057,rear),(.057,nose_z),(-.057,nose_z)]]
                       for y,rear,nose_z in [(.92,-2.00,-1.74),(1.05,-2.08,-1.80),(1.25,-2.04,-1.88)]],b.paint)
            b.box('trim',(sign*.82,.28,-axle/2-.36),(.24,.28,.035),RUBBER,0)
        b.box('paint',(0,1.275,-1.99),(1.47,.078,.27),b.paint,.024)
        scoop=[]
        for z,w,base,h in [(1.07,.27,.953,.022),(1.17,.325,.950,.093),(1.39,.345,.919,.130),(1.53,.308,.896,.111)]:
            scoop.append([(-w,base,z),(-w*.90,base+.80*h,z),(-w*.69,base+h,z),(0,base+1.05*h,z),
                          (w*.69,base+h,z),(w*.90,base+.80*h,z),(w,base,z)])
        b.surface('paint',scoop,b.paint)
        b.box('trim',(0,.951,1.540),(.492,.062,.029),RUBBER,.008)
        for sign in [-1,1]:
            for z in [1.25,1.31,1.37]:
                b.box('trim',(sign*.55,.951-.16*(z-1.25),z),(.14,.012,.032),RUBBER,.004)
    elif kind=='coupe':
        rectangle('trim',-.82,.82,.49,.73,1,RUBBER,.013)
        for y in [.53,.575,.62,.665,.711]:
            rectangle('metal',-.46,.46,y,y+.009,1,CHROME,.025)
        for sign in [-1,1]:
            for x in [.52,.72]:
                for grp,r,depth,col in [('metal',.101,.032,CHROME),('head',.087,.048,WHITE)]:
                    face(grp,[(sign*x+r*cos(j*pi/8),.617+r*sin(j*pi/8)) for j in range(16)],1,col,depth)
            rectangle('metal',sign*.47,sign*.79,.52,.72,-1,CHROME)
            rectangle('tail',sign*.485,sign*.775,.529,.62,-1,RED,.018)
            rectangle('metal',sign*.485,sign*.775,.629,.71,-1,AMBER,.018)
            b.box('trim',(sign*.43,.407,end+.060),(.068,.18,.13),RUBBER,.012)
        for direction in [-1,1]:
            line('metal',[(x,.42,wrapped(direction*end,x,.42)+direction*.059)
                          for x in [-.82,-.58,0,.58,.82]],.035,CHROME)
    else:
        face('trim',[(-.79,.19),(.79,.19),(.731,.27),(.58,.395),(-.58,.395),(-.731,.27)],1,RUBBER,.044)
        for sign in [-1,1]:
            face('head',[(sign*.40,.54),(sign*.65,.56),(sign*.84,.645),
                         (sign*.81,.59),(sign*.65,.526),(sign*.44,.51)],1,WHITE,.018)
            # 灯条随尾门外拱转折，各段的外表面都比钣金靠后。
            lamp=[]
            for x in (0,.16,.32,.48,.64,.72,.81):
                lo=np.interp(x,[0,.64,.81],[.752,.744,.755])
                hi=np.interp(x,[0,.65,.81],[.782,.783,.758])
                zl=wrapped(-end,x,lo)-.027;zh=wrapped(-end,x,hi)-.027
                lamp.append([(sign*x,lo,zl),(sign*x,hi,zh),(sign*x,hi,zh+.023),(sign*x,lo,zl+.023)])
            b.surface('tail',lamp,RED,smooth=False)
        for sign in [-1,1]:
            face('trim',[(sign*.64,.28),(sign*.77,.30),(sign*.81,.50),(sign*.76,.47)],1,RUBBER,.016)
        for y in (.275,.325):
            rectangle('trim',-.55,.55,y,y+.012,1,(.20,.20,.21),.026)
        face('trim',[(-.72,.23),(.72,.23),(.61,.39),(-.61,.39)],-1,RUBBER)
