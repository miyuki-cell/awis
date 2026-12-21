from pathlib import Path
from datetime import datetime, timezone
import json
import sqlite3
import uuid

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .demo import AWISDemo


ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "data" / "awis_history.db"

app = FastAPI(
    title="AWIS API",
    description="Experimental wound-monitoring simulator API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["*"],
)

demo = AWISDemo()


def get_connection():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)

    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    with get_connection() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS inference_history (
                id TEXT PRIMARY KEY,
                created_at TEXT NOT NULL,
                mode TEXT NOT NULL,
                signal TEXT NOT NULL,
                input_value REAL NOT NULL,
                day INTEGER NOT NULL,
                series_id TEXT,
                reference_group TEXT,
                prediction TEXT NOT NULL,
                probability_control REAL NOT NULL,
                probability_infected REAL NOT NULL,
                result_json TEXT NOT NULL
            )
        """)


initialize_database()


class InferenceRequest(BaseModel):
    signal: str
    value: float = Field(ge=0, allow_inf_nan=False)


def save_history(
    mode,
    signal,
    value,
    day,
    prediction,
    probability,
    series_id=None,
    reference_group=None,
):
    history_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()

    result = {
        "id": history_id,
        "created_at": created_at,
        "mode": mode,
        "signal": signal,
        "day": day,
        "input_value": value,
        "series_id": series_id,
        "reference_group": reference_group,
        "prediction": prediction,
        "probability": probability,
    }

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO inference_history (
                id, created_at, mode, signal, input_value,
                day, series_id, reference_group, prediction,
                probability_control, probability_infected,
                result_json
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                history_id,
                created_at,
                mode,
                signal,
                value,
                day,
                series_id,
                reference_group,
                prediction,
                probability["control"],
                probability["infected"],
                json.dumps(result),
            ),
        )

    return result


@app.get("/")
def root():
    return {
        "name": "AWIS API",
        "version": "1.0.0",
        "status": "running",
        "documentation": "/docs",
    }


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "AWIS API",
        "models": ["VOC", "WVF"],
        "database": "SQLite",
    }


@app.get("/scenarios")
def scenarios():
    return demo.get_options()


@app.get("/observation")
def observation(
    signal: str,
    group: str,
    series_id: str,
    day: int = Query(ge=0, le=30),
):
    try:
        result = demo.get_observation(
            signal=signal,
            group=group,
            series_id=series_id,
            day=day,
        )

        prediction = result.get("prediction")

        return result

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )


@app.post("/inference")
def inference(request: InferenceRequest):
    try:
        result = demo.inference.predict(
            request.signal,
            request.value,
        )

        save_history(
            mode="new_input",
            signal=result["signal"],
            value=result["input_value"],
            day=result["day"],
            prediction=result["prediction"],
            probability=result["probability"],
        )

        return result

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )


@app.get("/history")
def history(
    limit: int = Query(default=50, ge=1, le=200),
):
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT result_json
            FROM inference_history
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

    return {
        "count": len(rows),
        "items": [
            json.loads(row["result_json"])
            for row in rows
        ],
    }


@app.delete("/history")
def clear_history():
    with get_connection() as conn:
        cursor = conn.execute(
            "DELETE FROM inference_history"
        )

    return {
        "status": "cleared",
        "deleted_records": cursor.rowcount,
    }
