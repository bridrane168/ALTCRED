const { parseCSV } = require("../utils/csvParser");
const FinancialAnalyzer = require("../analyzers/FinancialAnalyzer");
const CreditScoreEngine = require("../engines/CreditScoreEngine");
const LoanEligibilityEngine = require("../engines/LoanEligibilityEngine");
const MLRecommendationEngine = require("../engines/MLRecommendationEngine");
const RecommendationEngine = require("../engines/RecommendationEngine");
const { getXGBScore } = require("./xgbService");
const { getGRUScore } = require("./gruService");
const User = require("../models/User");
const { generateSequence } = require("../utils/sequenceGenerator");

// Orchestrates the full alternate credit scoring pipeline.
class CreditService {
  constructor() {
    this.financialAnalyzer = new FinancialAnalyzer();
    this.creditScoreEngine = new CreditScoreEngine();
    this.loanEligibilityEngine = new LoanEligibilityEngine();
    this.mlRecommendationEngine = new MLRecommendationEngine();
    this.recommendationEngine = new RecommendationEngine();
  }

  // Parses uploaded data and converts the user payload into domain objects.
  async processUserData(filePath, userData = {}) {
    try {
      const parsedData = await parseCSV(filePath);
      const user = new User(userData);

      return {
        user,
        transactions: parsedData.transactions || [],
        bills: parsedData.bills || [],
      };
    } catch (error) {
      return {
        user: new User(userData),
        transactions: [],
        bills: [],
      };
    }
  }

  addUniqueMessage(messages = [], message) {
    if (!message || messages.includes(message)) {
      return;
    }

    messages.push(message);
  }

  buildProfileSummary(profile = {}, creditScoreResult = {}) {
    const savingsRatio = Number(profile.savingsRatio) || 0;
    const paymentReliabilityScore = Number(profile.paymentReliabilityScore) || 0;
    const incomeStabilityScore = Number(profile.incomeStabilityScore) || 0;
    const riskLevel = creditScoreResult.riskLevel || "UNKNOWN";

    if (riskLevel === "LOW") {
      return "Your profile is currently strong because income is stable, savings are healthy, and repayment behavior is supportive.";
    }

    if (riskLevel === "MEDIUM") {
      return "Your profile is moderately creditworthy, but strengthening savings discipline and payment consistency would improve lender confidence.";
    }

    if (savingsRatio <= 0) {
      return "Your profile score is being held back mainly by negative cash flow, meaning expenses are consuming nearly all available income.";
    }

    if (paymentReliabilityScore < 75) {
      return "Your profile score is being reduced mainly by bill-payment inconsistency, which raises perceived repayment risk.";
    }

    if (incomeStabilityScore < 70) {
      return "Your profile score is being weakened by irregular income patterns that make future repayment capacity less predictable.";
    }

    return "Your profile score reflects a mix of stable and weak signals across income, repayment behavior, spending pressure, and savings reserves.";
  }

  determineProfileLabel(creditScoreResult = {}) {
    const segment = creditScoreResult.profileSegment || "MEDIUM";

    if (segment === "GOOD") {
      return "GOOD PROFILE";
    }

    if (segment === "RISKY") {
      return "RISKY PROFILE";
    }

    return "MEDIUM PROFILE";
  }

  clampScore(score, min = 300, max = 900) {
    const numericScore = Number(score);

    if (!Number.isFinite(numericScore)) {
      return min;
    }

    return Math.max(min, Math.min(max, Math.round(numericScore)));
  }

  calibrateMlScore({
    rawScore = null,
    ruleScore = 300,
    riskScore = 0,
    paymentReliabilityScore = 0,
    savingsRatio = 0,
    disposableIncome = 0,
  } = {}) {
    const numericRawScore = Number(rawScore);

    if (!Number.isFinite(numericRawScore)) {
      return null;
    }

    const severeRiskPenalty =
      Math.max(0, Number(riskScore) - 60) * 2 +
      Math.max(0, 30 - Number(paymentReliabilityScore)) * 2 +
      Math.max(0, -Number(savingsRatio) * 100) * 1.2 +
      (Number(disposableIncome) <= 0 ? 35 : 0);

    const blendedScore = numericRawScore * 0.55 + Number(ruleScore) * 0.45;
    return this.clampScore(blendedScore - severeRiskPenalty);
  }

