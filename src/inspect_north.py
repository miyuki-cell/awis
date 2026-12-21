import pandas as pd

path = "~/awis/data/raw/northwestern/wound_gas_flux.xlsx"
df = pd.read_excel(path, header=None)

for name, start, end in [
    ("B_wound_closure_WVF", 35, 81),
    ("D_VOC_bacterial_load", 93, 134),
]:
    part = df.iloc[start:end]

    print(name)
    print("Shape:", part.shape)

    for col in part.columns:
        values = part[col].dropna()
        if not values.empty:
            print(f"\nColumn {col}: n={len(values)}")
            print(values.head(5).tolist())