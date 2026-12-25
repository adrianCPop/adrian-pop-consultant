"""Does an STL file describe the same solid as the Python model? numpy only.

    python3 stl_vs_model.py <part> <file.stl> [variant] [step]

Written by the independent review of export_stl.py, whose first check (corners
on the model's surface, volume within 1 %) passed exports with holes, posts
and ribs missing. export_stl.py now calls compare() below.

Four tests, none of which trusts OpenSCAD's log:
  0  the mesh is closed: every edge is used once in each direction
  A  STL surface -> model: many points ON every triangle (not only its
     corners), |sdf| at each
  B  same solid: a lattice of points, inside/outside the STL (parity of the
     crossings of a ray along one axis) against sdf < 0; points that disagree
     and lie deeper than TAU in the model are reported in clusters
  C  model surface -> STL: where the model's surface crosses a ray, how far
     along the ray is the STL's nearest crossing (times the normal's share
     of that axis, and only where that share is at least 0.5)
B and C run along x, y and z, so every face is met squarely by one of them.
The model's sdf is 1-Lipschitz with the right zero set, so |sdf| never
overstates the distance to the model's surface.
"""
import struct
import sys
import time

import numpy as np

from pocket import parts

F = np.float32
TAU = 0.05
PERM = {2: (0, 1, 2), 0: (1, 2, 0), 1: (2, 0, 1)}   # ray axis -> (u, v, w) world axes
JIT = (0.0123457, 0.0271828, 0.0314159)


def load(path):
    data = open(path, "rb").read()
    count = struct.unpack("<I", data[80:84])[0]
    assert len(data) == 84 + 50 * count, "file length does not match its triangle count"
    rec = np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])
    return np.frombuffer(data, dtype=rec, count=count, offset=84)["v"].astype(float)


def sdf(solid, p, chunk=2_000_000):
    out = np.empty(len(p), dtype=F)
    for s in range(0, len(p), chunk):
        out[s:s + chunk] = solid.sdf(np.ascontiguousarray(p[s:s + chunk], dtype=F))
    return out


def test0(tri):
    uniq, idx = np.unique(tri.reshape(-1, 3), axis=0, return_inverse=True)
    f = idx.reshape(-1, 3).astype(np.int64)
    flat = (f[:, 0] == f[:, 1]) | (f[:, 1] == f[:, 2]) | (f[:, 2] == f[:, 0])
    n = len(uniq)

    def unpaired(f):
        e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
        key, rkey = e[:, 0] * n + e[:, 1], e[:, 1] * n + e[:, 0]
        ku, cnt = np.unique(key, return_counts=True)
        return int((cnt != 1).sum()) + int((~np.isin(rkey, ku)).sum()), len(ku) // 2
    bad_all, _ = unpaired(f)
    bad, edges = unpaired(f[~flat])
    chi = n - edges + int((~flat).sum())
    print("0  closed mesh: %d triangles, %d corners; triangles with two identical corners: %d; edges not used exactly once "
          "each way: %d as written, %d without those triangles; Euler number %d (genus %g if one body)"
          % (len(f), n, int(flat.sum()), bad_all, bad, chi, 1 - chi / 2))
    return bad == 0, int(flat.sum())


