const axios = require("axios");
const { ensureService } = require("./mlServiceManager");
const { loadXgbRows } = require("../utils/mlDatasetRepository");

const XGB_API_URL = "http://127.0.0.1:6000/predict-xgb";

function toNumber(value) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : 0;
}

function getFallbackXgbScore(features = []) {
  const datasetRows = loadXgbRows();

  if (!datasetRows.length || !Array.isArray(features) || features.length !== 7) {
    return null;
  }

  const featureKeys = [
    "avgMonthlyIncome",
    "avgMonthlyExpense",
    "savingsRatio",
    "incomeStabilityScore",
    "spendingDisciplineScore",
    "paymentReliabilityScore",
    "riskScore",
  ];

  const normalizationRanges = featureKeys.map((key) => {
    const values = datasetRows.map((row) => toNumber(row[key]));
    const min = Math.min(...values);
    const max = Math.max(...values);
    return {
      min,
      range: Math.max(max - min, 1),
    };
  });

  const scoredRows = datasetRows
    .map((row) => {
      const distance = featureKeys.reduce((sum, key, index) => {
        const rowValue = toNumber(row[key]);
        const incomingValue = toNumber(features[index]);
        const { min, range } = normalizationRanges[index];
        const normalizedDifference =
          (incomingValue - min) / range - (rowValue - min) / range;
        return sum + normalizedDifference * normalizedDifference;
      }, 0);

      return {
        creditScore: toNumber(row.creditScore),
        distance: Math.sqrt(distance),
      };
    })
    .sort((left, right) => left.distance - right.distance)
    .slice(0, 5);

  if (!scoredRows.length) {
    return null;
  }

  const weightedTotal = scoredRows.reduce((sum, row) => {
    const weight = 1 / Math.max(row.distance, 0.001);
    return sum + row.creditScore * weight;
  }, 0);
  const totalWeight = scoredRows.reduce((sum, row) => {
    const weight = 1 / Math.max(row.distance, 0.001);
    return sum + weight;
  }, 0);

  return totalWeight > 0 ? weightedTotal / totalWeight : null;
}

async function getXGBScore(features = []) {
  if (!Array.isArray(features) || features.length === 0) {
    return null;
  }

  try {
    await ensureService("xgboost");
    const response = await axios.post(XGB_API_URL, features, {
      timeout: 8000,
      headers: {
        "Content-Type": "application/json",
      },
    });

    const score = Number(response && response.data && response.data.xgbScore);
    return Number.isFinite(score) ? score : null;
  } catch (error) {
    console.error(`[ml:xgboost] prediction failed: ${error.message}`);
    const fallbackScore = getFallbackXgbScore(features);

    if (Number.isFinite(fallbackScore)) {
      console.warn("[ml:xgboost] using dataset-backed fallback predictor.");
      return fallbackScore;
    }

    return null;
  }
}

module.exports = {
  getXGBScore,
};
