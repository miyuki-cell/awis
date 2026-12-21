
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from matplotlib.lines import Line2D

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "reports/day3_predictions.csv"
OUTPUT = ROOT / "reports"

df = pd.read_csv(INPUT)
OUTPUT.mkdir(parents=True, exist_ok=True)

rng = np.random.default_rng(42)

for signal in ["VOC", "WVF"]:
    subset = df[df["signal"] == signal].copy()

    control = subset[subset["actual"] == "control"]["day3_value"]
    infected = subset[subset["actual"] == "infected"]["day3_value"]

    fig, ax = plt.subplots(figsize=(8, 5))

    groups = [control, infected]

    ax.boxplot(
        groups,
        tick_labels=["Control", "Infected"],
        widths=0.45,
        showfliers=False
    )

    for position, group_name in enumerate(
        ["control", "infected"], start=1
    ):
        group = subset[subset["actual"] == group_name]

        jitter = rng.uniform(-0.08, 0.08, len(group))

        ax.scatter(
            position + jitter,
            group["day3_value"],
            s=65,
            alpha=0.8,
            zorder=3
        )

        errors = group[~group["correct"]]

        if not errors.empty:
            error_positions = group.index.get_indexer(errors.index)

            ax.scatter(
                position + jitter[error_positions],
                errors["day3_value"],
                marker="x",
                s=110,
                linewidths=2,
                zorder=4
            )

    ax.set_title(f"{signal} Day 3: Control vs Infected")
    ax.set_xlabel("Experimental group")
    ax.set_ylabel("Normalized flux value (Day 3)")
    ax.grid(axis="y", alpha=0.25)

    error_legend = Line2D(
        [0], [0],
        marker="x",
        color="black",
        linestyle="None",
        markersize=9,
        label="Misclassified series"
    )

    ax.legend(handles=[error_legend], loc="best")

    fig.tight_layout()

    filename = OUTPUT / f"{signal.lower()}_day3.png"
    fig.savefig(filename, dpi=300, bbox_inches="tight")
    plt.close(fig)

    print(f"Saved: {filename}")

print("\nVisualization completed.")
