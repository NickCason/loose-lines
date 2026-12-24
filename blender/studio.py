"""Portraits of a car on a sheet of drawing paper. Builds the car, sets it down on paper, draws construction lines and dimensions round it with
a pencil that wobbles (real strokes in the scene, so they pass under the car and go out of focus), lights it like a product and renders it with
Cycles. The paper itself is added afterwards: Cycles gives the car, its shadow and the strokes with transparency, numpy lays them on the sheet.
  python studio.py ray hero|front|side|...|sheet [--w 2400] [--spp 220] [--dev OPTIX|CUDA|CPU] [--mesh ray.npz] [--seed 0] [--view front34]
  python studio.py ray pack ray.npz    build the car once, far denser than the game needs, and keep it, so that another machine only has to render
Needs Blender's Python (pip install bpy).

What is special about a portrait is in the car's own file, in a dict called PAGE:
  shots    name: (eye, target, width of view, aperture, focus, what is drawn on the ground, what in the plane through the middle, doors in degrees)
           on the ground: axes, plan, flow, wheels, base, width; in the plane: heights, hubs, numbers, overall, and every name in `lines`
  six      the same for the six plain views of `sheet`: (eye, target, width of view)
  size     nose, tail, width, height: the dimensions that are written down
  plan     a function: the outline from above and which way is outwards; flow: a function: lines (x, z) on the ground
  lines    name: polylines (z, y) in the plane through the middle; notes: (text, (z, y), height)
  stamp    name: where NOT TO SCALE goes: across, up, size; gap: how far from the car its width is written
  colours  of paint, paint2, rim; lacquer: materials that are painted on this car, not metal; glow: the shape of the tail lamps, see glow()
  low      watts of a long low box beside the camera; lamps: small lights inside, (place, aimed at, metres across, watts)
"""

import math, os, sys, time
import bpy
import numpy as np
from mathutils import Vector
from shop import A, COL, HERE, T0, arclen, arg, bspl, load, look, resample, scene, swing, true_normals, unit

RNG = np.random.default_rng(7)


# ------------------------------------------------------------------ a hand that draws: strokes with wobble, pressure and overshoot
def noise(n, step, rng=RNG):
    """smooth random wobble, about one swing every `step` points, within -1..1"""
    k = max(4, int(n / step) + 3)
    return bspl(np.c_[rng.uniform(-1, 1, k), np.zeros(k), np.zeros(k)], np.linspace(0, k - 1.001, n))[:, 0]


def stroke(P, w=0.0060, normal=(0, 1, 0), wobble=0.004, over=0.05, twice=False):
    """a pencil line through the points P as a flat ribbon facing `normal`"""
    res = []
    P = A(P, float)
    nn = A(normal, float)
    for _ in range(2 if twice else 1):
        q = P.copy()
        q[0] -= unit(q[1:2] - q[:1])[0] * over * RNG.uniform(0.3, 1)
        q[-1] += unit(q[-1:] - q[-2:-1])[0] * over * RNG.uniform(0.3, 1)
        L = arclen(q)[-1]
        n = max(6, int(L / 0.02))
        q = resample(q, n)
        T = unit(np.gradient(q, axis=0))
        S = unit(np.cross(nn, T))
        q = q + S * (noise(n, 22) * wobble + noise(n, 7) * wobble * 0.3)[:, None] + S * RNG.uniform(-1, 1) * wobble * 0.8
        s = np.linspace(0, 1, n)
        W = 1.45 * w * (0.72 + 0.28 * noise(n, 9)) * np.minimum(1, np.minimum(s, 1 - s) * L / 0.05 + 0.25)
        res.append(
            (
                np.concatenate([q - S * W[:, None] / 2, q + S * W[:, None] / 2]),
                np.r_[[[i, i + 1, n + i + 1, n + i] for i in range(n - 1)]],
            )
        )
    return res


