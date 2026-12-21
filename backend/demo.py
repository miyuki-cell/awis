from pathlib import Path
import pandas as pd
from .inference import AWISInference


ROOT = Path(__file__).resolve().parents[1]

DATA = (
    ROOT
    / "data/processed/northwestern/northwestern_longitudinal.csv"
)
OOF = ROOT / "reports/day3_predictions.csv"

class AWISDemo:
    def __init__(self, data_path=DATA):
        self.data_path = Path(data_path)

        if not self.data_path.exists():
            raise FileNotFoundError(self.data_path)

        self.df = pd.read_csv(self.data_path)
        self.inference = AWISInference(data_path)
        if not OOF.exists():
            raise FileNotFoundError(OOF)

        self.oof = pd.read_csv(OOF)
        required = {
            "series_id",
            "group",
            "signal",
            "day",
            "value",
        }

        missing = required - set(self.df.columns)

        if missing:
            raise ValueError(
                f"Missing columns: {sorted(missing)}"
            )

        self._validate_data()

    def _validate_data(self):
        if self.df[list({
            "series_id", "group", "signal", "day", "value"
        })].isna().any().any():
            raise ValueError("Dataset contains missing values.")

        if not set(self.df["signal"]).issubset({"VOC", "WVF"}):
            raise ValueError("Unexpected signal found.")

        if not set(self.df["group"]).issubset({
            "control", "infected"
        }):
            raise ValueError("Unexpected group found.")

    def get_options(self):
        options = {}

        for signal in ["VOC", "WVF"]:
            signal_data = self.df[
                self.df["signal"] == signal
            ]

            options[signal] = {
                "groups": sorted(
                    signal_data["group"].unique().tolist()
                ),
                "days": sorted(
                    signal_data["day"].unique().tolist()
                ),
                "cases": {},
            }

            for group in ["control", "infected"]:
                cases = sorted(
                    signal_data[
                        signal_data["group"] == group
                    ]["series_id"].unique().tolist()
                )

                options[signal]["cases"][group] = cases

        return {
            "dataset": "Northwestern mouse wound study",
            "available_signals": ["VOC", "WVF"],
            "options": options,
            "notes": [
                "VOC and WVF series are not confirmed paired animal records.",
                "Series IDs are temporary row-index identifiers.",
                "Control/infected is the dataset reference label, not model input.",
            ],
        }

    def get_observation(self, signal, group, series_id, day):
        signal = str(signal).upper()
        group = str(group).lower()

        if signal not in ["VOC", "WVF"]:
            raise ValueError("Signal must be VOC or WVF.")

        if group not in ["control", "infected"]:
            raise ValueError("Group must be control or infected.")

        try:
            day = int(day)
        except (TypeError, ValueError):
            raise ValueError("Day must be an integer.")

        subset = self.df[
            (self.df["signal"] == signal)
            & (self.df["group"] == group)
            & (self.df["series_id"] == series_id)
            & (self.df["day"] == day)
        ]

        if subset.empty:
            raise ValueError(
                "No observation found for the selected scenario."
            )

        row = subset.iloc[0]
        value = float(row["value"])

        result = {
            "signal": signal,
            "group": group,
            "series_id": str(series_id),
            "day": day,
            "normalized_value": value,
            "measurement": (
                "Normalized VOC flux"
                if signal == "VOC"
                else "Normalized water vapor flux (WVF)"
            ),
            "unit": "relative to Day 0",
            "dataset_reference": group,
            "prediction": None,
            "prediction_status": (
                "available"
                if day == 3
                else "unavailable_for_this_day"
            ),
        }

        if day == 3:
            historical = self.oof[
                (self.oof["signal"] == signal)
                & (self.oof["series_id"] == str(series_id))
            ]

            if historical.empty:
                raise ValueError(
                    "No out-of-fold prediction found for this sample."
                )

            prediction = historical.iloc[0]

            prob_infected = float(prediction["prob_infected"])

            result["prediction"] = {
                "signal": signal,
                "day": 3,
                "input_value": value,
                "prediction": prediction["predicted"],
                "probability": {
                    "control": 1.0 - prob_infected,
                    "infected": prob_infected,
                },
                "evaluation_method": "Leave-One-Out Cross-Validation",
                "prediction_source": "out_of_fold",
                "limitations": [
                    "Experimental model based on mouse-study data.",
                    "Not clinically validated on human wounds.",
                    "Not a medical diagnosis.",
                    "Probabilities are not calibrated clinical risks.",
                ],
            }

        return result


if __name__ == "__main__":
    demo = AWISDemo()

    print("AWIS DEMO DATA\n")

    print("\nAVAILABLE OPTIONS")
    print(demo.get_options())

    print("\nSAMPLE OBSERVATIONS")

    for signal in ["VOC", "WVF"]:
        for group in ["control", "infected"]:
            cases = demo.get_options()["options"][signal][
                "cases"
            ][group]

            sample = demo.get_observation(
                signal=signal,
                group=group,
                series_id=cases[0],
                day=3,
            )

            print(sample)
