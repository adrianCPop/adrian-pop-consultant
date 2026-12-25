"""Pocket P1: the enclosure and everything in it, as one description.

Frame: seen from the FRONT. x from the left edge (0) to the right (90),
y from the bottom (0) to the top (148), z from the back face (0) to the
front face (42.4). Millimetres.

Where a number comes from is said next to it:
  [WS]   Waveshare drawing and schematic of the ESP32-S3-Touch-LCD-2.8
  [ZERO] Waveshare drawing of the ESP32-S3-Zero
  [ENC]  Bourns PEC11R datasheet
  [RFM]  HopeRF RFM95PW/RFM98PW datasheet
  [P0]   the P0 enclosure study (90 x 148 x 42.4)
  [SMA]  Samtec SMA-J-C bulkhead print
  [EST]  my estimate: MEASURE THE REAL PART before printing
The notes behind [WS], [ZERO], [ENC] and [SMA] are in
research_notes/Pocket prototype parts/.
"""
import numpy as np

from sdfcad import RBox, Cyl, Union, Inter, Part
import board as B

# ---------------------------------------------------------------- sizes
W, H, D = 90.0, 148.0, 42.4          # [P0]
WALL = 2.5
PLATE = 2.5                          # [ENC] bushing is 5 long: panel at most 2.5
CORNER = 10.0
Z_IN = D - PLATE                     # inner face of the front plate: 39.9
SHELL_TOP = Z_IN

# Display board [WS]. Glass 50.54 x 73.06, PCB 49.90 x 69.00, glass face to
# PCB back 6.0, standoffs 4.0 more. Glass overhangs the PCB by 1.9 at the top.
GLASS_W, GLASS_H = 50.54, 73.06
GLASS_X0 = (W - GLASS_W) / 2         # 19.73
GLASS_Y1 = 138.0                     # top edge of the glass: my choice
GLASS_Y0 = GLASS_Y1 - GLASS_H        # 64.94
GLASS_POCKET = 0.6                   # the glass sits this deep in the plate
GLASS_AIR = 0.4                      # gap in front of the glass, filled by a foam strip
Z_GLASS = Z_IN + GLASS_POCKET        # front face of the glass: 40.5
PCB_W, PCB_H = 49.90, 69.00
PCB_X0 = (W - PCB_W) / 2             # 20.05
PCB_Y1 = GLASS_Y1 - 1.9              # 136.1
PCB_Y0 = PCB_Y1 - PCB_H              # 67.1
Z_PCB_BACK = Z_GLASS - 6.0           # 34.5
Z_STANDOFF = Z_GLASS - 10.0          # ends of the four standoffs: 30.5
STANDOFFS = [(PCB_X0 + 4.5, PCB_Y0 + 4.5), (PCB_X0 + PCB_W - 4.5, PCB_Y0 + 4.5),
             (PCB_X0 + 4.5, PCB_Y1 - 4.5), (PCB_X0 + PCB_W - 4.5, PCB_Y1 - 4.5)]
# What the user sees [WS]: view area 43.8 x 58.2, 3.37 from the glass sides;
# the active area ends 10.43 above the glass bottom and is 57.6 tall.
VIEW_X0 = GLASS_X0 + 3.37
VIEW_X1 = VIEW_X0 + 43.8
ACTIVE_Y0 = GLASS_Y0 + 10.43
VIEW_Y0 = ACTIVE_Y0 - 0.3
VIEW_Y1 = VIEW_Y0 + 58.2
# Side buttons [WS]: BOOT, RESET, BAT_PWR at 12.34, 20.16, 27.98 from the PCB
# top, on the edge that is on the right when seen from the front.
BUTTON_Y = {"boot": PCB_Y1 - 12.34, "reset": PCB_Y1 - 20.16, "power": PCB_Y1 - 27.98}
BUTTON_Z = Z_PCB_BACK - 1.2          # [EST] height of the button centres
USB_X = PCB_X0 + PCB_W - 4.5 - 20.6  # [WS] USB-C centre, bottom edge: 44.85