# fmt: off
GLYPHS = {'0': [[(2, 6), (.5, 5), (0, 3), (.5, 1), (2, 0), (3.5, 1), (4, 3), (3.5, 5), (1.9, 6)]], '1': [[(1, 4.8), (2.2, 6), (2.2, 0)]], '2': [[(.3, 4.8), (1, 5.8), (2.4, 6), (3.6, 5), (3.4, 3.6), (0, 0), (4, .1)]],
          '3': [[(.4, 5.6), (2, 6), (3.6, 5), (2.8, 3.4), (1.6, 3.1), (3.4, 2.8), (3.9, 1.4), (2.4, 0), (.2, .5)]], '4': [[(3, 0), (3, 6), (0, 2), (4.2, 2)]], '5': [[(3.7, 6), (.8, 6), (.5, 3.5), (2.2, 3.9), (3.8, 2.7), (3.4, .8), (1.8, 0), (.2, .6)]],
          '6': [[(3.2, 5.9), (1.4, 4.6), (.3, 2.4), (.6, .6), (2, 0), (3.6, .8), (3.6, 2.4), (2.2, 3.3), (.5, 2.3)]], '7': [[(0, 6), (4, 6), (1.4, 0)]], '8': [[(2, 3.2), (.5, 4.4), (1.2, 5.8), (2.9, 5.8), (3.5, 4.5), (2, 3.2), (.2, 1.7), (1, .1), (3, .1), (3.8, 1.6), (2, 3.2)]],
          '9': [[(3.6, 3.9), (2.2, 3), (.6, 3.6), (.5, 5.2), (1.9, 6), (3.5, 5.3), (3.6, 3.9), (3.2, 1.6), (2.2, 0)]], '.': [[(1.6, .1), (2.2, .1), (2.2, .6), (1.6, .6), (1.7, .2)]], '°': [[(1, 4.6), (.1, 5.4), (1, 6.4), (2, 5.5), (1, 4.6)]], ' ': [],
          'N': [[(0, 0), (0, 6), (4, 0), (4, 6)]], 'O': [[(2, 6), (.3, 4.9), (0, 3), (.4, 1), (2, 0), (3.8, 1), (4.2, 3), (3.7, 5), (1.9, 6)]], 'T': [[(0, 6), (4.2, 6)], [(2.1, 6), (2.1, 0)]], 'S': [[(3.7, 5.2), (2.4, 6), (.8, 5.6), (.5, 4.2), (2, 3.2), (3.7, 2.2), (3.4, .6), (1.8, 0), (.2, .8)]],
          'C': [[(3.8, 5), (2.4, 6), (.7, 5.2), (0, 3), (.6, .8), (2.3, 0), (3.8, .9)]], 'A': [[(0, 0), (2, 6), (4, 0)], [(.8, 2.2), (3.2, 2.2)]], 'L': [[(0, 6), (0, 0), (3.6, 0)]], 'E': [[(3.7, 6), (0, 6), (0, 0), (3.8, 0)], [(0, 3.1), (2.9, 3.1)]], 'R': [[(0, 0), (0, 6), (2.8, 6), (3.7, 4.8), (2.8, 3.4), (0, 3.3)], [(1.8, 3.3), (3.9, 0)]]}
SOFT = set('0235689°OSC')                                                 # glyphs drawn in curves
# fmt: on
def write(text, at, right, up, h, w=0.005):
    """hand lettering: text centred on a point, in the plane of `right` and `up`"""
    at, right, up = A(at, float), A(right, float), A(up, float)
    n = np.cross(right, up)
    u = h / 6
    x = -len(text) * 5.6 * u / 2
    res = []
    for ch in text:
        for g in GLYPHS[ch]:
            g = A(g, float) + RNG.uniform(-0.12, 0.12, (len(g), 2))
            g = bspl(np.c_[g, 0 * g[:, 0]], np.linspace(0, len(g) - 1, 6 * len(g)))[:, :2] * 1.0 if ch in SOFT else g
            res += stroke([at + right * (x + (a + b * 0.10) * u) + up * b * u for a, b in g], w, n, 0.0010, 0.003)
        x += 5.6 * u * RNG.uniform(0.95, 1.05)
    return res


def tick(p, d, n, s=0.045):
    return stroke([A(p) - A(d) * s, A(p) + A(d) * s], 0.006, n, 0.001, 0.004)


def dimension(a, b, text, right, up, h=0.13, side=1, shift=0.0):
    """a dimension line on the ground or in a plane: two slashes, a line, a number beside it"""
    a, b, right, up = (A(v, float) for v in (a, b, right, up))
    n = np.cross(right, up)
    d = unit((b - a)[None])[0]
    k = unit((d + unit(np.cross(n, d)[None])[0])[None])[0]
    return (
        stroke([a, b], 0.004, n, 0.003, 0.09)
        + tick(a, k, n)
        + tick(b, k, n)
        + write(text, (a + b) / 2 + right * shift + up * (0.05 if side > 0 else -0.05 - h), right, up, h)
    )


