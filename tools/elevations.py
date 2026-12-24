#!/usr/bin/env python3
"""python3 tools/elevations.py    The finished cars from the side, as pen drawings one below the other: public/sheets/cars.webp, for the wall in the museum. Run again when a car changes.

Everything comes from the cars themselves: the pen lines from public/car/<model>_ink.json, and where doors, wings and wheels sit from public/car/<model>_lo.glb. Needs Pillow."""
import json
import struct
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
CARS = ['ray', 'needle', 'brick']
W, H = 720, 256  # one drawing, in pixels
FINE = 4  # drawn so many times larger, then made small
LONG = 6.6  # metres across a drawing


def model(name):
    """The scene of a .glb file: a tree of nodes, as JSON."""
    raw = (ROOT / 'public/car' / f'{name}_lo.glb').read_bytes()
    size = struct.unpack('<I', raw[12:16])[0]
    return json.loads(raw[20:20 + size])


def turned(q, v):
    """The point v turned by the quaternion q."""
    x, y, z, w = q
    tx, ty, tz = 2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])
    return (v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx)


def places(tree):
    """For every named node: a function from its own metres to those of the car."""
    nodes, found = tree['nodes'], {}

    def visit(i, out):
        n = nodes[i]
        t, r, s = n.get('translation', [0, 0, 0]), n.get('rotation', [0, 0, 0, 1]), n.get('scale', [1, 1, 1])

        def here(v):
            p = turned(r, [a * b for a, b in zip(v, s)])
            return out([a + b for a, b in zip(p, t)])

        if 'name' in n:
            found[n['name']] = here
        for child in n.get('children', []):
            visit(child, here)

    for i in tree['scenes'][tree.get('scene', 0)]['nodes']:
        visit(i, lambda v: v)
    return found


def extras(tree):
    """What the workshop wrote into the file: the wheels are [x, y, z, radius, width]."""
    for thing in [tree['asset'], *tree['scenes'], *tree['nodes']]:
        if 'wheels' in thing.get('extras', {}):
            return thing['extras']['wheels']
    return {'F': [0.86, 0.34, 1.36, 0.34, 0.285], 'R': [0.87, 0.365, -1.28, 0.365, 0.36]}


def elevation(name):
    """The left side of the car, nose to the left, as black lines on nothing."""
    tree = model(name)
    at, wheels = places(tree), extras(tree)
    parts = json.loads((ROOT / 'public/car' / f'{name}_ink.json').read_text())['parts']
    picture = Image.new('L', (W * FINE, H * FINE), 0)
    pen = ImageDraw.Draw(picture)
    k = W * FINE / LONG

    def spot(p):
        return (W * FINE / 2 - p[2] * k, (H - 30) * FINE - p[1] * k)

    def stroke(points, weight):
        pen.line([spot(p) for p in points], fill=255, width=round(weight * FINE), joint='curve')

    for part, lines in parts.items():
        if part in ('steering', 'driver_head', 'cabin') or part.startswith(('arm', 'door_R')):
            continue
        for line in lines:
            mm = line['p']
            own = [(mm[i] / 1000, mm[i + 1] / 1000, mm[i + 2] / 1000) for i in range(0, len(mm), 3)]
            if part.startswith(('wheel', 'brake')):
                axle = wheels[part[-1]]
                points = [(p[0], p[1] + axle[1], p[2] + axle[2]) for p in own]
            else:
                points = [at.get(part, lambda v: v)(p) for p in own]
                if sum(p[0] for p in points) / len(points) < -0.05:
                    continue  # the far side
            stroke(points, 1.9 if line.get('w', 1) > 1 else 1.25)
    for axle in wheels.values():
        x, y = spot([0, axle[1], axle[2]])
        for r in (axle[3], axle[3] - 0.012, axle[3] * 0.72):
            pen.ellipse([x - r * k, y - r * k, x + r * k, y + r * k], outline=255, width=round(1.6 * FINE))
    return picture.resize((W, H), Image.LANCZOS)


sheet = Image.new('RGBA', (W, H * len(CARS)), (0, 0, 0, 0))
for row, car in enumerate(CARS):
    ink = Image.new('RGBA', (W, H), (35, 34, 44, 255))
    ink.putalpha(elevation(car))
    sheet.paste(ink, (0, row * H))
out = ROOT / 'public/sheets/cars.webp'
sheet.save(out, quality=80, method=6)
print(out.relative_to(ROOT), out.stat().st_size // 1000, 'kB')