# Bridge: the plate the display board is screwed to.
Z_BRIDGE1 = Z_STANDOFF               # 30.5
Z_BRIDGE0 = Z_BRIDGE1 - 2.0          # 28.5
BRIDGE_Y0, BRIDGE_Y1 = 62.0, 136.5
PILASTERS = [(5.75, 70.0), (W - 5.75, 70.0), (5.75, 130.0), (W - 5.75, 130.0)]

# Screws of the front plate: 3 x 12 for plastic, pan head 5.3.
SCREWS = [(7, 7), (W - 7, 7), (7, H - 7), (W - 7, H - 7), (6, 96), (W - 6, 96)]
PILOT = 1.25                         # radius of the pilot hole for a 3 mm screw [EST for printed PETG]

# Encoder [ENC]: body 12.5 x 13.4, 6.5 deep behind the panel, pins 3.7 more,
# bushing M7 x 5, shaft 6 mm, 15 long from the panel's inner face.
ENC_X, ENC_Y = 68.0, 26.0
KNOB_R = 10.0

# Cell: protected 21700, up to 21.6 x 76. It lies across the bottom.
CELL_R = 10.8
CELL_Y, CELL_Z = 22.0, WALL + 0.8 + CELL_R   # 14.1

# Radio carrier: the space the P0 study reserves, 46 x 44 x 16.
RF_X0, RF_Y0, RF_Z0 = 10.0, 38.0, 5.5
RF_W, RF_H, RF_T = 46.0, 44.0, 16.0

# Antenna connector [SMA]: D hole 6.6 with a flat 2.8 from the centre.
SMA_X, SMA_Z = 20.0, 16.0

# Radio processor [ZERO]: 18 x 23.5, USB-C shell 8.66 wide.
ZERO_Y0, ZERO_Z = 38.0, 4.0
ZERO_X0 = W - WALL - 0.5 - 23.5      # its USB end is at the right wall

NAVY, ORANGE = (61, 84, 105), (226, 132, 62)
PCB_GREEN, METAL, DARK = (38, 112, 78), (176, 180, 186), (34, 38, 44)
GOLD, BLUE, WHITE = (196, 160, 72), (52, 110, 190), (228, 230, 232)


def box(x0, x1, y0, y1, z0, z1, r=0.0, e=0.0, axis="z"):
    return RBox((x0, y0, z0), (x1, y1, z1), r=r, e=e, axis=axis)


# ---------------------------------------------------------------- printed parts

