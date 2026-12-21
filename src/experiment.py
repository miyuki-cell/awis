from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "data/raw/northwestern/wound_gas_flux.xlsx"
OUTPUT = ROOT / "data/processed/northwestern/northwestern_longitudinal.csv"

DAYS = list(range(0, 31, 3))

df = pd.read_excel(INPUT, header=1)

records = []

signals = {
    "VOC": "norm_vf",
    "WVF": "norm_wvf",
}

groups = {
    "control": "ctrl",
    "infected": "inf",
}

for signal, variable in signals.items():
    for group, prefix in groups.items():

        columns = [
            f"{prefix}_{variable}_day_{day}"
            for day in DAYS
        ]

        missing_columns = [
            col for col in columns
            if col not in df.columns
        ]

        if missing_columns:
            raise ValueError(
                f"Missing columns for {signal}/{group}: "
                f"{missing_columns}"
            )

        for row_idx, row in df[columns].iterrows():

            if row.isna().all():
                continue

            series_id = f"{prefix}_{row_idx + 1:02d}"

            for day, column in zip(DAYS, columns):
                value = row[column]

                records.append({
                    "series_id": series_id,
                    "group": group,
                    "signal": signal,
                    "day": day,
                    "value": value,
                })

result = pd.DataFrame(records)

result["value"] = pd.to_numeric(
    result["value"], errors="coerce"
)

result = result.sort_values(
    ["signal", "group", "series_id", "day"]
).reset_index(drop=True)

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
result.to_csv(OUTPUT, index=False)

print("NORTHWESTERN DATASET BUILT")
print(f"Output: {OUTPUT}")
print(f"Total rows: {len(result)}")
print(f"Unique series: {result['series_id'].nunique()}")

print("\nSERIES COUNTS")
print(
    result.groupby(["signal", "group"])["series_id"]
    .nunique()
)

print("\nOBSERVATION COUNTS")
print(
    result.groupby(["signal", "group"])["value"]
    .agg(total="size", valid="count", missing=lambda x: x.isna().sum())
)

print("\nPREVIEW")
print(result.head(12).to_string(index=False))
