import json
import sys
from collections import defaultdict
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import build as b
from utility import utility_model
from saloons import saloon_model
from sports import sport_model

# 长、宽、轴距、轮胎半径、腰线、车高、座舱前后端共同决定轮廓。
shapes = {
    'box': (4.0, 1.82, 2.51, .42, 1.16, 1.94, .81, -1.76),
    'open': (3.88, 1.77, 2.35, .32, .76, 1.18, .60, -.85),
    'pickup': (5.25, 1.97, 3.24, .43, 1.18, 1.87, 1.21, -.45),
    'camper': (5.92, 2.10, 3.45, .37, 1.07, 2.04, 2.3, .62),
    'awd': (4.50, 1.84, 2.68, .371, .94, 1.43, .94, -1.43),
    'coupe': (4.42, 1.78, 2.65, .357, .88, 1.28, .51, -1.37),
    'gt': (4.82, 1.96, 2.73, .36, .73, 1.17, .22, -1.55),
    'buggy': (4.20, 1.98, 2.95, .48, .89, 1.73, .70, -1.12),
    'ev': (4.72, 1.92, 3.02, .405, .91, 1.46, 1.26, -1.87),
    'classic': (4.12, 1.84, 2.47, .36, .93, 1.36, .71, -1.21),
    'super': (4.67, 2.05, 2.78, .355, .67, 1.08, 1.04, -1.38),
}
def make(kind, dims):
    _, width, axle, radius = dims[:4]
    if kind in ('classic','gt','super','open'):
        sport_model(kind,dims)
    elif kind in ('box','pickup','camper','buggy'):
        utility_model(kind,dims)
    else:
        saloon_model(kind,dims)
    return [[sign*width*.475,radius,z] for z in [axle/2,-axle/2] for sign in [1,-1]]

models={}
for kind,dims in shapes.items():
    b.parts=defaultdict(list)
    models[kind]=b.encode(kind,make(kind,dims))
    for batch in b.parts.values():
        for mesh,_ in batch: b.bpy.data.meshes.remove(mesh)
# 拉力掀背的同场模型沿用原车轮廓，远处车队合并为一次实例绘制。
b.parts=defaultdict(list)
hubs=b.car('C')
source=b.parts
b.parts=defaultdict(list)
for part,batch in source.items():
    shade={'glass':(.18,.26,.29),'head':(1,.95,.75),'tail':(.78,.09,.05),'rear':(.64,.66,.62)}.get(part)
    category = 'rust' if part in ('paint','rear') else 'glass' if part == 'glass' else 'other'
    for mesh,col in batch:
        obj=b.bpy.data.objects.new('赛道车辆',mesh)
        b.bpy.context.collection.objects.link(obj)
        if len(mesh.polygons)>3:
            modifier=obj.modifiers.new('赛道简化','DECIMATE')
            modifier.ratio=.10 if part not in ('tyre','rim') else .16
        evaluated=obj.evaluated_get(b.bpy.context.evaluated_depsgraph_get())
        copy=evaluated.to_mesh()
        copy.calc_loop_triangles()
        verts=[v.co.copy() for v in copy.vertices]
        faces=[tuple(t.vertices) for t in copy.loop_triangles]
        if faces:
            if part in ('tyre','rim'):
                for wheel,(x,y,z) in enumerate(hubs):
                    b.mesh('missing' if wheel == 0 else 'other',[(p.x*(1 if x>0 else -1)+x,p.y+y,p.z+z) for p in verts],faces,shade or col)
            else:
                b.mesh(category,verts,faces,shade or col)
        evaluated.to_mesh_clear()
        b.bpy.data.objects.remove(obj,do_unlink=True)
ends, ordered = [], []
for group in ('rust','glass','other','missing'):
    ordered.extend(b.parts[group])
    ends.append(sum(len(mesh.loop_triangles)*3 for mesh,_ in ordered))
b.parts={'proxy': ordered}
models['rival']=b.encode('rival',hubs)
models['rival']['relicEnds']=ends[:3]
(b.ROOT/'src/generated/touring.js').write_text('export default '+json.dumps(models,separators=(',',':'))+';\n')
