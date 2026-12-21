
import pandas as pd

path = "../data/raw/northwestern/wound_gas_flux.xlsx"
df = pd.read_excel("../data/raw/northwestern/wound_gas_flux.xlsx", header=1)

for day in range(3, 31, 3):
    col = f"inf_norm_bac_day_{day}"
    valid = df[col].dropna()
    extra = valid.index[valid.index >= 15].tolist()
    print(f"Day {day}: n={len(valid)}, extra rows={extra}")

groups = {
    "Control WC": range(35, 46),
    "Infected WC": range(46, 57),
    "Control WVF": range(57, 69),
    "Infected WVF": range(69, 81),
    "Control VOC": range(93, 105),
    "Infected VOC": range(105, 117),
    "Bacterial load": range(117, 127),
}

for name, cols in groups.items():
    data = df.iloc[:, list(cols)]

    print(f"\n{name}")
    for col in data.columns:
        valid = data[col].dropna()
        print(
            f"{col}: n={len(valid)}, "
            f"rows={valid.index.tolist()[:5]}, "
            f"sample={valid.head(3).tolist()}"
        )
