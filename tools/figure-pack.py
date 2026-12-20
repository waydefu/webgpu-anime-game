#!/usr/bin/env python3
"""Packs a VRM 0.x figure into one small file for source/src/sea/figure.js. Needs Pillow.

Usage: tools/figure-pack.py model.vrm out.bin [out.raw]
out.raw = the decoded atlas, for tools/shot.mjs, which has no image decoder.

File: u32 length of the JSON, the JSON, then the sections it names as [offset, bytes] counted from the end of the JSON.
The figure is turned to face +z. One unit is one unit of the model; the page scales it.
"""
import io, json, struct, sys
from array import array
from PIL import Image, ImageFilter

LAYER, PAD = 2048, 8
MORPHS = {'close': 'Fcl_EYE_Close', 'eyeSmile': 'Fcl_EYE_Joy', 'eyeSoft': 'Fcl_EYE_Fun', 'mouthSmile': 'Fcl_MTH_Fun', 'browSmile': 'Fcl_BRW_Fun',
          'mouthShut': 'Fcl_MTH_A', 'browJoy': 'Fcl_BRW_Joy'}  # mouthShut is used below zero: it closes the mouth of mouthSmile, down to -.5; further the teeth come through the chin
SPAN = .8  # half the side of the box that 16-bit positions cover, centred on (0, .7, 0)

b = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
N = j['nodes']; mats = j['materials']; props = j['extensions']['VRM']['materialProperties']
TYPE, WIDTH = {5121: 'B', 5123: 'H', 5125: 'I', 5126: 'f'}, {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def view(i):
    v = j['bufferViews'][i]; o = v.get('byteOffset', 0); return B[o:o + v['byteLength']], v.get('byteStride')


def acc(i):
    a = j['accessors'][i]; raw, stride = view(a['bufferView']); r = array(TYPE[a['componentType']]); w = WIDTH[a['type']]; o = a.get('byteOffset', 0)
    assert stride in (None, r.itemsize * w) and 'sparse' not in a, 'layout not supported'
    r.frombytes(raw[o:o + a['count'] * w * r.itemsize]); return r


def clamp(x, a, c): return min(c, max(a, x))


# Joints ----------------------------------------------------------------------
parent, world = {c: i for i, x in enumerate(N) for c in x.get('children', [])}, {}
def walk(i, o):
    assert not any(N[i].get(k) for k in ('rotation', 'scale', 'matrix')), 'rest pose must be plain translations'
    world[i] = [a + c for a, c in zip(o, N[i].get('translation', [0, 0, 0]))]
    for c in N[i].get('children', []): walk(c, world[i])
for r in j['scenes'][0]['nodes']: walk(r, [0, 0, 0])
human = {h['node']: h['bone'] for h in j['extensions']['VRM']['humanoid']['humanBones']}

# Vertices: one run per material, the face first, so that its positions can be rewritten on their own ----------
prims = [(mi, p) for mi, m in enumerate(j['meshes']) for p in m['primitives']]
used = set(); parts = []
for mi, p in prims:
    at = {k: acc(v) for k, v in p['attributes'].items()}; ix = acc(p['indices']); jt = j['skins'][mi]['joints']; own = sorted(set(ix)); m = p['material']
    for i in own:
        for k in range(4):
            if at['WEIGHTS_0'][i * 4 + k] > 0: used.add(jt[at['JOINTS_0'][i * 4 + k]])
    uv = at['TEXCOORD_0']; box = [min(uv[i * 2] for i in own), min(uv[i * 2 + 1] for i in own), max(uv[i * 2] for i in own), max(uv[i * 2 + 1] for i in own)]
    parts.append(dict(mesh=mi, p=p, at=at, ix=ix, jt=jt, own=own, m=m, name=mats[m]['name'], box=box, blend=mats[m].get('alphaMode') == 'BLEND'))
keep = set(human)
for i in list(used | keep):
    while i is not None: keep.add(i); i = parent.get(i)
order = [i for i in sorted(keep)]; slot = {i: k for k, i in enumerate(order)}
assert all(slot[parent[i]] < slot[i] for i in order if i in parent) and len(order) < 256
joints = [[human.get(i, N[i]['name'].replace('J_Sec_', '')), slot.get(parent.get(i), -1), *[round(v, 5) for v in (-world[i][0], world[i][1], -world[i][2])]] for i in order]

# Atlas: every material's used part of its picture, tinted, in shelves ------------------------------------------
tiles = []
for q in parts:
    t = mats[q['m']]['pbrMetallicRoughness']['baseColorTexture']['index']; im = Image.open(io.BytesIO(view(j['images'][j['textures'][t]['source']]['bufferView'])[0])).convert('RGBA'); W, H = im.size
    x0, y0, x1, y1 = [int(v) for v in (q['box'][0] * W // 1, q['box'][1] * H // 1, -(-q['box'][2] * W // 1), -(-q['box'][3] * H // 1))]
    if x0 < 0 or y0 < 0 or x1 > W or y1 > H:  # the picture repeats
        big = Image.new('RGBA', (x1 - x0, y1 - y0))
        for a in range(x0 // W, (x1 - 1) // W + 1):
            for c in range(y0 // H, (y1 - 1) // H + 1): big.paste(im, (a * W - x0, c * H - y0))
        im = big
    else: im = im.crop((x0, y0, x1, y1))
    tint = props[q['m']]['vectorProperties']['_Color']; R = im.split(); im = Image.merge('RGBA', [c.point([int(v * k) for v in range(256)]) for c, k in zip(R[:3], tint)] + [R[3]])
    # Colours at the edge: spread those of the solid pixels outwards. The half-clear ones are dark and would draw a broken line along every seam.
    a = im.split()[3]; base = im
    if a.getextrema()[0] < 255:
        least = 8 if q['blend'] else 250; cut = a.point(lambda v: 255 if v > least else 0); fill = Image.composite(im, Image.new('RGBA', im.size), cut)
        for r in (2, 6, 18, 60):
            soft = fill.filter(ImageFilter.BoxBlur(r)); c = soft.split(); w = c[3]; px = [bytes(min(255, v * 255 // k) if k else 0 for v, k in zip(ch.tobytes(), w.tobytes())) for ch in c[:3]]
            grown = Image.merge('RGBA', [Image.frombytes('L', im.size, v) for v in px] + [w.point(lambda v: 255 if v else 0)]); fill = Image.composite(fill, grown, fill.split()[3])
        base = Image.merge('RGBA', list(Image.composite(im, Image.composite(fill, im, fill.split()[3]), cut).split()[:3]) + [a])
    k = .5 if W >= 2048 else 1; base = base.resize((max(1, round(base.width * k)), max(1, round(base.height * k))), Image.BOX) if k < 1 else base
    q['uv'] = (x0 / W, y0 / H, W * k, H * k); tiles.append((base, q))
layers, taken = [Image.new('RGBA', (LAYER, LAYER))], [[]]
def spot(l, w, h):  # the highest, then leftmost place that touches the corner of something already there
    r = taken[l]; xs, ys = sorted({0} | {t[2] for t in r}), sorted({0} | {t[3] for t in r})
    return next(((x, y) for y in ys for x in xs if x + w <= LAYER and y + h <= LAYER and not any(x < t[2] and t[0] < x + w and y < t[3] and t[1] < y + h for t in r)), None)
for im, q in sorted(tiles, key=lambda t: -t[0].height * t[0].width):
    w, h = im.width + 2 * PAD, im.height + 2 * PAD; l = next((l for l in range(len(layers)) if spot(l, w, h)), None)
    if l is None: l = len(layers); layers.append(Image.new('RGBA', (LAYER, LAYER))); taken.append([])
    x, y = spot(l, w, h); taken[l].append((x, y, x + w, y + h)); L = layers[l]
    for dx, dy, size, crop in ((0, PAD, (PAD, im.height), (0, 0, 1, im.height)), (PAD + im.width, PAD, (PAD, im.height), (im.width - 1, 0, im.width, im.height)), (PAD, 0, (im.width, PAD), (0, 0, im.width, 1)), (PAD, PAD + im.height, (im.width, PAD), (0, im.height - 1, im.width, im.height))):
        L.paste(im.crop(crop).resize(size), (x + dx, y + dy))
    L.paste(im, (x + PAD, y + PAD)); q['layer'], q['org'] = l, (x + PAD, y + PAD)

# Buffers -----------------------------------------------------------------------
pos, rest, solid, clear, base, face, first = array('h'), bytearray(), array('H'), array('H'), 0, 0, {}
WAIST, HEM = .83, .34
for q in parts:
    at, (ux, uy, uw, uh), (ox, oy), back = q['at'], q['uv'], q['org'], {}
    cloth = q['name'].split('(')[0].strip()
    for i in q['own']:
        back[i] = base + len(back); x, y, z = at['POSITION'][i * 3:i * 3 + 3]; nx, ny, nz = at['NORMAL'][i * 3:i * 3 + 3]
        pos.extend(round(clamp(v / SPAN, -1, 1) * 32767) for v in (-x, y - .7, -z)); pos.append(0)
        u, v = (at['TEXCOORD_0'][i * 2] - ux) * uw + ox, (at['TEXCOORD_0'][i * 2 + 1] - uy) * uh + oy
        # What the shader moves by itself: 1 = the skirt, from the waist to the hem; 2 = the ends of the hair ribbons, from the knot.
        kind, along = 0, 0
        if cloth in ('N00_007_01_Tops_01_CLOTH_01', 'N00_007_01_Tops_01_CLOTH_02') and y < WAIST: kind, along = 1, (WAIST - y) / (WAIST - HEM)
        if cloth == 'N00_000_Hair_00_HAIR_02' and y < .93: kind, along = 2, (.93 - y) / .20
        w = [at['WEIGHTS_0'][i * 4 + k] for k in range(4)]; s = sum(w); w = [round(v / s * 255) for v in w]; w[w.index(max(w))] += 255 - sum(w)
        jn = [slot[q['jt'][at['JOINTS_0'][i * 4 + k]]] if w[k] else 0 for k in range(4)]
        skin = 1 if q['mesh'] == 0 else 0
        rest += struct.pack('<4b2H4B4B4B', *[round(clamp(v, -1, 1) * 127) for v in (-nx, ny, -nz)], 127 if skin else 0, *[round(clamp(v / LAYER, 0, 1) * 65535) for v in (u, v)], kind, round(clamp(along, 0, 1) * 255), q['layer'], 0, *jn, *w)
    (clear if q['blend'] else solid).extend(back[i] for i in q['ix'])
    if q['mesh'] == 0: first.update({i: back[i] for i in q['own'] if i not in first}); q['back'] = back; face = base + len(back)
    base += len(back)
assert base < 65536
names = j['meshes'][0]['extras']['targetNames']; morphs, sect = {}, []
for key, full in MORPHS.items():
    t = acc(parts[0]['p']['targets'][names.index(full)]['POSITION']); at, d = array('H'), array('h'); big = max(map(abs, t)) or 1
    for q in parts:
        if q['mesh']: continue
        for i, k in q['back'].items():
            v = t[i * 3:i * 3 + 3]
            if max(map(abs, v)) > 2e-5: at.append(k); d.extend(round(c / big * 32767) for c in (-v[0], v[1], -v[2]))
    morphs[key] = dict(big=big, at=at, d=d)

out = bytearray(); head = dict(span=SPAN, mid=.7, count=base, face=face, solid=len(solid), clear=len(clear), size=LAYER, joints=joints)
def put(x):
    x = bytes(x) if isinstance(x, (bytes, bytearray)) else x.tobytes(); out.extend(b'\0' * (-len(out) % 4)); o = len(out); out.extend(x); return [o, len(x)]
head['pos'], head['rest'], head['index'] = put(pos), put(rest), put(solid + clear)
head['morphs'] = {k: dict(big=m['big'], at=put(m['at']), d=put(m['d'])) for k, m in morphs.items()}
pics, raw, LEVELS = [], [], 5
# Smaller copies, weighted by cover so that clear pixels do not bleed in.
small = layers
for m in range(LEVELS):
    if m: small = [L.convert('RGBa').resize((LAYER >> m, LAYER >> m), Image.BOX).convert('RGBA') for L in small]
    for L in small:
        f = io.BytesIO(); L.save(f, 'WEBP', quality=88, alpha_quality=90, method=6, exact=True); pics.append(put(f.getvalue())); raw.append(L.tobytes())
head['levels'], head['layers'] = LEVELS, len(layers)
head['pictures'] = pics; h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
open(sys.argv[2], 'wb').write(struct.pack('<I', len(h)) + h + out)
if len(sys.argv) > 3: open(sys.argv[3], 'wb').write(b''.join(raw))
print(f'{base} vertices ({face} face), {(len(solid) + len(clear)) // 3} triangles ({len(clear) // 3} see-through), {len(joints)} joints, {len(layers)} pictures of {sum(p[1] for p in pics) / 1e6:.2f} MB, file {(4 + len(h) + len(out)) / 1e6:.2f} MB')
print({k: len(m['at']) for k, m in morphs.items()})
