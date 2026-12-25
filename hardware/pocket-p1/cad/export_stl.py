"""Write the printer files with OpenSCAD and check them against the model.

    python3 export_stl.py            write ../case/stl/*.stl and check them
    python3 export_stl.py selftest   prove that the check notices a missing hole

Needs OpenSCAD on the PATH (`openscad`). Run build.py first: this script
refuses to export when the .scad files are not what pocket.py describes now.

For each printed part it writes ../case/stl/<part>.stl and then asks whether
the file is the shape the collision check ran on (stl_vs_model.py): a closed
mesh, one body, the same box, and no point of a fine lattice that is inside
one shape and outside the other by more than 0.05 mm.
"""
import os
import shutil
import subprocess
import sys
import tempfile

import numpy as np

import build
import stl_vs_model
from pocket import parts

HERE = os.path.dirname(os.path.abspath(__file__))
CASE = os.path.join(HERE, "..", "case")
PRINTED = ["shell", "front_plate", "bridge", "knob", "power_pin"]
# (variant, .scad file, part, .stl file, lattice step in mm)
JOBS = [("wired", "pocket_p1.scad", name, name + ".stl", 0.3 if name == "shell" else 0.2) for name in PRINTED]
JOBS.append(("pcb", "pocket_p1_pcb_variant.scad", "shell", "shell_pcb_variant.stl", 0.3))
BOX_TOLERANCE = 0.05   # mm; rounded edges are exported as polygons that lie just inside the true shape


def bodies(tri):
    """Number of separate bodies: triangles joined through shared corners."""
    points, index = np.unique(np.round(tri.reshape(-1, 3), 4), axis=0, return_inverse=True)
    parent = np.arange(len(points))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    for a, b, c in index.reshape(-1, 3):
        root = find(a)
        parent[find(b)] = root
        parent[find(c)] = root
    return len({find(i) for i in range(len(points))})


def export(scad_path, name, target):
    """Runs OpenSCAD. Returns a list of problems; empty when the file was written cleanly."""
    if os.path.exists(target):
        os.remove(target)   # an old file must never be measured in place of a failed export
    try:
        run = subprocess.run(["openscad", "--backend=Manifold", "-D", 'show="%s"' % name, "--export-format", "binstl",
                              "-o", target, scad_path], capture_output=True, text=True, timeout=900)
    except subprocess.TimeoutExpired:
        return ["OpenSCAD did not finish in 15 minutes"]
    log = run.stdout + run.stderr
    said = [line.strip() for line in log.splitlines() if "ERROR" in line or "WARNING" in line]
    if run.returncode != 0 or said or not os.path.exists(target):
        return ["OpenSCAD failed (status %d): %s" % (run.returncode, " | ".join(said)[:300] or "no file written")]
    return []


def examine(variant, name, target, step):
    """Compares one written file with the model. Returns a list of problems."""
    problems = []
    tri = stl_vs_model.load(target)
    part = {p.name: p for p in parts(variant)}[name]
    count = bodies(tri)
    if count != 1:
        problems.append("%d separate bodies" % count)
    corners = tri.reshape(-1, 3)
    lo, hi = (np.array(v, dtype=float) for v in part.bbox())
    off = max(np.abs(corners.min(0) - lo).max(), np.abs(corners.max(0) - hi).max())
    if off > BOX_TOLERANCE:
        problems.append("its box differs from the model's by %.2f mm" % off)
    same, flat = stl_vs_model.compare(name, target, variant, step)
    if not same:
        problems.append("not the model's shape (see the lines above)")
    if flat:
        problems.append("%d zero-area triangles" % flat)
    return problems


def main():
    if not shutil.which("openscad"):
        print("OpenSCAD is not installed, or `openscad` is not on the PATH. Nothing written.")
        return 1
    for file_name, text in build.scad_texts().items():
        path = os.path.join(CASE, file_name)
        if not os.path.exists(path) or open(path).read() != text:
            print("case/%s is not what pocket.py describes now. Run build.py first. Nothing written." % file_name)
            return 1
    os.makedirs(os.path.join(CASE, "stl"), exist_ok=True)
    results = []
    for variant, scad, name, out, step in JOBS:
        target = os.path.join(CASE, "stl", out)
        problems = export(os.path.join(CASE, scad), name, target)
        if not problems:
            problems = examine(variant, name, target, step)
        results.append((out, problems))
    print("Summary")
    for out, problems in results:
        print("  %-24s %s" % (out, "ok" if not problems else "PROBLEM: " + "; ".join(problems)))
    return 1 if any(problems for _, problems in results) else 0


def selftest():
    """The check must accept the bridge as designed and refuse one with a standoff hole left out."""
    if not shutil.which("openscad"):
        print("OpenSCAD is not installed, or `openscad` is not on the PATH.")
        return 1
    text = build.scad_texts()["pocket_p1.scad"]
    lines = text.split("\n")
    start = lines.index("module bridge() {")
    hole = next(i for i in range(start, len(lines)) if "cylinder(h=4, r=1.45" in lines[i])
    defective = "\n".join(lines[:hole] + lines[hole + 1:])
    failed = False
    with tempfile.TemporaryDirectory() as folder:
        for label, content, expect_ok in (("as designed", text, True), ("one standoff hole left out", defective, False)):
            scad = os.path.join(folder, "bridge.scad")
            target = os.path.join(folder, "bridge.stl")
            with open(scad, "w") as f:
                f.write(content)
            problems = export(scad, "bridge", target) or examine("wired", "bridge", target, 0.2)
            right = (not problems) == expect_ok
            print("selftest, bridge %s: %s -> %s" % (label, "accepted" if not problems else "refused (%s)" % "; ".join(problems),
                                                    "as it should be" if right else "WRONG"))
            failed = failed or not right
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(selftest() if "selftest" in sys.argv[1:] else main())
