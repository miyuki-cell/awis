# AWIS API Documentation

**Project:** Adaptive Intelligent Smart Bandage (AWIS)  
**API Version:** 1.0.0  
**Status:** Experimental Development  
**Backend:** FastAPI + SQLite  
**ML:** StandardScaler + LogisticRegression

## 1. Base URL

Local development:

```text
http://127.0.0.1:8090
```

Interactive API documentation:

```text
http://127.0.0.1:8090/docs
```

## 2. Available Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | API information |
| GET | `/health` | Backend health status |
| GET | `/scenarios` | Available simulation scenarios |
| GET | `/observation` | Retrieve historical observation |
| POST | `/inference` | Run ML inference on a new input |
| GET | `/history` | Retrieve inference history |
| DELETE | `/history` | Clear inference history |

## 3. Health Check

**GET `/health`**

Checks whether the API is running.

Example response:

```json
{
  "status": "ok",
  "service": "AWIS API",
  "models": ["VOC", "WVF"],
  "database": "SQLite"
}
```

## 4. Available Scenarios

**GET `/scenarios`**

Returns the available signals, reference groups, observation days, and series identifiers.

Example response structure:

```json
{
  "dataset": "Northwestern mouse wound study",
  "available_signals": ["VOC", "WVF"],
  "options": {
    "VOC": {
      "groups": ["control", "infected"],
      "days": [0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30],
      "cases": {
        "control": ["ctrl_01", "ctrl_02"],
        "infected": ["inf_01", "inf_02"]
      }
    }
  }
}
```

The actual response contains all available series identifiers for both signals.

Important:
- VOC and WVF series are not confirmed paired animal records.
- Series IDs are temporary row-index identifiers.
- `control` and `infected` are dataset reference labels, not ML input features.

## 5. Historical Observation

**GET `/observation`**

Retrieves an observation from the Northwestern dataset.

### Query parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `signal` | string | Yes | `VOC` or `WVF` |
| `group` | string | Yes | `control` or `infected` |
| `series_id` | string | Yes | Available series identifier |
| `day` | integer | No | Observation day, 0–30; default 0 |

Example request:

```http
GET /observation?signal=VOC&group=infected&series_id=inf_01&day=3
```

Example response:

```json
{
  "signal": "VOC",
  "group": "infected",
  "series_id": "inf_01",
  "day": 3,
  "normalized_value": 2.99948,
  "measurement": "Normalized VOC flux",
  "unit": "relative to Day 0",
  "dataset_reference": "infected",
  "prediction": {
    "signal": "VOC",
    "day": 3,
    "input_value": 2.99948,
    "prediction": "infected",
    "probability": {
      "control": 0.4196,
      "infected": 0.5804
    },
    "evaluation_method": "Leave-One-Out Cross-Validation",
    "prediction_source": "out_of_fold",
    "limitations": [
      "Experimental model based on mouse-study data.",
      "Not clinically validated on human wounds.",
      "Not a medical diagnosis.",
      "Probabilities are not calibrated clinical risks."
    ]
  },
  "prediction_status": "available"
}
```

Notes:
- Historical predictions are available for Day 3 only.
- Predictions use Leave-One-Out Cross-Validation (out-of-fold predictions).
- Other observation days return data without a prediction.
- This endpoint is read-only and does not create history records.

## 6. New Input Inference

**POST `/inference`**

Runs the trained ML model on a newly supplied normalized signal value.

### Request body

| Field | Type | Required | Description |
|---|---|---|---|
| `signal` | string | Yes | `VOC` or `WVF` |
| `value` | number | Yes | Non-negative Day 3 normalized signal value |

Example request:

```json
{
  "signal": "VOC",
  "value": 2.5
}
```

Example response:

```json
{
  "signal": "VOC",
  "day": 3,
  "input_value": 2.5,
  "prediction": "infected",
  "probability": {
    "control": 0.4880,
    "infected": 0.5120
  },
  "model_info": {
    "algorithm": "StandardScaler + LogisticRegression",
    "training_samples": 20,
    "dataset": "Northwestern mouse wound study"
  },
  "limitations": [
    "Experimental model based on mouse-study data.",
    "Not clinically validated on human wounds.",
    "Not a medical diagnosis.",
    "Input is intended for Day 3 normalized signal values.",
    "Probabilities are not calibrated clinical risks."
  ]
}
```

Important:
- The model expects normalized Day 3 values, not raw sensor readings.
- The final inference model is trained using all available series in the dataset.
- Probabilities are model outputs, not calibrated clinical risks.
- Successful inference requests are saved to history.

## 7. Inference History

**GET `/history`**

Retrieves previously stored inference records.

### Query parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `limit` | integer | No | Maximum records returned; default 50, maximum 200 |

Example request:

```http
GET /history?limit=50
```

Example response:

```json
{
  "count": 1,
  "items": [
    {
      "id": "example-uuid",
      "created_at": "2026-12-20T13:42:11+00:00",
      "mode": "new_input",
      "signal": "VOC",
      "day": 3,
      "input_value": 2.5,
      "series_id": null,
      "reference_group": null,
      "prediction": "infected",
      "probability": {
        "control": 0.4880,
        "infected": 0.5120
      }
    }
  ]
}
```

History currently stores successful new input inference requests.

## 8. Clear Inference History

**DELETE `/history`**

Deletes all stored inference records.

Example response:

```json
{
  "status": "cleared",
  "deleted_records": 1
}
```

**Warning:** This endpoint currently has no authentication. Do not expose it publicly without access restrictions.

## 9. Frontend Integration Notes

Suggested frontend workflow:

1. Call `/scenarios` when initializing the Simulation Lab.
2. Let users select a signal, reference group, series, and observation day.
3. Call `/observation` whenever a historical scenario is selected.
4. Display the observation value and prediction when available.
5. For custom input, send a POST request to `/inference`.
6. Display the prediction, probabilities, and limitations.
7. Call `/history` to display saved inference records.

### Suggested UI sections

| UI Section | API |
|---|---|
| Simulation Lab | `/scenarios`, `/observation` |
| ML Monitoring | `/inference`, `/history` |
| Prediction Details | Response from `/observation` or `/inference` |
| System Status | `/health` |

## 10. Scientific Limitations

AWIS currently uses experimental data from the Northwestern mouse wound study.

- The dataset represents mouse wounds, not human wounds.
- The ML model has not been clinically validated.
- VOC and WVF series are not confirmed paired animal records.
- Series identifiers are temporary row-index identifiers.
- The current model accepts normalized Day 3 values, not direct readings from physical AWIS sensors.
- The system is a research and simulation prototype, not a medical diagnostic device.

The human arm visualization is a product illustration. It does not imply that the underlying training data came from human subjects.

## 11. Development Configuration

| Component | Configuration |
|---|---|
| API framework | FastAPI |
| API server | Uvicorn |
| Development port | 8090 |
| Database | SQLite |
| ML algorithm | StandardScaler + LogisticRegression |
| Signals | VOC, WVF |
| Historical evaluation | Leave-One-Out Cross-Validation |

For public deployment:
- Restrict CORS to the actual frontend domain.
- Protect destructive endpoints.
- Use HTTPS.
- Configure appropriate access controls and request validation.