def shell(variant="wired"):
    """variant "wired": posts and rails for the hand-wired modules.
    variant "pcb": four posts for the ordered board (board.py)."""
    # outer body, back edges rounded; the rim at the top is cut flat
    outer = Inter(box(0, W, 0, H, 0, SHELL_TOP + 6, r=CORNER, e=2.0), box(-1, W + 1, -1, H + 1, -1, SHELL_TOP))
    cavity = box(WALL, W - WALL, WALL, H - WALL, WALL, SHELL_TOP + 1, r=CORNER - WALL)
    add, cut = [], []

    # bosses for the six screws of the front plate
    for x, y in SCREWS:
        add.append(Cyl("z", (x, y, (WALL + SHELL_TOP) / 2), 3.5, SHELL_TOP - WALL))
    # the two middle bosses stand clear of the wall by a hair: tie them to it
    add.append(box(WALL - 0.3, 6.0, 94.0, 98.0, WALL, SHELL_TOP))
    add.append(box(W - 6.0, W - WALL + 0.3, 94.0, 98.0, WALL, SHELL_TOP))
    # pilasters that carry the bridge
    for x, y in PILASTERS:
        x0, x1 = (WALL, 9.0) if x < W / 2 else (W - 9.0, W - WALL)
        add.append(box(x0, x1, y - 3.5, y + 3.5, WALL, Z_BRIDGE0))
    # the column that guides the power pin
    py = BUTTON_Y["power"]
    add.append(box(W - 9.5, W - WALL, py - 3.5, py + 3.5, WALL, BUTTON_Z + 3.5))

    # cell: two saddles, two snap rails on each side, contact slots at the walls
    for x0 in (25.0, 62.0):
        add.append(box(x0, x0 + 3, CELL_Y - 10, CELL_Y + 10, WALL, 8.0))
    for x0 in (18.0, 52.0):
        for side in (-1, 1):
            face = CELL_Y + side * (CELL_R + 0.3)
            y0, y1 = sorted((face, face + side * 1.5))
            add.append(box(x0, x0 + 20, y0, y1, WALL, 20.0))
            l0, l1 = sorted((face, face - side * 0.8))
            add.append(box(x0, x0 + 20, l0, l1, 18.5, 20.0))   # the lip the cell snaps under
    for x0, x1 in ((WALL + 1.1, WALL + 2.3), (W - WALL - 2.3, W - WALL - 1.1)):
        for y0 in (CELL_Y - 8.0, CELL_Y + 5.0):
            add.append(box(x0, x1, y0, y0 + 3.0, WALL, 24.0))

    if variant == "pcb":
        # the ordered board: four posts under its holes
        for x, y in B.post_positions():
            add.append(Cyl("z", (x, y, (WALL + B.ORIGIN[2]) / 2), 2.5, B.ORIGIN[2] - WALL))
    else:
        # radio carrier: four posts
        for x in (RF_X0 + 3, RF_X0 + RF_W - 3):
            for y in (RF_Y0 + 3, RF_Y0 + RF_H - 3):
                add.append(Cyl("z", (x, y, (WALL + RF_Z0) / 2), 2.5, RF_Z0 - WALL))
        # radio processor: two guide rails and an end stop that takes the push
        # of the USB plug. The board itself sits on foam tape (its pads run
        # along both long edges, so nothing printed may bear on them).
        for y0, y1 in ((ZERO_Y0 - 1.6, ZERO_Y0 - 0.2), (ZERO_Y0 + 18.2, ZERO_Y0 + 19.6)):
            add.append(box(ZERO_X0, W - WALL - 7.5, y0, y1, WALL, ZERO_Z + 2.2))
        add.append(box(ZERO_X0 - 1.6, ZERO_X0 - 0.3, ZERO_Y0 - 1.6, ZERO_Y0 + 19.6, WALL, ZERO_Z + 2.2))
    # GNSS antenna: a lip that holds its lower edge against the top wall
    add.append(box(51.0, 79.0, 135.2, 136.4, WALL, 8.0))

    # everything inside is joined to the hollow body, and kept within its outline
    inside = Inter(Union(add), box(0, W, 0, H, 0.5, SHELL_TOP + 6, r=CORNER, e=0.5))
    body = (outer - cavity) | inside

    # ---- cuts
    for x, y in SCREWS:
        cut.append(Cyl("z", (x, y, SHELL_TOP - 5.5), PILOT, 11.2))
    for x, y in PILASTERS:
        cut.append(Cyl("z", (x, y, Z_BRIDGE0 - 5.0), PILOT, 10.2))
    if variant == "pcb":
        for x, y in B.post_positions():
            cut.append(Cyl("z", (x, y, B.ORIGIN[2] - 1.4), 0.9, 3.0))
    else:
        for x in (RF_X0 + 3, RF_X0 + RF_W - 3):
            for y in (RF_Y0 + 3, RF_Y0 + RF_H - 3):
                cut.append(Cyl("z", (x, y, RF_Z0 - 1.4), 0.9, 3.0))
    # cell saddles follow the cell
    cut.append(Cyl("x", (W / 2, CELL_Y, CELL_Z), CELL_R + 0.3, 70.0))
    # antenna connector, top wall: a D hole
    cut.append(Inter(Cyl("y", (SMA_X, H - WALL / 2, SMA_Z), 3.3, WALL + 2),
                     box(SMA_X - 4, SMA_X + 4, H - WALL - 1, H + 1, SMA_Z - 4, SMA_Z + 2.85)))
    # USB-C socket of the extension lead, left wall [EST: depends on the lead bought]
    cut.append(box(-1, WALL + 1, 41.9, 54.1, 30.1, 36.9, r=3.0, axis="x"))
    # service USB-C of the radio processor, right wall
    if variant == "pcb":
        uy, uz = B.usb_centre()
        cut.append(box(W - WALL - 1, W + 1, uy - 6.8, uy + 6.8, uz - 3.6, uz + 3.6, r=3.0, axis="x"))
    else:
        cut.append(box(W - WALL - 1, W + 1, ZERO_Y0 + 2.2, ZERO_Y0 + 15.8, ZERO_Z - 0.8, ZERO_Z + 6.4, r=3.0, axis="x"))
    # power pin, and pin holes for BOOT and RESET, right wall
    cut.append(Cyl("x", (W - 5, BUTTON_Y["power"], BUTTON_Z), 2.1, 12.0))
    for name in ("boot", "reset"):
        cut.append(Cyl("x", (W - WALL / 2, BUTTON_Y[name], BUTTON_Z), 1.25, WALL + 2))
    return body - Union(cut)