# ------------------------------------------------------------------ what is drawn on the sheet, by the side one looks from
def ground_lines(car, eye, what):
    """what is drawn on the paper under the car: axes, its outline from above, the wheels, wheelbase and width"""
    y = 0.0015
    blue, dark = [], []
    g = lambda *p: [(x, y, z) for x, z in p]
    sx, sz = np.sign(eye[0]) or 1, np.sign(eye[2]) or 1
    size, hubs = car.page['size'], (car.front, car.rear)
    half = size['width'] / 2
    if 'axes' in what:
        for a in np.arange(-4.6, 4.6, 0.62):  # centre line, dash and dot
            blue += stroke(g((0, a), (0, a + 0.44)), 0.004, wobble=0.002, over=0.01)
            blue += stroke(g((0, a + 0.51), (0, a + 0.55)), 0.004, wobble=0.001, over=0.002)
        for W in hubs:
            blue += stroke(g((-2.1, W['z']), (2.1, W['z'])), 0.004, twice=True)
        track = (car.front['x'] + car.rear['x']) / 2
        for x in (track, -track):
            blue += stroke(g((x, size['tail'] - 1.25), (x, size['nose'] + 1.25)), 0.003)
    if 'plan' in what:
        c, d = car.page['plan']()
        for o in (0.13, 0.145):
            p = c + d * o
            p[:, 1] = y
            dark += stroke(np.r_[p, p[::-1] * A([-1, 1, 1])], 0.0042, wobble=0.007, over=0.12)
    if 'flow' in what:
        for line in car.page['flow']():
            blue += stroke([(x, y, z) for x, z in line], 0.0038, wobble=0.006, over=0.15)
    if 'wheels' in what:
        for W in hubs:
            t = np.linspace(-0.3, 2 * np.pi + 0.25, 60)
            c, k = sx * (half + 0.55), W['r']
            blue += stroke([(c + k * math.cos(a), y, W['z'] + k * math.sin(a)) for a in t], 0.0032, wobble=0.003)
    rx, ux = A([0, 0, -sx]), A([-sx, 0, 0])
    rz, uz = A([sz, 0, 0]), A([0, 0, -sz])
    if 'base' in what:
        x = sx * (half + 0.53)
        base = '%.0f' % (1000 * (car.front['z'] - car.rear['z']))
        dark += dimension((x, y, car.front['z']), (x, y, car.rear['z']), base, rx, ux, 0.17, -1)
        for W in hubs:
            dark += stroke(g((sx * (half + 0.05), W['z']), (sx * (half + 0.65), W['z'])), 0.003, over=0.02)
    if 'width' in what:
        end = size['nose'] if sz > 0 else size['tail']
        z = end + sz * car.page.get('gap', 0.6)
        dark += dimension((-half, y, z), (half, y, z), '%.0f' % (1000 * size['width']), rz, uz, 0.17, -1, -0.50)
        for x in (-half, half):
            dark += stroke(g((x, end), (x, z + sz * 0.12)), 0.003, over=0.02)
    return blue, dark


