"""Pocket P1, PCB variant: one ordered board in place of the hand-wired radio
carrier, radio processor, boost module and GNSS breakout.

This is a PLACEMENT STUDY: where each part sits and how big the board is.
It is not a routed board. Ordering files (Gerber, parts list with supplier
numbers, placement file) have to come out of a PCB program such as KiCad.

Board frame: x to the right, y up, origin at the lower left corner of the
main rectangle, millimetres. `ORIGIN` puts it in the enclosure frame.
"""
from sdfcad import Cyl, RBox, Union

BOARD_W, BOARD_H, BOARD_T = 66.0, 80.0, 1.6
TAB_W, TAB_H = 9.0, 20.0             # the tab that carries the USB-C socket to the right wall
ORIGIN = (12.0, 38.0, 5.5)           # in the enclosure: x, y of the corner, z of the underside
HOLES = [(3.2, 3.2), (71.0, 17.0), (3.2, 76.8), (62.8, 76.8)]   # 2.2 mm, for 2 x 5 screws
HOLE_R = 1.1
HEAD_R = 2.0                         # room kept free around each hole for the screw head

# who puts the part on the board
FAB, HAND = "fab", "hand"

# kind -> colour in the pictures
KINDS = {
    "can": (176, 180, 186),          # shield cans of the modules, USB-C shell
    "module": (30, 60, 110),         # the small boards of the modules
    "chip": (34, 38, 44),
    "passive": (150, 120, 84),
    "connector": (226, 220, 200),
    "button": (60, 64, 70),
}


def part(ref, name, x, y, w, h, t, kind, who=FAB, label=None):
    return dict(ref=ref, name=name, x=x, y=y, w=w, h=h, t=t, kind=kind, who=who, label=label or ref)


def r0603(ref, name, x, y, upright=False):
    w, h = (0.8, 1.6) if upright else (1.6, 0.8)
    return part(ref, name, x, y, w, h, 0.5, "passive", label="")


