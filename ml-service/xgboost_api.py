"""
How to run:
python xgboost_api.py
"""

from pathlib import Path
import pickle
import socket
import sys
import subprocess

import numpy as np
from flask import Flask, jsonify, request


BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "models" / "xgb_model.pkl"
EXPECTED_FEATURE_COUNT = 7
HOST = "0.0.0.0"
PORT = 6000
TRAINING_SCRIPT_PATH = BASE_DIR / "train_models.py"

app = Flask(__name__)


class XGBoostInferenceService:
    def __init__(self, model_path: Path):
        self.model_path = model_path
        self.model = None
        self.load_error = None
        self._load_model()

    def _load_model(self):
        try:
            if not self.model_path.exists():
                print(
                    f"ERROR: XGBoost model file not found at '{self.model_path}'.",
                    file=sys.stderr,
                )
                print("Attempting to train ML models from available datasets...")
                subprocess.run(
                    [sys.executable, str(TRAINING_SCRIPT_PATH)],
                    check=True,
                    cwd=str(BASE_DIR),
                )

            if not self.model_path.exists():
                raise FileNotFoundError(
                    f"XGBoost model file still not found at '{self.model_path}' after training."
                )

            with self.model_path.open("rb") as model_file:
                self.model = pickle.load(model_file)

            self.load_error = None
            print(f"Loaded XGBoost model from: {self.model_path}")
        except Exception as error:
            self.model = None
            self.load_error = str(error)
            print(f"ERROR: {self.load_error}", file=sys.stderr)

    def _validate_features(self, payload):
        if not isinstance(payload, list):
            raise ValueError(
                "Request body must be a JSON array: "
                "[income, expense, savingsRatio, stability, discipline, reliability, risk]."
            )

        if len(payload) != EXPECTED_FEATURE_COUNT:
            raise ValueError(
                f"Feature array must contain exactly {EXPECTED_FEATURE_COUNT} values."
            )

        try:
            return [float(value) for value in payload]
        except (TypeError, ValueError) as error:
            raise ValueError("All feature values must be numeric.") from error

    def predict(self, payload):
        if self.model is None:
            raise RuntimeError(
                self.load_error
                or f"XGBoost model is unavailable. Expected file: {self.model_path}"
            )

        features = self._validate_features(payload)
        feature_array = np.asarray([features], dtype=np.float32)
        prediction = self.model.predict(feature_array)[0]
        result = {"xgbScore": float(prediction)}
        return result


service = XGBoostInferenceService(MODEL_PATH)


@app.get("/health")
def health_check():
    return jsonify({"status": "ok"})


@app.post("/predict-xgb")
def predict_xgb():
    payload = request.get_json(silent=True)
    print(f"XGBoost incoming payload: {payload}")

    try:
        result = service.predict(payload)
        print(f"XGBoost prediction output: {result}")
        return jsonify(result)
    except ValueError as error:
        print(f"XGBoost validation error: {error}", file=sys.stderr)
        return jsonify({"error": str(error)}), 400
    except RuntimeError as error:
        print(f"XGBoost runtime error: {error}", file=sys.stderr)
        return jsonify({"error": str(error)}), 503
    except Exception as error:
        print(f"XGBoost prediction failure: {error}", file=sys.stderr)
        return jsonify({"error": f"Prediction failed: {error}"}), 500


def ensure_port_available(host: str, port: int):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            sock.bind((host, port))
        except OSError as error:
            message = (
                f"ERROR: Port {port} is already in use. "
                f"XGBoost API cannot start on port {port}. Details: {error}"
            )
            print(message, file=sys.stderr)
            raise RuntimeError(message) from error


def main():
    ensure_port_available(HOST, PORT)
    print("XGBoost API running on port 6000")
    app.run(host="0.0.0.0", port=6000, debug=True)


if __name__ == "__main__":
    main()
