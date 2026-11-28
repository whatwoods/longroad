"""Register glazing and lenses whose separate 3D parts must line up with the photo."""
import cv2
import numpy as np

# Reference boxes are in 522 x 174 annotation coordinates. Target boxes delimit a
# semantic component on the real mesh, in normalized top-left projection coordinates.
CAMPER_GLASS = {
    0: [
        ((16,59,98,89),(.13,.28,.88,.66)),
    ],
    1: [
        ((175,33,207,51),(.15,.07,.33,.245)),
        ((157,61,207,93),(.13,.30,.40,.65)),
        ((222,52,277,84),(.39,.22,.62,.49)),
        ((334,52,386,84),(.74,.22,.95,.49)),
    ],
    2: [
        ((455,51,503,82),(.31,.21,.83,.48)),
    ],
}
# Ranges capture complete lamp units, including the amber/clear separator.
LENSES = {
    'D': [(406,64,421,96),(501,64,516,96)],
    'ev': [(411,74,505,82)],
    'B': [(414,77,426,99),(498,77,509,99)],
    'box': [(409,80,420,102),(506,80,517,102)],
    'camper': [(415,94,426,120),(502,94,512,120)],
    'pickup': [(413,68,424,96),(504,68,516,96)],
    'awd': [(407,78,433,94),(487,78,514,94)],
    'classic': [(407,80,425,103),(497,80,515,103)],
    'gt': [(418,80,450,88),(479,80,512,88)],
}


