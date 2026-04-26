const mlConfig = require("../../config/mlConfig");
const PythonApiClient = require("../../clients/PythonApiClient");

class XGBoostService {
  constructor({
    apiClient = new PythonApiClient({ timeoutMs: mlConfig.timeoutMs }),
    endpointUrl = mlConfig.xgboostUrl,
  } = {}) {
    this.apiClient = apiClient;
    this.endpointUrl = endpointUrl;
  }

  normalizeScore(value) {
    const numericValue = Number(value);

    if (!Number.isFinite(numericValue)) {
      return 0;
    }

    return Math.max(0, Math.min(900, Math.round(numericValue)));
  }

  resolveRiskLevel(score) {
    if (score >= 750) {
      return "LOW";
    }

    if (score >= 600) {
      return "MEDIUM";
    }

    return "HIGH";
  }

  normalizeProbability(value) {
    const numericValue = Number(value);

    if (!Number.isFinite(numericValue)) {
      return null;
    }

    if (numericValue > 1) {
      return Math.max(0, Math.min(1, numericValue / 100));
    }

    return Math.max(0, Math.min(1, numericValue));
  }

  async predict(mlPayload) {
    try {
      const response = await this.apiClient.post(this.endpointUrl, {
        applicant: mlPayload.applicant,
        features: mlPayload.structuredFeatures,
        metadata: mlPayload.metadata,
      });

      const scoreCandidates = [
        response.creditScore,
        response.score,
        response.predictedScore,
        response.prediction,
      ];
      const resolvedScore = scoreCandidates
        .map((value) => Number(value))
        .find((value) => Number.isFinite(value));

      const probability = this.normalizeProbability(
        response.defaultProbability ??
          response.probability ??
          response.riskProbability
      );
      const creditScore = this.normalizeScore(resolvedScore);
      const reasonCodes = Array.isArray(response.reasonCodes)
        ? response.reasonCodes
        : Array.isArray(response.topFeatures)
        ? response.topFeatures
        : [];

      return {
        status: "available",
        model: "xgboost",
        endpoint: this.endpointUrl,
        creditScore,
        riskLevel:
          response.riskLevel || this.resolveRiskLevel(creditScore || 0),
        confidence:
          probability === null ? null : Math.round((1 - probability) * 100),
        defaultProbability: probability,
        reasonCodes,
        raw: response,
      };
    } catch (error) {
      return {
        status: "unavailable",
        model: "xgboost",
        endpoint: this.endpointUrl,
        message: error.message,
      };
    }
  }
}

module.exports = XGBoostService;
