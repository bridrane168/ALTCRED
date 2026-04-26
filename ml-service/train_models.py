"""
How to run:
python train_models.py
"""

from pathlib import Path
import pickle

import numpy as np
import pandas as pd
import torch
from xgboost import XGBRegressor


BASE_DIR = Path(__file__).resolve().parent.parent
ML_DIR = BASE_DIR / "ml-service"
MODELS_DIR = ML_DIR / "models"
XGB_DATA_PATH = BASE_DIR / "xgboost_data.csv"
MASTER_DATASET_PATH = BASE_DIR / "master_dataset.csv"
GRU_SEQUENCE_SCRIPT_PATH = BASE_DIR / "gru_sequences_data.py"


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


def train_xgboost_model():
    if not XGB_DATA_PATH.exists():
        raise FileNotFoundError(f"XGBoost dataset not found at '{XGB_DATA_PATH}'.")

    dataframe = pd.read_csv(XGB_DATA_PATH)
    feature_columns = [
        "avgMonthlyIncome",
        "avgMonthlyExpense",
        "savingsRatio",
        "incomeStabilityScore",
        "spendingDisciplineScore",
        "paymentReliabilityScore",
        "riskScore",
    ]

    model = XGBRegressor(
        n_estimators=120,
        max_depth=4,
        learning_rate=0.08,
        subsample=0.9,
        colsample_bytree=0.9,
        objective="reg:squarederror",
        random_state=42,
    )
    model.fit(
        dataframe[feature_columns].astype(np.float32),
        dataframe["creditScore"].astype(np.float32),
    )

    output_path = MODELS_DIR / "xgb_model.pkl"
    with output_path.open("wb") as model_file:
        pickle.dump(model, model_file)

    print(f"Saved XGBoost model to: {output_path}")


def load_gru_sequences_from_script():
    namespace = {}
    exec(GRU_SEQUENCE_SCRIPT_PATH.read_text(encoding="utf-8"), namespace)
    sequences = namespace.get("gru_sequences")

    if not sequences:
        raise ValueError(
            f"No 'gru_sequences' variable was found in '{GRU_SEQUENCE_SCRIPT_PATH}'."
        )

    return np.asarray(sequences, dtype=np.float32)


def load_gru_sequences_from_master_dataset():
    if not MASTER_DATASET_PATH.exists():
        raise FileNotFoundError(
            f"GRU dataset not found at '{MASTER_DATASET_PATH}'."
        )

    dataframe = pd.read_csv(MASTER_DATASET_PATH).dropna(how="all")
    dataframe["userId"] = dataframe["userId"].astype(int)
    month_order = {
        "Jan": 1,
        "Feb": 2,
        "Mar": 3,
        "Apr": 4,
        "May": 5,
        "Jun": 6,
        "Jul": 7,
        "Aug": 8,
        "Sep": 9,
        "Oct": 10,
        "Nov": 11,
        "Dec": 12,
    }
    dataframe["monthOrder"] = dataframe["month"].map(month_order).fillna(0).astype(int)
    dataframe = dataframe.sort_values(["userId", "monthOrder"])

    sequences = []
    for _, user_frame in dataframe.groupby("userId"):
        rows = user_frame[["income", "expense", "billsPaid", "latePayments"]].astype(
            np.float32
        )
        if len(rows) >= 2:
            sequences.append(rows.values)

    if not sequences:
        raise ValueError("No GRU training sequences could be built from master_dataset.csv.")

    return np.asarray(sequences, dtype=np.float32)


def build_targets(sequences):
    targets = []
    for sequence in sequences:
        incomes = sequence[:, 0]
        expenses = sequence[:, 1]
        bills_paid = sequence[:, 2]
        late_payments = sequence[:, 3]

        average_income = float(np.mean(incomes))
        average_expense = float(np.mean(expenses))
        average_bills_paid = float(np.mean(bills_paid))
        average_late_payments = float(np.mean(late_payments))

        savings_ratio = (
            0.0
            if average_income <= 0
            else max(0.0, (average_income - average_expense) / average_income)
        )
        reliability_ratio = average_bills_paid / max(
            average_bills_paid + average_late_payments, 1.0
        )
        target_score = 45 + savings_ratio * 35 + reliability_ratio * 25 - average_late_payments * 6
        targets.append(float(np.clip(target_score, 0, 100)))

    return np.asarray(targets, dtype=np.float32).reshape(-1, 1)


def train_gru_model():
    if GRU_SEQUENCE_SCRIPT_PATH.exists():
        sequences = load_gru_sequences_from_script()
        print(f"Loaded GRU sequences from: {GRU_SEQUENCE_SCRIPT_PATH}")
    else:
        sequences = load_gru_sequences_from_master_dataset()
        print(f"Loaded GRU sequences from: {MASTER_DATASET_PATH}")

    targets = build_targets(sequences)

    X_tensor = torch.tensor(sequences, dtype=torch.float32)
    y_tensor = torch.tensor(targets, dtype=torch.float32)

    model = GRURegressor(input_size=4, hidden_size=32, num_layers=1, output_size=1)
    optimizer = torch.optim.Adam(model.parameters(), lr=0.01)
    loss_function = torch.nn.MSELoss()

    for _ in range(400):
        optimizer.zero_grad()
        predictions = model(X_tensor)
        loss = loss_function(predictions, y_tensor)
        loss.backward()
        optimizer.step()

    model.eval()

    checkpoint = {
        "config": {
            "input_size": 4,
            "hidden_size": 32,
            "num_layers": 1,
            "output_size": 1,
        },
        "state_dict": model.state_dict(),
    }

    output_path = MODELS_DIR / "gru_model.pt"
    torch.save(checkpoint, output_path)
    print(f"Saved GRU model to: {output_path}")


def main():
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    train_xgboost_model()
    train_gru_model()
    print("ML model training complete.")


if __name__ == "__main__":
    main()
