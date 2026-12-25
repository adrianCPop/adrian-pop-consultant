"""Draws wiring sheets: modules as boxes with numbered pins, wires between
them, small parts (resistor, capacitor, fuse) and power flags. matplotlib only.
Coordinates are in grid units; y grows upwards.
"""
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Rectangle, Polygon

INK = "#1c2733"
COLORS = {
    "power": "#c0392b",
    "ground": "#1c2733",
    "spi": "#1f6fb2",
    "data": "#1e8a5a",
    "serial": "#8e44ad",
    "rf": "#d35400",
    "ctrl": "#7f8c8d",
}


class Sheet:
    def __init__(self, title, width, height, subtitle=""):
        self.width, self.height = width, height
        self.fig = plt.figure(figsize=(width / 4.0, height / 4.0), dpi=100)
        self.ax = self.fig.add_axes([0, 0, 1, 1])
        self.ax.set_xlim(0, width)
        self.ax.set_ylim(0, height)
        self.ax.set_aspect("equal")
        self.ax.axis("off")
        self.ax.add_patch(Rectangle((0.4, 0.4), width - 0.8, height - 0.8, fill=False, ec=INK, lw=1.2))
        self.ax.text(1.2, height - 1.9, title, fontsize=17, fontweight="bold", color=INK, va="center")
        if subtitle:
            self.ax.text(1.2, height - 3.6, subtitle, fontsize=10.5, color="#4a5a6a", va="center")

    def block(self, name, x, y, w, h, left=(), right=(), top=(), bottom=(), fill="#eef3f8", note="", pitch=1.6,
              first=None):
        """A module. Pins are (label, number) or (label, number, offset); they
        are spread from the top (left/right) or from the left (top/bottom).
        Returns {label: (x, y)} of the outer end of each pin stub."""
        self.ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.5", fc=fill, ec=INK, lw=1.4))
        self.ax.text(x + w / 2, y + h + 0.75, name, fontsize=11.5, fontweight="bold", color=INK, ha="center", va="center")
        if note:
            self.ax.text(x + w / 2, y - 0.8, note, fontsize=8.5, color="#4a5a6a", ha="center", va="center")
        pins = {}
        start = (h - 1.4) if first is None else first
        stub = 1.2

        def side(items, kind):
            for i, item in enumerate(items):
                if item is None:
                    continue
                label, number = item[0], item[1]
                offset = item[2] if len(item) > 2 else None
                if kind in ("left", "right"):
                    py = y + (start - i * pitch if offset is None else offset)
                    x0 = x if kind == "left" else x + w
                    x1 = x0 - stub if kind == "left" else x0 + stub
                    self.ax.plot([x0, x1], [py, py], color=INK, lw=1.2, solid_capstyle="butt")
                    inner = x0 + (0.35 if kind == "left" else -0.35)
                    self.ax.text(inner, py, label, fontsize=9, color=INK, va="center", ha="left" if kind == "left" else "right")
                    if number != "":
                        self.ax.text((x0 + x1) / 2, py + 0.42, str(number), fontsize=7, color="#6b7b8c", ha="center", va="center")
                    pins[label] = (x1, py)
                else:
                    px = x + (1.6 + i * pitch if offset is None else offset)
                    y0 = y + h if kind == "top" else y
                    y1 = y0 + stub if kind == "top" else y0 - stub
                    self.ax.plot([px, px], [y0, y1], color=INK, lw=1.2, solid_capstyle="butt")
                    inner = y0 + (-0.35 if kind == "top" else 0.35)
                    self.ax.text(px, inner, label, fontsize=9, color=INK, ha="center", va="top" if kind == "top" else "bottom",
                                 rotation=90)
                    if number != "":
                        self.ax.text(px + 0.45, (y0 + y1) / 2, str(number), fontsize=7, color="#6b7b8c", ha="center", va="center")
                    pins[label] = (px, y1)

        side(left, "left")
        side(right, "right")
        side(top, "top")
        side(bottom, "bottom")
        return pins

    def wire(self, points, kind="data", label="", label_at=None, dots=(), lw=1.8, dashed=False):
        xs, ys = [p[0] for p in points], [p[1] for p in points]
        color = COLORS.get(kind, kind)
        self.ax.plot(xs, ys, color=color, lw=lw, solid_joinstyle="miter", solid_capstyle="butt", ls="--" if dashed else "-")
        for d in dots:
            self.ax.plot([d[0]], [d[1]], marker="o", ms=5, color=color)
        if label:
            lx, ly = label_at if label_at else ((xs[0] + xs[1]) / 2, (ys[0] + ys[1]) / 2 + 0.45)
            self.ax.text(lx, ly, label, fontsize=8.5, color=color, ha="center", va="center",
                         bbox=dict(fc="white", ec="none", pad=0.6))

    def flag(self, pos, text, kind="power", direction="up", length=1.0):
        """A named power or ground point at the end of a short stub."""
        x, y = pos
        color = COLORS[kind]
        dx, dy = {"up": (0, 1), "down": (0, -1), "left": (-1, 0), "right": (1, 0)}[direction]
        ex, ey = x + dx * length, y + dy * length
        self.ax.plot([x, ex], [y, ey], color=color, lw=1.8)
        if kind == "ground":
            for i, half in enumerate((0.55, 0.36, 0.17)):
                ox, oy = ex + dx * 0.22 * i, ey + dy * 0.22 * i
                self.ax.plot([ox - dy * half, ox + dy * half], [oy - dx * half, oy + dx * half], color=color, lw=1.8)
            if text:
                self.ax.text(ex + dx * 1.0 + abs(dy) * 0.0, ey + dy * 1.0, text, fontsize=8, color=color, ha="center", va="center")
        else:
            self.ax.plot([ex - dy * 0.6 - dx * 0, ex + dy * 0.6], [ey - dx * 0.6, ey + dx * 0.6], color=color, lw=2.2)
            ha = {"left": "right", "right": "left"}.get(direction, "center")
            self.ax.text(ex + dx * 0.35, ey + dy * 0.55, text, fontsize=9, fontweight="bold", color=color, ha=ha, va="center")
        return ex, ey

    def resistor(self, a, b, text):
        """Between two points on one horizontal or vertical line."""
        (x0, y0), (x1, y1) = a, b
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        horizontal = abs(y1 - y0) < 1e-6
        L, T = 1.5, 0.55
        if horizontal:
            s = 1 if x1 > x0 else -1
            self.ax.plot([x0, mx - s * L / 2], [y0, y0], color=INK, lw=1.4)
            self.ax.plot([mx + s * L / 2, x1], [y0, y0], color=INK, lw=1.4)
            self.ax.add_patch(Rectangle((mx - L / 2, my - T / 2), L, T, fc="white", ec=INK, lw=1.4, zorder=3))
            self.ax.text(mx, my + 0.75, text, fontsize=8, color=INK, ha="center", va="center")
        else:
            s = 1 if y1 > y0 else -1
            self.ax.plot([x0, x0], [y0, my - s * L / 2], color=INK, lw=1.4)
            self.ax.plot([x0, x0], [my + s * L / 2, y1], color=INK, lw=1.4)
            self.ax.add_patch(Rectangle((mx - T / 2, my - L / 2), T, L, fc="white", ec=INK, lw=1.4, zorder=3))
            self.ax.text(mx + 0.55, my, text, fontsize=8, color=INK, ha="left", va="center")

    def capacitor(self, a, b, text):
        (x0, y0), (x1, y1) = a, b
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        horizontal = abs(y1 - y0) < 1e-6
        g, half = 0.16, 0.5
        if horizontal:
            s = 1 if x1 > x0 else -1
            self.ax.plot([x0, mx - s * g], [y0, y0], color=INK, lw=1.4)
            self.ax.plot([mx + s * g, x1], [y0, y0], color=INK, lw=1.4)
            for off in (-g, g):
                self.ax.plot([mx + off, mx + off], [my - half, my + half], color=INK, lw=2)
            self.ax.text(mx, my + 0.85, text, fontsize=8, color=INK, ha="center", va="center")
        else:
            s = 1 if y1 > y0 else -1
            self.ax.plot([x0, x0], [y0, my - s * g], color=INK, lw=1.4)
            self.ax.plot([x0, x0], [my + s * g, y1], color=INK, lw=1.4)
            for off in (-g, g):
                self.ax.plot([mx - half, mx + half], [my + off, my + off], color=INK, lw=2)
            self.ax.text(mx + 0.65, my, text, fontsize=8, color=INK, ha="left", va="center")

    def note(self, x, y, text, size=9, color="#33414f", box=True, width=None):
        self.ax.text(x, y, text, fontsize=size, color=color, va="top", ha="left", linespacing=1.35, wrap=False,
                     bbox=dict(fc="#fff8e6", ec="#d9b45a", pad=5, lw=0.8) if box else None)

    def legend(self, x, y, kinds):
        for i, (kind, text) in enumerate(kinds):
            yy = y - i * 1.1
            self.ax.plot([x, x + 2], [yy, yy], color=COLORS[kind], lw=2.2)
            self.ax.text(x + 2.5, yy, text, fontsize=8.5, color=INK, va="center")

    def save(self, path_png, path_svg=None):
        self.fig.savefig(path_png, dpi=160)
        if path_svg:
            self.fig.savefig(path_svg)
        plt.close(self.fig)
