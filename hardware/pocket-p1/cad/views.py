"""The pictures of the prototype.

Usage: python3 views.py [scale] [names...]
Numbers on the pictures are explained in ../README.md.
"""
import os
import sys
import time

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from sdfcad import render
import pocket as P

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "renders")
FONT = "/System/Library/Fonts/Helvetica.ttc"
BACK_LAYER = ["cell", "rf_carrier", "rf_modules", "sma", "zero", "boost", "gnss_module", "gnss_antenna"]
BOARD = ["display_glass", "display_screen", "display_pcb", "display_standoffs", "usb_plug"]

# number, part it points at, a point on that part (x, y, z)
LABELS = {
    1: ("shell", (8, 100, 20)),
    2: ("front_plate", (20, 50, P.D)),
    3: ("bridge", (12, 110, P.Z_BRIDGE1)),
    4: ("knob", (P.ENC_X + 6, P.ENC_Y - 6, P.D + 14.5)),
    5: ("power_pin", (78, P.BUTTON_Y["power"], P.BUTTON_Z + 2)),
    6: ("display_glass", (45, 105, P.Z_GLASS)),
    7: ("encoder", (P.ENC_X - 5, P.ENC_Y + 5, P.Z_IN - 6.5)),
    8: ("cell", (30, P.CELL_Y, P.CELL_Z + 10.8)),
    9: ("rf_modules", (30, 49, 11)),
    10: ("sma", (P.SMA_X, 140, P.SMA_Z + 4)),
    11: ("zero", (70, 47, 6)),
    12: ("boost", (71, 66, 9.1)),
    13: ("gnss_module", (70, 84, 8.8)),
    14: ("gnss_antenna", (66, 141, 28)),
    15: ("usb_socket", (10, 48, 36.5)),
    16: ("pcb_board", (30, 68, 7.1)),
}
PCB_PARTS = ["pcb_board", "pcb_modules", "pcb_cans", "pcb_chips", "pcb_passives", "pcb_connectors", "pcb_buttons"]


def font(size):
    return ImageFont.truetype(FONT, size)


def pick(ps, names):
    return [p for p in ps if p.name in names]


def demo_screen():
    """A made-up screen, clearly marked, so the pictures show the display lit."""
    w, h = 432, 576
    im = Image.new("RGB", (w, h), (8, 20, 34))
    d = ImageDraw.Draw(im)
    d.text((18, 14), "AIS", font=font(40), fill=(120, 220, 255))
    d.text((300, 22), "DEMO", font=font(26), fill=(255, 170, 60))
    cx, cy = 216, 300
    for r in (60, 120, 180):
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(40, 84, 116), width=2)
    d.line((cx, cy - 190, cx, cy + 190), fill=(30, 62, 88), width=1)
    d.line((cx - 190, cy, cx + 190, cy), fill=(30, 62, 88), width=1)
    d.polygon([(cx, cy - 16), (cx - 10, cy + 12), (cx + 10, cy + 12)], fill=(120, 220, 255))
    for (x, y, color) in ((cx + 86, cy - 104, (255, 120, 70)), (cx - 120, cy - 40, (90, 220, 140)), (cx + 40, cy + 130, (90, 220, 140))):
        d.polygon([(x, y - 13), (x - 9, y + 10), (x + 9, y + 10)], outline=color, width=3)
    d.line((cx + 86, cy - 104, cx + 50, cy - 40), fill=(255, 120, 70), width=2)
    d.rectangle((0, 490, w, h), fill=(14, 34, 54))
    d.text((18, 500), "CPA 0.4 nm", font=font(30), fill=(255, 150, 90))
    d.text((18, 538), "in 6 min", font=font(24), fill=(200, 215, 230))
    d.text((270, 538), "simulated", font=font(22), fill=(150, 165, 180))
    return im


