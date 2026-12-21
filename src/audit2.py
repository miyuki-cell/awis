import pandas as pd

path = "~/awis/data/raw/northwestern/wound_gas_flux.xlsx"
df = pd.read_excel(path, header=1)

groups = {
    "Control WVF": [
        f"ctrl_norm_wvf_day_{d}" for d in range(0, 31, 3)
    ],
    "Infected WVF": [
        f"inf_norm_wvf_day_{d}" for d in range(0, 31, 3)
    ],
    "Control VOC": [
        f"ctrl_norm_vf_day_{d}" for d in range(0, 31, 3)
    ],
    "Infected VOC": [
        f"inf_norm_vf_day_{d}" for d in range(0, 31, 3)
    ],
    "Infected bacterial load": [
        f"inf_norm_bac_day_{d}" for d in range(3, 31, 3)
    ],
    "Control wound closure": [
        f"ctrl_wc_day_{d}" for d in range(0, 31, 3)
    ],
    "Infected wound closure": [
        f"inf_wc_day_{d}" for d in range(0, 31, 3)
    ],
}

for group, columns in groups.items():
    print("\n")
    print(group)

    for col in columns:
        if col not in df.columns:
            print(f"{col}: COLUMN NOT FOUND")
            continue

        valid = df[col].dropna()
        indices = valid.index.tolist()

        print(
            f"{col:30} "
            f"n={len(valid):2} "
            f"rows={indices}"
        )