def side_lines(car, eye, what):
    """lines in the plane through the middle of the car: they come out of its silhouette"""
    sx = np.sign(eye[0]) or 1
    n = A([sx, 0, 0])
    r, u = A([0, 0, -sx]), A([0, 1.0, 0])
    s = lambda *q, **k: stroke([(0, y, z) for z, y in q], k.pop('w', 0.0045), n, **k)
    blue, dark = [], []
    size = car.page['size']
    nose, tail, top = size['nose'], size['tail'], size['height']
    if 'heights' in what:
        blue += s((nose + 0.65, top), (tail - 0.85, top), twice=True) + s((nose + 0.75, 0.002), (tail - 0.95, 0.002), twice=True)
    if 'hubs' in what:
        for W in (car.front, car.rear):
            blue += s((W['z'], -0.10), (W['z'], top + 0.46), twice=True)
    for line in [l for k, lines in car.page['lines'].items() if k in what for l in lines]:
        blue += s(*line, w=0.005)
    if 'numbers' in what:  # height at the tail, wheelbase over the roof, notes
        z = tail - 0.725
        dark += s((z, 0.004), (z, top), wobble=0.003, over=0.06)
        for y in (0.004, top):
            dark += tick((0, y, z), unit(A([[0, 1.0, 1.0]]))[0], n)
        dark += write('%.0f' % (1000 * top), (0, top / 2 - 0.02, z - 0.30), r, u, 0.125)
        base = '%.0f' % (1000 * (car.front['z'] - car.rear['z']))
        dark += dimension((0, top + 0.40, car.front['z']), (0, top + 0.40, car.rear['z']), base, r, u, 0.125)
        for text, (z, y), h in car.page['notes']:
            dark += write(text, (0, y, z), r, u, h)
    if 'overall' in what:  # standing on the ground nearer to the eye, drawn so that it lines up with the car behind it
        X = 4.4 * sx
        k = (abs(eye[0]) - 4.4) / abs(eye[0])
        a, b = ((X, 0.235, eye[2] + (z - eye[2]) * k) for z in (nose, tail))
        dark += dimension(a, b, '%.0f' % (1000 * (nose - tail)), r, u, 0.085, -1)
        for q in (a, b):
            dark += stroke([(X, 0.17, q[2]), (X, 0.34, q[2])], 0.003, n, 0.001, 0.01)
    return blue, dark


# ------------------------------------------------------------------ the pictures
INKS = dict(blue=(0.17, 0.22, 0.48), dark=(0.045, 0.040, 0.055), red=(0.50, 0.075, 0.045))


def stamp(shot, text, u, v, size):
    """lettering on the ground at a place in the picture (u, v from -1 to 1), square to the viewer"""
    p, q = A(shot[0], float), A(shot[1], float)
    f = unit((q - p)[None])[0]
    r = unit(np.cross(f, A([0, 1.0, 0]))[None])[0]
    k = math.tan(math.radians(shot[2]) / 2)
    d = f + r * u * k + np.cross(r, f) * v * k * 0.525
    g = p - d * p[1] / d[1]
    up = unit(A([[f[0], 0, f[2]]]))[0]
    return write(
        text,
        (g[0], 0.0015, g[2]),
        r,
        up * min(2.2, 1 / max(0.2, -f[1] - v * k * 0.35)),
        size * np.linalg.norm(g - p),
        0.0015 * np.linalg.norm(g - p),
    )


def heat(mesh):
    """marks every point of a lamp: 0 on its rim, 1 inside"""
    V, F = np.empty(len(mesh.vertices) * 3), np.empty(len(mesh.loops), int)
    mesh.vertices.foreach_get('co', V)
    mesh.loops.foreach_get('vertex_index', F)
    same = np.unique(np.round(V.reshape(-1, 3) * 1e4).astype(int), axis=0, return_inverse=True)[1].ravel()
    f = same[F.reshape(-1, 3)]
    edges, faces = np.unique(np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1), axis=0, return_counts=True)
    inside = np.ones(same.max() + 1)
    inside[edges[faces == 1]] = 0
    mesh.attributes.new('heat', 'FLOAT', 'POINT').data.foreach_set('value', inside[same])