  // Builds the final report by connecting parsing, analysis, engines, and recommendations.
  async generateFullReport(filePath, userData = {}) {
    try {
      const { user, transactions, bills } = await this.processUserData(
        filePath,
        userData
      );

      const financialProfile = this.financialAnalyzer.generateFinancialProfile(
        user,
        transactions,
        bills
      );

      const creditScoreResult = this.creditScoreEngine.generateFinalCreditScore(
        financialProfile,
        transactions.length,
        bills.length
      );

      const loanEligibility =
        this.loanEligibilityEngine.estimateMaxLoanAmount(financialProfile);

      const recommendations =
        this.recommendationEngine.generateImprovementSuggestions(
          financialProfile
        );
      const xgbFeatures = [
        Number(financialProfile.avgMonthlyIncome) || 0,
        Number(financialProfile.avgMonthlyExpense) || 0,
        Number(financialProfile.savingsRatio) || 0,
        Number(financialProfile.incomeStabilityScore) || 0,
        Number(financialProfile.spendingDisciplineScore) || 0,
        Number(financialProfile.paymentReliabilityScore) || 0,
        Number(financialProfile.riskScore) || 0,
      ];
      const sequence = generateSequence(transactions, bills);
      const [xgbScore, gruScore] = await Promise.all([
        getXGBScore(xgbFeatures),
        getGRUScore(sequence),
      ]);
      const { mlRecommendations, gruInsights } =
        await this.mlRecommendationEngine.generateRecommendations({
          baseFeatures: xgbFeatures,
          baseSequence: sequence,
          xgbScore,
          gruScore,
        });

      const explanations = [];
      const avgMonthlyIncome = Number(financialProfile.avgMonthlyIncome) || 0;
      const avgMonthlyExpense = Number(financialProfile.avgMonthlyExpense) || 0;
      const savingsRatio = Number(financialProfile.savingsRatio) || 0;
      const paymentReliabilityScore =
        Number(financialProfile.paymentReliabilityScore) || 0;
      const incomeStabilityScore =
        Number(financialProfile.incomeStabilityScore) || 0;
      const spendingDisciplineScore =
        Number(financialProfile.spendingDisciplineScore) || 0;
      const riskScore = Number(financialProfile.riskScore) || 0;
      const expenseRatio =
        avgMonthlyIncome > 0 ? avgMonthlyExpense / avgMonthlyIncome : 0;
      const disposableIncome = Math.max(0, avgMonthlyIncome - avgMonthlyExpense);
      const profileLabel = this.determineProfileLabel(creditScoreResult);
      const gruCreditEquivalent = this.clampScore(
        300 + (Number(gruScore) || 0) * 6
      );
      const calibratedXgbScore = this.calibrateMlScore({
        rawScore: xgbScore,
        ruleScore: creditScoreResult.creditScore,
        riskScore,
        paymentReliabilityScore,
        savingsRatio,
        disposableIncome,
      });
      const calibratedGruScore = this.calibrateMlScore({
        rawScore: gruCreditEquivalent,
        ruleScore: creditScoreResult.creditScore,
        riskScore,
        paymentReliabilityScore,
        savingsRatio,
        disposableIncome,
      });

      if (savingsRatio > 0.5) {
        this.addUniqueMessage(
          explanations,
          `A strong savings ratio of ${Math.round(
            savingsRatio * 100
          )}% added resilience to your profile.`
        );
      } else if (savingsRatio < 0.2) {
        this.addUniqueMessage(
          explanations,
          `A low savings ratio of ${Math.round(
            savingsRatio * 100
          )}% reduced your credit strength.`
        );
      }

      if (incomeStabilityScore > 80) {
        this.addUniqueMessage(
          explanations,
          `Income stability is strong at ${Math.round(
            incomeStabilityScore
          )}/100, which improved repayment confidence.`
        );
      } else if (incomeStabilityScore < 50) {
        this.addUniqueMessage(
          explanations,
          `Income stability is weak at ${Math.round(
            incomeStabilityScore
          )}/100, which lowered confidence in future repayment capacity.`
        );
      }

      if (paymentReliabilityScore >= 80) {
        this.addUniqueMessage(
          explanations,
          `Payment reliability is strong at ${Math.round(
            paymentReliabilityScore
          )}/100, reflecting timely repayment behavior.`
        );
      } else if (paymentReliabilityScore < 70) {
        this.addUniqueMessage(
          explanations,
          `Payment reliability is only ${Math.round(
            paymentReliabilityScore
          )}/100, which reduced your score because lenders penalize delayed payments.`
        );
      }

      if (riskScore > 40) {
        this.addUniqueMessage(
          explanations,
          `Your risk score of ${Math.round(
            riskScore
          )}/100 indicates elevated financial pressure, which lowered the final credit score.`
        );
      } else if (riskScore < 20) {
        this.addUniqueMessage(
          explanations,
          "Low financial risk positively influenced your score."
        );
      }

      if (expenseRatio > 0.7) {
        this.addUniqueMessage(
          explanations,
          `Expenses consume about ${Math.round(
            expenseRatio * 100
          )}% of income, leaving limited room for safe borrowing.`
        );
      }

      if (spendingDisciplineScore < 40) {
        this.addUniqueMessage(
          explanations,
          `Spending discipline is weak at ${Math.round(
            spendingDisciplineScore
          )}/100, indicating persistent expense pressure.`
        );
      }

      if (disposableIncome <= 0) {
        this.addUniqueMessage(
          explanations,
          "Disposable income is currently at or below zero, which is why the loan eligibility estimate remains highly restricted."
        );
      }

      if (explanations.length === 0) {
        this.addUniqueMessage(
          explanations,
          "The score is currently driven by a balanced mix of income, spending, repayment behavior, and risk signals."
        );
      }

      return {
        creditScore: creditScoreResult.creditScore,
        riskLevel: creditScoreResult.riskLevel,
        confidenceScore: creditScoreResult.confidenceScore,
        profileLabel,
        loanEligibility,
        recommendations,
        financialProfile,
        explanations,
        xgbScore: calibratedXgbScore ?? xgbScore,
        gruScore: calibratedGruScore ?? gruScore,
        rawXgbScore: xgbScore,
        rawGruScore: gruScore,
        mlRecommendations,
        gruInsights,
        profileSummary: this.buildProfileSummary(
          financialProfile,
          creditScoreResult
        ),
        scoreBreakdown: [
          {
            label: "Income Stability",
            value: Math.round(incomeStabilityScore),
            impact: incomeStabilityScore >= 75 ? "positive" : "negative",
          },
          {
            label: "Payment Reliability",
            value: Math.round(paymentReliabilityScore),
            impact: paymentReliabilityScore >= 75 ? "positive" : "negative",
          },
          {
            label: "Spending Discipline",
            value: Math.round(spendingDisciplineScore),
            impact: spendingDisciplineScore >= 60 ? "positive" : "negative",
          },
          {
            label: "Risk Pressure",
            value: Math.round(riskScore),
            impact: riskScore <= 35 ? "positive" : "negative",
          },
          {
            label: "Behavior Support",
            value: Math.round(creditScoreResult.behaviorSupportScore || 0),
            impact:
              Number(creditScoreResult.behaviorSupportScore || 0) >= 60
                ? "positive"
                : "negative",
          },
        ],
      };
    } catch (error) {
      return {
        error: "Failed to generate credit report.",
        message: error && error.message ? error.message : "Unknown error occurred.",
      };
    }
  }
}

module.exports = CreditService;
