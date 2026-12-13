"""Generate simulated top-down drone close-ups of crop canopies with visible symptoms.
Writes public/img/drone/<id>.jpg and src/data/droneImages.json (with normalised bounding boxes of each
symptom cluster, so the mock AI's boxes land on the visible lesions). Deterministic (seeded).
Run: python3 scripts/gen-drone-images.py"""
import json, math, random
from PIL import Image, ImageDraw, ImageFilter
W, H = 960, 640

def leaf(d, x, y, L, Wd, ang, col, vein):
    pts = []
    for i in range(0, 41):
        t = i / 40 * math.pi * 2
        r = 1 - 0.35 * abs(math.cos(t))**3
        px, py = math.cos(t) * L / 2, math.sin(t) * Wd / 2 * r
        if math.cos(t) > 0.9: py *= 0.6  # pointed tip
        pts.append((x + px * math.cos(ang) - py * math.sin(ang), y + px * math.sin(ang) + py * math.cos(ang)))
    d.polygon(pts, fill=col)
    d.line([(x - L / 2 * math.cos(ang), y - L / 2 * math.sin(ang)), (x + L / 2 * math.cos(ang), y + L / 2 * math.sin(ang))], fill=vein, width=2)
    for k in (-0.25, 0.0, 0.25):
        cx, cy = x + k * L * math.cos(ang), y + k * L * math.sin(ang)
        for s in (1, -1):
            a2 = ang + s * 0.9
            d.line([(cx, cy), (cx + Wd * 0.4 * math.cos(a2), cy + Wd * 0.4 * math.sin(a2))], fill=vein, width=1)

def canopy(rnd, base, density=1.0, soil=(74, 56, 38), pale=0.0, curl=False, size=1.0):
    im = Image.new('RGB', (W, H), soil)
    d = ImageDraw.Draw(im)
    for _ in range(1400):  # soil texture
        x, y = rnd.randrange(W), rnd.randrange(H); c = rnd.randint(-14, 14)
        d.point((x, y), fill=tuple(max(0, min(255, v + c)) for v in soil))
    n = int(900 * density)
    for _ in range(n):
        x, y = rnd.uniform(-20, W + 20), rnd.uniform(-20, H + 20)
        L = rnd.uniform(38, 70) * size * (0.6 if curl else 1); Wd = L * rnd.uniform(0.45, 0.6) * (0.7 if curl else 1)
        j = rnd.uniform(-22, 22)
        col = [int(base[0] + j * 0.6 + pale * 90), int(base[1] + j + pale * 50), int(base[2] + j * 0.4 + pale * 10)]
        col = tuple(max(0, min(255, c)) for c in col)
        vein = tuple(min(255, c + 28) for c in col)
        leaf(d, x, y, L, Wd, rnd.uniform(0, math.pi * 2), col, vein)
    return im

def spots(rnd, im, cx, cy, spread, n, kind):
    d = ImageDraw.Draw(im); xs = []; ys = []
    for _ in range(n):
        x = cx + rnd.gauss(0, spread); y = cy + rnd.gauss(0, spread * 0.8)
        if kind == 'early_blight':
            r = rnd.uniform(6, 13)
            d.ellipse([x - r * 1.6, y - r * 1.6, x + r * 1.6, y + r * 1.6], fill=(186, 176, 60))
            d.ellipse([x - r, y - r, x + r, y + r], fill=(92, 58, 28))
            d.ellipse([x - r * .6, y - r * .6, x + r * .6, y + r * .6], outline=(60, 38, 18), width=2)
            d.ellipse([x - r * .25, y - r * .25, x + r * .25, y + r * .25], fill=(48, 30, 16))
        elif kind == 'late_blight':
            r = rnd.uniform(12, 26)
            d.ellipse([x - r * 1.3, y - r, x + r * 1.3, y + r], fill=(70, 78, 52))
            d.ellipse([x - r, y - r * .8, x + r, y + r * .8], fill=(44, 40, 30))
        elif kind == 'aphids':
            for _ in range(10):
                ax, ay = x + rnd.gauss(0, 6), y + rnd.gauss(0, 6)
                d.ellipse([ax - 2, ay - 2, ax + 2, ay + 2], fill=rnd.choice([(30, 34, 22), (150, 190, 90)]))
            d.ellipse([x - 9, y - 9, x + 9, y + 9], outline=(200, 205, 150), width=1)
        elif kind in ('leaf_curl', 'nitrogen', 'yellow_vein', 'black_rot'):
            r = rnd.uniform(14, 26)
            col = {'leaf_curl': (196, 190, 70), 'nitrogen': (190, 196, 96), 'yellow_vein': (230, 214, 60), 'black_rot': (210, 170, 60)}[kind]
            d.ellipse([x - r, y - r * .7, x + r, y + r * .7], fill=col)
            if kind == 'yellow_vein':
                for k in range(4):
                    a = rnd.uniform(0, 6.28); d.line([(x, y), (x + r * 1.4 * math.cos(a), y + r * 1.4 * math.sin(a))], fill=(250, 236, 90), width=3)
            if kind == 'black_rot':
                d.polygon([(x - r * .8, y - r * .5), (x, y + r * .4), (x + r * .8, y - r * .5)], fill=(70, 52, 30))
        elif kind == 'holes':
            r = rnd.uniform(4, 9)
            d.ellipse([x - r, y - r, x + r, y + r], fill=(60, 45, 30)); d.ellipse([x - r - 2, y - r - 2, x + r + 2, y + r + 2], outline=(150, 140, 70), width=2)
        elif kind == 'fruit_borer':
            r = rnd.uniform(14, 20)
            d.ellipse([x - r, y - r, x + r, y + r], fill=rnd.choice([(200, 50, 40), (120, 160, 60)]))
            d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=(40, 26, 16))
        elif kind == 'water_stress':
            r = rnd.uniform(30, 55)
            d.ellipse([x - r, y - r * .8, x + r, y + r * .8], fill=rnd.choice([(150, 150, 90), (165, 150, 100), (128, 118, 78)]))
        xs.append(x); ys.append(y)
    pad = 26 if kind != 'water_stress' else 40
    x0, x1 = max(0, min(xs) - pad), min(W, max(xs) + pad); y0, y1 = max(0, min(ys) - pad), min(H, max(ys) + pad)
    return [round(x0 / W, 3), round(y0 / H, 3), round((x1 - x0) / W, 3), round((y1 - y0) / H, 3)]