def glow(m, bars, lean, height):
    """tail lamps lit from inside: hot along the middle, deep red towards the edges. bars: (x, height) of upright bars, leaning in by `lean` per
    metre round the given height; None for lamps of any other shape"""
    t = m.node_tree
    t.nodes.clear()
    N, L = lambda k: t.nodes.new('ShaderNode' + k), t.links.new
    if not bars:  # thin lines of light, hot along their middle
        at, ramp, em, o = N('Attribute'), N('ValToRGB'), N('Emission'), N('OutputMaterial')
        at.attribute_name = 'heat'
        e = ramp.color_ramp.elements
        e[0].color, e[1].color = (0.30, 0.002, 0.001, 1), (1.7, 0.20, 0.05, 1)
        e.new(0.45).color = (1.0, 0.018, 0.006, 1)
        em.inputs[1].default_value = 2.2
        for a, b in ((at.outputs['Fac'], ramp.inputs[0]), (ramp.outputs[0], em.inputs[0]), (em.outputs[0], o.inputs[0])):
            L(a, b)
        return
    pos, xyz, ax, tilt, add, ramp, em, o = [
        N(k) for k in ('NewGeometry', 'SeparateXYZ', 'Math', 'Math', 'Math', 'ValToRGB', 'Emission', 'OutputMaterial')
    ]
    ax.operation, tilt.operation = 'ABSOLUTE', 'MULTIPLY_ADD'  # across the bars: |x| plus their lean, then onto the ramp
    tilt.inputs[1].default_value, tilt.inputs[2].default_value = lean, -lean * height
    lo, hi = min(x for x, _ in bars) - 0.07, max(x for x, _ in bars) + 0.048
    scale = N('MapRange')
    scale.inputs['From Min'].default_value, scale.inputs['From Max'].default_value = lo, hi
    L(pos.outputs['Position'], xyz.inputs[0])
    L(xyz.outputs['X'], ax.inputs[0])
    L(xyz.outputs['Z'], tilt.inputs[0])
    L(ax.outputs[0], add.inputs[0])
    L(tilt.outputs[0], add.inputs[1])
    L(add.outputs[0], scale.inputs['Value'])
    L(scale.outputs[0], ramp.inputs[0])
    L(ramp.outputs[0], em.inputs[0])
    L(em.outputs[0], o.inputs[0])
    e = ramp.color_ramp.elements
    e[0].color = e[1].color = (0.20, 0, 0, 1)
    for x, h in bars:
        for d, v in (
            (-0.032, (0.22, 0, 0, 1)),
            (-0.011, (1.0, 0.012, 0.004, 1)),
            (0, (1.6, 0.07, 0.02, 1)),
            (0.011, (1.0, 0.012, 0.004, 1)),
            (0.032, (0.22, 0, 0, 1)),
        ):
            e.new((x - lean * h / 2 + d - lo) / (hi - lo)).color = v
    em.inputs[1].default_value = 1.8


