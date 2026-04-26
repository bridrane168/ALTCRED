const mlConfig = require("../../config/mlConfig");
const PythonApiClient = require("../../clients/PythonApiClient");

class GRUService {
  constructor({
    apiClient = new PythonApiClient({ timeoutMs: mlConfig.timeoutMs }),
    endpointUrl = mlConfig.gruUrl,
  } = {}) {
    this.apiClient = apiClient;
    this.endpointUrl = endpointUrl;
  }

  normalizePercent(value) {
    const numericValue = Number(value);

    if (!Number.isFinite(numericValue)) {
      return null;
    }

    if (numericValue <= 1) {
      return Math.max(0, Math.min(100, Math.round(numericValue * 100)));
    }

    return Math.max(0, Math.min(100, Math.round(numericValue)));
  }

  resolveTrend(score) {
    if (score === null) {
      return "unknown";
    }

    if (score >= 75) {
      return "improving";
    }

    if (score >= 45) {
      return "stable";
    }

    return "declining";
  }

  async predict(mlPayload) {
    try {
      const response = await this.apiClient.post(this.endpointUrl, {
        applicant: mlPayload.applicant,
        sequence: mlPayload.behavioralSequence,
        structuredFeatures: mlPayload.structuredFeatures,
        metadata: mlPayload.metadata,
      });

      const behaviorScore = this.normalizePercent(
        response.behaviorScore ??
          response.sequenceScore ??
          response.score ??
          response.prediction
      );
      const anomalyProbability = this.normalizePercent(
        response.anomalyProbability ?? response.riskProbability
      );
      const summarySignals = Array.isArray(response.summarySignals)
        ? response.summarySignals
        : Array.isArray(response.behaviorPatterns)
        ? response.behaviorPatterns
        : [];

      return {
        status: "available",
        model: "gru",
        endpoint: this.endpointUrl,
        behaviorScore,
        trend: response.trend || this.resolveTrend(behaviorScore),
        anomalyProbability,
        summarySignals,
        raw: response,
      };
    } catch (error) {
      return {
        status: "unavailable",
        model: "gru",
        endpoint: this.endpointUrl,
        message: error.message,
      };
    }
  }
}

module.exports = GRUService;
