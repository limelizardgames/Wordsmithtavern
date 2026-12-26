#!/usr/bin/env python3
"""Cuts generated expression sheets into the game's portraits.

    python3 art/portraits/slice.py <folder with the sheets>

Each sheet is a transparent PNG holding a grid of busts. SHEETS says who sits in which cell.
Every mood of a character is cropped with the same box, so faces don't jump between moods, and
the rounded bottoms some sheets have are trimmed flat so the busts sit behind the counter.
Writes src/ui/art/renders/<name>.webp and files them in manifest.json.
"""
import json
from concurrent.futures import ThreadPoolExecutor
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[2] / 'src/ui/art/renders'
FIVE = ['neutral', 'happy', 'grumpy', 'surprised', 'sad']
THREE = ['neutral', 'happy', 'grumpy']
WIDTH, HEIGHT = 400, 496  # 100 x 124 scene units


def row(key, r, moods, start=0):
    return [(key, mood, r, start + i) for i, mood in enumerate(moods)]


def folk(key, r, start):
    return row(f'townsfolk:{key}', r, THREE, start)


SHEETS = {
    # sheet: (columns, rows, [(art key, mood, row, column)])
    'gA': (5, 2, row('guest:barnaby', 0, FIVE) + row('guest:fizzlewick', 1, FIVE)),
    'gB': (5, 2, row('guest:grizelda', 0, FIVE)
           # Pip smirks through the third cell, so the glum one doubles as grumpy.
           + [('guest:pip', m, 1, c) for m, c in zip(FIVE, [0, 1, 4, 3, 4])]),
    'gC': (5, 2, row('guest:reginald', 0, FIVE) + row('guest:oakley', 1, FIVE)),
    'gD': (5, 2, row('guest:mortimer', 0, FIVE) + row('guest:zephyrine', 1, FIVE)),
    'gE': (5, 2, row('guest:brinebottom', 0, FIVE) + row('guest:ledgerly', 1, FIVE)),
    'gF': (5, 2, row('guest:ember', 0, FIVE)
           + [(f'host:{h}', 'neutral', 1, i)
              for i, h in enumerate(['woods', 'lake', 'market', 'mine', 'ruins'])]),
    'tA': (6, 2, folk('farmer:0', 0, 0) + folk('farmer:1', 0, 3)
           + folk('farmer:2', 1, 0) + folk('guard:0', 1, 3)),
    'tB': (6, 2, folk('guard:1', 0, 0) + folk('guard:2', 0, 3)
           + folk('merchant:0', 1, 0) + folk('merchant:1', 1, 3)),
    'tC': (6, 2, folk('apprentice:0', 0, 0) + folk('apprentice:1', 0, 3)
           + folk('mercenary:0', 1, 0) + folk('mercenary:1', 1, 3)),
    'tD': (6, 2, folk('ranger:0', 0, 0)
           # The laughing cell of the second ranger drew somebody else; leave it out.
           + [('townsfolk:ranger:1', 'neutral', 0, 3), ('townsfolk:ranger:1', 'grumpy', 0, 5)]
           + folk('squire:0', 1, 0) + folk('monk:0', 1, 3)),
    'tE': (5, 3, [(f'townsfolk:{k}', m, r, c)
                  for c, k in enumerate(['monk:1', 'miner:0', 'miner:1', 'granny:0', 'tourist:0'])
                  for r, m in enumerate(THREE)]),
}


def cuts(profile, n):
    """n+1 cut positions: the emptiest line near each evenly spaced boundary."""
    size = len(profile)
    out = [0]
    for i in range(1, n):
        mid, reach = size * i // n, size // n // 5
        window = profile[mid - reach:mid + reach]
        low = np.flatnonzero(window <= window.min())
        out.append(mid - reach + int(low[np.argmin(abs(low - reach))]))
    return out + [size]


def keep_largest(cell):
    """Drops slivers of a neighbour that leaked in at the sides."""
    alpha = np.asarray(cell)[..., 3] > 24
    filled = alpha.any(axis=0)
    runs, start = [], None
    for x, on in enumerate(list(filled) + [False]):
        if on and start is None:
            start = x
        elif not on and start is not None:
            runs.append((start, x))
            start = None
    a, b = max(runs, key=lambda r: alpha[:, r[0]:r[1]].sum())
    px = np.asarray(cell).copy()
    px[:, :a, 3] = 0
    px[:, b:, 3] = 0
    return Image.fromarray(px)


def flat_bottom(cell):
    """The lowest line before a rounded bottom starts to narrow."""
    widths = (np.asarray(cell)[..., 3] > 128).sum(axis=1)
    rows = np.flatnonzero(widths > 0)
    lower = widths[(rows[0] + rows[-1]) // 2:rows[-1] + 1]
    return (rows[0] + rows[-1]) // 2 + int(np.flatnonzero(lower >= lower.max() * 0.93)[-1]) + 1


def eyepatch(sheet):
    """The sheet forgets the captain's eyepatch in three moods: copy it over from his calm face."""
    outline = [(136, 160), (199, 146), (202, 170), (193, 201), (172, 218), (152, 213), (139, 191)]
    mask = Image.new('L', sheet.size)
    ImageDraw.Draw(mask).polygon([(x * 1.25, y * 1.25 + 40) for x, y in outline], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(2))
    box = mask.getbbox()
    patch, mask = sheet.crop(box), mask.crop(box)
    for dx, dy in [(403, 4), (1199, 2), (1600, 9)]:
        sheet.paste(patch, (box[0] + round(dx * 1.25), box[1] + round(dy * 1.25)), mask)


def main(folder):
    manifest = json.loads((OUT / 'manifest.json').read_text())
    portraits = {k: v for k, v in manifest.get('portraits', {}).items() if k.startswith('barley')}
    saves = ThreadPoolExecutor()
    for sheet, (cols, rows, members) in SHEETS.items():
        img = Image.open(folder / f'{sheet}.png').convert('RGBA')
        if sheet == 'gE':
            eyepatch(img)
        alpha = np.asarray(img)[..., 3].astype(int)
        ys = cuts(alpha.sum(axis=1), rows)
        people = {}
        for key, mood, r, c in members:
            band = alpha[ys[r]:ys[r + 1]]
            xs = cuts(band.sum(axis=0), cols)
            people.setdefault(key, {})[mood] = keep_largest(
                img.crop((xs[c], ys[r], xs[c + 1], ys[r + 1])))
        for key, cells in people.items():
            for mood, cell in cells.items():
                box = cell.getbbox()
                cut = cell.crop((box[0], box[1], box[2], flat_bottom(cell)))
                scale = min(WIDTH / cut.width, HEIGHT / cut.height)
                cut = cut.resize((round(cut.width * scale), round(cut.height * scale)),
                                 Image.LANCZOS)
                frame = Image.new('RGBA', (WIDTH, HEIGHT))
                frame.paste(cut, ((WIDTH - cut.width) // 2, HEIGHT - cut.height))
                name = f"{key.replace(':', '-')}-{mood}.webp"
                saves.submit(frame.save, OUT / name, quality=82, method=4)
                portraits[f'{key}:{mood}'] = {'file': name}
    saves.shutdown()
    manifest['portraits'] = portraits
    (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=1) + '\n')
    print(len(portraits), 'portraits')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