def studio(car, parts, w, h, spp, dev, eye=(3, 1, 5), fill=False):
    """scene, materials, paper light: softboxes above and beside, a white sheet below that lights the car from underneath"""
    parts = [(n, 'cloth' if n == 'driver' and k == 'paint2' else k, m) for n, k, m in parts]  # his gloves are not lacquered
    COL['cloth'] = ((0.72, 0.68, 0.60), 0.85, 0, 0)
    s = scene(parts)
    look(s, 'colour')
    C = bpy.data
    for ob in list(C.objects):
        if ob.type == 'LIGHT' or ob.name == 'ground':
            C.objects.remove(ob)
    for k, c in car.page['colours'].items():
        C.materials[k].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)
    for k in car.page.get('lacquer', ()):
        b = C.materials[k].node_tree.nodes['Principled BSDF'].inputs
        b['Metallic'].default_value, b['Roughness'].default_value, b['Coat Weight'].default_value = 0, 0.35, 1
    b = C.materials['paint'].node_tree.nodes['Principled BSDF'].inputs
    b['Roughness'].default_value = 0.40
    b['Coat Weight'].default_value = 1
    b['Coat Roughness'].default_value = 0.012
    b['Coat IOR'].default_value = 1.6
    heat(C.objects['lamp_rear'].data)
    glow(C.materials['lamp_rear'], *car.page['glow'])
    C.materials['lamp_front!'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 6
    me = C.meshes.new('paper')
    me.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)])
    m = C.materials.new('paper')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.80, 0.74, 0.64, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
    me.materials.append(m)
    ob = C.objects.new('catcher', me)
    ob.is_shadow_catcher = True
    ob.visible_diffuse = ob.visible_glossy = ob.visible_transmission = ob.visible_shadow = False
    s.collection.objects.link(ob)
    ob = C.objects.new('paper', me)
    ob.location = (0, 0, -0.002)
    ob.visible_camera = False
    s.collection.objects.link(ob)
    t = s.world.node_tree
    t.nodes.clear()
    N = lambda k, **v: (lambda n: [setattr(n, a, x) for a, x in v.items()] and n or n)(t.nodes.new('ShaderNode' + k))
    g, x, r, bg, o = N('TexCoord'), N('SeparateXYZ'), N('ValToRGB'), N('Background'), N('OutputWorld')
    mp = N('Math', operation='MULTIPLY_ADD')
    mp.inputs[1].default_value = mp.inputs[2].default_value = 0.5
    for a, c in (
        (g.outputs['Generated'], x.inputs[0]),
        (x.outputs['Z'], mp.inputs[0]),
        (mp.outputs[0], r.inputs[0]),
        (r.outputs[0], bg.inputs[0]),
        (bg.outputs[0], o.inputs[0]),
    ):
        t.links.new(a, c)
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0, (0.42, 0.39, 0.35, 1)
    e[1].position, e[1].color = 1, (0.20, 0.20, 0.21, 1)
    for p, v in (
        (0.495, (0.46, 0.43, 0.38, 1)),
        (0.508, (0.86, 0.82, 0.75, 1)),
        (0.545, (0.40, 0.38, 0.36, 1)),
        (0.62, (0.11, 0.11, 0.115, 1)),
        (0.80, (0.045, 0.045, 0.05, 1)),
        (0.92, (0.05, 0.05, 0.055, 1)),
    ):
        e.new(p).color = v
    lp, bd, mw = N('LightPath'), N('Background'), N('MixShader')
    bd.inputs[0].default_value = (0.30, 0.29, 0.30, 1)  # mirrors see a room with a bright horizon, matt things a dim even light
    for a, c in (
        (lp.outputs['Is Diffuse Ray'], mw.inputs[0]),
        (bg.outputs[0], mw.inputs[1]),
        (bd.outputs[0], mw.inputs[2]),
        (mw.outputs[0], o.inputs[0]),
    ):
        t.links.new(a, c)
    # softboxes: (place, aimed at, width, height, watts, colour): a long strip overhead, a key beside the camera, a thin one across that draws the edge
    kx, kz = np.sign(eye[0]) or 1, np.sign(eye[2]) or 1
    low = car.page.get('low', 0)  # a long low box beside the camera, for a car whose flanks turn away from the light
    for p, q, a, c, e, k in (
        ((0.25 * kx, 3.6, 0), (0, 0, 0), 0.85, 6.4, 430, (1, 0.985, 0.96)),
        ((3.6 * kx, 2.9, 2.6 * kz), (0.3 * kx, 0.55, 0.5 * kz), 1.7, 2.3, 330, (1, 0.95, 0.88)),
        ((-3.9 * kx, 1.9, -1.2 * kz), (0, 0.7, 0), 0.55, 4.6, 190, (0.90, 0.94, 1)),
        ((-0.9 * kx, 1.15, 5.6 * kz), (0, 0.55, 1.6 * kz), 3.0, 0.5, 120, (1, 0.98, 0.95)),
    ) + ((((4.6 * kx, 0.55, 0.6 * kz), (0, 0.32, 0), 0.7, 6.0, low, (1, 0.97, 0.92)),) if low else ()):
        l = C.lights.new('box', 'AREA')
        l.shape = 'RECTANGLE'
        l.size, l.size_y, l.energy = a, c, e
        l.color = k
        ob = C.objects.new('box', l)
        f = lambda v: Vector((v[0], -v[2], v[1]))
        ob.location = f(p)
        ob.rotation_euler = (f(q) - f(p)).to_track_quat('-Z', 'Y').to_euler()
        s.collection.objects.link(ob)
    # small lights inside, which one does not see: (place, aimed at, metres across, watts)
    cabin = [((2.1, 1.75, -1.9), (0.40, 0.80, -0.10), 0.7, 34)] if fill else []
    for p, q, size, watts in [*cabin, *car.page.get('lamps', ())]:
        l = C.lights.new('lamp', 'AREA')
        l.size, l.energy = size, watts
        ob = C.objects.new('lamp', l)
        f = lambda v: Vector((v[0], -v[2], v[1]))
        ob.location = f(p)
        ob.rotation_euler = (f(q) - f(p)).to_track_quat('-Z', 'Y').to_euler()
        ob.visible_glossy = ob.visible_camera = False
        s.collection.objects.link(ob)
    s.render.engine = 'CYCLES'
    c = s.cycles
    if dev != 'CPU':
        p = bpy.context.preferences.addons['cycles'].preferences
        p.compute_device_type = dev
        p.get_devices()
        for d in p.devices:
            d.use = d.type == dev
        c.device = 'GPU'
        print('device', dev, p.has_active_device())
    s.render.threads_mode = 'FIXED'
    s.render.threads = 3 if os.name != 'nt' else 8
    c.samples = spp
    c.seed = arg('--seed', 0)
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.012
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 6
    c.diffuse_bounces = 2
    c.glossy_bounces = 4
    c.transparent_max_bounces = 12
    c.sample_clamp_indirect = 6
    s.render.use_persistent_data = True
    s.render.film_transparent = True
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Punchy'
    s.view_settings.exposure = 0.25
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.render.image_settings.color_depth = '16'
    if hasattr(c, 'denoising_use_gpu'):
        c.denoising_use_gpu = dev != 'CPU'
    cam = C.objects.new('cam', C.cameras.new('cam'))
    s.collection.objects.link(cam)
    s.camera = cam
    return s, cam


