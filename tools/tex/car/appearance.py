# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.5.5", "opencv-python-headless==5.1.0.95", "pillow==13.0.0"]
# ///
"""Rebuild view-projected car finishes from the art-direction references.

    uv run tools/tex/car/appearance.py --qa /tmp/car-reference-calibration.json

Coordinates below were marked on 522 x 174 thumbnails of the original triptychs.
Face marks: left, right, roof, glass base, lens centre Y, ground, lens half-span.
Side marks: nose, tail, roof, sill/window top, front hub X, rear hub X, hub Y, radius.
"""
import argparse
import base64
import json
import subprocess
import tempfile
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

from flank_features import clean_flank, flank_inserts
from appearance_features import aligned_features, buggy_rear, front_landmarks, super_intake_coordinates

ROOT = Path(__file__).resolve().parents[3]
REFS = ROOT / 'docs/art-direction/vehicles/reference'
CAL = {
    'D':      ((3,131,36,75,98,147,42), (140,390,35,73,184,349,122,20), (402,518,36,74,91,147,46)),
    'C':      ((9,124,43,72,98,140,43), (140,378,40,77,183,342,120,19), (393,516,39,76,91,140,45)),
    'B':      ((6,122,27,71,89,155,36), (138,389,24,71,181,344,127,27), (403,518,26,70,93,155,40)),
    'box':    ((6,125,29,65,92,153,41), (135,394,26,66,180,339,129,24), (406,517,29,66,91,153,43)),
    'open':   ((8,119,50,72,91,131,40), (135,386,49,74,186,339,108,23), (402,513,50,72,86,131,38)),
    'pickup': ((6,115,37,66,85,140,38), (124,400,36,66,168,340,117,23), (413,516,36,65,84,140,43)),
    'camper': ((5,111,19,86,113,153,37), (121,398,19,89,160,334,138,15), (411,516,20,85,113,153,43)),
    'awd':    ((6,120,45,75,94,140,36), (131,387,44,73,183,339,117,22), (405,517,43,69,85,140,43)),
    'coupe':  ((9,115,43,72,94,132,40), (125,396,43,72,175,336,110,21), (407,516,43,72,94,132,40)),
    'gt':     ((6,117,53,74,90,127,39), (130,393,51,73,181,344,104,22), (411,517,53,76,84,127,40)),
    'buggy':  ((4,126,36,77,96,142,21), (141,386,34,80,180,349,116,26), (399,517,36,77,79,142,26)),
    'ev':     ((11,116,47,73,88,130,39), (131,390,46,74,179,340,107,22), (406,510,47,73,79,130,40)),
    'classic':((3,128,43,80,96,144,43), (137,388,41,78,184,344,121,22), (402,520,40,78,92,144,45)),
    'super':  ((8,123,54,76,95,124,39), (136,381,54,78,189,341,102,21), (396,514,54,76,81,124,40)),
}
# An open frame or open windows reveal the same studio background as the outer silhouette.
OPENINGS = {
    'buggy': [
        [(48,44),(80,44),(65,60)],
        [(211,78),(241,45),(265,44),(254,76)],
        [(316,47),(325,55),(340,63),(321,62)],
        [(433,45),(478,45),(470,54),(441,54)],
    ],
    'open': [[(34,57),(75,55),(88,69),(73,68),(61,63),(48,66),(38,69)]],
}
# Window-base endpoints on the side view. They register the upper cabin separately
# from the wheelbase when the reference and the model have different overhangs.
WINDOW_BASE = {
    'D':(210,354), 'C':(212,337), 'B':(228,369), 'box':(221,367),
    'open':(229,261), 'pickup':(195,302), 'awd':(211,333),
    'coupe':(217,350), 'gt':(236,330), 'ev':(204,357),
    'classic':(211,361), 'super':(209,324),
}
# Contact shadows can be much darker than the studio sweep beneath the rockers.
# Each cut follows the actual lowest sheet metal, independently of tyre size.
SILL = {
    'D':134, 'C':130, 'B':125, 'box':126, 'open':119, 'pickup':122,
    'camper':139, 'awd':129, 'coupe':120, 'gt':119, 'buggy':122,
    'ev':120, 'classic':132, 'super':118,
}
# Near-neutral panels merge into the studio in these individual source exposures.
# These small interior polygons retain physical surfaces inside the outer edge.
CORES = {
    'camper': [
        [(12,49),(16,25),(26,22),(94,22),(99,30),(100,53),(95,59),(15,59)],
        [(18,88),(93,88),(96,106),(15,106)],
    ],
    'ev': [
        [(420,68),(428,54),(433,51),(477,51),(485,54),(491,67),(493,74),(418,74)],
    ],
}
MAT = {k: i + 1 for i,k in enumerate(('paint','trim','metal','rear','head','tail','glass','cabin','wheel'))}
OFFSETS = (0,256,768)
WIDTHS = (256,512,256)
HEIGHT = 320