def nameplate():
    w, h = 900, 80
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    text = "D E C K F I N   P O C K E T"
    f = font(54)
    width = d.textlength(text, font=f)
    d.text(((w - width) / 2, 10), text, font=f, fill=(226, 232, 238, 255))
    return im


def warp(texture, corners, size):
    """Texture drawn onto the quadrilateral `corners` (top-left, top-right,
    bottom-right, bottom-left, in pixels) of a picture of `size`."""
    w, h = texture.size
    src = [(0, 0), (w, 0), (w, h), (0, h)]
    rows, rhs = [], []
    for (x, y), (u, v) in zip(corners, src):   # output pixel -> texture pixel
        rows.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); rhs.append(u)
        rows.append([0, 0, 0, x, y, 1, -v * x, -v * y]); rhs.append(v)
    coefficients = np.linalg.solve(np.array(rows, dtype=float), np.array(rhs, dtype=float))
    rgba = texture.convert("RGBA")
    return rgba.transform(size, Image.Transform.PERSPECTIVE, tuple(coefficients), Image.Resampling.BICUBIC)


def paste_on_part(picture, texture, corners3d, project, part_mask, strength=1.0):
    corners = [project(c) for c in corners3d]
    layer = warp(texture, corners, picture.size)
    alpha = np.array(layer.split()[3], dtype=float) / 255 * (np.array(part_mask, dtype=float) / 255) * strength
    base = np.array(picture, dtype=float)
    top = np.array(layer.convert("RGB"), dtype=float)
    shade = base.mean(axis=2, keepdims=True) / max(base.mean(), 1)   # keep a little of the lighting
    out = base * (1 - alpha[..., None]) + top * np.clip(0.75 + 0.25 * shade, 0, 1.2) * alpha[..., None]
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def number_labels(picture, project, numbers, offsets, scale):
    d = ImageDraw.Draw(picture)
    r = int(19 * scale)
    f = font(int(22 * scale))
    for n in numbers:
        part, point = LABELS[n]
        off = offsets.get(part, (0, 0, 0)) if offsets else (0, 0, 0)
        x, y = project(tuple(np.array(point, dtype=float) + np.array(off, dtype=float)))
        d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255), outline=(20, 30, 40), width=max(2, int(2 * scale)))
        text = str(n)
        tw = d.textlength(text, font=f)
        d.text((x - tw / 2, y - r * 0.62), text, font=f, fill=(20, 30, 40))
    return picture


def views(ps):
    names = [p.name for p in ps]
    no_antenna = [p for p in ps if p.name != "antenna"]
    v = {}
    v["01_front"] = dict(parts=ps, eye=(205, -40, 500), target=(50, 104, 20), up=(0, 1, 0), size=(1100, 1500), fov=28,
                         screen=True)
    v["02_back"] = dict(parts=ps, eye=(-150, -50, -470), target=(42, 104, 20), up=(0, 1, 0), size=(1100, 1500), fov=28)
    lift = {"front_plate": 70, "knob": 92, "screws": 112, "encoder": 50, "bridge": 22,
            "display_glass": 36, "display_screen": 36, "display_pcb": 36, "display_standoffs": 36}
    v["03_exploded"] = dict(parts=no_antenna, offsets={n: (0, 0, lift.get(n, 0)) for n in names},
                            eye=(330, -280, 310), target=(45, 74, 66), up=(0, 0, 1), size=(1300, 1400), fov=30,
                            labels=[1, 2, 3, 4, 6, 7, 9, 15])
    v["04_inside_back_layer"] = dict(parts=pick(ps, ["shell", "power_pin", "usb_socket"] + BACK_LAYER),
                                     eye=(45, 60, 560), target=(45, 77, 0), up=(0, 1, 0), size=(1000, 1560), fov=18,
                                     labels=[1, 5, 8, 9, 10, 11, 12, 13, 14, 15])
    v["05_inside_front_layer"] = dict(parts=pick(ps, ["shell", "power_pin", "usb_socket", "bridge", "encoder"] + BACK_LAYER + BOARD),
                                      eye=(45, 60, 560), target=(45, 77, 0), up=(0, 1, 0), size=(1000, 1560), fov=18,
                                      labels=[3, 5, 6, 7, 8, 10, 14, 15])
    v["06_right_side"] = dict(parts=no_antenna, eye=(470, 30, 170), target=(45, 76, 22), up=(0, 1, 0), size=(900, 1300), fov=22)
    v["07_left_side"] = dict(parts=no_antenna, eye=(-380, 30, 170), target=(45, 76, 22), up=(0, 1, 0), size=(900, 1300), fov=22)
    v["08_top"] = dict(parts=no_antenna, eye=(70, 540, 150), target=(45, 74, 22), up=(0, 0, 1), size=(1200, 800), fov=20)
    v["09_printed_parts"] = dict(parts=[p for p in ps if p.printed],
                                 offsets={"front_plate": (102, 0, -39.9), "bridge": (204, -62, -28.5),
                                          "knob": (236, 80, -43.4), "power_pin": (150, 10, -31.4)},
                                 eye=(150, -310, 470), target=(150, 70, 0), up=(0, 0, 1), size=(1600, 950), fov=27)
    return v