def finish(im):
    im = im.filter(ImageFilter.GaussianBlur(0.7))
    # sun gradient + vignette
    ov = Image.new('L', (W, H)); od = ImageDraw.Draw(ov)
    for r in range(0, 400, 4): od.ellipse([W / 2 - 700 + r, H / 2 - 520 + r, W / 2 + 700 - r, H / 2 + 520 - r], fill=int(r / 400 * 70))
    dark = Image.new('RGB', (W, H), (0, 0, 0))
    return Image.composite(im, dark, ov.point(lambda v: 185 + v))

SPECS = [
  # id, crop, base green, problem kind (None = healthy), clusters [(cx,cy,spread,n)], extra
  ('tomato-early-blight-1', 'tomato', (52, 110, 46), 'early_blight', [(330, 260, 38, 14), (690, 420, 30, 9)], {}),
  ('tomato-early-blight-2', 'tomato', (48, 104, 44), 'early_blight', [(520, 300, 44, 18)], {}),
  ('tomato-late-blight', 'tomato', (46, 100, 44), 'late_blight', [(420, 330, 50, 8)], {}),
  ('tomato-leaf-curl', 'tomato', (60, 116, 50), 'leaf_curl', [(600, 260, 50, 10)], {'curl': True}),
  ('tomato-fruit-borer', 'tomato', (50, 106, 44), 'fruit_borer', [(380, 380, 50, 7)], {}),
  ('tomato-aphids', 'tomato', (54, 112, 48), 'aphids', [(470, 260, 46, 16)], {}),
  ('tomato-water-stress', 'tomato', (78, 112, 52), 'water_stress', [(520, 330, 90, 10)], {'pale': 0.25, 'density': 0.75}),
  ('tomato-healthy', 'tomato', (44, 112, 46), None, [], {}),
  ('potato-late-blight', 'potato', (50, 98, 42), 'late_blight', [(560, 280, 56, 10)], {'size': 0.8}),
  ('potato-early-blight', 'potato', (54, 104, 44), 'early_blight', [(300, 330, 40, 12)], {'size': 0.8}),
  ('potato-healthy', 'potato', (46, 106, 42), None, [], {'size': 0.8}),
  ('brinjal-shoot-borer', 'brinjal', (58, 96, 54), 'holes', [(450, 300, 48, 14)], {'size': 1.3}),
  ('okra-yellow-vein', 'okra', (60, 118, 48), 'yellow_vein', [(520, 320, 60, 9)], {'size': 1.2}),
  ('cauliflower-black-rot', 'cauliflower', (92, 134, 104), 'black_rot', [(420, 300, 52, 8)], {'size': 1.4}),
  ('cauliflower-dbm', 'cauliflower', (96, 140, 108), 'holes', [(600, 340, 50, 18)], {'size': 1.4}),
  ('chilli-nitrogen', 'chilli', (70, 120, 46), 'nitrogen', [(400, 280, 70, 12)], {'size': 0.7}),
  ('paddy-water-stress', 'paddy', (90, 130, 50), 'water_stress', [(480, 300, 100, 12)], {'size': 0.5, 'pale': 0.2}),
  ('wheat-healthy', 'wheat', (96, 132, 54), None, [], {'size': 0.5}),
]
PROBLEM = {'early_blight': 'early_blight', 'late_blight': 'late_blight', 'leaf_curl': 'leaf_curl', 'fruit_borer': 'fruit_borer', 'aphids': 'aphids',
           'water_stress': 'water_stress', 'yellow_vein': 'yellow_vein_mosaic', 'black_rot': 'black_rot', 'nitrogen': 'nitrogen_deficiency'}
out = []
for i, (iid, crop, base, kind, clusters, ex) in enumerate(SPECS):
    rnd = random.Random(1000 + i)
    im = canopy(rnd, base, density=ex.get('density', 1.0), pale=ex.get('pale', 0.0), curl=ex.get('curl', False), size=ex.get('size', 1.0))
    boxes = []
    for (cx, cy, sp, n) in clusters:
        boxes.append(spots(rnd, im, cx, cy, sp, n, kind))
    finish(im).save(f'public/img/drone/{iid}.jpg', 'JPEG', quality=80, optimize=True, progressive=True)
    problem = PROBLEM.get(kind) if kind else None
    if kind == 'holes': problem = 'shoot_fruit_borer' if crop == 'brinjal' else 'diamondback_moth'
    out.append({'id': iid, 'crop': crop, 'problem': problem, 'url': f'/img/drone/{iid}.jpg', 'boxes': boxes})
json.dump(out, open('src/data/droneImages.json', 'w'), indent=1)
print(len(out), 'images')
