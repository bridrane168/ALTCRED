const mlConfig = require("../../config/mlConfig");
const XGBoostService = require("./XGBoostService");
const GRUService = require("./GRUService");

class MlOrchestratorService {
  constructor({
    xgboostService = new XGBoostService(),
    gruService = new GRUService(),
  } = {}) {
    this.xgboostService = xgboostService;
    this.gruService = gruService;
  }

  buildSummary(xgboostResult, gruResult, ruleBasedScore) {
    const summaryItems = [];

    if (xgboostResult.status === "available") {
      summaryItems.push(
        `XGBoost predicted a structured credit score of ${xgboostResult.creditScore}.`
      );
    }

    if (gruResult.status === "available") {
      summaryItems.push(
        `GRU classified recent behavior as ${gruResult.trend} with a behavior score of ${gruResult.behaviorScore ?? 0}%.`
      );
    }

    if (
      xgboostResult.status === "available" &&
      Number.isFinite(Number(ruleBasedScore))
    ) {
      const scoreGap = xgboostResult.creditScore - Number(ruleBasedScore);
      const direction = scoreGap >= 0 ? "higher" : "lower";
      summaryItems.push(
        `The structured ML score is ${Math.abs(scoreGap)} points ${direction} than the rule-based score.`
      );
    }

    if (summaryItems.length === 0) {
      summaryItems.push(
        "ML services were not reachable, so the report is currently based on the rule engine only."
      );
    }

    return summaryItems;
  }

  async analyze(mlPayload) {
    if (!mlConfig.enabled) {
      return {
        enabled: false,
        models: {
          xgboost: {
            status: "disabled",
            model: "xgboost",
            message: "ML model integrations are disabled by configuration.",
          },
          gru: {
            status: "disabled",
            model: "gru",
            message: "ML model integrations are disabled by configuration.",
          },
        },
        summary: [
          "ML model integrations are disabled, so only the rule-based credit pipeline was used.",
        ],
      };
    }

    const [xgboost, gru] = await Promise.all([
      this.xgboostService.predict(mlPayload),
      this.gruService.predict(mlPayload),
    ]);

    return {
      enabled: true,
      models: {
        xgboost,
        gru,
      },
      summary: this.buildSummary(
        xgboost,
        gru,
        mlPayload &&
          mlPayload.structuredFeatures &&
          mlPayload.structuredFeatures.ruleBasedCreditScore
      ),
    };
  }
}

module.exports = MlOrchestratorService;
