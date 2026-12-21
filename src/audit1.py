import pandas as pd

path = "~/awis/data/raw/northwestern/wound_gas_flux.xlsx"
df = pd.read_excel(path, header=1)

for col in df.columns:
    name = str(col).lower()

    if any(key in name for key in [
        "norm_wvf",
        "norm_vf",
        "norm_bac",
        "wc_day"
    ]):
        print(col)

    cols = [
    "sample_no",
    "sample_cat",
    "resp_01",
    "resp_02",
    "resp_03",
    "resp_04",
    "resp_05",
    "resp_06",
    "resp_07",
    "resp_08",
]

print(df[cols].dropna(subset=["sample_no"]).to_string(index=False))