def decode(record):
    parts = []
    for name, positions, indices in record['parts']:
        p = np.frombuffer(base64.b64decode(positions), '<f4').reshape(-1,3)
        i = np.frombuffer(base64.b64decode(indices), '<u4').reshape(-1,3)
        parts.append((name,p,i))
    all_pos = np.vstack([p for _,p,_ in parts])
    bounds = np.column_stack([all_pos.min(axis=0),all_pos.max(axis=0)])
    return parts, np.array(record['hubs']), bounds


def project(parts, bounds, view):
    width = WIDTHS[view]
    polygons, depths, labels = [], [], []
    for name,p,idx in parts:
        pos = (p-bounds[:,0])/(bounds[:,1]-bounds[:,0])
        u = (pos[:,0], 1-pos[:,2], 1-pos[:,0])[view]
        v = 1-pos[:,1]
        xy = np.stack([u*(width-1),v*(HEIGHT-1)],axis=1)
        depth = (p[:,2],p[:,0],-p[:,2])[view]
        polygons.append(np.rint(xy[idx]*4).astype(np.int32))
        depths.append(depth[idx].mean(axis=1))
        labels.append(np.full(len(idx),MAT[name],np.uint8))
    polys, depth, ids = map(np.concatenate,(polygons,depths,labels))
    layer = np.zeros((HEIGHT,width),np.uint8)
    for i in np.argsort(depth,kind='stable'):
        cv2.fillConvexPoly(layer,polys[i],int(ids[i]),shift=2)
    return layer


def studio_matte(rgb, marks, id):
    h,w = rgb.shape[:2]
    sx,sy = w/522,h/174
    a,s,b = marks
    cuts = [0,round((a[1]+s[0])*.5*sx),round((s[1]+b[0])*.5*sx),w]
    mask = np.zeros((h,w),np.uint8)
    full_masks = []
    cores = CORES.get(id,[])
    for view,info in enumerate(marks):
        l,r,t = info[:3]
        bottom = info[6]+info[7] if view==1 else info[5]
        x0,x1 = cuts[view:view+2]
        # Median of the two quiet inter-view strips gives a row-wise studio colour,
        # including the gradients in the dark grey studio references.
        sides = np.concatenate((rgb[:,x0+1:x0+4],rgb[:,x1-4:x1-1]),axis=1)
        bg = cv2.GaussianBlur(np.median(sides,axis=1).astype(np.float32)[:,None,:],(1,9),0)
        dif = abs(rgb[:,x0:x1].astype(np.float32)-bg).max(axis=2)
        py,px = np.mgrid[:h,x0:x1]
        rect = (px>=(l-1)*sx)&(px<=(r+1)*sx)&(py>=(t-1)*sy)&(py<=(bottom+.4)*sy)
        gc = np.zeros(rect.shape,np.uint8)
        gc[rect] = cv2.GC_PR_BGD
        gc[rect & (dif>16)] = cv2.GC_PR_FGD
        gc[rect & (dif>53)] = cv2.GC_FGD
        # Broad, low-contrast contact shadows are on the floor.
        if view==1:
            f,back,hub,rad = info[4:]
            under = (py>(hub+rad*.37)*sy) & (px>(f+rad)*sx) & (px<(back-rad)*sx)
            gc[under & (dif<45)] = cv2.GC_BGD
        for core in cores:
            poly=np.rint([(x*sx-x0,y*sy) for x,y in core]).astype(np.int32)
            cv2.fillPoly(gc,[poly],cv2.GC_FGD)
        gc = np.ascontiguousarray(gc)
        cv2.setRNGSeed(113)
        cv2.grabCut(np.ascontiguousarray(rgb[:,x0:x1]),gc,None,
                    np.zeros((1,65),np.float64),np.zeros((1,65),np.float64),2,cv2.GC_INIT_WITH_MASK)
        surface = np.uint8((gc==cv2.GC_FGD)|(gc==cv2.GC_PR_FGD))*255
        if id=='open' and view!=1:
            # Both open ends reveal the studio through the windscreen around the seats.
            l,r,t,belt = info[:4]
            interior = (py>(t+3)*sy) & (py<(belt-1)*sy) & (abs(px-(l+r)*sx/2)<(r-l)*sx*.34)
            surface[interior & (dif<55)]=0
        for opening in OPENINGS.get(id,[]):
            op = np.array([(x*sx-x0,y*sy) for x,y in opening]).round().astype(np.int32)
            hole = np.zeros(surface.shape,np.uint8)
            cv2.fillPoly(hole,[op],255)
            surface[(hole!=0)&(dif<34)]=0
        full = np.zeros((h,w),np.uint8)
        full[:,x0:x1] = surface
        full_masks.append(full.copy())
        if view==1:
            floor = (py>SILL[id]*sy) & ((px<(f-rad)*sx) | ((px>(f+rad)*sx)&(px<(back-rad)*sx)) | (px>(back+rad)*sx))
            full[:,x0:x1][floor]=0
            for center in info[4:6]:
                cv2.ellipse(full,(round(center*sx), round(hub*sy)),(round(rad*sx),round(rad*sy)),0,0,360,0,-1)
        else:
            # Tyres are vertical strips beneath the bumper in the end elevations.
            below = py>=(bottom-(bottom-t)*.09)*sy
            outside = abs(px-(l+r)*sx/2)>(r-l)*sx*.28
            full[:,x0:x1][below & outside]=0
        mask |= full
    return mask,full_masks,cuts