def reference_shape(rgb, box, mode):
    h,w=rgb.shape[:2]
    l,t,r,b=np.rint(np.array(box)*[w/522,h/174,w/522,h/174]).astype(int)
    patch=rgb[t:b,l:r].astype(np.float32)
    if mode=='glass':
        selected=patch.max(axis=2)<151
    else:
        red,green,blue=patch.transpose(2,0,1)
        selected=(red>1.33*green)&(red>1.24*blue)&(red>27)
    mask=np.uint8(selected)*255
    mask=cv2.morphologyEx(mask,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
    contours,_=cv2.findContours(mask,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    if not contours: return None
    largest=max(cv2.contourArea(c) for c in contours)
    keep=[c for c in contours if cv2.contourArea(c)>max(3,largest*.12)]
    mask.fill(0)
    cv2.drawContours(mask,keep,-1,255,cv2.FILLED)
    if mode=='lens':
        # A housing is continuous even when a clear or amber separator splits its red lens.
        ys,xs=np.where(mask!=0)
        for x in np.unique(xs):
            y=ys[xs==x]
            mask[y.min():y.max()+1,x]=255
    full=np.zeros((h,w),np.uint8)
    full[t:b,l:r]=mask
    return full


def target_shape(layer, part, box, lens):
    h,w=layer.shape
    l,t,r,b=np.array(box)*[w,h,w,h]
    piece=np.uint8(layer==part)*255
    # Select entire connected parts by centroid. A physical window can drift past
    # a search edge after rebaking geometry; clipping there would duplicate its rim.
    piece=cv2.morphologyEx(piece,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    n,labels,stats,centers=cv2.connectedComponentsWithStats(piece)
    hits=[i for i in range(1,n) if l<=centers[i,0]<=r and t<=centers[i,1]<=b]
    if not hits: return None
    largest=max(stats[i,cv2.CC_STAT_AREA] for i in hits)
    keep=[i for i in hits if stats[i,cv2.CC_STAT_AREA]>max(3,largest*.09)]
    mask=np.uint8(np.isin(labels,keep))*255
    if lens:
        ys,xs=np.where(mask)
        for x in np.unique(xs):
            yy=ys[xs==x]
            mask[yy.min():yy.max()+1,x]=255
    return mask

def resample_feature(rgb, source, target):
    """Match the outline per column so a curved ribbon stays on a curved light."""
    ty,tx=np.where(target!=0)
    sy,sx=np.where(source!=0)
    x0,x1=tx.min(),tx.max()
    mx=np.interp(np.arange(x0,x1+1),[x0,x1],[sx.min(),sx.max()])
    source_min=np.full(source.shape[1],np.inf)
    source_max=np.full(source.shape[1],-np.inf)
    np.minimum.at(source_min,sx,sy);np.maximum.at(source_max,sx,sy)
    target_min=np.full(target.shape[1],np.inf)
    target_max=np.full(target.shape[1],-np.inf)
    np.minimum.at(target_min,tx,ty);np.maximum.at(target_max,tx,ty)
    cols=np.unique(sx)
    a=np.interp(mx,cols,source_min[cols])
    b=np.interp(mx,cols,source_max[cols])
    y0,y1=ty.min(),ty.max()
    xmap=np.broadcast_to(mx[None,:],(y1-y0+1,x1-x0+1)).astype(np.float32)
    keep=np.unique(tx)
    t=np.interp(np.arange(x0,x1+1),keep,target_min[keep])
    bottom=np.interp(np.arange(x0,x1+1),keep,target_max[keep])
    frac=(np.arange(y0,y1+1)[:,None]-t)/np.maximum(bottom-t,1)
    ymap=(a+np.clip(frac,0,1)*(b-a)).astype(np.float32)
    return (slice(y0,y1+1),slice(x0,x1+1)),cv2.remap(rgb,xmap,ymap,cv2.INTER_LINEAR)


def super_intake_coordinates(xgrid, ygrid, bounds, reference_size):
    """Tie the photographed honeycomb and rocker corners to the two physical inserts."""
    height,width=xgrid.shape
    photo_width,photo_height=reference_size
    # The six vertices of the intake lip and two rocker ends in local Z/Y,
    # each paired with its landmark on the 522 x 174 reference contact sheet.
    marks=[
        (-.59,.62,289.5,81.9),(-.90,.68,305.2,79.5),(-1.03,.68,311.3,78.9),
        (-.97,.58,307.0,84.6),(-.68,.27,291.5,106.6),(-.48,.35,279.4,98.8),
        (-.36,.18,275.5,115.6),(-.97,.19,322.3,116.4),
    ]
    z0,z1=bounds[2]
    y0,y1=bounds[1]
    knots=[((z1-z)/(z1-z0)*(width-1),(y1-y)/(y1-y0)*(height-1)) for z,y,_,_ in marks]
    sources=[(x*photo_width/522,y*photo_height/174) for _,_,x,y in marks]
    # Keep the wheels, beltline and the leading edge of the door in their
    # original registration. Only the painted quarter and inner insert stretch.
    anchors=[(202,83),(290,83),(365,83),(436,83),(436,148),(436,225),(436,295),
             (374,295),(303,295),(202,295),(202,225),(202,148)]
    return fit_landmarks(xgrid,ygrid,knots,sources,anchors)


def front_landmarks(id,xgrid,ygrid,bounds,reference_size):
    # 实体灯框、辅助灯、进气口的 X/Y 与参考三视图中同一点的像素坐标。
    height,width=xgrid.shape
    pw,ph=reference_size
    if id=='C':
        center=66.8
        marks=[
            (.474,.839,93.2,90.1),(.713,.838,110.8,90.1),(.713,.686,110.8,102.2),(.474,.683,93.2,102.2),
            (.278,.821,85.5,93.1),(.365,.734,91.3,99.2),(.278,.647,85.5,105.4),(.191,.734,79.6,99.2),
            (.528,.469,98.6,115.1),(.752,.457,111.3,115.1),(.745,.324,110.8,122.2),(.52,.319,100.0,122.2),
            (.391,.542,93.5,109.1),(.451,.306,96.2,124.9),(.255,.500,85.0,110.8),(.255,.373,85.0,119.9),
        ]
        anchors=[(15,125),(75,125),(128,125),(181,125),(241,125),(241,181),(241,237),(241,286),
                 (181,286),(128,286),(75,286),(15,286),(15,237),(15,181)]
    else:
        center=61.1
        marks=[
            (.521,.535,92.0,94.1),(.600,.585,96.2,90.2),(.775,.666,104.8,86.3),
            (.851,.695,109.1,84.5),(.858,.680,109.9,85.9),(.832,.619,108.3,90.8),
            (.723,.571,103.4,93.6),(.554,.530,94.4,95.0),
            (0,.526,61.1,95.0),(.340,.499,80.1,96.6),(.581,.418,93.3,100.8),
            (.682,.293,99.7,110.4),(.650,.232,97.8,113.5),(.305,.211,79.7,115.0),(0,.208,61.1,115.5),
            (.781,.235,106.1,114.7),(.826,.229,109.0,115.1),(.853,.239,110.2,114.4),
            (.854,.337,109.9,109.1),(.816,.470,107.8,101.4),(.796,.491,105.8,99.8),
            (.757,.462,104.1,101.6),(.754,.407,104.1,104.8),(.767,.322,104.9,110.0),
        ]
        anchors=[(x,y) for x in [1,62,128,194,width-2] for y in [2,93,height-2]]
    x0,x1=bounds[0];y0,y1=bounds[1]
    knots=[];sources=[]
    for x,y,px,py in marks:
        for side in ([1] if x==0 else [-1,1]):
            knots.append(((side*x-x0)/(x1-x0)*(width-1),(y1-y)/(y1-y0)*(height-1)))
            sources.append(((center+side*(px-center))*pw/522,py*ph/174))
    return fit_landmarks(xgrid,ygrid,knots,sources,anchors)


def fit_landmarks(xgrid,ygrid,knots,sources,anchors):
    """Fit registered image landmarks without moving the edge of an insert."""
    height,width=xgrid.shape
    for x,y in anchors:
        knots.append((x,y))
        sources.append((xgrid[y,x],ygrid[y,x]))
    knots=np.asarray(knots,np.float32)
    displacements=np.asarray(sources,np.float32)-np.array([
        (cv2.getRectSubPix(xgrid,(1,1),tuple(k))[0,0],cv2.getRectSubPix(ygrid,(1,1),tuple(k))[0,0])
        for k in knots])
    triangulation=cv2.Subdiv2D((0,0,width,height))
    for point in knots:
        triangulation.insert(tuple(map(float,point)))
    deltas=np.zeros((height,width,2),np.float32)
    for triangle in triangulation.getTriangleList().reshape(-1,3,2):
        distances=np.linalg.norm(triangle[:,None,:]-knots[None,:,:],axis=2)
        if distances.min(axis=1).max()>.01: continue
        indices=distances.argmin(axis=1)
        l,t,w,h=cv2.boundingRect(triangle)
        iy,ix=np.mgrid[t:t+h,l:l+w].astype(np.float32)
        mask=np.zeros((h,w),np.uint8)
        cv2.fillConvexPoly(mask,np.rint((triangle-[l,t])*16).astype(np.int32),1,shift=4)
        transform=cv2.getAffineTransform(triangle,displacements[indices])
        delta=np.stack((ix,iy),axis=2)@transform[:,:2].T+transform[:,2]
        deltas[t:t+h,l:l+w][mask!=0]=delta[mask!=0]
    return xgrid+deltas[:,:,0],ygrid+deltas[:,:,1]


def buggy_rear(rgb, layer, mat):
    # 百叶和灯具各有实体网格；罩面只采样它自己的漆色和折边。
    scale=np.array([rgb.shape[1]/522,rgb.shape[0]/174])
    hood=np.zeros(rgb.shape[:2],np.uint8)
    corners=[(425,72),(435.5,55.8),(439,54.8),(477,54.8),(481,56.2),(490,72),(488,73.6),(427,73.6)]
    cv2.fillPoly(hood,[np.rint(np.array(corners)*scale).astype(np.int32)],255)
    target=target_shape(layer,mat['paint'],(.22,.18,.78,.47),False)
    if target is None:
        raise ValueError('buggy rear: engine cover missing')
    contour=max(cv2.findContours(target,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)[0],key=cv2.contourArea)
    target.fill(0)
    cv2.drawContours(target,[contour],0,255,cv2.FILLED)
    slats=np.uint8((rgb[:,:,0]<123)&(hood!=0))*255
    slats=cv2.dilate(slats,np.ones((3,3),np.uint8)) & hood
    entries=[(cv2.inpaint(rgb,slats,3,cv2.INPAINT_TELEA),hood,target,mat['paint'])]
    for box,search in [((431,73,441,82),(.12,.30,.48,.61)),((474,73,484,82),(.52,.30,.88,.61))]:
        source=reference_shape(rgb,box,'lens')
        lamp=target_shape(layer,mat['tail'],search,True)
        if source is None or lamp is None:
            raise ValueError('buggy rear: tail lens missing')
        entries.append((rgb,source,lamp,mat['tail']))
    image=np.zeros((*layer.shape,3),np.uint8)
    alpha=np.zeros(layer.shape,np.uint8)
    for photo,original,part,material in entries:
        region,pixels=resample_feature(photo,original,part)
        active=(part[region]!=0)&(layer[region]==material)
        image[region][active]=pixels[active]
        alpha[region][active]=255
    return image,alpha


# Native source pixels trace the left lens; the paired right lens is at the
# mirrored coordinate around each photographed vehicle's own centreline.
FRONT_OPTICS = {
    'D': (566,[(52,400),(53,383),(57,367),(61,358),(67,355),(76,353),
        (86,355),(102,361),(117,368),(132,376),(139,381),(145,390),(150,403),
        (157,422),(157,427),(136,425),(115,421),(96,419),(79,415),(66,411),(56,406)]),
    'open': (531,[(63,368),(64,359),(71,352),(84,349),(96,349),(118,354),
        (138,364),(151,373),(156,382),(154,388),(143,390),(123,392),(93,389),
        (74,386),(66,381)]),
    'ev': (529,[(58,359),(78,365),(109,372),(137,380),(157,384),(154,388),
        (145,393),(137,394),(111,390),(87,386),(71,382),(64,378),(60,371)]),
}


def front_optics(id, rgb, layer, head):
    mirror,lens_outline=FRONT_OPTICS[id]
    lens_outline=np.asarray(lens_outline)
    height,width=layer.shape
    h,w=rgb.shape[:2]
    scale=np.array([w/2172,h/724])
    erased=np.zeros((h,w),np.uint8)
    features=[]
    # The atlas has fewer samples than the reference. Retain the contrast of the
    # reflector fluting and dark bulb centres through downsampling.
    detail=cv2.addWeighted(rgb,1.64,cv2.GaussianBlur(rgb,(0,0),1.6),-.64,0)
    for fog in ((False,True) if id=='D' else (False,)):
        y0,y1=(.69,.91) if fog else (.39,.70)
        band=np.zeros_like(layer)
        t,b=round(height*y0),round(height*y1)
        # The body and the amber strip can partially cover the emitter in the
        # depth-sorted triangle mask. Both sides share the same physical outline.
        band[t:b,:width//2]=np.uint8((layer[t:b,:width//2]==head)|
                                     (layer[t:b,::-1][:,:width//2]==head))*255
        points=cv2.findNonZero(band)
        if points is None: raise ValueError(f'{id} front: missing projected fog/head optic')
        blank=np.zeros_like(layer)
        if id=='ev':
            # The light ribbon bends downward and back up. A convex hull would
            # drag the LEDs onto the painted area between the two ends.
            for x in np.where(band.any(axis=0))[0]:
                rows=np.where(band[:,x])[0]
                blank[rows.min():rows.max()+1,x]=255
        else:
            cv2.fillConvexPoly(blank,cv2.convexHull(points),255)
        for right in (False,True):
            source=np.zeros_like(erased)
            if fog:
                x=480 if right else 85.7
                center=tuple(np.rint(np.array([x,514.7])*scale).astype(int))
                radius=tuple(np.rint(np.array([11.4,11.8])*scale).astype(int))
                cv2.ellipse(source,center,radius,0,0,360,255,-1)
                cv2.ellipse(erased,center,tuple(np.rint(20.5*scale).astype(int)),0,0,360,255,-1)
            else:
                outline=lens_outline.copy()
                if right: outline[:,0]=mirror-outline[:,0]
                cv2.fillPoly(source,[np.rint(outline*scale).astype(np.int32)],255)
                erased|=cv2.dilate(source,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7)))
            target=np.ascontiguousarray(blank[:,::-1]) if right else blank
            region,pixels=resample_feature(detail,source,target)
            features.append((region,pixels,target[region]))
    return erased,features


def aligned_features(id,view,rgb,surface,layer,mat,bounds):
    entries=[]
    if id=='camper':
        for source,target in CAMPER_GLASS[view]:
            entries.append((source,target,'glass','glass'))
        if view==1:
            # The entrance includes its own framed dark pane, handle and folding step.
            z0,z1=bounds[2]
            y0,y1=bounds[1]
            target=((z1+.783)/(z1-z0),(y1-2.33)/(y1-y0),
                    (z1+1.437)/(z1-z0),(y1-.510)/(y1-y0))
            entries.append(((280,44,312,136),target,'door','metal'))
    if view==2 and id in LENSES:
        lenses=LENSES[id]
        limits=[(.06,.24,.43,.75),(.57,.24,.94,.75)] if len(lenses)==2 else [(.05,.32,.95,.68)]
        for source,target in zip(lenses,limits):
            entries.append((source,target,'lens','tail'))
        if id=='D':
            entries.append(((446,41,476,47),(.32,.07,.67,.20),'lens','tail'))
            entries.append(((414,118,429,124),(.05,.73,.39,.9),'lens','tail'))
            entries.append(((492,118,507,124),(.61,.73,.95,.9),'lens','tail'))
    if id in FRONT_OPTICS and view==0:
        erased,features=front_optics(id,rgb,layer,mat['head'])
    else:
        erased=np.zeros(rgb.shape[:2],np.uint8)
        features=[]
    for source_box,target_box,mode,part in entries:
        if mode=='door':
            source=np.zeros_like(erased); target=np.zeros_like(layer)
            s=np.rint(np.array(source_box)*([rgb.shape[1]/522,rgb.shape[0]/174]*2)).astype(int)
            t=np.rint(np.array(target_box)*([layer.shape[1],layer.shape[0]]*2)).astype(int)
            # Index boxes are half-open; clamp for slight changes to the actual bounds.
            source[s[1]:s[3],s[0]:s[2]]=255
            target[t[1]:t[3],t[0]:t[2]]=255
        else:
            source=reference_shape(rgb,source_box,mode)
            target=target_shape(layer,mat[part],target_box,mode=='lens')
        if source is None or target is None or not np.any(source) or not np.any(target):
            raise ValueError(f'{id} {view}: missing {mode} inside {source_box} / {target_box}')
        erase_radius=8 if mode=='lens' else 6
        kernel=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(erase_radius*2+1,)*2)
        erased|=cv2.dilate(source,kernel)
        if mode=='glass':
            target=cv2.dilate(target,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
            source=cv2.dilate(source,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
        region,colours=resample_feature(rgb,source,target)
        features.append((region,colours,target[region]))
    if features:
        # Continue body colours beyond the silhouette before repairing a removed
        # edge lamp. Otherwise Telea draws white studio pixels into the paint.
        valid=(surface>128)&(erased==0)
        _,nearest=cv2.distanceTransformWithLabels(np.uint8(~valid),cv2.DIST_L2,5,
                                                  labelType=cv2.DIST_LABEL_PIXEL)
        palette=np.zeros((nearest.max()+1,3),np.uint8)
        palette[nearest[valid]]=rgb[valid]
        extended=rgb.copy()
        outside=surface<128
        extended[outside]=palette[nearest[outside]]
        rgb=cv2.inpaint(extended,erased,4,cv2.INPAINT_TELEA)
    return rgb,features
