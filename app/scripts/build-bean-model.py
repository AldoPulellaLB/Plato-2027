# Rebuilds src/experience/gl/lib/bean-model.ts and public/assets/beans/* from the client's Beans.glb.
# Usage (needs numpy + Pillow): python3 scripts/build-bean-model.py <Beans.glb> src/experience/gl/lib/bean-model.ts public/assets/beans

import json, struct, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
src, out_ts, out_dir = sys.argv[1], sys.argv[2], sys.argv[3]
d = open(src, 'rb').read()
clen = struct.unpack('<I', d[12:16])[0]
j = json.loads(d[20:20 + clen])
bin0 = 20 + clen + 8
CT = {5126: ('<f4', 4), 5125: ('<u4', 4), 5123: ('<u2', 2)}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
    dt, _ = CT[a['componentType']]; n = NC[a['type']]
    off = bin0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    size = np.dtype(dt).itemsize
    stride = bv.get('byteStride', size * n)
    raw = np.frombuffer(d, dtype=np.uint8, count=stride * (a['count'] - 1) + size * n, offset=off)
    arr = np.lib.stride_tricks.as_strided(raw, shape=(a['count'], size * n), strides=(stride, 1)).copy()
    arr = arr.view(dt).reshape(a['count'], n)
    return arr if n > 1 else arr[:, 0]

# Albedo (sRGB) for locating the pale crease on each bean.
alb_bv = j['bufferViews'][j['images'][0]['bufferView']]
import io
alb = Image.open(io.BytesIO(d[bin0 + alb_bv.get('byteOffset', 0): bin0 + alb_bv.get('byteOffset', 0) + alb_bv['byteLength']])).convert('RGB')
A = np.asarray(alb).astype(np.float32) / 255
lum = A @ np.array([0.2126, 0.7152, 0.0722], np.float32)
H, W = lum.shape

beans = []
for mi, m in enumerate(j['meshes']):
    p = m['primitives'][0]
    P = acc(p['attributes']['POSITION']).astype(np.float64)
    N = acc(p['attributes']['NORMAL']).astype(np.float64)
    T = acc(p['attributes']['TEXCOORD_0']).astype(np.float64)
    I = acc(p['indices']).astype(np.int64)
    c = (P.min(0) + P.max(0)) / 2
    Q = P - c
    ext = P.max(0) - P.min(0)
    order = np.argsort(-ext)  # long, width, thick
    long_ax, wide_ax, thick_ax = order
    # Crease side: the pale crease sits on the flat face.
    u = np.clip((T[:, 0] * (W - 1)).round().astype(int), 0, W - 1)
    v = np.clip((T[:, 1] * (H - 1)).round().astype(int), 0, H - 1)
    L = lum[v, u]
    pale = L > np.percentile(L, 92)
    side = np.sign(Q[pale, thick_ax].mean()) or 1.0
    # New frame: x = long, y = width, z = thickness (crease toward +z). Keep it right-handed.
    R = np.zeros((3, 3))
    R[0, long_ax] = 1; R[1, wide_ax] = 1; R[2, thick_ax] = side
    if np.linalg.det(R) < 0: R[1] *= -1
    s = 1.0 / ext[long_ax]
    P2 = (Q @ R.T) * s
    N2 = N @ R.T
    N2 /= np.linalg.norm(N2, axis=1, keepdims=True)
    print(m.get('name'), 'ext', (ext[order] * s).round(3), 'crease side', side, 'pale verts', int(pale.sum()), 'det', round(np.linalg.det(R)))
    beans.append((P2, N2, T, I))

# Merge into one geometry with a per-vertex variant id.
pos, nrm, uv, var, idx = [], [], [], [], []
base = 0
for k, (P2, N2, T, I) in enumerate(beans):
    pos.append(P2); nrm.append(N2); uv.append(T); var.append(np.full(len(P2), k)); idx.append(I + base); base += len(P2)
pos = np.concatenate(pos); nrm = np.concatenate(nrm); uv = np.concatenate(uv); var = np.concatenate(var); idx = np.concatenate(idx)
fmt = lambda a, p: ','.join(('%.' + str(p) + 'f') % x for x in a.ravel()).replace('-0.' + '0' * p, '0.' + '0' * p)
def num(a, p):
    s = []
    for x in a.ravel():
        t = ('%.' + str(p) + 'f') % x
        t = t.rstrip('0').rstrip('.') if '.' in t else t
        if t in ('-0', ''): t = '0'
        t = t.replace('0.', '.', 1) if t.startswith('0.') else t.replace('-0.', '-.', 1)
        s.append(t)
    return ','.join(s)
ts = f'''// Generated from the client's Beans.glb (three textured coffee beans) by a one-off script:
// each bean centred, its long axis on x, width on y, thickness on z with the crease face
// toward +z, scaled to length 1 (the same frame as the old procedural bean). UVs index
// /assets/beans/bean-detail-*.jpg and bean-normal-*.jpg (glTF convention: flipY = false).
// Do not edit by hand.

export const BEAN_MODEL = {{
  variants: {len(beans)},
  position: [{num(pos, 4)}],
  normal: [{num(nrm, 3)}],
  uv: [{num(uv, 4)}],
  variant: [{",".join(str(int(x)) for x in var)}],
  index: [{",".join(str(int(x)) for x in idx)}],
}};
'''
open(out_ts, 'w').write(ts)
print('verts', len(pos), 'tris', len(idx) // 3, 'ts KB', len(ts) // 1024)

# Textures: a neutral detail map (the albedo's light and dark, hue removed, centred near
# 0.86 so each scene's tint keeps its colour) and the OpenGL normal map.
lin = np.where(A <= 0.04045, A / 12.92, ((A + 0.055) / 1.055) ** 2.4)
Y = lin @ np.array([0.2126, 0.7152, 0.0722], np.float32)
m = np.median(Y)
detail = np.clip(0.6 * (Y / m) ** 0.42, 0, 1)  # linear: median 0.6, tones compressed so the crease and pits keep their shape
det_s = np.where(detail <= 0.0031308, detail * 12.92, 1.055 * detail ** (1 / 2.4) - 0.055)
dimg = Image.fromarray((det_s * 255 + 0.5).astype(np.uint8))
nrm_bv = j['bufferViews'][j['images'][1]['bufferView']]
nimg = Image.open(io.BytesIO(d[bin0 + nrm_bv.get('byteOffset', 0): bin0 + nrm_bv.get('byteOffset', 0) + nrm_bv['byteLength']])).convert('RGB')
for size, tag in ((2048, 'desktop'), (1024, 'mobile')):
    dimg.resize((size, size), Image.LANCZOS).save(f'{out_dir}/bean-detail-{tag}.jpg', quality=86, optimize=True)
    nimg.resize((size, size), Image.LANCZOS).save(f'{out_dir}/bean-normal-{tag}.jpg', quality=92, optimize=True)
print('median lum', round(float(m), 3))