def pcb_views(ps):
    """Pictures of the variant with the ordered board."""
    v = {}
    v["10_pcb_board"] = dict(parts=pick(ps, PCB_PARTS), eye=(150, -130, 200), target=(49, 76, 6), up=(0, 0, 1),
                             size=(1500, 1150), fov=16.5)
    v["11_pcb_in_the_case"] = dict(parts=pick(ps, ["shell", "power_pin", "usb_socket", "cell", "sma", "gnss_antenna"] + PCB_PARTS),
                                   eye=(45, 60, 560), target=(45, 77, 0), up=(0, 1, 0), size=(1000, 1560), fov=18,
                                   labels=[1, 5, 8, 10, 14, 15, 16])
    return v


def main():
    scale = float(sys.argv[1]) if len(sys.argv) > 1 else 1.0
    wanted = sys.argv[2:]
    ps = P.parts()
    os.makedirs(OUT, exist_ok=True)
    todo = dict(views(ps))
    todo.update(pcb_views(P.parts("pcb")))
    for name, spec in todo.items():
        if wanted and not any(w in name for w in wanted):
            continue
        t = time.time()
        offsets = spec.get("offsets")
        offset_list = [offsets.get(p.name) for p in spec["parts"]] if offsets else None
        w, h = spec["size"]
        picture, project, mask = render(spec["parts"], spec["eye"], spec["target"], width=int(w * scale),
                                        height=int(h * scale), fov=spec["fov"], offsets=offset_list, up=spec["up"],
                                        supersample=1.5 if scale >= 1 else 1.0)
        index = {p.name: i for i, p in enumerate(spec["parts"])}
        if spec.get("screen"):
            z = P.Z_GLASS + 0.02
            x0, x1 = P.VIEW_X0 + 0.3, P.VIEW_X1 - 0.3
            y0, y1 = P.ACTIVE_Y0, P.ACTIVE_Y0 + 57.6
            picture = paste_on_part(picture, demo_screen(), [(x0, y1, z), (x1, y1, z), (x1, y0, z), (x0, y0, z)],
                                    project, mask(index["display_screen"]))
            picture = paste_on_part(picture, nameplate(), [(16, 144.2, P.D), (74, 144.2, P.D), (74, 139.0, P.D), (16, 139.0, P.D)],
                                    project, mask(index["front_plate"]), strength=0.9)
        if spec.get("labels"):
            picture = number_labels(picture, project, spec["labels"], offsets, scale)
        picture.save(os.path.join(OUT, name + ".png"))
        print("%-24s %5.1f s" % (name, time.time() - t), flush=True)


if __name__ == "__main__":
    main()
