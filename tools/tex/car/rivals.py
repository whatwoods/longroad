"""从车库的 Blender 烘焙网格提取比赛 LOD，按材质聚合近邻顶点，保留原车轴距。"""
import base64
import json
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[3] / 'src/generated'

def unpack(stream, dtype, width):
    raw = np.frombuffer(base64.b64decode(stream), dtype=dtype).reshape(width, -1)
    return raw.cumsum(axis=1).astype(dtype).T

def pack(rows, dtype):
    rows = np.asarray(rows, dtype=dtype).copy()
    rows[1:] -= rows[:-1]
    return base64.b64encode(rows.T.copy().tobytes()).decode()

def load(name):
    return json.loads((ROOT / (name + '.js')).read_text().removeprefix('export default ').strip().rstrip(';'))

def simplify(streams, cell):
    pos = unpack(streams[0], '<i2', 3) / 1800
    normal = unpack(streams[1], 'i1', 3) / 127
    colors = unpack(streams[2], 'u1', 3)
    faces = unpack(streams[3], '<u2', 1).reshape(-1, 3)
    keys = np.floor(pos / cell + .5).astype(int)
    _, ids = np.unique(keys, axis=0, return_inverse=True)
    n = np.bincount(ids)
    def mean(values):
        return np.column_stack([np.bincount(ids, weights=v)/n for v in values.T])
    tri = ids[faces]
    tri = tri[(tri[:,0]!=tri[:,1]) & (tri[:,1]!=tri[:,2]) & (tri[:,2]!=tri[:,0])]
    norms = mean(normal)
    norms /= np.maximum(.001,np.linalg.norm(norms, axis=1)[:,None])
    # 聚合会留下空顶点和重合面。按绕序去重，保留双面片的两面。
    canonical = np.take_along_axis(tri, (tri.argmin(axis=1)[:,None] + np.arange(3)) % 3, axis=1)
    _, first = np.unique(canonical, axis=0, return_index=True)
    tri = tri[np.sort(first)]
    used, local = np.unique(tri, return_inverse=True)
    return mean(pos)[used], norms[used], mean(colors)[used], local.reshape(-1,3)

def proxy(model):
    groups = {name: [] for name in ('rust', 'glass', 'other', 'missing')}
    for group, data in model['parts'].items():
        if group in ('cabin','rim','tyre'):
            continue
        cell = .037 if group in ('tail','head','metal') else .19
        p,n,c,f = simplify(data,cell)
        if group == 'paint' or group == 'rear':
            c = np.mean(c,axis=1)[:,None]*np.ones((1,3))
        n = np.round(n*15)/15
        shade = {'glass': [.29,.38,.42], 'trim':[.56,.56,.56], 'tail':[.97,.22,.16]}.get(group,1)
        category = 'rust' if group in ('paint','rear') else 'glass' if group == 'glass' else 'other'
        groups[category].append((p,n,c*shade,f))
    for wheel, (x,y,z) in enumerate(model['hubs']):
        for r,w,shade in [(y,.23,[19,21,22]),(y*.59,.246,[119,127,129])]:
            angles=np.arange(16)*np.pi/8
            p=np.array([[x+s*w/2,y+r*np.cos(a),z+r*np.sin(a)] for s in [-1,1] for a in angles])
            n=np.array([[s*.36,.92*np.cos(a),.92*np.sin(a)] for s in [-1,1] for a in angles])
            f=[]
            for k in range(16):
                j=(k+1)%16
                f.extend([[k,j,k+16],[j,j+16,k+16]])
            for k in range(1,15):
                f.extend([[0,k+1,k],[16,k+16,k+17]])
            groups['missing' if wheel == 0 else 'other'].append((p,n,np.tile(shade,(32,1)),np.array(f)))
    points, normals, colors, indices, ends = [], [], [], [], []
    for batch in groups.values():
        for p,n,c,f in batch:
            indices.extend(f + len(points))
            points.extend(p)
            normals.extend(n)
            colors.extend(c)
        ends.append(3 * len(indices))
    # 远景坐标步长约 4.4 mm，仍沿用玩家模型的解码单位与法线格式。
    positions = np.rint(np.asarray(points)*225)*8
    colors = np.clip(np.rint(np.asarray(colors)/4)*4,0,255)
    streams = [pack(positions,'<i2'), pack(np.rint(np.array(normals)*127),'i1'),
               pack(colors,'u1'), pack(np.asarray(indices).reshape(-1,1),'<u2')]
    return streams, ends[:3]

fleet = load('fleet') | load('touring')
out = {}
for key, model in fleet.items():
    if key == 'rival':
        continue
    body = [unpack(data[0], '<i2', 3) / 1800 for part, data in model['parts'].items() if part not in ('rim','tyre')]
    extents = np.max(np.abs(np.concatenate(body)), axis=0)
    width = max(extents[0], abs(model['hubs'][0][0]) + (.17 if key=='B' else .13))
    out[key] = {'width': round(float(width)+.02,3), 'length': round(float(extents[2])+.02,3)}
    if key != 'C':
        out[key]['proxy'], out[key]['relicEnds'] = proxy(model)
(ROOT/'rivals.js').write_text('export default '+json.dumps(out,separators=(',',':'))+';\n')