def mid_y(layer, part, fallback, glass=False):
    ys,xs = np.where(layer==MAT[part])
    if glass:
        ys = ys[(xs>layer.shape[1]*.24)&(xs<layer.shape[1]*.76)]
    return np.percentile(ys,88 if glass else 50) if len(ys)>8 else fallback


def profile(mask):
    has = mask.any(axis=0)
    c = np.where(has)[0]
    if not len(c): return np.zeros(mask.shape[1])
    top = np.argmax(mask!=0,axis=0)
    return np.interp(np.arange(mask.shape[1]),c,top[c])


def clear_plate(rgb, box):
    # 车牌由独立网格承载。用相邻同一行的钣金或格栅延续底色，保留外侧折线。
    h,w=rgb.shape[:2]
    l,t,r,b=np.rint(np.array(box)*[w/522,h/174,w/522,h/174]).astype(int)
    result=rgb.copy()
    left=rgb[t:b,l-3:l].mean(axis=1,keepdims=True)
    right=rgb[t:b,r:r+3].mean(axis=1,keepdims=True)
    blend=np.linspace(0,1,r-l)[None,:,None]
    result[t:b,l:r]=np.rint(left*(1-blend)+right*blend).astype(np.uint8)
    return result


def remap_view(id, rgb, source_mask, full, layer, info, bounds, hubs, view):
    if id=='D' and view!=1:
        rgb=clear_plate(rgb,(48.3,107.0,86.8,120.4) if view==0 else (441.4,88.2,480.5,99.8))
    if id=='B' and view==0:
        rgb=clear_plate(rgb,(49.7,106.4,80.8,115.6))
    h,w = rgb.shape[:2]
    sx,sy = w/522,h/174
    width=layer.shape[1]
    yy,xx=np.mgrid[0:HEIGHT,0:width].astype(np.float32)
    left,right,top,belt=info[:4]
    if view==1:
        f,back,cy,rad=info[4:]
        front_z,back_z=hubs[:,2].max(),hubs[:,2].min()
        wheel_x=(bounds[2,1]-np.array([front_z,back_z]))/np.ptp(bounds[2])*(width-1)
        xmap=np.interp(np.arange(width),[0,*wheel_x,width-1],[left,f,back,right])*sx
        target_center=(bounds[1,1]-np.mean(hubs[:,1]))/np.ptp(bounds[1])*(HEIGHT-1)
        target_belt=mid_y(layer,'glass',HEIGHT*.42,True)
        proj_y=[0,np.clip(target_belt,16,target_center-12),target_center,HEIGHT-1]
        photo_y=[top,belt,cy,cy+rad]
    else:
        lampY,ground,half=info[4:]
        part='head' if view==0 else 'tail'
        lamp=layer==MAT[part]
        ys,xs=np.where(lamp)
        outer=xs[xs<width*.47]
        lamp_x=float(np.median(outer)) if len(outer)>4 else width*.18
        lamp_x=np.clip(lamp_x,width*.07,width*.34)
        center=(left+right)*.5
        xmap=np.interp(np.arange(width),[0,lamp_x,(width-1)*.5,width-1-lamp_x,width-1],
                       [left,center-half,center,center+half,right])*sx
        if view==2 and id in ('ev','super','gt'):
            # A full-width light bar has no meaningful left-hand lens centroid.
            xmap=np.linspace(left*sx,right*sx,width)
        target_lamp=mid_y(layer,part,HEIGHT*.63)
        target_belt=mid_y(layer,'glass',HEIGHT*.38,True)
        target_lamp=np.clip(target_lamp,42,HEIGHT-22)
        proj_y=[0,np.clip(target_belt,10,target_lamp-14),target_lamp,HEIGHT-1]
        photo_y=[top,belt,lampY,ground]
    target_to_photo = np.interp(np.arange(HEIGHT),proj_y,photo_y)*sy
    xgrid=np.broadcast_to(xmap[None,:],xx.shape).astype(np.float32)
    if view==1 and id in WINDOW_BASE:
        gy,gx=np.where(layer==MAT['glass'])
        use=np.abs(gy-proj_y[1])<HEIGHT*.1
        if np.count_nonzero(use)>20:
            glass_left,glass_right=np.percentile(gx[use],[1,99])
            if id=='open':
                # The roadster has only the slanting windshield in this elevation.
                glass_left,glass_right=np.percentile(gx,[2,98])
                source_glass=WINDOW_BASE[id]
                glass_x=np.interp(np.arange(width),[0,glass_left,glass_right,width-1],
                                  [left,*source_glass,right])*sx
            else:
                glass_x=np.interp(np.arange(width),[0,glass_left,glass_right,width-1],
                                  [left,*WINDOW_BASE[id],right])*sx
            upper=np.clip((proj_y[2]-yy)/(proj_y[2]-proj_y[1]),0,1)
            upper=upper*upper*(3-2*upper)
            xgrid=(xgrid+upper*np.clip(glass_x-xmap,-6*sx,6*sx)[None,:]).astype(np.float32)
    ygrid=np.broadcast_to(target_to_photo[:,None],xx.shape).copy()
    # Match sloping bonnets and tapered glass roofs locally without moving the
    # waist or hub/light anchors. Roof racks and mirrors must not warp the doors.
    model_top=cv2.medianBlur(profile(layer).astype(np.float32)[None,:],5).ravel()
    photo_top=cv2.medianBlur(profile(full).astype(np.float32)[None,:],5).ravel()
    expected=np.interp(model_top,np.arange(HEIGHT),target_to_photo)
    delta=np.interp(xmap,np.arange(w),photo_top)-expected
    # Keep pillars and belt mouldings straight across discontinuous roof profiles.
    delta=cv2.GaussianBlur(np.clip(delta,-5*sy,5*sy)[None,:],(0,1),width*.028).ravel()
    damp=np.clip(1-(yy-model_top[None,:])/max(24,HEIGHT*.28),0,1)
    ygrid+=delta[None,:]*damp
    ygrid=ygrid.astype(np.float32)
    if id in ('gt','C') and view==0:
        xgrid,ygrid=front_landmarks(id,xgrid,ygrid,bounds,(w,h))
    if id=='super' and view==1:
        xgrid,ygrid=super_intake_coordinates(xgrid,ygrid,bounds,(w,h))
    clean,features=aligned_features(id,view,rgb,source_mask,layer,MAT,bounds)
    if view==1:
        clean=clean_flank(id,clean)
        features.extend(flank_inserts(id,rgb,layer,MAT,bounds))
    image=cv2.remap(clean,xgrid,ygrid,cv2.INTER_LINEAR)
    alpha=cv2.remap(source_mask,xgrid,ygrid,cv2.INTER_LINEAR)
    for area,pixels,cover in features:
        selected=cover>0
        image[area][selected]=pixels[selected]
        alpha[area][selected]=255
    # Silhouette supplies genuine frame and wheel-arch holes from the actual mesh.
    visible = np.uint8((layer!=0)&(layer!=MAT['wheel']))*255
    if id=='buggy':
        if view==2:
            image,alpha=buggy_rear(rgb,layer,MAT)
        visible=np.uint8(np.isin(layer,[MAT['paint'],MAT['head'],MAT['tail']]))*255
    if id in ('D','B') and view==0:
        x=bounds[0,0]+xx/(width-1)*np.ptp(bounds[0])
        y=bounds[1,1]-yy/(HEIGHT-1)*np.ptp(bounds[1])
        mount_y=.576 if id=='D' else .647
        mount=(abs(x)<.278)&(abs(y-mount_y)<.087)&np.isin(layer,[MAT['trim'],MAT['metal']])
        alpha[mount]=0
    alpha = np.minimum(alpha,visible)
    # Feather inward to avoid a white studio halo at glancing angles and mip levels.
    dist=cv2.distanceTransform(np.uint8(alpha>90),cv2.DIST_L2,3)
    alpha=np.minimum(alpha,(np.clip((dist-.35)/1.45,0,1)*255).astype(np.uint8))
    return np.dstack((image,alpha))