def front_plate():
    plate = box(0, W, 0, H, Z_IN, D, r=CORNER)
    # ribs that stop the encoder body from turning [EST: check on the real part]
    ribs = Union([box(ENC_X - 6.25, ENC_X + 6.25, ENC_Y - 8.4, ENC_Y - 6.9, Z_IN - 2.5, Z_IN + 0.1),
                  box(ENC_X - 6.25, ENC_X + 6.25, ENC_Y + 6.9, ENC_Y + 8.4, Z_IN - 2.5, Z_IN + 0.1)])
    cut = [
        # window on the view area, 0.4 larger all round
        box(VIEW_X0 - 0.4, VIEW_X1 + 0.4, VIEW_Y0 - 0.4, VIEW_Y1 + 0.4, Z_IN - 1, D + 1, r=2.0),
        # pocket that locates the glass: 0.5 larger all round and 0.4 deeper than
        # the glass reaches, for a 0.5 mm foam strip. Without it six screws would
        # clamp the glass between the plate and the bridge.
        box(GLASS_X0 - 0.5, GLASS_X0 + GLASS_W + 0.5, GLASS_Y0 - 0.5, GLASS_Y1 + 0.5, Z_IN - 1, Z_GLASS + GLASS_AIR, r=2.2),
        Cyl("z", (ENC_X, ENC_Y, Z_IN + PLATE / 2), 3.65, PLATE + 2),
    ]
    for x, y in SCREWS:
        cut.append(Cyl("z", (x, y, Z_IN + PLATE / 2), 1.7, PLATE + 2))
    return (plate | ribs) - Union(cut)


def bridge():
    plate = box(3.0, W - 3.0, BRIDGE_Y0, BRIDGE_Y1, Z_BRIDGE0, Z_BRIDGE1, r=4.0)
    py = BUTTON_Y["power"]
    cut = [
        box(30, 60, 80, 124, Z_BRIDGE0 - 1, Z_BRIDGE1 + 1, r=4.0),            # window under the board
        # (cut-outs that open on the plate's edge overshoot it by more than their corner radius:
        #  a corner arc ending exactly on the edge leaves zero-area triangles in the exported mesh)
        box(0, 10.3, 91.6, 100.4, Z_BRIDGE0 - 1, Z_BRIDGE1 + 1, r=2.0),       # round the screw bosses
        box(W - 10.3, W, 91.6, 100.4, Z_BRIDGE0 - 1, Z_BRIDGE1 + 1, r=2.0),
        box(W - 11.5, W - 1, py - 4.3, py + 4.3, Z_BRIDGE0 - 1, Z_BRIDGE1 + 1, r=1.0),  # round the pin column and its flange
        box(8, 17, 76, 89, Z_BRIDGE0 - 1, Z_BRIDGE1 + 1, r=2.0),              # battery lead of the board
        # the plug of the USB-C extension lead hangs below the board's port
        box(USB_X - 11, USB_X + 11, BRIDGE_Y0 - 3, PCB_Y0 + 2, Z_BRIDGE0 - 1, Z_BRIDGE1 + 1, r=2.0),
    ]
    for x, y in STANDOFFS:
        cut.append(Cyl("z", (x, y, (Z_BRIDGE0 + Z_BRIDGE1) / 2), 1.45, 4.0))  # M2.5
    for x, y in PILASTERS:
        cut.append(Cyl("z", (x, y, (Z_BRIDGE0 + Z_BRIDGE1) / 2), 1.7, 4.0))
    return plate - Union(cut)


