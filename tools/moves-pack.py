# Puts a walk recorded from a real person onto Hikari and stores it in the header of her file.
#   python3 tools/moves-pack.py local/hikari.bin local/動作檔/2-dataset-2_walk_normal_004.bvh
# The recording in use: Bandai Namco Research Motion Dataset 2, "walk, normal", take 4 (CC BY-NC 4.0).
# One whole cycle (two steps) is cut out where it loops best, the forward travel is taken out,
# every bone is turned the way the actor's was, and the feet are put down on Hikari's own ground.
import sys, json, struct, math
sys.path.insert(0, __file__.rsplit('/', 1)[0]); import bvh

S = 1.11  # FIG_SCALE in motion.js
qmul, qrot = bvh.qmul, bvh.qrot
def qinv(q): return (-q[0], -q[1], -q[2], q[3])
def norm(v): l = math.sqrt(sum(x * x for x in v)); return tuple(x / l for x in v)
def sub(a, b): return tuple(x - y for x, y in zip(a, b))
def add(a, b): return tuple(x + y for x, y in zip(a, b))
def mul(v, k): return tuple(x * k for x in v)
def dot(a, b): return sum(x * y for x, y in zip(a, b))
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def qarc(a, b):
    a, b = norm(a), norm(b); c = cross(a, b); w = 1 + dot(a, b)
    if w < 1e-6: return (1, 0, 0, 0)
    l = math.sqrt(dot(c, c) + w * w); return (c[0] / l, c[1] / l, c[2] / l, w / l)
def qmat(cols):  # rotation whose columns are the images of x, y, z
    (a, d, g), (b, e, h), (c, f, i) = cols
    t = a + e + i
    if t > 0: s = math.sqrt(t + 1) * 2; return norm(((h - f) / s, (c - g) / s, (d - b) / s, s / 4))
    if a > e and a > i: s = math.sqrt(1 + a - e - i) * 2; return norm((s / 4, (b + d) / s, (g + c) / s, (h - f) / s))
    if e > i: s = math.sqrt(1 + e - a - i) * 2; return norm(((b + d) / s, s / 4, (f + h) / s, (c - g) / s))
    s = math.sqrt(1 + i - a - e) * 2; return norm(((g + c) / s, (f + h) / s, s / 4, (d - b) / s))
