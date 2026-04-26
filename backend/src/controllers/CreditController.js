const CreditService = require("../services/CreditService");

const creditService = new CreditService();

// Handles HTTP requests for alternate credit analysis.
class CreditController {
  // Accepts uploaded CSV data and user payload, then returns the full report.
  async analyzeUser(req, res) {
    try {
      if (!req.file || !req.file.path) {
        return res.status(400).json({
          error: "CSV file is required.",
        });
      }

      let userData = req.body || {};

      if (typeof req.body.userData === "string") {
        try {
          userData = JSON.parse(req.body.userData);
        } catch (error) {
          return res.status(400).json({
            error: "Invalid userData JSON format.",
          });
        }
      }

      const report = await creditService.generateFullReport(req.file.path, userData);

      if (report.error) {
        return res.status(500).json(report);
      }

      return res.status(200).json({
        ...report,
        xgbScore: report.xgbScore ?? null,
        gruScore: report.gruScore ?? null,
      });
    } catch (error) {
      return res.status(500).json({
        error: "Failed to process user analysis.",
        message: error.message,
      });
    }
  }
}

module.exports = new CreditController();