def pencil(s, name, strokes):
    """strokes as one mesh; the grain of the paper breaks the line up"""
    V, F, k = [], [], 0
    for v, f in strokes:
        V.append(v)
        F.append(f + k)
        k += len(v)
    if not V:
        return
    V = np.concatenate(V)
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.c_[V[:, 0], -V[:, 2], V[:, 1]].tolist(), [], np.concatenate(F).tolist())
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    N = lambda k: t.nodes.new('ShaderNode' + k)
    o, mx, tr, em, no, rp, gc = (
        N('OutputMaterial'),
        N('MixShader'),
        N('BsdfTransparent'),
        N('Emission'),
        N('TexNoise'),
        N('ValToRGB'),
        N('TexCoord'),
    )
    em.inputs[0].default_value = (*INKS[name], 1)
    no.inputs['Scale'].default_value = 210
    no.inputs['Detail'].default_value = 2
    rp.color_ramp.elements[0].position, rp.color_ramp.elements[1].position = 0.27, 0.45
    for a, b in (
        (gc.outputs['Object'], no.inputs['Vector']),
        (no.outputs[0], rp.inputs[0]),
        (rp.outputs[0], mx.inputs[0]),
        (tr.outputs[0], mx.inputs[1]),
        (em.outputs[0], mx.inputs[2]),
        (mx.outputs[0], o.inputs[0]),
    ):
        t.links.new(a, b)
    me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    s.collection.objects.link(ob)
    ob.visible_shadow = False
    ob.visible_glossy = False
    ob.visible_diffuse = False


