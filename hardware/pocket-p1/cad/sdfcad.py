"""A very small solid modeller: boxes and cylinders, joined and cut.

One description of a part gives three things that therefore agree with each
other:
  - OpenSCAD source, for the file a slicer or OpenSCAD itself reads
  - a distance function, used here to check that parts do not collide
  - pictures, traced from that distance function

Only numpy is needed. Units are millimetres.
"""
import numpy as np

F = np.float32
_ORDER = {"z": (0, 1, 2), "x": (1, 2, 0), "y": (2, 0, 1)}  # local (u, v, w) -> world axis index
_MATRIX = {
    "z": None,
    "x": "multmatrix([[0,0,1,0],[1,0,0,0],[0,1,0,0],[0,0,0,1]])",
    "y": "multmatrix([[0,1,0,0],[0,0,1,0],[1,0,0,0],[0,0,0,1]])",
}


def _n(v):
    text = "%.3f" % float(v)
    text = text.rstrip("0").rstrip(".")
    return "0" if text in ("-0", "") else text


class Solid:
    def __or__(self, other):
        return Union([self, other])

    def __sub__(self, other):
        return Diff(self, other)

    def __and__(self, other):
        return Inter(self, other)

    def moved(self, dx=0, dy=0, dz=0):
        return Move(self, (dx, dy, dz))

    def scad(self, indent=""):
        raise NotImplementedError


class RBox(Solid):
    """A box from corner `lo` to corner `hi`.

    r     radius of the four edges that run along `axis`
    e     rounding of every edge, on top of that (0: sharp)
    """

    def __init__(self, lo, hi, r=0.0, e=0.0, axis="z"):
        self.lo = np.array(lo, dtype=float)
        self.hi = np.array(hi, dtype=float)
        if np.any(self.hi <= self.lo):
            raise ValueError("box with no size: %s %s" % (lo, hi))
        self.r, self.e, self.axis = float(r), float(e), axis
        half = (self.hi - self.lo) / 2
        iu, iv, iw = _ORDER[axis]
        if self.r > min(half[iu], half[iv]) + 1e-9:
            raise ValueError("corner radius %.2f too large for box %s %s" % (r, lo, hi))
        if self.e > min(half) + 1e-9:
            raise ValueError("edge rounding too large for box %s %s" % (lo, hi))

    def bbox(self):
        return self.lo.copy(), self.hi.copy()

    def sdf(self, p):
        c = ((self.lo + self.hi) / 2).astype(F)
        h = ((self.hi - self.lo) / 2).astype(F)
        iu, iv, iw = _ORDER[self.axis]
        e = F(self.e)
        r = F(max(self.r - self.e, 0.0))
        qu = np.abs(p[:, iu] - c[iu]) - (h[iu] - e) + r
        qv = np.abs(p[:, iv] - c[iv]) - (h[iv] - e) + r
        d2 = np.hypot(np.maximum(qu, 0), np.maximum(qv, 0)) + np.minimum(np.maximum(qu, qv), 0) - r
        dw = np.abs(p[:, iw] - c[iw]) - (h[iw] - e)
        return np.minimum(np.maximum(d2, dw), 0) + np.hypot(np.maximum(d2, 0), np.maximum(dw, 0)) - e

    def scad(self, indent=""):
        c = (self.lo + self.hi) / 2
        size = self.hi - self.lo
        iu, iv, iw = _ORDER[self.axis]
        e = self.e
        r = max(self.r - self.e, 0.0)
        su, sv, sw = size[iu] - 2 * e, size[iv] - 2 * e, size[iw] - 2 * e
        if r > 0:
            # OpenSCAD draws nothing for a square with a zero side
            flat = "offset(r=%s) square([%s,%s], center=true);" % (_n(r), _n(max(su - 2 * r, 0.001)), _n(max(sv - 2 * r, 0.001)))
        else:
            flat = "square([%s,%s], center=true);" % (_n(su), _n(sv))
        body = "linear_extrude(height=%s, center=true) %s" % (_n(sw), flat)
        if e > 0:
            body = "minkowski() { %s sphere(r=%s, $fn=24); }" % (body, _n(e))
        matrix = _MATRIX[self.axis]
        turn = (matrix + " ") if matrix else ""
        return "%stranslate([%s,%s,%s]) %s%s" % (indent, _n(c[0]), _n(c[1]), _n(c[2]), turn, body)