def knob():
    z0, z1 = D + 1.0, D + 14.5       # the shaft ends at Z_IN + 15 = D + 12.5
    body = box(ENC_X - KNOB_R, ENC_X + KNOB_R, ENC_Y - KNOB_R, ENC_Y + KNOB_R, z0, z1, r=KNOB_R - 0.01, e=1.2)
    cut = [
        Cyl("z", (ENC_X, ENC_Y, z0 + 1.6), 6.6, 3.4),                          # clears washer and nut
        Cyl("z", (ENC_X, ENC_Y, (z0 + D + 5.7) / 2), 3.1, D + 5.7 - z0),       # round part of the shaft
        # flatted part, the last 7 mm of the shaft: 4.5 across the flat
        Inter(Cyl("z", (ENC_X, ENC_Y, D + 9.3), 3.1, 7.4),
              box(ENC_X - 4, ENC_X + 4, ENC_Y - 4, ENC_Y + 1.6, D + 5.5, D + 13.1)),
        box(ENC_X - 0.7, ENC_X + 0.7, ENC_Y + 3.5, ENC_Y + KNOB_R + 1, z1 - 0.6, z1 + 1),   # pointer mark
    ]
    for i in range(24):
        a = 2 * np.pi * (i + 0.5) / 24
        cut.append(Cyl("z", (ENC_X + (KNOB_R + 0.25) * np.cos(a), ENC_Y + (KNOB_R + 0.25) * np.sin(a), (z0 + z1) / 2),
                       0.8, z1 - z0 + 2))
    return body - Union(cut)


def power_pin():
    y, z = BUTTON_Y["power"], BUTTON_Z
    tip = PCB_X0 + PCB_W + 0.6       # just off the button
    return Union([Cyl("x", ((tip + W + 0.8) / 2, y, z), 1.8, W + 0.8 - tip),
                  Cyl("x", (W - 9.5 - 0.7, y, z), 3.0, 1.2)])     # flange behind the column


# ---------------------------------------------------------------- bought parts, as blocks

def display_board():
    lens = box(GLASS_X0, GLASS_X0 + GLASS_W, GLASS_Y0, GLASS_Y1, Z_GLASS - 0.7, Z_GLASS, r=2.0)
    lcd = box(GLASS_X0 + 1.0, GLASS_X0 + GLASS_W - 1.0, GLASS_Y0 + 2.5, GLASS_Y1 - 1.5, Z_PCB_BACK + 1.6, Z_GLASS - 0.7)
    return lens | lcd


def display_pcb():
    pcb = box(PCB_X0, PCB_X0 + PCB_W, PCB_Y0, PCB_Y1, Z_PCB_BACK, Z_PCB_BACK + 1.6)
    usb = box(USB_X - 4.5, USB_X + 4.5, PCB_Y0 - 0.8, PCB_Y0 + 6.6, Z_PCB_BACK - 3.2, Z_PCB_BACK)
    buttons = [box(PCB_X0 + PCB_W - 3.5, PCB_X0 + PCB_W + 0.4, y - 1.6, y + 1.6, BUTTON_Z - 1.0, Z_PCB_BACK)
               for y in BUTTON_Y.values()]
    return Union([pcb, usb] + buttons)


def standoffs():
    return Union([Cyl("z", (x, y, (Z_STANDOFF + Z_PCB_BACK) / 2), 2.25, Z_PCB_BACK - Z_STANDOFF) for x, y in STANDOFFS])


def screen_area():
    return box(VIEW_X0 + 0.3, VIEW_X1 - 0.3, ACTIVE_Y0, ACTIVE_Y0 + 57.6, Z_GLASS - 0.05, Z_GLASS + 0.02)