for _c in [((0, -1, 0), (1, 0, 0), (0, 0, 1)), ((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((1, 0, 0), (0, -1, 0), (0, 0, -1)), ((0, 1, 0), (1, 0, 0), (0, 0, -1))]:
    _q = qmat(_c); assert all(abs(a - b) < 1e-9 for v, c in zip(((1, 0, 0), (0, 1, 0), (0, 0, 1)), _c) for a, b in zip(bvh.qrot(_q, v), c)), _c
def qslerp(a, b, t):
    if dot(a, b) < 0: b = mul(b, -1)
    return norm(tuple(x + (y - x) * t for x, y in zip(a, b)))
def qyaw(a): return (0, math.sin(a / 2), 0, math.cos(a / 2))

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1); nX, nY, nZ = mul(X, -1), mul(Y, -1), mul(Z, -1)
# Where Hikari's own axes (x left, y up, z ahead, in her pose of rest) lie in the axes of each recorded bone. Found from the recording:
# the pelvis has y to her right, the spine and head x up the bone and z to her left, the left arm the same axes as hers, the right arm mirrored.
TRUNK, ARM_L, ARM_R = qmat((Z, X, Y)), (0, 0, 0, 1), qmat((X, nY, nZ))
BONES = [  # Hikari, recording, axes, the bone's own direction in her rest (from this joint to the next), and in hers ideally
    ('hips', 'Hips', qmat((nY, X, Z)), ('hips', 'spine'), Y),
    ('spine', 'Spine', TRUNK, ('spine', 'chest'), Y),
    ('upperChest', 'Chest', TRUNK, ('upperChest', 'neck'), Y),
    ('neck', 'Neck', TRUNK, ('neck', 'head'), Y),
    ('head', 'Head', TRUNK, None, Y),
    ('leftShoulder', 'Shoulder_L', ARM_L, ('leftShoulder', 'leftUpperArm'), X),
    ('leftUpperArm', 'UpperArm_L', ARM_L, ('leftUpperArm', 'leftLowerArm'), X),
    ('leftLowerArm', 'LowerArm_L', ARM_L, ('leftLowerArm', 'leftHand'), X),
    ('leftHand', 'Hand_L', ARM_L, ('leftHand', 'leftMiddleProximal'), X),
    ('rightShoulder', 'Shoulder_R', ARM_R, ('rightShoulder', 'rightUpperArm'), nX),
    ('rightUpperArm', 'UpperArm_R', ARM_R, ('rightUpperArm', 'rightLowerArm'), nX),
    ('rightLowerArm', 'LowerArm_R', ARM_R, ('rightLowerArm', 'rightHand'), nX),
    ('rightHand', 'Hand_R', ARM_R, ('rightHand', 'rightMiddleProximal'), nX),
]
# [F] The actor flicks her hands outwards at the wrist, which on Hikari reads as a penguin: a third of it is kept.
HAND = .3
ARM = .6  # [F] how much of the recorded arm swing is kept; see where it is used
OUT = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head', 'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand']

def main(binpath, bvhpath):
    raw = open(binpath, 'rb').read(); size = struct.unpack('<I', raw[:4])[0]; head = json.loads(raw[4:4 + size]); body = raw[4 + size:]
    J = {j[0]: j for j in head['joints']}; rest = {k: tuple(v[2:5]) for k, v in J.items()}; parent = {k: head['joints'][v[1]][0] if v[1] >= 0 else None for k, v in J.items()}
    names, par, F, dt = bvh.read(bvhpath); I = names.index

    # The best loop: the cycle whose last pose is nearest its first, away from the ends of the take.
    def feat(w):
        h = w[I('Hips')][0]; return [c - hc for j in ('Foot_L', 'Foot_R', 'Hand_L', 'Hand_R', 'Head') for c, hc in zip(w[I(j)][0], h)]
    fe = [feat(w) for w in F]; best = None
    for N in range(20, 60):
        for f0 in range(len(F) // 4, len(F) * 3 // 4 - N):
            e = sum((a - b) ** 2 for a, b in zip(fe[f0], fe[f0 + N]))
            if best is None or e < best[0]: best = (e, N, f0)
    _, N, f0 = best; T = N * dt
    h0, h1 = F[f0][I('Hips')][0], F[f0 + N][I('Hips')][0]; go = (h1[0] - h0[0], 0, h1[2] - h0[2]); stride_b = math.hypot(go[0], go[2]); yaw = math.atan2(go[0], go[2]); Yi = qyaw(-yaw)

    # Sizes: her leg from hip to ankle against the actor's; the ground is where the actor's ankle is lowest.
    leg_h = (rest['leftUpperLeg'][1] - rest['leftFoot'][1]) * S
    leg_b = sum(math.dist(F[0][I(a)][0], F[0][I(b)][0]) for a, b in (('UpperLeg_L', 'LowerLeg_L'), ('LowerLeg_L', 'Foot_L')))
    k = leg_h / leg_b; AY = rest['leftFoot'][1] * S; low = min(w[I(j)][0][1] for w in F for j in ('Foot_L', 'Foot_R'))
    def place(p, i):  # a point of frame i in her axes, metres, scaled to her
        path = add(h0, mul(go, i / N)); v = qrot(Yi, sub(p, (path[0], 0, path[2]))); return (v[0] * k, AY + (v[1] - low) * k, v[2] * k)

    # Bones: the recorded turn, then the fixed change of axes, then the small turn that lays her bone on the ideal axis.
    fix = {}
    for h, b, M, seg, ideal in BONES:
        A = qarc(sub(rest[seg[1]], rest[seg[0]]), ideal) if seg else (0, 0, 0, 1)
        fix[h] = qmul(M, A)
    # Feet: turned so that they lie flat on the ground where the recorded foot is flattest.
    def flat(side, frames):
        acc = (0, 0, 0, 0)
        for i in frames:
            w = F[f0 + i]; G = qmul(Yi, w[I('Foot_' + side)][1]); t = sub(w[I('Toes_' + side)][0], w[I('Foot_' + side)][0]); t = qrot(Yi, t)
            want = qyaw(math.atan2(t[0], t[2])); C = qmul(qinv(G), want)
            if dot(C, acc) < 0: C = mul(C, -1)
            acc = add(acc, C)
        return norm(acc)
    def ground(side, i): w = F[f0 + i]; return w[I('Foot_' + side)][0][1] - low, w[I('Toes_' + side)][0][1] - min(v[I('Toes_' + side)][0][1] for v in F)
    # In an ordinary walk the toes pass 1-2 cm over the ground, so being low is not enough: a foot is down only while the ankle or the toes are also nearly still.
    def still(side, i):
        a, b = F[f0 + i - 1], F[f0 + i + 1]
        v = min(math.hypot(b[I(j)][0][0] - a[I(j)][0][0], b[I(j)][0][2] - a[I(j)][0][2]) / (2 * dt) for j in ('Foot_' + side, 'Toes_' + side))
        return max(0, min(1, (.6 - v) / .3))  # 1 below 0.3 m/s, 0 above 0.6 m/s
    flats = {s: [i for i in range(N) if max(ground(s, i)) < .012 and still(s, i) == 1] for s in ('L', 'R')}
    footfix = {s: flat(s, flats[s] or [0]) for s in ('L', 'R')}
    toefix = {}
    for s in ('L', 'R'):
        acc = (0, 0, 0, 0)
        for i in flats[s] or [0]:
            w = F[f0 + i]; C = qmul(qinv(qmul(Yi, w[I('Toes_' + s)][1])), qmul(Yi, w[I('Foot_' + s)][1])); C = qmul(C, footfix[s])
            if dot(C, acc) < 0: C = mul(C, -1)
            acc = add(acc, C)
        toefix[s] = norm(acc)

    BALL = sub(rest['leftToes'], rest['leftFoot']); BALL = mul(BALL, S); TOE = rest['leftToes'][1] * S; HEEL = (0, -AY, -.066)
    frames = []
    for i in range(N + 1):
        w = F[f0 + i]; W = {}
        for h, b, M, seg, ideal in BONES: W[h] = qmul(qmul(Yi, w[I(b)][1]), fix[h])
        W['chest'] = qslerp(W['spine'], W['upperChest'], .5)
        loc = {}
        for h in OUT:
            p_ = parent[h]
            while p_ not in W and p_ is not None: p_ = parent[p_]
            loc[h] = W[h] if p_ is None else qmul(qinv(W[p_]), W[h])
            if h.endswith('Hand'): loc[h] = qslerp((0, 0, 0, 1), loc[h], HAND)
        mid = mul(add(w[I('UpperLeg_L')][0], w[I('UpperLeg_R')][0]), .5); m = place(mid, i)
        hip = sub(m, qrot(W['hips'], mul(sub((0, rest['leftUpperLeg'][1], rest['leftUpperLeg'][2]), rest['hips']), S)))
        feet, fq, toe = [], [], []
        for s in ('L', 'R'):
            q = qmul(qmul(Yi, w[I('Foot_' + s)][1]), footfix[s]); a = list(place(w[I('Foot_' + s)][0], i))
            tq = qmul(qmul(Yi, w[I('Toes_' + s)][1]), qmul(toefix[s], (0, 0, 0, 1))); tl = qmul(qinv(q), tq); pitch = 2 * math.atan2(tl[0], tl[3])
            ball = add(a, qrot(q, BALL)); heel = add(a, qrot(q, HEEL))
            c = max(0, min(1, 1 - (min(ground(s, i)) - .004) / .02)) * still(s, i)  # how surely it is on the ground
            need = max(TOE - ball[1], -heel[1]); a[1] += max(need, c * need)  # never under the ground; on it when the recording says so
            feet += a; fq += q; toe.append(pitch)
        frames.append((loc, hip, feet, fq, toe))
    # Her feet are longer than the actor's after scaling, so the point a foot rolls over would slide. While a foot is down it is pinned to the ground:
    # by the heel while the toes are still up, then by the ball. In the air it makes up the difference before it lands where the recording puts it.
    K = k * stride_b
    def pin(si):
        s = 'LR'[si]; A = [frames[i][2][si * 3:si * 3 + 3] for i in range(N)]; Q = [tuple(frames[i][3][si * 4:si * 4 + 4]) for i in range(N)]; C = [min(ground(s, i)) < .008 and still(s, i) > .5 for i in range(N)]
        out = [None] * N; pv = [None] * N; hold = [0] * N; mode = None; P = None; delta = (0, 0, 0); lift = 0; swing = 1
        for j in range(2 * N):
            i = j % N; Z = j / N * K; q = Q[i]; aw = (A[i][0], A[i][1], A[i][2] + Z); up = -qrot(q, (0, 0, 1))[1]
            if C[i]:
                if mode is None: mode = 'heel' if up < -.03 else 'ball'; P = add(aw, qrot(q, HEEL if mode == 'heel' else BALL)); P = (P[0], 0 if mode == 'heel' else TOE, P[2])
                elif mode == 'heel' and up >= -.03: P = add(sub(P, qrot(q, HEEL)), qrot(q, BALL)); P = (P[0], TOE, P[2]); mode = 'ball'
                res = sub(P, qrot(q, HEEL if mode == 'heel' else BALL)); delta = sub(res, aw); pv[i] = qrot(q, HEEL if mode == 'heel' else BALL)
            else:
                if mode is not None:
                    mode = None; lift = j; n = 1
                    if C[(j - 1) % N] and P[1] == 0: P = None  # it left from the heel
                    while not C[(j + n) % N] and n < N: n += 1
                    swing = n
                u = (j - lift) / swing; e = u * u * (3 - 2 * u); res = add(aw, mul(delta, 1 - e))
                need = max(TOE - add(res, qrot(q, BALL))[1], -add(res, qrot(q, HEEL))[1], 0); res = (res[0], res[1] + need, res[2])
                if P is not None:  # the ball stays on its spot until it is off the ground
                    b = add(res, qrot(q, BALL)); h = max(0, min(1, 1 - (b[1] - TOE) / .012)); res = (res[0] - (b[0] - P[0]) * h, res[1], res[2] - (b[2] - P[2]) * h); hold[i] = (h, qrot(q, BALL))
                    if h == 0: P = None  # once the ball is off, it is free: it must not be pulled back as it comes down again
            if j >= N: out[i] = (res[0], res[1], res[2] - Z)
        # The point the foot turns over, from the ankle: a shorter step is scaled, and a foot turned a little is turned, about it, so that it stays put.
        # In the air it goes over from the last one to the next.
        for i in range(N):
            if pv[i] is not None: continue
            a = 1
            while pv[(i - a) % N] is None: a += 1
            b = 1
            while pv[(i + b) % N] is None: b += 1
            u = a / (a + b); e = u * u * (3 - 2 * u); v = add(mul(pv[(i - a) % N], 1 - e), mul(pv[(i + b) % N], e))
            if hold[i]: v = add(mul(v, 1 - hold[i][0]), mul(hold[i][1], hold[i][0]))
            pv[i] = v
        return out, pv
    PV = [[], []]
    for si in (0, 1):
        res, PV[si] = pin(si)
        for i in range(N): frames[i][2][si * 3:si * 3 + 3] = res[i]
        frames[N][2][si * 3:si * 3 + 3] = res[0]
    # Close the loop: what is left over at the end is spread over the cycle.
    first, last = frames[0], frames[N]; out_q, out_h, out_f, out_fq, out_t, out_p = [], [], [], [], [], []
    for i in range(N):
        t = i / N; loc, hip, feet, fq, toe = frames[i]
        for h in OUT:
            d = qmul(qinv(last[0][h]), first[0][h]); q = qmul(loc[h], qslerp((0, 0, 0, 1), d, t)); out_q += [round(x, 4) for x in q]
        out_h += [round(x + (a - b) * t, 4) for x, a, b in zip(hip, first[1], last[1])]
        out_f += [round(x + (a - b) * t, 4) for x, a, b in zip(feet, first[2], last[2])]
        out_fq += [round(x, 4) for x in fq]; out_t += [round(x, 4) for x in toe]; out_p += [round(PV[s][i][k], 4) for s in (0, 1) for k in (0, 2)]
    # [F] Upright: the actor walks bent a little forward with her head down, which on Hikari reads as a grown woman. Each of the trunk, neck and head is
    # turned about her left-right axis so that, in the world, it leans on average as it does in her rest; the sway of each step stays. Bones in order, parents first.
    def pitch(q):
        if q[3] < 0: q = mul(q, -1)
        return 2 * math.atan2(q[0], q[3])
    def at(i, h): k = (i * len(OUT) + OUT.index(h)) * 4; return k
    def world(i, h):
        q = tuple(out_q[at(i, h):at(i, h) + 4]); p_ = parent[h]
        while p_ is not None and p_ not in OUT: p_ = parent[p_]
        return q if p_ is None else qmul(world(i, p_), q)
    hang = {h: [world(i, h) for i in range(N)] for h in ('leftUpperArm', 'rightUpperArm')}  # the arms hang as they did: only the body straightens
    for h in ('spine', 'chest', 'upperChest', 'neck', 'head'):
        bend = sum(pitch(world(i, h)) for i in range(N)) / N; turn = (-math.sin(bend / 2), 0, 0, math.cos(bend / 2))
        for i in range(N):
            wp = qmul(world(i, h), qinv(tuple(out_q[at(i, h):at(i, h) + 4])))  # the parent's turn in the world
            out_q[at(i, h):at(i, h) + 4] = [round(x, 4) for x in qmul(qmul(qinv(wp), qmul(turn, wp)), tuple(out_q[at(i, h):at(i, h) + 4]))]
        print(f'{h}: leaned {math.degrees(bend):+.1f} degrees forward in the world on average; set upright')
    for h, W_ in hang.items():
        for i in range(N):
            wp = qmul(world(i, h), qinv(tuple(out_q[at(i, h):at(i, h) + 4])))
            out_q[at(i, h):at(i, h) + 4] = [round(x, 4) for x in qmul(qinv(wp), W_[i])]
    # [F] Arms nearer the body: the actor swings hers 40 degrees ahead, which reads as a grown woman striding. A quiet girl keeps her arms close
    # (animators, CGWORLD 2020) and people swing theirs some 25 +- 10 degrees (PLoS One 2019): each arm keeps ARM of its swing about its mean.
    for h in ('leftShoulder', 'leftUpperArm', 'leftLowerArm', 'rightShoulder', 'rightUpperArm', 'rightLowerArm'):
        acc = (0, 0, 0, 0)
        for i in range(N):
            q = tuple(out_q[at(i, h):at(i, h) + 4])
            if dot(q, acc) < 0: q = mul(q, -1)
            acc = add(acc, q)
        mid = norm(acc)
        for i in range(N): out_q[at(i, h):at(i, h) + 4] = [round(x, 4) for x in qslerp(mid, tuple(out_q[at(i, h):at(i, h) + 4]), ARM)]
    # Mid-stance: the moment the foot in the air passes the one on the ground, as a part of the cycle.
    def passing(a, b):
        for i in range(N):
            j = (i + 1) % N; za, zb = out_f[i * 6 + a * 3 + 2] - out_f[i * 6 + b * 3 + 2], out_f[j * 6 + a * 3 + 2] - out_f[j * 6 + b * 3 + 2]
            if za < 0 <= zb: return round((i + za / (za - zb)) / N, 4)
    mids = [passing(1, 0), passing(0, 1)]  # left on the ground (the right passes it), right on the ground
    # Standing arms: the arms as they hang on average while she walks.
    stand = []
    for h in ['leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand']:
        j = OUT.index(h); acc = (0, 0, 0, 0)
        for i in range(N):
            q = tuple(out_q[(i * len(OUT) + j) * 4:(i * len(OUT) + j) * 4 + 4])
            if dot(q, acc) < 0: q = mul(q, -1)
            acc = add(acc, q)
        stand += [round(x, 4) for x in norm(acc)]
    head['moves'] = {'walk': {'from': bvhpath.rsplit('/', 1)[-1], 'T': round(T, 4), 'stride': round(k * stride_b, 4), 'n': N, 'j': OUT, 'q': out_q, 'hips': out_h, 'feet': out_f, 'fq': out_fq, 'toe': out_t, 'piv': out_p, 'mid': mids},
                     'stand': {'j': OUT[6:], 'q': stand}}
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
    open(binpath, 'wb').write(struct.pack('<I', len(h)) + h + body)
    print(f'cycle {T:.3f} s from frame {f0}, stride {k * stride_b:.3f} m ({stride_b:.3f} recorded, scale {k:.3f}), {k * stride_b / T:.2f} m/s, mid-stance at {mids}, feet flat in {len(flats["L"])}/{len(flats["R"])} frames, header {len(h) / 1e3:.0f} kB')

main(*sys.argv[1:3])
