"""
How to run:
python gru_api.py
"""

from pathlib import Path
import socket
import sys
import subprocess

import torch
from flask import Flask, jsonify, request


BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "models" / "gru_model.pt"
FEATURE_COUNT = 4
HOST = "0.0.0.0"
PORT = 7000
TRAINING_SCRIPT_PATH = BASE_DIR / "train_models.py"

app = Flask(__name__)


class GRURegressor(torch.nn.Module):
    def __init__(self, input_size=4, hidden_size=32, num_layers=1, output_size=1):
        super().__init__()
        self.gru = torch.nn.GRU(
            input_size=input_size,
            hidden_size=hidden_size,
            num_layers=num_layers,
            batch_first=True,
        )
        self.output_layer = torch.nn.Linear(hidden_size, output_size)

    def forward(self, x):
        _, hidden = self.gru(x)
        return self.output_layer(hidden[-1])


class GRUInferenceService:
    def __init__(self, model_path: Path):
        self.model_path = model_path
        self.model = None
        self.load_error = None
        self._load_model()

    def _build_model_from_checkpoint(self, checkpoint):
        config = checkpoint.get("config", {}) if isinstance(checkpoint, dict) else {}
        state_dict = checkpoint.get("state_dict") if isinstance(checkpoint, dict) else checkpoint

        model = GRURegressor(
            input_size=int(config.get("input_size", FEATURE_COUNT)),
            hidden_size=int(config.get("hidden_size", 32)),
            num_layers=int(config.get("num_layers", 1)),
            output_size=int(config.get("output_size", 1)),
        )
        model.load_state_dict(state_dict)
        model.eval()
        return model

    def _load_model(self):
        try:
            if not self.model_path.exists():
                print(
                    f"ERROR: GRU model file not found at '{self.model_path}'.",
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
                    f"GRU model file still not found at '{self.model_path}' after training."
                )

            loaded_object = torch.load(
                self.model_path, map_location="cpu", weights_only=False
            )

            if isinstance(loaded_object, torch.nn.Module):
                self.model = loaded_object
                self.model.eval()
            elif isinstance(loaded_object, dict):
                if "state_dict" in loaded_object:
                    self.model = self._build_model_from_checkpoint(loaded_object)
                else:
                    self.model = self._build_model_from_checkpoint(loaded_object)
            else:
                raise TypeError(
                    "Unsupported GRU model format. Expected a torch module or state_dict checkpoint."
                )

            self.load_error = None
            print(f"Loaded GRU model from: {self.model_path}")
        except Exception as error:
            self.model = None
            self.load_error = str(error)
            print(f"ERROR: {self.load_error}", file=sys.stderr)

    def _validate_sequence(self, payload):
        if not isinstance(payload, dict):
            raise ValueError("Request body must be a JSON object.")

        sequence = payload.get("sequence")

        if not isinstance(sequence, list) or not sequence:
            raise ValueError("Request body must include a non-empty 'sequence' array.")

        validated_rows = []
        for row in sequence:
            if not isinstance(row, list) or len(row) != FEATURE_COUNT:
                raise ValueError(
                    "Each sequence row must be an array of four numeric values: "
                    "[income, expense, billsPaid, latePayments]."
                )

            try:
                validated_rows.append([float(value) for value in row])
            except (TypeError, ValueError) as error:
                raise ValueError("Sequence values must be numeric.") from error

        return validated_rows

    def predict(self, payload):
        if self.model is None:
            raise RuntimeError(
                self.load_error
                or f"GRU model is unavailable. Expected file: {self.model_path}"
            )

        sequence = self._validate_sequence(payload)
        tensor_input = torch.tensor(sequence, dtype=torch.float32).unsqueeze(0)

        with torch.no_grad():
            output = self.model(tensor_input)

        if isinstance(output, tuple):
            output = output[0]

        result = {"gruScore": float(output.squeeze().item())}
        return result


service = GRUInferenceService(MODEL_PATH)


@app.get("/health")
def health_check():
    return jsonify({"status": "ok"})


@app.post("/predict-gru")
def predict_gru():
    payload = request.get_json(silent=True)
    print(f"GRU incoming payload: {payload}")

    try:
        result = service.predict(payload)
        print(f"GRU prediction output: {result}")
        return jsonify(result)
    except ValueError as error:
        print(f"GRU validation error: {error}", file=sys.stderr)
        return jsonify({"error": str(error)}), 400
    except RuntimeError as error:
        print(f"GRU runtime error: {error}", file=sys.stderr)
        return jsonify({"error": str(error)}), 503
    except Exception as error:
        print(f"GRU prediction failure: {error}", file=sys.stderr)
        return jsonify({"error": f"Prediction failed: {error}"}), 500


def ensure_port_available(host: str, port: int):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            sock.bind((host, port))
        except OSError as error:
            message = (
                f"ERROR: Port {port} is already in use. "
                f"GRU API cannot start on port {port}. Details: {error}"
            )
            print(message, file=sys.stderr)
            raise RuntimeError(message) from error


def main():
    ensure_port_available(HOST, PORT)
    print("GRU API running on port 7000")
    app.run(host="0.0.0.0", port=7000, debug=True)


if __name__ == "__main__":
    main()
