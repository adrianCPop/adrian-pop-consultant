"""Checks that no two parts occupy the same space, and prints sizes."""
import itertools
import sys

from sdfcad import overlap
from pocket import parts

# pairs that are meant to touch or to sit inside one another
EXPECTED = {
    ("display_glass", "display_screen"),   # the lit area is drawn on the glass
    ("encoder", "knob"),                   # the knob sits on the shaft (bore is 0.1 larger)
    ("sma", "antenna"),                    # the antenna screws onto the connector
    ("shell", "sma"),                      # the connector has the same flat as the hole; the block is round
    ("display_pcb", "usb_plug"),           # the plug sits in the board's port
}


# parts of the ordered board that stand on one another by design
ON_BOARD = {"pcb_board", "pcb_modules", "pcb_cans", "pcb_chips", "pcb_passives", "pcb_connectors", "pcb_buttons"}


def main(variant="wired"):
    ps = parts(variant)
    bad = 0
    for a, b in itertools.combinations(ps, 2):
        if (a.name, b.name) in EXPECTED or (b.name, a.name) in EXPECTED:
            continue
        if a.name in ON_BOARD and b.name in ON_BOARD:
            continue
        v = overlap(a, b, step=0.25)
        if v > 0.1:
            bad += 1
            print("COLLISION %-18s %-18s %8.1f mm3" % (a.name, b.name, v))
    for p in ps:
        if p.printed and variant == "wired":
            lo, hi = p.bbox()
            print("%-12s %6.1f x %6.1f x %5.1f mm   %5.1f cm3 of plastic" % (
                p.name, hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], p.volume(0.4) / 1000))
    print("collisions (%s):" % variant, bad)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main("wired") + main("pcb"))