class Cyl(Solid):
    """A cylinder along `axis`, centred on `c`, radius `r`, total length `h`."""

    def __init__(self, axis, c, r, h):
        if r <= 0 or h <= 0:
            raise ValueError("cylinder with no size")
        self.axis, self.c, self.r, self.h = axis, np.array(c, dtype=float), float(r), float(h)

    def bbox(self):
        iu, iv, iw = _ORDER[self.axis]
        half = np.zeros(3)
        half[iu] = half[iv] = self.r
        half[iw] = self.h / 2
        return self.c - half, self.c + half

    def sdf(self, p):
        iu, iv, iw = _ORDER[self.axis]
        c = self.c.astype(F)
        d2 = np.hypot(p[:, iu] - c[iu], p[:, iv] - c[iv]) - F(self.r)
        dw = np.abs(p[:, iw] - c[iw]) - F(self.h / 2)
        return np.minimum(np.maximum(d2, dw), 0) + np.hypot(np.maximum(d2, 0), np.maximum(dw, 0))

    def scad(self, indent=""):
        matrix = _MATRIX[self.axis]
        turn = (matrix + " ") if matrix else ""
        return "%stranslate([%s,%s,%s]) %scylinder(h=%s, r=%s, center=true);" % (
            indent, _n(self.c[0]), _n(self.c[1]), _n(self.c[2]), turn, _n(self.h), _n(self.r))


class Union(Solid):
    def __init__(self, items):
        self.items = []
        for item in items:
            self.items.extend(item.items if isinstance(item, Union) else [item])
        if not self.items:
            raise ValueError("empty union")

    def bbox(self):
        boxes = [i.bbox() for i in self.items]
        return np.min([b[0] for b in boxes], axis=0), np.max([b[1] for b in boxes], axis=0)

    def sdf(self, p):
        d = self.items[0].sdf(p)
        for item in self.items[1:]:
            d = np.minimum(d, item.sdf(p))
        return d

    def scad(self, indent=""):
        inner = "\n".join(i.scad(indent + "  ") for i in self.items)
        return "%sunion() {\n%s\n%s}" % (indent, inner, indent)


class Diff(Solid):
    """`base` with every solid in `cuts` taken away."""

    def __init__(self, base, cut):
        if isinstance(base, Diff):
            self.base, self.cuts = base.base, list(base.cuts)
        else:
            self.base, self.cuts = base, []
        self.cuts.extend(cut.items if isinstance(cut, Union) else [cut])

    def bbox(self):
        return self.base.bbox()

    def sdf(self, p):
        d = self.base.sdf(p)
        for cut in self.cuts:
            d = np.maximum(d, -cut.sdf(p))
        return d

    def scad(self, indent=""):
        cuts = "\n".join(c.scad(indent + "  ") for c in self.cuts)
        return "%sdifference() {\n%s\n%s\n%s}" % (indent, self.base.scad(indent + "  "), cuts, indent)


class Inter(Solid):
    def __init__(self, a, b):
        self.a, self.b = a, b

    def bbox(self):
        (alo, ahi), (blo, bhi) = self.a.bbox(), self.b.bbox()
        return np.maximum(alo, blo), np.minimum(ahi, bhi)

    def sdf(self, p):
        return np.maximum(self.a.sdf(p), self.b.sdf(p))

    def scad(self, indent=""):
        return "%sintersection() {\n%s\n%s\n%s}" % (indent, self.a.scad(indent + "  "), self.b.scad(indent + "  "), indent)


class Move(Solid):
    def __init__(self, solid, t):
        self.solid, self.t = solid, np.array(t, dtype=float)

    def bbox(self):
        lo, hi = self.solid.bbox()
        return lo + self.t, hi + self.t

    def sdf(self, p):
        return self.solid.sdf(p - self.t.astype(F))

    def scad(self, indent=""):
        return "%stranslate([%s,%s,%s]) {\n%s\n%s}" % (
            indent, _n(self.t[0]), _n(self.t[1]), _n(self.t[2]), self.solid.scad(indent + "  "), indent)


class Part:
    """A named solid with a colour. `printed` parts go to the printer; the
    others stand in for bought components."""

    def __init__(self, name, solid, color, printed=False, note=""):
        self.name, self.solid, self.color, self.printed, self.note = name, solid, color, printed, note

    def bbox(self):
        return self.solid.bbox()

    def volume(self, step=0.5):
        lo, hi = self.bbox()
        axes = [np.arange(lo[i] + step / 2, hi[i], step, dtype=F) for i in range(3)]
        total = 0
        for z in axes[2]:  # a slice at a time keeps the memory small
            x, y = np.meshgrid(axes[0], axes[1], indexing="ij")
            p = np.stack([x.ravel(), y.ravel(), np.full(x.size, z, dtype=F)], axis=1)
            total += int(np.count_nonzero(self.solid.sdf(p) < 0))
        return total * step ** 3


