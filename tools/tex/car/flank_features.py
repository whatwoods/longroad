"""Remove photographed fittings that are already modeled on the side of the car."""
import cv2
import numpy as np

# Coordinates on the 522 × 174 reference sheet. Preserve the broad character lines
# and reflections between the individual panel gaps.
FITTINGS = {
    'gt': [
        [(204.6,85.1),(211.3,84.3),(227.4,83.7),(227.1,87.9),(222.1,92.7),
         (216.5,94.6),(211.2,94.4),(206.4,90.2)],
        [(292.0,78.5),(304.9,78.1),(305.7,81.8),(302.8,83.1),(292.3,83.0)],
    ],
    'open': [[(284.4,79.3),(293.0,78.2),(299.9,79.0),(300.5,82.6),
              (296.0,85.7),(286.0,85.4),(284.0,83.4)]],
    'box': [
        [(284.8,72.7),(295.9,72.7),(295.9,78.8),(284.8,78.8)],
        [(290.8,80.5),(294.0,80.5),(294.0,84.2),(290.8,84.2)],
    ],
    'C': [
        [(279.9,81.1),(290.5,81.1),(290.7,85.5),(280.0,85.6)],
        [(287.1,87.6),(290.2,87.6),(290.1,90.5),(287.1,90.5)],
    ],
    'ev': [
        [(254.9,79.0),(269.4,78.3),(269.8,81.9),(254.9,83.1)],
        [(311.4,76.9),(325.9,76.2),(326.0,79.9),(311.6,80.9)],
    ],
}

GAPS = {
    'gt': [
        [(237.6,72.7),(234.9,76.4),(231.9,80.8),(229.9,86.7),(229.2,94.2),(229.6,111.8)],
        [(307.0,71.8),(309.9,77.1),(310.8,81.7),(310.0,87.2),(306.5,94.8),
         (300.7,102.4),(295.5,106.5),(288.5,108.7),(278,110),(252,111.2),(229.6,111.8)],
    ],
    'open': [
        [(237.9,74.2),(234.1,76.9),(231.1,80.8),(229.4,85.0),(228.8,92.2),
         (229.0,103.4),(229.8,110.3),(231.0,112.8),(233.0,113.2)],
        [(301.1,73.9),(303.4,77.3),(304.5,81.8),(304.5,87.4),(303.5,92.8),
         (301.1,100.0),(298.7,105.7),(295.7,109.0),(291.7,111.4),(285.8,112.8),
         (275.0,113.0),(253,113.1),(232,113.2)],
    ],
    'box': [
        [(298.1,67.0),(298.9,69.4),(299.0,79),(299.2,99),(299.0,107.9),
         (298.7,112),(297.6,118.3),(296.6,120.1)],
    ],
    'C': [
        [(223.8,77.0),(219.5,79.2),(217.3,82),(215.6,86.8),(215.1,95),
         (215.2,104.4),(215.5,119.7)],
        [(294.9,76.6),(295.0,89),(294.9,98.0),(294.2,103),(292.3,110.6),(290.2,119.2)],
    ],
    'ev': [
        [(210.6,74.9),(208.7,77.8),(207.6,82.2),(207.1,88.5),(207.2,98.2),(208.4,114.3)],
        [(275.2,70.9),(274.1,74.3),(272.6,79.4),(272.1,85.2),(272.3,96.7),(272.7,109.8)],
        [(330.2,69.5),(331.1,73.3),(331.1,77.2),(328.0,84.4),
         (324.0,91.8),(316.5,103),(308.6,114.6)],
    ],
}


def fill_across(image, mask):
    for y in np.nonzero(mask.any(axis=1))[0]:
        row=mask[y]
        edges=np.flatnonzero(np.diff(np.r_[False,row>0,False]))
        for l,r in zip(edges[::2],edges[1::2]):
            left=image[y,l-4:l-1].astype(float).mean(axis=0)
            right=image[y,r+1:r+4].astype(float).mean(axis=0)
            shade=np.linspace(left,right,r-l+2)[1:-1]
            blend=row[l:r,None]/255
            image[y,l:r]=np.rint(image[y,l:r]*(1-blend)+shade*blend).astype(np.uint8)


