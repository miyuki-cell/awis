from pathlib import Path
import matplotlib.pyplot as plt
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]

INPUT = ROOT / "data/processed/northwestern/northwestern_longitudinal.csv"
OUT = ROOT / "data/processed/northwestern"

df = pd.read_csv(INPUT)

for signal in ["VOC", "WVF"]:
    subset = df[df["signal"] == signal]

    fig, ax = plt.subplots(figsize=(10, 6))

    for group in ["control", "infected"]:
        data = subset[subset["group"] == group]

        pivot = data.pivot(
            index="series_id",
            columns="day",
            values="value"
        )

        days = pivot.columns.to_numpy()
        values = pivot.to_numpy(dtype=float)

        # Individual series
        for series in values:
            ax.plot(
                days,
                series,
                alpha=0.20,
                linewidth=1
            )

        # Group median and interquartile range
        median = pivot.median(axis=0)
        lower = pivot.quantile(0.25, axis=0)
        upper = pivot.quantile(0.75, axis=0)

        ax.plot(
            days,
            median,
            marker="o",
            linewidth=2.5,
            label=f"{group} median"
        )

        ax.fill_between(
            days,
            lower.to_numpy(),
            upper.to_numpy(),
            alpha=0.15
        )

    ax.set_title(f"Northwestern {signal} Temporal Pattern")
    ax.set_xlabel("Day")
    ax.set_ylabel("Normalized flux")
    ax.set_xticks(sorted(subset["day"].unique()))
    ax.grid(alpha=0.25)
    ax.legend()
    fig.tight_layout()

    output = OUT / f"{signal.lower()}.png"
    fig.savefig(output, dpi=200)
    plt.close(fig)

    print(f"Saved: {output}")

print("\nVisualization complete.")
