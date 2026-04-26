function parseBoolean(value, defaultValue) {
  if (value === undefined || value === null || value === "") {
    return defaultValue;
  }

  if (typeof value === "boolean") {
    return value;
  }

  const normalizedValue = String(value).trim().toLowerCase();

  if (["true", "1", "yes", "on"].includes(normalizedValue)) {
    return true;
  }

  if (["false", "0", "no", "off"].includes(normalizedValue)) {
    return false;
  }

  return defaultValue;
}

function parseNumber(value, defaultValue) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : defaultValue;
}

module.exports = {
  enabled: parseBoolean(process.env.ML_SERVICES_ENABLED, true),
  timeoutMs: parseNumber(process.env.ML_API_TIMEOUT_MS, 8000),
  xgboostUrl:
    process.env.XGBOOST_API_URL || "http://127.0.0.1:8001/predict",
  gruUrl: process.env.GRU_API_URL || "http://127.0.0.1:8002/predict",
};