def paper(w, h):
    """a warm sheet: mottled, with a fine grain and a slightly darker edge"""
    r, soft = np.random.default_rng(3), 0

    def spread(n, k):
        """weights that spread k coarse values smoothly over n pixels"""
        t = np.arange(n) * (k - 2) / n
        i = t.astype(int)
        f = (t - i) ** 2 * (3 - 2 * (t - i))
        m = np.zeros((n, k))
        m[np.arange(n), i], m[np.arange(n), i + 1] = 1 - f, f
        return m

    for k, a in ((9, 0.007), (30, 0.006), (90, 0.005)):
        ky = max(4, k * h // w + 2)
        soft = soft + a * spread(h, ky) @ r.normal(size=(ky, k + 2)) @ spread(w, k + 2).T
    g = r.normal(size=(h, w))
    g = (g + np.roll(g, 1, 0) + np.roll(g, 1, 1)) / 1.73
    d = np.hypot((np.arange(w) - w * 0.5)[None] / w, (np.arange(h) - h * 0.52)[:, None] / w)
    return np.clip(A([0.972, 0.946, 0.893]) * (1 + soft + 0.009 * g - 0.13 * np.maximum(d - 0.30, 0) ** 1.4)[..., None], 0, 1)


def shoot(s, cam, shot, w, h):
    """one picture as an array, bottom row first"""
    p, q, fov = shot[:3]
    f = lambda a: Vector((a[0], -a[2], a[1]))
    cam.location = f(p)
    cam.rotation_euler = (f(q) - f(p)).to_track_quat('-Z', 'Y').to_euler() if abs(p[0]) + abs(p[2]) > 0.5 else (0, 0, math.pi / 2)
    cam.data.angle = math.radians(fov)
    if len(shot) > 4:
        cam.data.dof.use_dof = True
        cam.data.dof.aperture_fstop = shot[3]
        cam.data.dof.focus_distance = float((A(shot[4]) - A(p)) @ unit((A(q) - A(p))[None].astype(float))[0])
        cam.data.dof.aperture_blades = 9
    out = os.path.join(os.environ.get('DRIFT_OUT', '/tmp'), '_studio_%d.png' % os.getpid())
    s.render.filepath = out
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    print('rendered in %.0fs' % (time.time() - t0), flush=True)
    im = bpy.data.images.load(out)
    im.alpha_mode = 'CHANNEL_PACKED'
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    os.remove(out)
    a = a.reshape(h, w, 4)
    c, k = a[..., :3], a[..., 3:]
    lum = c.max(-1, keepdims=True)
    shade = np.clip(1 - lum / 0.05, 0, 1) * np.clip((1 - k) / 0.05, 0, 1)
    c = c * (1 - shade) + A([0.23, 0.17, 0.20]) * shade  # the shadow on the paper is a warm violet, not black
    return c * k + paper(w, h) * (1 - k)


def save(img, name, quality=90):
    """a JPEG; with --seed a lossless PNG instead, one of several passes to be averaged"""
    h, w = img.shape[:2]
    png = '--seed' in sys.argv
    name += '_%d' % arg('--seed', 0) if png else ''
    im = bpy.data.images.new(name, w, h)
    im.pixels.foreach_set(np.concatenate([img, np.ones((h, w, 1))], 2).astype(np.float32).ravel())
    im.filepath_raw = os.path.join(
        os.environ.get('DRIFT_OUT', os.path.join(HERE, '..', 'docs', 'car')), name + ('.png' if png else '.jpg')
    )
    im.file_format = 'PNG' if png else 'JPEG'
    im.save(quality=quality)
    print('->', im.filepath_raw, '%.0fs' % (time.time() - T0), os.path.getsize(im.filepath_raw) // 1024, 'kB', flush=True)


def pack(file, parts):
    np.savez_compressed(
        file,
        names=A(['%s %s' % (n, m) for n, m, _ in parts]),
        sizes=A([(len(k[0]), len(k[2])) for _, _, k in parts]),
        V=np.concatenate([k[0] for _, _, k in parts]).astype(np.float32),
        N=np.concatenate([k[1] for _, _, k in parts]).astype(np.float32),
        F=np.concatenate([k[2] for _, _, k in parts]).astype(np.int32),
    )


def unpack(file):
    z = np.load(file)
    V, N, F, res, a, b = z['V'], z['N'], z['F'], [], 0, 0
    for name, (n, m) in zip(z['names'], z['sizes']):
        res.append((*str(name).split(' '), (V[a : a + n].astype(float), N[a : a + n].astype(float), F[b : b + m])))
        a += n
        b += m
    return res


if __name__ == '__main__':
    car, name = load(sys.argv[1]), sys.argv[2]
    w = arg('--w', 1600 if name == 'sheet' else 2400)
    parts = unpack(arg('--mesh', '')) if '--mesh' in sys.argv else true_normals(car.make(2.3, 2.3), car)
    print('car ready %.0fs' % (time.time() - T0), flush=True)
    file = '' if car.name == 'ray' else car.name + '_'
    if name == 'pack':
        pack(sys.argv[3], parts)
    elif name == 'sheet':  # six plain views, each lit for its own side; --view gives just one of them
        c, r, only = w // 2, w * 9 // 32, arg('--view', '')
        S = np.zeros((3 * r, w, 3))
        for i, (k, v) in enumerate(car.page['six'].items()):
            if only and k != only:
                continue
            s, cam = studio(car, parts, c, r, arg('--spp', 96), arg('--dev', 'CPU'), v[0])
            view = shoot(s, cam, v, c, r)
            S[(2 - i // 2) * r : (3 - i // 2) * r, i % 2 * c : (i % 2 + 1) * c] = view
        save(view if only else S, file + ('view_' + only if only else 'sheet'), 88)
    else:
        shot = car.page['shots'][name]
        h = int(w * 0.525)
        s, cam = studio(car, swing(parts, car, shot[7]), w, h, arg('--spp', 220), arg('--dev', 'CPU'), shot[0], shot[7] > 0)
        a, b = ground_lines(car, shot[0], shot[5]), side_lines(car, shot[0], shot[6])
        pencil(s, 'blue', a[0] + b[0])
        pencil(s, 'dark', a[1] + b[1])
        note = car.page['stamp'].get(name)
        pencil(s, 'red', stamp(shot, 'NOT TO SCALE', *note) if note else [])
        save(shoot(s, cam, shot, w, h), file + name, arg('--quality', 90))
    sys.stdout.flush()
    os._exit(0)