def clean_flank(id, rgb):
    if id not in FITTINGS:
        return rgb
    scale=np.array([rgb.shape[1]/522,rgb.shape[0]/174])
    def pixels(path):
        return np.rint(np.array(path)*scale).astype(np.int32)
    horizontal=np.zeros(rgb.shape[:2],np.uint8)
    vertical=np.zeros_like(horizontal)
    for path in GAPS[id]:
        for a,b in zip(path,path[1:]):
            target=horizontal if abs(a[0]-b[0])<2*abs(a[1]-b[1]) else vertical
            cv2.line(target,tuple(pixels(a)),tuple(pixels(b)),255,max(2,round(2.6*scale[1])),cv2.LINE_AA)
    clean=rgb.copy()
    fill_across(clean,horizontal)
    if np.any(vertical):
        clean=cv2.inpaint(clean,vertical,4,cv2.INPAINT_TELEA)
    fittings=np.zeros_like(horizontal)
    for path in FITTINGS[id]:
        cv2.fillPoly(fittings,[pixels(path)],255,cv2.LINE_AA)
    radius=round(1.0*scale[1])
    kernel=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(radius*2+1,)*2)
    fittings=cv2.dilate(fittings,kernel)
    # Body creases cross the vertical door lines and the wider handle surrounds.
    # Rebuild their illumination along each crease rather than smearing it across rows.
    fill_across(clean,fittings)
    if id=='open':
        # The sloping headlamp meets the studio at the nose. Use paint farther up
        # the same fender to replace the photographed lens without pulling white
        # background pixels into the panel.
        lamp=np.zeros_like(horizontal)
        outline=[(139.1,92.8),(140.9,89.1),(145.7,85.5),(152.6,82.6),(156.7,82.1),
                 (158.2,83.6),(157.4,86.9),(154.3,90.5),(149.3,93.2),(142.0,94.4)]
        cv2.fillPoly(lamp,[pixels(outline)],255,cv2.LINE_AA)
        lamp=cv2.dilate(lamp,kernel)
        y,x=np.nonzero(lamp)
        donor_x=x+round(18.8*scale[0])
        donor_y=y-round(4.5*scale[1])
        weight=lamp[y,x,None]/255
        clean[y,x]=np.rint(clean[y,x]*(1-weight)+rgb[donor_y,donor_x]*weight).astype(np.uint8)
    return clean


# Extents of the modeled handles on the body in metres (longitudinal z, height y).
HANDLES = {
    'gt': [(1,-.48,.648,.18,.034)],
    'open': [(0,-.39,.658,.18,.034)],
    'box': [(0,-.48,1.137,.17,.046)],
    'C': [(0,-.43,.908,.176,.043)],
    'ev': [(0,0,.784,.195,.027),(1,-1.04,.872,.195,.027)],
}


def flank_inserts(id, rgb, layer, materials, bounds):
    if id not in HANDLES:
        return []
    from appearance_features import resample_feature
    h,w=layer.shape
    sy,sx=rgb.shape[:2]
    def source(path):
        mask=np.zeros(rgb.shape[:2],np.uint8)
        cv2.fillPoly(mask,[np.rint(np.array(path)*[sx/522,sy/174]).astype(np.int32)],255)
        return mask
    def target(path, recessed):
        zy=np.asarray(path)
        x=(bounds[2,1]-zy[:,0])*(w-1)/np.ptp(bounds[2])
        y=(bounds[1,1]-zy[:,1])*(h-1)/np.ptp(bounds[1])
        mask=np.zeros_like(layer,np.uint8)
        cv2.fillPoly(mask,[np.rint(np.column_stack((x,y))).astype(np.int32)],255)
        # The vent's recessed blades sit behind the cut sheet metal. The model's
        # ordered triangle projection labels some of its interior as paint.
        wanted=[materials['trim'],materials['paint']] if recessed else [materials['trim']]
        mask[~np.isin(layer,wanted)]=0
        return mask
    entries=[]
    if id=='gt':
        entries.append((
            [(205.0,85.6),(213.4,84.8),(226.7,84.5),(226.3,87.4),
             (221.8,91.8),(217.4,93.5),(212.1,93.3),(207.3,89.6)],
            [(.95,.62),(.90,.64),(.52,.61),(.50,.56),(.61,.50),(.80,.51)],True))
    for mark,z,y,width,height in HANDLES[id]:
        path=[(z+u*width/2,y+v*height/2) for u,v in ((-1,-1),(1,-1),(1,1),(-1,1))]
        entries.append((FITTINGS[id][mark],path,False))
    patches=[]
    for original,part,recessed in entries:
        area=target(part,recessed)
        if not np.any(area):
            raise ValueError(f'{id}: missing side fitting on trim at {part}')
        region,pixels=resample_feature(rgb,source(original),area)
        patches.append((region,pixels,area[region]))
    return patches