PARTS = [
    # ---- radios, placed with the antenna pin at the right-hand end
    # [RFM] pins 1-8 are on one 18 mm edge, pin 1 (ANT) at a corner: that edge faces the splitter
    part("U4", "RFM98PW-169S2, channel A", 3.0, 56.0, 35.4, 18.0, 3.85, "can", HAND),
    part("U5", "RFM98PW-169S2, channel B", 3.0, 34.0, 35.4, 18.0, 3.85, "can", HAND),
    part("C6", "10 uF, radio A supply", 41.6, 70.6, 2.0, 1.25, 0.9, "passive", label=""), 
    r0603("C7", "100 nF, radio A supply", 41.6, 68.6),
    part("C8", "10 uF, radio B supply", 41.6, 48.6, 2.0, 1.25, 0.9, "passive", label=""), 
    r0603("C9", "100 nF, radio B supply", 41.6, 46.6),
    r0603("R1", "47 k, NSS_A pull-up", 41.6, 64.6),
    r0603("R2", "47 k, NSS_B pull-up", 41.6, 42.6),
    # ---- antenna splitter, built from six small parts (a lumped Wilkinson divider)
    r0603("L3", "68 nH, splitter arm A", 46.0, 57.4, upright=True),
    r0603("L4", "68 nH, splitter arm B", 46.0, 51.0, upright=True),
    r0603("C10", "27 pF, splitter input", 47.8, 54.6),
    r0603("C11", "13 pF, splitter output A", 47.8, 59.4),
    r0603("C12", "13 pF, splitter output B", 47.8, 50.0),
    r0603("R8", "100 ohm, splitter", 43.8, 54.6),
    part("J2", "U.FL socket, 162 MHz antenna lead", 51.2, 53.4, 3.0, 3.0, 1.25, "connector", label="J2"), 
    # ---- GNSS
    part("U6", "ATGM336H-5N GNSS module", 51.6, 61.5, 9.7, 10.1, 2.4, "can"), 
    part("J3", "U.FL socket, GNSS antenna lead", 46.6, 69.6, 3.0, 3.0, 1.25, "connector", label="J3"), 
    r0603("L5", "47 nH, feeds the GNSS antenna amplifier", 50.0, 65.6, upright=True),
    part("C13", "10 uF, GNSS supply", 61.9, 66.6, 1.25, 2.0, 0.9, "passive", label=""), 
    # ---- radio processor
    part("U2", "ESP32-S3-MINI-1 module", 42.0, 0.0, 15.4, 20.5, 2.4, "can"), 
    part("SW2", "BOOT button", 58.1, 12.4, 4.2, 3.2, 2.0, "button", label=""), 
    part("SW3", "RESET button", 36.9, 6.6, 4.2, 3.2, 2.0, "button", label=""), 
    r0603("R9", "10 k, EN pull-up", 39.6, 11.4),
    r0603("C14", "1 uF, EN delay", 39.6, 13.2),
    r0603("C15", "100 nF, processor supply", 58.0, 7.4, upright=True),
    part("C16", "22 uF, processor supply", 59.4, 7.0, 1.25, 2.0, 0.9, "passive", label=""), 
    r0603("D1", "status LED", 39.6, 16.0),
    r0603("R10", "1 k, LED", 39.6, 17.8),
    part("J14", "USB-C socket, programming", 67.6, 4.5, 7.4, 9.0, 3.2, "can", label="USB-C"),
    r0603("R11", "5.1 k, USB CC1", 63.4, 3.6, upright=True),
    r0603("R12", "5.1 k, USB CC2", 63.4, 12.6, upright=True),
    r0603("R15", "22 ohm, USB D- series", 49.2, 21.2, upright=True),
    r0603("R16", "22 ohm, USB D+ series", 51.2, 21.2, upright=True),
    r0603("R17", "10 k, IO0 pull-up", 58.0, 10.0),
    part("D2", "USB protection diodes", 62.8, 7.4, 1.6, 2.9, 1.1, "chip", label=""),
    # ---- power
    part("J12", "battery lead in, JST PH 2", 0.0, 10.0, 7.6, 8.0, 5.0, "connector", label="BAT"),
    part("F2", "fuse 1 A", 9.0, 13.2, 3.2, 1.6, 0.8, "passive", label=""), 
    part("U3", "TPS61023 boost converter", 16.0, 13.0, 1.6, 1.6, 0.6, "chip"), 
    part("L2", "1 uH inductor", 14.8, 7.6, 4.0, 4.0, 2.0, "chip", label="L2"), 
    part("C17", "10 uF, boost input", 13.2, 13.2, 2.0, 1.25, 0.9, "passive", label=""), 
    part("C18", "22 uF, boost output", 18.2, 14.0, 2.0, 1.25, 0.9, "passive", label=""), 
    part("C19", "22 uF, boost output", 18.2, 12.2, 2.0, 1.25, 0.9, "passive", label=""), 
    r0603("R13", "boost divider, upper", 15.0, 15.8),
    r0603("R14", "boost divider, lower", 17.4, 15.8),
    r0603("R3", "1.5 k, boost EN pull-down", 12.4, 15.8),
    part("U7", "3.3 V regulator", 27.4, 11.2, 3.0, 2.9, 1.1, "chip"),
    r0603("C20", "1 uF, regulator input", 27.6, 15.2),
    r0603("C21", "1 uF, regulator output", 30.0, 15.2),
    part("L1", "ferrite bead, radio supply", 12.0, 24.4, 2.0, 1.25, 0.9, "passive", label=""),
    part("C1", "47 uF, radio supply", 15.6, 23.8, 3.2, 2.5, 1.6, "passive", label=""),
    # ---- to the display board and the dial
    part("J10", "JST SH 12 top entry, lead to the display board J8", 62.6, 24.0, 2.9, 14.0, 4.25, "connector", label="J10"), 
    r0603("R18", "22 k, in the serial line to the display board", 58.6, 30.2),
    part("J11", "JST SH 5 top entry, lead to the dial", 27.0, 0.6, 7.0, 2.9, 4.25, "connector", label="J11"), 
    r0603("R4", "1 k, dial A series", 26.4, 5.6),
    r0603("R5", "1 k, dial B series", 28.8, 5.6),
    r0603("R6", "10 k, dial A pull-up", 31.2, 5.6),
    r0603("R7", "10 k, dial B pull-up", 33.6, 5.6),
    r0603("C4", "47 nF, dial A", 26.4, 7.4),
    r0603("C5", "47 nF, dial B", 28.8, 7.4),
]


