# Reads a BVH file of the Bandai Namco motion dataset: joint tree, and the pose of every joint in every frame (world axes, metres).
import math
def _rot(axis, deg):
    a = math.radians(deg) / 2; s = math.sin(a); return {'X': (s, 0, 0, math.cos(a)), 'Y': (0, s, 0, math.cos(a)), 'Z': (0, 0, s, math.cos(a))}[axis]
def qmul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return (aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz)
def qrot(q, v):
    x, y, z, w = q; t = (2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0]))
    return (v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0])
def read(path):
    tok = open(path).read().split(); i = 0; joints = []; stack = []
    while tok[i] != 'MOTION':
        t = tok[i]
        if t in ('ROOT', 'JOINT'): joints.append({'name': tok[i + 1], 'parent': stack[-1] if stack else -1}); i += 2
        elif t == 'End': joints.append({'name': None, 'parent': stack[-1]}); i += 2
        elif t == '{': stack.append(len(joints) - 1); i += 1
        elif t == '}': stack.pop(); i += 1
        elif t == 'OFFSET': joints[-1 if joints[-1].get('off') is None else stack[-1]]['off'] = tuple(float(x) / 100 for x in tok[i + 1:i + 4]); i += 4
        elif t == 'CHANNELS': n = int(tok[i + 1]); joints[stack[-1]]['ch'] = tok[i + 2:i + 2 + n]; i += 2 + n
        else: i += 1
    n = int(tok[i + 2]); dt = float(tok[i + 5]); vals = list(map(float, tok[i + 6:]))
    js = [j for j in joints if j['name']]; idx = {id(j): k for k, j in enumerate(js)}; names = [j['name'] for j in js]
    par = [js.index(joints[j['parent']]) if j['parent'] >= 0 else -1 for j in js]
    per = sum(len(j['ch']) for j in js); frames = []
    for f in range(n):
        row = vals[f * per:(f + 1) * per]; k = 0; local = []
        for j in js:
            pos = list(j['off']); q = (0, 0, 0, 1)
            for c in j['ch']:
                v = row[k]; k += 1
                if c.endswith('position'): pos['XYZ'.index(c[0])] = v / 100
                else: q = qmul(q, _rot(c[0], v))
            local.append((tuple(pos), q))
        world = []
        for k2, (p, q) in enumerate(local):
            if par[k2] < 0: world.append((p, q))
            else: P, Q = world[par[k2]]; d = qrot(Q, p); world.append(((P[0] + d[0], P[1] + d[1], P[2] + d[2]), qmul(Q, q)))
        frames.append(world)
    return names, par, frames, dt