def overlap(a, b, step=0.4, skin=0.05):
    """Volume in mm3 where two parts are both solid, deeper than `skin`."""
    (alo, ahi), (blo, bhi) = a.bbox(), b.bbox()
    lo, hi = np.maximum(alo, blo), np.minimum(ahi, bhi)
    if np.any(hi <= lo):
        return 0.0
    axes = [np.arange(lo[i] + step / 2, hi[i], step, dtype=F) for i in range(3)]
    if min(len(ax) for ax in axes) == 0:
        return 0.0
    total = 0
    x, y = np.meshgrid(axes[0], axes[1], indexing="ij")
    for z in axes[2]:
        p = np.stack([x.ravel(), y.ravel(), np.full(x.size, z, dtype=F)], axis=1)
        inside = (a.solid.sdf(p) < -skin) & (b.solid.sdf(p) < -skin)
        total += int(np.count_nonzero(inside))
    return total * step ** 3


# ---------------------------------------------------------------- pictures

def _part_distance(part, p, offset, margin=1.5):
    """Distance to a part, worked out in full only near its bounding box."""
    lo, hi = part.bbox()
    lo = (lo + offset).astype(F)
    hi = (hi + offset).astype(F)
    c, h = (lo + hi) / 2, (hi - lo) / 2
    q = np.abs(p - c) - h
    box = np.sqrt((np.maximum(q, 0) ** 2).sum(axis=1)) + np.minimum(q.max(axis=1), 0)
    near = box < margin
    # away from the box its own distance is a safe underestimate; near it the
    # true one is used, never less than the box distance itself
    d = box.copy()
    if near.any():
        exact = part.solid.sdf(p[near] - offset.astype(F))
        d[near] = np.maximum(exact, box[near])
    return d


def _scene(parts, offsets, p, margin=1.5):
    best = np.full(len(p), 1e9, dtype=F)
    which = np.zeros(len(p), dtype=np.int16)
    for i, (part, offset) in enumerate(zip(parts, offsets)):
        d = _part_distance(part, p, offset, margin)
        closer = d < best
        best[closer] = d[closer]
        which[closer] = i
    return best, which


