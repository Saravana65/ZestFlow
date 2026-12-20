"""Generate editable SVG and 3200x1800 PNG figures from the submission diagram data."""
import json
from pathlib import Path
from textwrap import fill
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

ROOT = Path(__file__).resolve().parent
plt.rcParams.update({"font.family": "DejaVu Sans", "svg.fonttype": "none"})
DATA = json.loads((ROOT / "diagram-data.json").read_text(encoding="utf-8"))
POSITIONS = [(0.06, 0.57), (0.37, 0.57), (0.68, 0.57),
             (0.68, 0.23), (0.37, 0.23), (0.06, 0.23)]

DEFAULT_EDGES = [
    ((.324,.647),(.355,.647)), ((.634,.647),(.665,.647)), ((.805,.55),(.805,.404)),
    ((.665,.307),(.635,.307)), ((.355,.307),(.325,.307)),
]
ARCHITECTURE = [(0.06,0.57),(0.06,0.23),(0.37,0.41),(0.68,0.23),(0.68,0.57),(0.37,0.16)]
ARCHITECTURE_EDGES = [
    ((.185,.552),(.185,.405)), ((.323,.31),(.355,.45)),
    ((.665,.31),(.633,.45)), ((.805,.552),(.805,.405)),
    ((.495,.391),(.495,.335)),
]
API = [(0.06,0.57),(0.06,0.23),(0.37,0.57),(0.37,0.23),(0.68,0.57),(0.68,0.23)]
API_EDGES = [
    ((.185,.552),(.185,.405)), ((.323,.31),(.355,.6)), ((.495,.552),(.495,.405)),
    ((.665,.60),(.633,.35)), ((.665,.28),(.633,.28)),
]
SWITCH = [(0.06,0.57),(0.37,0.57),(0.68,0.57),(0.37,0.23),(0.06,0.23),(0.68,0.23)]
SWITCH_EDGES = [
    ((.324,.647),(.355,.647)), ((.634,.647),(.665,.647)), ((.495,.552),(.495,.405)),
    ((.355,.307),(.323,.307)), ((.634,.307),(.665,.307)), ((.805,.552),(.805,.405)),
]
OVERRIDES = {
    "01-system": (ARCHITECTURE, ARCHITECTURE_EDGES),
    "03-api": (API, API_EDGES),
    "05-routing": (SWITCH, SWITCH_EDGES),
}

for filename, title, subtitle, steps in DATA:
    positions, edges = OVERRIDES.get(filename, (POSITIONS, DEFAULT_EDGES))
    fig = plt.figure(figsize=(16, 9), facecolor="#F7F8FA")
    ax = fig.add_axes((0, 0, 1, 1), xlim=(0, 1), ylim=(0, 1))
    ax.axis("off")
    ax.text(0.06, 0.925, "ZESTFLOW / ENGINEERING", color="#A83A11", fontsize=13, weight="bold")
    ax.text(0.06, 0.86, title, fontsize=33, color="#172235", weight="bold")
    ax.text(0.06, 0.8, subtitle, fontsize=15, color="#45546A")
    for (x, y), label in zip(positions, steps):
        ax.add_patch(FancyBboxPatch((x, y), 0.25, 0.155, boxstyle="round,pad=0.012,rounding_size=0.016",
                                  linewidth=1.2, edgecolor="#CCD3DC", facecolor="#FFFFFF"))
        ax.text(x + 0.014, y + 0.07, fill(label, 30), fontsize=15, color="#172235",
                weight="medium", va="center", linespacing=1.35)
    for start, end in edges:
        ax.annotate("", xy=end, xytext=start, arrowprops={"arrowstyle":"-|>", "color":"#AF461F", "lw":2.2})
    ax.text(.06,.08,"Hackathon submission  |  Isolated simulation  |  December 2026",
            fontsize=12,color="#45546A")
    fig.savefig(ROOT / f"{filename}.png", dpi=200)
    svg = ROOT / f"{filename}.svg"
    fig.savefig(svg, metadata={"Date": None})
    svg.write_text("\n".join(line.rstrip() for line in svg.read_text(encoding="utf-8").splitlines()) + "\n",
                   encoding="utf-8")
    plt.close(fig)
