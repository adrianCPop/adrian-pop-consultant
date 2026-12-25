"""Draws the placement study of the ordered board, to scale. Run: python3 board_drawing.py"""
import os

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, FancyBboxPatch, Patch, Rectangle

import board as B

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pcb")
INK = "#1c2733"
FACE = {"can": "#c9cdd3", "module": "#1e3c6e", "chip": "#2b3038", "passive": "#b08f62", "connector": "#efe9d6",
        "button": "#4a4f57"}
# what a block of parts is for: text, where the text goes, where it points
CALLOUTS = [
    ("two AIS receivers\n(you solder these two;\neverything else is fitted\nby the board maker)", (-27, 60), (3, 60)),
    ("antenna splitter\nmade of six small parts", (84, 58), (49.4, 57.5)),
    ("lead to the SMA jack", (84, 51), (54.2, 54.9)),
    ("GNSS receiver\nand its antenna lead", (84, 71), (61.3, 69)),
    ("lead to the\ndisplay board (12 wires)", (84, 34), (66, 31)),
    ("USB-C, for programming.\nReaches the right wall.", (84, 12), (75, 9)),
    ("radio processor\n(ESP32-S3 module)", (84, 22), (57.4, 18)),
    ("lead to\nthe dial", (24, -9), (30.5, 0)),
    ("RESET (left of the module)\nand BOOT (right)", (46, -9), (39, 6.6)),
    ("battery lead", (-27, 14), (0, 14)),
    ("5.2 V boost converter\nand 3.3 V regulator", (-27, 2), (14.8, 9)),
    ("supply filter\nfor the radios", (-27, 26), (12, 25)),
]


def main():
    os.makedirs(OUT, exist_ok=True)
    fig, ax = plt.subplots(figsize=(15, 11.5), dpi=150)
    ax.set_xlim(-50, 118)
    ax.set_ylim(-24, 100)
    ax.set_aspect("equal")
    ax.axis("off")
    green = "#256f4d"
    ax.add_patch(FancyBboxPatch((0, 0), B.BOARD_W, B.BOARD_H, boxstyle="round,pad=0,rounding_size=1.5", fc=green, ec=INK, lw=1.6))
    ax.add_patch(FancyBboxPatch((B.BOARD_W - 3, 0), B.TAB_W + 3, B.TAB_H, boxstyle="round,pad=0,rounding_size=1.5", fc=green, ec=INK, lw=1.6))
    ax.add_patch(Rectangle((B.BOARD_W - 2.9, 0.9), 2.7, B.TAB_H - 1.8, fc=green, ec="none"))
    # antenna end of the processor module: no copper under it
    u2 = next(p for p in B.PARTS if p["ref"] == "U2")
    ax.add_patch(Rectangle((u2["x"] - 1, 0), u2["w"] + 2, 5.2, fc="#3f8a66", ec="#bfe3d0", lw=0.8, ls="--"))
    for x, y in B.HOLES:
        ax.add_patch(Circle((x, y), B.HEAD_R, fc="#d8c27a", ec="none"))
        ax.add_patch(Circle((x, y), B.HOLE_R, fc="white", ec=INK, lw=0.8))
    for p in B.PARTS:
        if p["ref"] in ("U2", "U4", "U5", "U6"):
            ax.add_patch(Rectangle((p["x"], p["y"]), p["w"], p["h"], fc=FACE["module"], ec=INK, lw=0.8))
            ax.add_patch(FancyBboxPatch((p["x"] + 0.9, p["y"] + 0.9), p["w"] - 1.8, p["h"] - 1.8,
                                        boxstyle="round,pad=0,rounding_size=0.5", fc=FACE["can"],
                                        ec="#d9822b" if p["who"] == B.HAND else INK, lw=2.6 if p["who"] == B.HAND else 0.8))
        else:
            ax.add_patch(Rectangle((p["x"], p["y"]), p["w"], p["h"], fc=FACE[p["kind"]], ec=INK, lw=0.6))
        if p["label"]:
            big = p["w"] * p["h"] > 60
            dark = p["kind"] in ("chip", "button")
            if big or p["kind"] in ("connector", "can"):
                ax.text(p["x"] + p["w"] / 2, p["y"] + p["h"] / 2, p["label"], ha="center", va="center",
                        fontsize=11 if big else 6.5, fontweight="bold", color="white" if dark else INK,
                        rotation=90 if p["h"] > 1.6 * p["w"] else 0)
            elif p["kind"] == "chip":
                ax.text(p["x"] + p["w"] / 2, p["y"] - 0.5, p["label"], ha="center", va="top", fontsize=5.5, color="white")
    names = {"U4": "channel A", "U5": "channel B"}
    for ref, text in names.items():
        p = next(q for q in B.PARTS if q["ref"] == ref)
        ax.text(p["x"] + p["w"] / 2, p["y"] + 3.6, "RFM98PW · " + text, ha="center", va="center", fontsize=8, color=INK)
    for text, at, to in CALLOUTS:
        left = at[0] < 0
        below = at[1] < 0
        ax.annotate(text, xy=to, xytext=at, fontsize=9.5, color=INK, va="top" if below else "center",
                    ha="center" if below else ("left" if not left else "left"),
                    arrowprops=dict(arrowstyle="-", color="#5b6b7b", lw=1.0, shrinkA=2, shrinkB=1))
    # dimensions
    def dim(a, b, text, off, vertical=False):
        if vertical:
            ax.annotate("", xy=(off, a), xytext=(off, b), arrowprops=dict(arrowstyle="<->", color="#5b6b7b", lw=1))
            ax.text(off - 1.2, (a + b) / 2, text, rotation=90, ha="right", va="center", fontsize=9, color="#5b6b7b")
        else:
            ax.annotate("", xy=(a, off), xytext=(b, off), arrowprops=dict(arrowstyle="<->", color="#5b6b7b", lw=1))
            ax.text((a + b) / 2, off + 1.0, text, ha="center", va="bottom", fontsize=9, color="#5b6b7b")
    dim(0, B.BOARD_W, "66 mm", 82.5)
    dim(0, B.BOARD_H, "80 mm", -4.5, vertical=True)
    ax.text(-48, 99, "Pocket P1 · the ordered board · placement study", fontsize=17, fontweight="bold", color=INK, va="top")
    ax.text(-48, 93.6, "Seen from the component side, to scale. Where the parts sit and how big the board is; the tracks are not drawn.",
            fontsize=10.5, color="#4a5868", va="top")
    ax.legend(handles=[Patch(fc=FACE["can"], ec="#d9822b", lw=2.6, label="soldered by you (2 radios)"),
                       Patch(fc=FACE["can"], ec=INK, label="module, fitted by the board maker"),
                       Patch(fc=FACE["chip"], ec=INK, label="chip, inductor"),
                       Patch(fc=FACE["passive"], ec=INK, label="resistor, capacitor"),
                       Patch(fc=FACE["connector"], ec=INK, label="socket for a lead"),
                       Patch(fc="#d8c27a", ec=INK, label="screw, 4 of them")],
              loc="lower right", bbox_to_anchor=(1.0, 0.0), fontsize=9, frameon=True, framealpha=1, edgecolor="#c8d0d8")
    fig.savefig(os.path.join(OUT, "placement.png"), bbox_inches="tight", facecolor="white")
    fig.savefig(os.path.join(OUT, "placement.svg"), bbox_inches="tight", facecolor="white")
    plt.close(fig)
    print("wrote pcb/placement")


if __name__ == "__main__":
    main()