def render(parts, eye, target, width=1200, height=900, fov=28.0, offsets=None, background=(244, 245, 247),
           supersample=1.5, up=(0, 0, 1), light=None):
    """Returns the picture, a function that gives the pixel of a 3D point, and
    a function that gives the mask of one part (by its index in `parts`)."""
    offsets = [np.zeros(3) if o is None else np.array(o, dtype=float) for o in (offsets or [None] * len(parts))]
    W, H = int(width * supersample), int(height * supersample)
    eye = np.array(eye, dtype=float)
    forward = np.array(target, dtype=float) - eye
    forward /= np.linalg.norm(forward)
    right = np.cross(forward, np.array(up, dtype=float))
    right /= np.linalg.norm(right)
    upv = np.cross(right, forward)
    scale = np.tan(np.radians(fov) / 2)
    xs = (np.arange(W) + 0.5) / W * 2 - 1
    ys = 1 - (np.arange(H) + 0.5) / H * 2
    px, py = np.meshgrid(xs * scale * W / H, ys * scale)
    dirs = forward[None, :] + px.reshape(-1, 1) * right[None, :] + py.reshape(-1, 1) * upv[None, :]
    dirs = (dirs / np.linalg.norm(dirs, axis=1, keepdims=True)).astype(F)
    origin = eye.astype(F)

    # only the rays that cross the box around everything are followed
    los, his = [], []
    for part, offset in zip(parts, offsets):
        lo, hi = part.bbox()
        los.append(lo + offset)
        his.append(hi + offset)
    lo, hi = np.min(los, axis=0) - 1, np.max(his, axis=0) + 1
    with np.errstate(divide="ignore", invalid="ignore"):
        t1 = (lo.astype(F) - origin) / dirs
        t2 = (hi.astype(F) - origin) / dirs
    tnear = np.nanmax(np.minimum(t1, t2), axis=1)
    tfar = np.nanmin(np.maximum(t1, t2), axis=1)
    alive = np.where((tfar > tnear) & (tfar > 0))[0]
    t = np.maximum(tnear[alive], 0).astype(F)
    limit = tfar[alive].astype(F)

    hit_t = np.full(W * H, np.nan, dtype=F)
    hit_part = np.full(W * H, -1, dtype=np.int16)
    for _ in range(400):
        if len(alive) == 0:
            break
        p = origin[None, :] + dirs[alive] * t[:, None]
        d, which = _scene(parts, offsets, p)
        done = d < 0.02
        hit_t[alive[done]] = t[done]
        hit_part[alive[done]] = which[done]
        t = t + np.maximum(d, F(0.02))
        keep = (~done) & (t < limit)
        alive, t, limit = alive[keep], t[keep], limit[keep]

    hits = np.where(hit_part >= 0)[0]
    p = origin[None, :] + dirs[hits] * hit_t[hits][:, None]
    eps = F(0.05)
    normal = np.zeros((len(hits), 3), dtype=F)
    for axis in range(3):
        step = np.zeros(3, dtype=F)
        step[axis] = eps
        normal[:, axis] = _scene(parts, offsets, p + step)[0] - _scene(parts, offsets, p - step)[0]
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-9)
    occlusion = np.ones(len(hits), dtype=F)
    for reach, weight in ((1.0, 0.45), (3.0, 0.3), (7.0, 0.2)):
        d = _scene(parts, offsets, p + normal * F(reach), margin=reach + 1.0)[0]
        occlusion -= weight * np.clip(1 - d / reach, 0, 1)
    occlusion = np.clip(occlusion, 0.25, 1)
    # the lamp is over the viewer's left shoulder unless a direction is given
    lightv = np.array(light, dtype=float) if light is not None else (-forward * 0.75 + upv * 0.55 - right * 0.45)
    lightv = (lightv / np.linalg.norm(lightv)).astype(F)
    fill = -forward * 0.6 + right * 0.7 - upv * 0.2
    fill = (fill / np.linalg.norm(fill)).astype(F)
    diffuse = np.clip(normal @ lightv, 0, 1) * 0.62 + np.clip(normal @ fill, 0, 1) * 0.18 + 0.30
    halfway = lightv - dirs[hits]
    halfway /= np.linalg.norm(halfway, axis=1, keepdims=True)
    shine = np.clip((normal * halfway).sum(axis=1), 0, 1) ** 40 * 0.12
    colors = np.array([part.color for part in parts], dtype=F)[hit_part[hits]] / 255
    shaded = colors * (diffuse * occlusion)[:, None] + shine[:, None]

    image = np.empty((W * H, 3), dtype=F)
    image[:] = np.array(background, dtype=F) / 255
    image[hits] = np.clip(shaded, 0, 1)
    image = image.reshape(H, W, 3)

    # outlines where one part ends and another begins, or the depth jumps
    ids = hit_part.reshape(H, W)
    depth = np.nan_to_num(hit_t.reshape(H, W), nan=1e6)
    edge = np.zeros((H, W), dtype=bool)
    edge[:, 1:] |= ids[:, 1:] != ids[:, :-1]
    edge[1:, :] |= ids[1:, :] != ids[:-1, :]
    edge[:, 1:] |= np.abs(depth[:, 1:] - depth[:, :-1]) > 2.5
    edge[1:, :] |= np.abs(depth[1:, :] - depth[:-1, :]) > 2.5
    image[edge] *= 0.45

    from PIL import Image
    picture = Image.fromarray((image * 255).astype(np.uint8)).resize((width, height), Image.LANCZOS)

    def project(point):
        v = np.array(point, dtype=float) - eye
        z = v @ forward
        x = (v @ right) / (z * scale * W / H)
        y = (v @ upv) / (z * scale)
        return (x + 1) / 2 * width, (1 - y) / 2 * height

    def mask(index):
        seen = Image.fromarray(((ids == index) * 255).astype(np.uint8))
        return seen.resize((width, height), Image.LANCZOS)

    return picture, project, mask


def scad_file(parts, header=""):
    """OpenSCAD source: one module per part and a switch to show them."""
    lines = [header.rstrip(), "", "$fn = 64;", ""]
    lines.append("// What to draw. For printing choose one printed part and export it (F6, then File > Export > STL).")
    names = [p.name for p in parts]
    lines.append('show = "all";  // "all", "printed", or one of: %s' % ", ".join(names))
    lines.append("")
    for part in parts:
        lines.append("// %s%s" % ("PRINTED. " if part.printed else "Bought part, drawn as a block. ", part.note))
        lines.append("module %s() {" % part.name)
        lines.append(part.solid.scad("  "))
        lines.append("}")
        lines.append("")
    for part in parts:
        condition = 'show == "all" || show == "%s"' % part.name
        if part.printed:
            condition += ' || show == "printed"'
        color = "[%s,%s,%s]" % tuple(_n(c / 255) for c in part.color)
        lines.append("if (%s) color(%s) %s();" % (condition, color, part.name))
    return "\n".join(lines) + "\n"