def outline_overlaps():
    """Parts that overlap each other, leave the board, or sit under a screw head."""
    bad = []
    for i, a in enumerate(PARTS):
        on_main = 0 <= a["x"] and a["x"] + a["w"] <= BOARD_W + 1e-6 and 0 <= a["y"] and a["y"] + a["h"] <= BOARD_H
        on_tab = BOARD_W - 6 <= a["x"] and a["x"] + a["w"] <= BOARD_W + TAB_W + 1e-6 and 0 <= a["y"] and a["y"] + a["h"] <= TAB_H
        if not (on_main or on_tab):
            bad.append("%s is off the board" % a["ref"])
        for hx, hy in HOLES:
            cx = min(max(hx, a["x"]), a["x"] + a["w"])
            cy = min(max(hy, a["y"]), a["y"] + a["h"])
            if (cx - hx) ** 2 + (cy - hy) ** 2 < HEAD_R ** 2:
                bad.append("%s is under a screw head" % a["ref"])
        for b in PARTS[i + 1:]:
            gap = 0.15
            if (a["x"] < b["x"] + b["w"] + gap and b["x"] < a["x"] + a["w"] + gap
                    and a["y"] < b["y"] + b["h"] + gap and b["y"] < a["y"] + a["h"] + gap):
                bad.append("%s and %s overlap" % (a["ref"], b["ref"]))
    return bad


# ---------------------------------------------------------------- 3D solids
def _box(x0, x1, y0, y1, z0, z1, r=0.0):
    ox, oy, oz = ORIGIN
    return RBox((ox + x0, oy + y0, oz + z0), (ox + x1, oy + y1, oz + z1), r)


def bare_board():
    ox, oy, oz = ORIGIN
    body = Union([_box(0, BOARD_W, 0, BOARD_H, 0, BOARD_T, r=1.5),
                  _box(BOARD_W - 3, BOARD_W + TAB_W, 0, TAB_H, 0, BOARD_T, r=1.5)])
    holes = Union([Cyl("z", (ox + x, oy + y, oz + BOARD_T / 2), HOLE_R, BOARD_T + 1) for x, y in HOLES])
    return body - holes


def solids(kind):
    out = []
    for p in PARTS:
        if p["kind"] != kind:
            continue
        z0 = BOARD_T
        if kind == "can" and p["ref"] in ("U2", "U4", "U5", "U6"):
            z0 = BOARD_T + 0.8           # the can sits on the module's own small board
            inset = 0.9
            out.append(_box(p["x"] + inset, p["x"] + p["w"] - inset, p["y"] + inset, p["y"] + p["h"] - inset,
                            z0, BOARD_T + p["t"], r=0.4))
        else:
            out.append(_box(p["x"], p["x"] + p["w"], p["y"], p["y"] + p["h"], z0, BOARD_T + p["t"],
                            r=0.3 if min(p["w"], p["h"]) > 2 else 0.0))
    if kind == "module":
        for p in PARTS:
            if p["ref"] in ("U2", "U4", "U5", "U6"):
                out.append(_box(p["x"], p["x"] + p["w"], p["y"], p["y"] + p["h"], BOARD_T, BOARD_T + 0.8))
    return Union(out)


def post_positions():
    ox, oy, _ = ORIGIN
    return [(ox + x, oy + y) for x, y in HOLES]


def usb_centre():
    """Centre of the USB-C mouth in the enclosure frame: (y, z)."""
    j = next(p for p in PARTS if p["ref"] == "J14")
    return ORIGIN[1] + j["y"] + j["h"] / 2, ORIGIN[2] + BOARD_T + j["t"] / 2


if __name__ == "__main__":
    problems = outline_overlaps()
    print("\n".join(problems) if problems else "placement: no overlaps, %d parts" % len(PARTS))
