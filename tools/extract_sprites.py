"""Cut the game's sprites out of the concept sheet and pack them into an atlas.

Run from anywhere:  python3 tools/extract_sprites.py
Writes assets/atlas.png, assets/title.jpg and js/atlas.js. Needs Pillow + numpy.
"""
import json
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
sheet = Image.open(next((ROOT / "concept").glob("Kitten Kong*.png"))).convert("RGB")

# name: (x0, y0, x1, y1, options) in sheet pixels.
#   bg    darkness below which a pixel can be background
#   fur   Voo is black on near-black, so brightness can't separate her. The backdrop
#         is *blue*-black and her fur is neutral, so key on hue instead.
#   hide  box to blank first (the anger mark; the game draws its own)
#   red   also strip the ladder baked into Gatsby's climbing pose
S = {
    "voo_sit":    (781, 302, 867, 406, dict(fur=True)),
    "voo_roar":   (903, 302, 996, 406, dict(fur=True)),
    "voo_reach":  (1036, 302, 1171, 406, dict(fur=True)),
    "voo_angry":  (1383, 302, 1499, 406, dict(fur=True, hide=(0, 0, 44, 32))),
    "voo_swipe":  (297, 612, 515, 722, dict(fur=True, trim=False)),
    "g_sit":      (782, 435, 861, 515, {}),
    "g_run1":     (887, 435, 973, 515, {}),
    "g_run2":     (996, 435, 1102, 510, {}),
    "g_climb":    (1138, 435, 1206, 514, dict(red=True)),
    "g_jump":     (1255, 431, 1362, 493, {}),
    "g_win":      (1405, 435, 1487, 515, {}),
    "barrel":     (629, 582, 685, 638, {}),
    "barrel_roll":(275, 863, 365, 906, {}),
    "tin":        (703, 597, 753, 636, {}),
    "pot":        (781, 581, 833, 638, {}),
    "cushion":    (855, 591, 928, 635, {}),
    "shoe":       (941, 586, 1003, 636, {}),
    "mouse":      (1019, 593, 1086, 633, {}),
    "food":       (638, 727, 693, 773, {}),
    "bone":       (730, 725, 791, 771, {}),
    "oneup":      (836, 721, 884, 767, {}),
    "star":       (929, 720, 983, 770, {}),
    "key":        (1020, 723, 1073, 769, {}),
    "crate":      (1336, 612, 1391, 666, {}),
    "crane":      (1428, 576, 1517, 668, {}),
    "heart":      (1283, 950, 1310, 981, {}),
    "life":       (1188, 953, 1216, 981, {}),
}
# Whole rectangles, no masking: portraits for the between-stage cards.
RECTS = {
    "face_roar":  (628, 879, 747, 988),
    "face_calm":  (768, 879, 877, 988),
    "face_smug":  (898, 879, 1013, 988),
    "face_shock": (1036, 879, 1149, 988),
}


def flood(passable):
    h, w = passable.shape
    seen = np.zeros_like(passable)
    q = deque()
    for y in range(h):
        for x in range(w):
            if (x in (0, w - 1) or y in (0, h - 1)) and passable[y, x]:
                seen[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for a, b in ((y+1, x), (y-1, x), (y, x+1), (y, x-1)):
            if 0 <= a < h and 0 <= b < w and passable[a, b] and not seen[a, b]:
                seen[a, b] = True
                q.append((a, b))
    return seen


def biggest(mask):
    left, best = mask.copy(), np.zeros_like(mask)
    h, w = mask.shape
    while left.any():
        s = tuple(np.argwhere(left)[0])
        part = np.zeros_like(mask)
        q = deque([s]); left[s] = False; part[s] = True
        while q:
            y, x = q.popleft()
            for a in (y-1, y, y+1):
                for b in (x-1, x, x+1):
                    if 0 <= a < h and 0 <= b < w and left[a, b]:
                        left[a, b] = False; part[a, b] = True; q.append((a, b))
        if part.sum() > best.sum():
            best = part
    return best


def grow(mask, r):
    im = Image.fromarray((mask * 255).astype("uint8"))
    return np.array(im.filter(ImageFilter.MaxFilter(2 * r + 1))) > 0


def cut(x0, y0, x1, y1, bg=48, fur=False, trim=True, red=False, hide=None):
    pad = 4
    a = np.zeros((y1 - y0 + 2*pad, x1 - x0 + 2*pad, 3), int)
    a[..., 2] = 14
    a[pad:-pad, pad:-pad] = np.array(sheet.crop((x0, y0, x1, y1)))
    if hide:  # paint out something that isn't part of the pose
        a[pad+hide[1]:pad+hide[3], pad+hide[0]:pad+hide[2]] = (0, 0, 14)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    top = a.max(-1)
    shadow = (b > r + 14) & (b > g + 8) & (top < 105) & (r < 45)
    if fur:
        soft = sum(np.roll(a, (i, j), (0, 1)) for i in (-1, 0, 1) for j in (-1, 0, 1)) / 9
        blue = soft[..., 2] - soft[..., 0]
        dark = ((blue > 7) & (top < 60) & (r < 14)) | shadow | ((b > r + 8) & (r < 5))
    else:
        dark = (top < bg) | shadow
    if red:
        hot = (r > 90) & (g < r * .36) & (b < r * .42)
        dark |= grow(hot, 1) & (r > g * 1.5) | hot
        dark[:, :pad+20] |= (r > g * 1.5)[:, :pad+20]
    out = flood(dark)
    if fur and trim:   # compression ringing leaves a pure-black halo outside her outline
        for _ in range(9):
            out |= grow(out, 1) & (top < 9)
        out = flood(grow(out, 1) & (top < 26) | out)
        body = ~out                       # refill specks the trim bit out of her coat
        out = flood(~(grow(body, 1) & ~grow(~grow(body, 1), 1)))
    keep = biggest(~out)
    alpha = Image.fromarray((keep * 255).astype("uint8"))
    im = Image.fromarray(a.astype("uint8")).convert("RGBA")
    im.putalpha(alpha)
    return im.crop(alpha.getbbox())


sprites = {n: cut(*v[:4], **v[4]) for n, v in S.items()}
sprites |= {n: sheet.crop(v).convert("RGBA") for n, v in RECTS.items()}

W, x, y, row, pos = 768, 2, 2, 0, {}
for n, im in sorted(sprites.items(), key=lambda t: -t[1].height):
    if x + im.width + 2 > W:
        x, y, row = 2, y + row + 2, 0
    pos[n] = [x, y, im.width, im.height]
    x += im.width + 2
    row = max(row, im.height)
atlas = Image.new("RGBA", (W, y + row + 2))
for n, (px, py, *_ ) in pos.items():
    atlas.paste(sprites[n], (px, py))
atlas.save(ROOT / "assets/atlas.png", optimize=True)
sheet.crop((0, 0, 598, 536)).save(ROOT / "assets/title.jpg", quality=93)
(ROOT / "js/atlas.js").write_text(
    "// Generated by tools/extract_sprites.py: [x, y, width, height] in assets/atlas.png\n"
    "const ATLAS = " + json.dumps(pos, indent=1).replace("\n  ", " ").replace("\n ]", " ]") + ";\n")
print(atlas.size, {n: p[2:] for n, p in pos.items()})