def encoder():
    return Union([
        box(ENC_X - 6.25, ENC_X + 6.25, ENC_Y - 6.7, ENC_Y + 6.7, Z_IN - 6.5, Z_IN),
        box(ENC_X - 5.5, ENC_X + 5.5, ENC_Y - 8.0, ENC_Y + 8.0, Z_IN - 10.2, Z_IN - 6.5),   # pins and tabs
        Cyl("z", (ENC_X, ENC_Y, Z_IN + 2.5), 3.5, 5.0),                # bushing M7
        Cyl("z", (ENC_X, ENC_Y, Z_IN + 7.5), 3.0, 15.0),               # shaft
        Cyl("z", (ENC_X, ENC_Y, D + 1.5), 5.6, 2.0),                   # nut on its washer
    ])


def cell():
    return Cyl("x", (W / 2, CELL_Y, CELL_Z), CELL_R, 75.0)


def rf_carrier():
    return box(RF_X0, RF_X0 + RF_W, RF_Y0, RF_Y0 + RF_H, RF_Z0, RF_Z0 + 1.6)


def rf_modules():
    # two RFM98PW, 35.4 x 18 x 3.85 [RFM], and a small splitter
    z = RF_Z0 + 1.6
    return Union([box(RF_X0 + 2, RF_X0 + 37.4, RF_Y0 + 2, RF_Y0 + 20, z, z + 3.85),
                  box(RF_X0 + 2, RF_X0 + 37.4, RF_Y0 + 24, RF_Y0 + 42, z, z + 3.85),
                  box(RF_X0 + 39.5, RF_X0 + 45, RF_Y0 + 18, RF_Y0 + 26, z, z + 4.1)])


def sma():
    return Union([
        Cyl("y", (SMA_X, H + 3.5, SMA_Z), 3.15, 12.6),       # thread: 2.5 in the wall, the rest outside
        Cyl("y", (SMA_X, H - WALL - 4.5, SMA_Z), 4.2, 9.0),  # body behind the wall
        Cyl("y", (SMA_X, H - WALL - 13.7, SMA_Z), 1.95, 9.5),  # ferrule; the cable goes on from here
        Cyl("y", (SMA_X, H + 1.5, SMA_Z), 4.6, 2.0),         # nut
    ])


def antenna():
    return Union([Cyl("y", (SMA_X, H + 15.0, SMA_Z), 5.0, 14.0),
                  Cyl("y", (SMA_X, H + 85.0, SMA_Z), 3.6, 126.0)])


def zero():
    pcb = box(ZERO_X0, ZERO_X0 + 23.5, ZERO_Y0, ZERO_Y0 + 18.0, ZERO_Z, ZERO_Z + 1.2)
    usb = box(ZERO_X0 + 16.3, ZERO_X0 + 23.7, ZERO_Y0 + 4.67, ZERO_Y0 + 13.33, ZERO_Z + 1.2, ZERO_Z + 4.4)
    chip = box(ZERO_X0 + 6, ZERO_X0 + 13, ZERO_Y0 + 5.5, ZERO_Y0 + 12.5, ZERO_Z + 1.2, ZERO_Z + 2.1)
    return Union([pcb, usb, chip])


def boost():
    return box(62.0, 79.8, 60.0, 71.3, 3.5, 9.1)             # 17.8 x 11.3 x 5.6 on a foam pad


def gnss_module():
    return box(64.0, 77.1, 76.0, 91.7, 3.5, 8.8)             # breakout 13.1 x 15.7


def gnss_antenna():
    return box(53.0, 78.0, 137.0, 145.0, 3.0, 28.0)          # [EST] 25 x 25 x 8 patch, facing up


def usb_socket():
    return Union([box(WALL, 20.0, 42.5, 53.5, 30.5, 36.5),   # [EST] panel socket of the extension lead
                  box(-0.4, WALL, 43.5, 52.5, 31.9, 35.1, r=1.5, axis="x")])