def mesh_distance(p, tri, budget=1_500_000):
    """Exact distance from each point to the nearest triangle."""
    a, b, c = (tri[None, :, k, :] for k in range(3))
    out = np.empty(len(p))

    def seg(q, s, e):
        se = e - s
        t = np.clip(((q - s) * se).sum(-1) / np.maximum((se * se).sum(-1), 1e-30), 0, 1)
        return np.linalg.norm(q - s - t[..., None] * se, axis=-1)
    step = max(1, budget // len(tri))
    for s in range(0, len(p), step):
        q = p[s:s + step, None, :]
        v0, v1, v2 = b - a, c - a, q - a
        d00, d01, d11 = (v0 * v0).sum(-1), (v0 * v1).sum(-1), (v1 * v1).sum(-1)
        d20, d21 = (v2 * v0).sum(-1), (v2 * v1).sum(-1)
        den = d00 * d11 - d01 * d01
        ok = den > 1e-18
        den = np.where(ok, den, 1.0)
        v, w = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den
        nrm = np.cross(v0, v1)
        plane = np.abs((v2 * nrm).sum(-1)) / np.maximum(np.linalg.norm(nrm, axis=-1), 1e-30)
        edge = np.minimum(np.minimum(seg(q, a, b), seg(q, b, c)), seg(q, c, a))
        out[s:s + step] = np.where(ok & (v >= 0) & (w >= 0) & (v + w <= 1), plane, edge).min(1)
    return out


def testA(tri, solid, density=120.0, edge_step=0.08, seed=3):
    rng = np.random.default_rng(seed)
    a, b, c = tri[:, 0], tri[:, 1], tri[:, 2]
    area = 0.5 * np.linalg.norm(np.cross(b - a, c - a), axis=1)
    rep = np.repeat(np.arange(len(tri)), np.ceil(area * density).astype(int))
    r1, r2 = np.sqrt(rng.random(len(rep))), rng.random(len(rep))
    pts = [(1 - r1)[:, None] * a[rep] + (r1 * (1 - r2))[:, None] * b[rep] + (r1 * r2)[:, None] * c[rep], tri.reshape(-1, 3)]
    for p, q in ((a, b), (b, c), (c, a)):
        m = np.ceil(np.linalg.norm(q - p, axis=1) / edge_step).astype(int)
        rep = np.repeat(np.arange(len(tri)), m)
        k = np.arange(len(rep)) - np.repeat(np.cumsum(m) - m, m)
        t = ((k + 0.5) / m[rep])[:, None]
        pts.append(p[rep] * (1 - t) + q[rep] * t)
    pts = np.concatenate(pts)
    d = sdf(solid, pts)
    i = int(np.argmax(np.abs(d)))
    print("A  STL surface -> model: %.0f mm2, %d points; largest |sdf| %.4f mm at (%.2f, %.2f, %.2f) [sdf %+.4f]; "
          "points over 0.05: %d, over 0.10: %d; corners only: %.4f"
          % (area.sum(), len(pts), abs(d[i]), *pts[i], d[i], int((np.abs(d) > 0.05).sum()), int((np.abs(d) > 0.10).sum()),
             float(np.abs(sdf(solid, tri.reshape(-1, 3))).max())))
    return float(np.abs(d).max()), pts[np.abs(d) > 0.10]


def clusters(xyz, depth, cell=1.0):
    """Groups points whose 1 mm cells touch; returns (count, lo, hi, deepest)."""
    cells = np.floor(xyz / cell).astype(np.int64)
    uniq, inv = np.unique(cells, axis=0, return_inverse=True)
    index = {tuple(c): i for i, c in enumerate(uniq)}
    label = -np.ones(len(uniq), dtype=int)
    n = 0
    for start in range(len(uniq)):
        if label[start] >= 0:
            continue
        stack = [start]
        label[start] = n
        while stack:
            cx, cy, cz = uniq[stack.pop()]
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    for dz in (-1, 0, 1):
                        j = index.get((cx + dx, cy + dy, cz + dz))
                        if j is not None and label[j] < 0:
                            label[j] = n
                            stack.append(j)
        n += 1
    lab = label[inv.ravel()]
    out = []
    for g in range(n):
        m = lab == g
        out.append((int(m.sum()), xyz[m].min(0), xyz[m].max(0), float(depth[m].max())))
    return sorted(out, key=lambda r: -r[0])


def testBC(tri, solid, lo, hi, axis, h, hw, budget=3_000_000):
    perm = PERM[axis]
    inv = np.argsort(perm)
    T = tri[:, :, perm]
    pad = 0.6
    g0 = lo[list(perm)] - pad
    span = hi[list(perm)] - lo[list(perm)] + 2 * pad
    nu, nv, nw = int(span[0] / h), int(span[1] / h), int(span[2] / hw)
    U = g0[0] + JIT[0] + (np.arange(nu) + 0.5) * h
    V = g0[1] + JIT[1] + (np.arange(nv) + 0.5) * h
    Wz = g0[2] + JIT[2] + (np.arange(nw) + 0.5) * hw

    # --- where the rays (u_i, v_j, *) cross the triangles
    a, b, c = T[:, 0], T[:, 1], T[:, 2]
    den = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])
    i0 = np.ceil((T[:, :, 0].min(1) - U[0]) / h).astype(int).clip(0)
    i1 = np.floor((T[:, :, 0].max(1) - U[0]) / h).astype(int).clip(max=nu - 1)
    j0 = np.ceil((T[:, :, 1].min(1) - V[0]) / h).astype(int).clip(0)
    j1 = np.floor((T[:, :, 1].max(1) - V[0]) / h).astype(int).clip(max=nv - 1)
    ci, cj, cz = [], [], []
    for t in np.where((np.abs(den) > 1e-12) & (i1 >= i0) & (j1 >= j0))[0]:
        uu, vv = np.meshgrid(U[i0[t]:i1[t] + 1], V[j0[t]:j1[t] + 1], indexing="ij")
        l1 = ((uu - a[t, 0]) * (c[t, 1] - a[t, 1]) - (c[t, 0] - a[t, 0]) * (vv - a[t, 1])) / den[t]
        l2 = ((b[t, 0] - a[t, 0]) * (vv - a[t, 1]) - (uu - a[t, 0]) * (b[t, 1] - a[t, 1])) / den[t]
        hit = (l1 >= 0) & (l2 >= 0) & (l1 + l2 <= 1)
        if hit.any():
            ii, jj = np.nonzero(hit)
            ci.append(ii + i0[t])
            cj.append(jj + j0[t])
            cz.append(a[t, 2] + l1[hit] * (b[t, 2] - a[t, 2]) + l2[hit] * (c[t, 2] - a[t, 2]))
    ci, cj, cz = np.concatenate(ci), np.concatenate(cj), np.concatenate(cz)
    ray = ci.astype(np.int64) * nv + cj
    odd = int((np.bincount(ray, minlength=nu * nv) % 2).sum())
    order = np.lexsort((cz, ray))
    ci, cj, cz, ray = ci[order], cj[order], cz[order], ray[order]
    BIG = 4096.0
    keys = ray * BIG + (cz - g0[2])
    ck = np.ceil((cz - Wz[0]) / hw).astype(int).clip(0)      # first sample above the crossing

    total = disagree = 0
    flag_p, flag_d, cross_p = [], [], []
    per = max(1, budget // (nv * nw))
    for s in range(0, nu, per):
        e = min(nu, s + per)
        lo_i, hi_i = np.searchsorted(ci, [s, e])
        toggle = np.zeros((e - s, nv, nw + 1), dtype=np.uint8)
        np.add.at(toggle, (ci[lo_i:hi_i] - s, cj[lo_i:hi_i], ck[lo_i:hi_i].clip(max=nw)), 1)
        in_stl = (np.cumsum(toggle[:, :, :nw], axis=2, dtype=np.uint8) & 1).astype(bool)
        uu, vv, ww = np.meshgrid(U[s:e], V, Wz, indexing="ij")
        p = np.stack([uu.ravel(), vv.ravel(), ww.ravel()], axis=1)[:, inv]
        d = sdf(solid, p).reshape(in_stl.shape)
        in_model = d < 0
        wrong = in_stl != in_model
        total += wrong.size
        disagree += int(wrong.sum())
        deep = wrong & (np.abs(d) > TAU)
        if deep.any():
            flag_p.append(p[deep.ravel()])
            flag_d.append(np.abs(d[deep]))
        change = in_model[:, :, 1:] != in_model[:, :, :-1]
        if change.any():
            ii, jj, kk = np.nonzero(change)
            cross_p.append(np.stack([U[s:e][ii], V[jj], Wz[kk], (ii + s) * nv + jj], axis=1))
    cellvol = h * h * hw
    name = "xyz"[axis]
    print("B%s lattice %.2f x %.2f x %.2f mm along %s: %d rays (%d with an odd number of crossings), %.1f M points; "
          "points that disagree: %.2f mm3 in all, deeper than %.2f mm: %d"
          % (name, h, h, hw, name, nu * nv, odd, total / 1e6, disagree * cellvol, TAU, sum(len(x) for x in flag_d)))
    worst_b = 0.0
    if flag_d:
        fp, fd = np.concatenate(flag_p), np.concatenate(flag_d)
        worst_b = float(fd.max())
        for count, clo, chi, deepest in clusters(fp, fd)[:8]:
            print("     cluster: %6d points (%.2f mm3), x %.2f..%.2f  y %.2f..%.2f  z %.2f..%.2f, deepest %.2f mm"
                  % (count, count * cellvol, clo[0], chi[0], clo[1], chi[1], clo[2], chi[2], deepest))

    # --- C: the model's own crossings against the STL's, on the same rays
    worst_c = 0.0
    if cross_p:
        cp = np.concatenate(cross_p)
        q = cp[:, :3].copy()

        def at(w):
            return np.stack([q[:, 0], q[:, 1], w], axis=1)[:, inv]
        wa, wb = q[:, 2].copy(), q[:, 2] + hw
        neg_a = sdf(solid, at(wa)) < 0
        for _ in range(9):
            mid = (wa + wb) / 2
            same = (sdf(solid, at(mid)) < 0) == neg_a
            wa, wb = np.where(same, mid, wa), np.where(same, wb, mid)
        wm = (wa + wb) / 2
        grad = np.zeros((len(q), 3))
        base = at(wm)
        for k in range(3):
            step = np.zeros(3)
            step[k] = 0.01
            grad[:, k] = sdf(solid, base + step) - sdf(solid, base - step)
        share = np.abs(grad[:, perm[2]]) / np.maximum(np.linalg.norm(grad, axis=1), 1e-9)
        want = cp[:, 3] * BIG + (wm - g0[2])
        pos = np.searchsorted(keys, want)
        gap = np.full(len(q), 99.0)
        for cand in (pos - 1, pos):
            ok = (cand >= 0) & (cand < len(keys))
            cc = cand.clip(0, len(keys) - 1)
            ok &= ray[cc] == cp[:, 3].astype(np.int64)
            gap = np.where(ok, np.minimum(gap, np.abs(cz[cc] - wm)), gap)
        use = share >= 0.5
        dist = gap[use] * share[use]
        where = base[use]
        # a ray that grazes an edge has no partner on the same ray: measure those few exactly
        far = np.where(dist > TAU)[0]
        note = ""
        if len(far) > 3000:
            note = " (3000 of %d suspects measured exactly, the rest counted as they are)" % len(far)
            far = np.random.default_rng(5).choice(far, 3000, replace=False)
        if len(far):
            dist[far] = mesh_distance(where[far], tri)
        worst_c = float(dist.max()) if len(dist) else 0.0
        i = int(np.argmax(dist))
        print("C%s model surface -> STL: %d crossings met squarely; largest distance %.4f mm at (%.2f, %.2f, %.2f); "
              "over 0.05: %d, over 0.10: %d%s"
              % (name, len(dist), worst_c, *where[i], int((dist > 0.05).sum()), int((dist > 0.10).sum()), note))
        if (dist > 0.10).any():
            for count, clo, chi, deepest in clusters(where[dist > 0.10], dist[dist > 0.10])[:8]:
                print("     cluster: %6d crossings, x %.2f..%.2f  y %.2f..%.2f  z %.2f..%.2f, furthest %.2f mm"
                      % (count, clo[0], chi[0], clo[1], chi[1], clo[2], chi[2], deepest))
    return odd, disagree * cellvol, worst_b, worst_c


def compare(name, path, variant="wired", h=0.2):
    """Runs the four tests and prints them. Returns (same shape within 0.1 mm, zero-area triangles)."""
    part = {p.name: p for p in parts(variant)}[name]
    tri = load(path)
    t0 = time.time()
    print("== %s  (%s, variant %s)" % (path.split("/")[-1], name, variant))
    closed, flat = test0(tri)
    worst_a, _ = testA(tri, part.solid)
    mlo, mhi = (np.array(v, dtype=float) for v in part.bbox())
    v = tri.reshape(-1, 3)
    lo, hi = np.minimum(mlo, v.min(0)), np.maximum(mhi, v.max(0))
    print("   box of the STL %s .. %s; of the model %s .. %s" % (np.round(v.min(0), 3), np.round(v.max(0), 3), mlo, mhi))
    worst = [testBC(tri, part.solid, lo, hi, axis, h, h / 2) for axis in (2, 0, 1)]
    wb, wc = max(w[2] for w in worst), max(w[3] for w in worst)
    verdict = closed and worst_a <= 0.10 and wb <= 0.10 and wc <= 0.10 and all(w[0] == 0 for w in worst)
    print("VERDICT %s: %s   (A %.3f, B deepest %.3f, C %.3f mm; %.0f s)\n"
          % (path.split("/")[-1], "SAME SHAPE within 0.1 mm" if verdict else "DIFFERENT", worst_a, wb, wc, time.time() - t0))
    return verdict, flat


def main(name, path, variant="wired", h=0.2):
    return 0 if compare(name, path, variant, h)[0] else 1


if __name__ == "__main__":
    a = sys.argv[1:]
    sys.exit(main(a[0], a[1], a[2] if len(a) > 2 else "wired", float(a[3]) if len(a) > 3 else 0.2))