def generate(id, geometry, target, qa):
    parts,hubs,bounds=geometry
    orig=np.array(Image.open(REFS/f'{id}.webp').convert('RGB'))
    oh,ow=orig.shape[:2]
    # Crop and segment at 2/3 source resolution, above the packed atlas resolution.
    rgb=cv2.resize(orig,(round(ow*2/3),round(oh*2/3)),interpolation=cv2.INTER_AREA)
    marks=CAL[id]
    mask,full,cuts=studio_matte(rgb,marks,id)
    imgs=[remap_view(id,rgb,mask,full[v],project(parts,bounds,v),marks[v],bounds,hubs,v) for v in range(3)]
    rgba=np.concatenate(imgs,axis=1)
    rgba[rgba[:,:,3]==0,:3]=0
    imagefile=target/f'{id}.webp'
    with tempfile.NamedTemporaryFile(dir=ROOT,suffix='.webp',delete=False) as temp:
        Image.fromarray(rgba).save(temp,format='WEBP',quality=87,method=6,exact=True)
    Path(temp.name).chmod(0o644)
    Path(temp.name).replace(imagefile)
    def px(v):return round(v*ow/522,2)
    def py(v):return round(v*oh/174,2)
    q={'source':[ow,oh],'cuts':[round(c*ow/rgb.shape[1]) for c in cuts],'views':{}}
    for i,v in enumerate(('front','side','rear')):
        ys,xs=np.where(full[i]>0)
        l,t=xs.min(),ys.min()
        r,b=xs.max()+1,ys.max()+1
        m=marks[i]
        bound=[round(x*ow/rgb.shape[1],2) for x in [l,r]]
        vert=[round(y*oh/rgb.shape[0],2) for y in [t,b]]
        item={'bbox':[bound[0],vert[0],bound[1],vert[1]],'glassBaseY':py(m[3])}
        if i==1:
            item.update(hubs=[[px(x),py(m[6])] for x in m[4:6]],radius=py(m[7]),groundY=py(m[6]+m[7]))
        else:
            item.update(lampY=py(m[4]),groundY=py(m[5]))
        q['views'][v]=item
    qa[id]=q


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--only',choices=CAL)
    parser.add_argument('--qa',type=Path)
    args=parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        meshfile=Path(tmp)/'meshes.json'
        subprocess.run(['node',str(Path(__file__).with_name('project-surfaces.mjs')),str(meshfile)],check=True)
        geometries={n:decode(r) for n,r in json.loads(meshfile.read_text()).items()}
    if geometries.keys()!=CAL.keys():
        raise ValueError('Reference marks and playable car IDs differ')
    cv2.setNumThreads(1)
    dest=ROOT/'public/tex/cars'
    dest.mkdir(parents=True,exist_ok=True)
    bounds={n:[round(float(f),5) for f in g[2].ravel()] for n,g in geometries.items()}
    (ROOT/'src/generated/car-looks.js').write_text('// Generated by tools/tex/car/appearance.py.\nexport default '+json.dumps(bounds,indent=2)+';\n')
    qa={}
    for id in ([args.only] if args.only else CAL):
        generate(id,geometries[id],dest,qa)
        print(f'{id}: {(dest/f"{id}.webp").stat().st_size:,} bytes',flush=True)
    if args.qa: args.qa.write_text(json.dumps(qa,indent=2)+'\n')


if __name__=='__main__':
    main()