def usb_plug():
    # [EST] plug of the extension lead in the display board's port: a slim
    # one, 12 wide, 6.2 thick, 20 long. Thicker than 6.4 touches the glass.
    zc = Z_PCB_BACK - 1.6
    return box(USB_X - 6, USB_X + 6, PCB_Y0 - 20.8, PCB_Y0 - 0.8, zc - 3.1, zc + 3.1, r=1.5)


def screws():
    return Union([Cyl("z", (x, y, D + 1.0), 2.65, 2.0) for x, y in SCREWS])


def parts(variant="wired"):
    """variant "wired": bought modules joined by hand. variant "pcb": the
    ordered board of board.py in place of the radio carrier, the radio
    processor, the boost module and the GNSS breakout."""
    ps = _parts(variant)
    if variant == "pcb":
        gone = {"rf_carrier", "rf_modules", "zero", "boost", "gnss_module"}
        ps = [p for p in ps if p.name not in gone]
        ps += [
            Part("pcb_board", B.bare_board(), PCB_GREEN, False, "The ordered board, 66 x 80 mm with a USB-C tab."),
            Part("pcb_modules", B.solids("module"), B.KINDS["module"], False, "The small boards of the four modules."),
            Part("pcb_cans", B.solids("can"), B.KINDS["can"], False, "Shield cans of the modules; USB-C socket."),
            Part("pcb_chips", B.solids("chip"), B.KINDS["chip"], False, "Converter, regulator, inductor."),
            Part("pcb_passives", B.solids("passive"), B.KINDS["passive"], False, "Resistors, capacitors, small inductors."),
            Part("pcb_connectors", B.solids("connector"), B.KINDS["connector"], False, "Sockets for the leads."),
            Part("pcb_buttons", B.solids("button"), B.KINDS["button"], False, "BOOT and RESET."),
        ]
    return ps


def _parts(variant):
    return [
        Part("shell", shell(variant), NAVY, True, "Back shell. Print with the back face on the bed."),
        Part("front_plate", front_plate(), NAVY, True, "Front plate. Print with the outer face on the bed."),
        Part("bridge", bridge(), (96, 124, 150), True, "Carries the display board. Print flat."),
        Part("knob", knob(), ORANGE, True, "Dial. Print upside down."),
        Part("power_pin", power_pin(), ORANGE, True, "Push pin for the BAT_PWR button. Print lying down."),
        Part("display_glass", display_board(), DARK, False, "Waveshare ESP32-S3-Touch-LCD-2.8: glass and LCD."),
        Part("display_screen", screen_area(), (24, 52, 84), False, "The lit area of the display."),
        Part("display_pcb", display_pcb(), PCB_GREEN, False, "The same board: PCB, USB-C, side buttons."),
        Part("display_standoffs", standoffs(), GOLD, False, "The four standoffs of the display board."),
        Part("encoder", encoder(), METAL, False, "Bourns PEC11R-4215F-S0024."),
        Part("cell", cell(), (86, 150, 96), False, "Protected 21700 cell."),
        Part("rf_carrier", rf_carrier(), PCB_GREEN, False, "Radio carrier board, 46 x 44."),
        Part("rf_modules", rf_modules(), METAL, False, "Two RFM98PW-169S2 and the splitter."),
        Part("sma", sma(), GOLD, False, "SMA bulkhead jack with RG316 lead."),
        Part("antenna", antenna(), DARK, False, "162 MHz antenna."),
        Part("zero", zero(), BLUE, False, "Waveshare ESP32-S3-Zero, the radio processor."),
        Part("boost", boost(), (150, 70, 160), False, "5 V boost module."),
        Part("gnss_module", gnss_module(), (190, 60, 60), False, "ATGM336H-5N breakout."),
        Part("gnss_antenna", gnss_antenna(), WHITE, False, "GNSS patch antenna, facing the top."),
        Part("usb_socket", usb_socket(), METAL, False, "USB-C panel socket of the extension lead."),
        Part("usb_plug", usb_plug(), DARK, False, "Plug of the extension lead, in the display board's port."),
        Part("screws", screws(), METAL, False, "Six 3 x 12 screws for plastic."),
    ]
