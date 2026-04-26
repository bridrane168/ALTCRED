// Generates an alternate credit score from a financial profile.
class CreditScoreEngine {
  // Normalizes numeric values into a 0-100 score range.
  normalizeScore(value) {
    const numericValue = Number(value);

    if (!Number.isFinite(numericValue)) {
      return 0;
    }

    return Math.max(0, Math.min(100, Math.round(numericValue)));
  }

  // Safely converts a profile field into a usable number.
  getNumericValue(value) {
    const numericValue = Number(value);
    return Number.isFinite(numericValue) ? numericValue : 0;
  }

  // Uses income stability as the income contribution score.
  calculateIncomeScore(profile = {}) {
    return this.normalizeScore(profile.incomeStabilityScore);
  }

  // Combines spending discipline and savings behavior into one score.
  calculateDisciplineScore(profile = {}) {
    const spendingDisciplineScore = this.normalizeScore(
      profile.spendingDisciplineScore
    );
    const savingsRatioScore = this.normalizeScore(
      this.getNumericValue(profile.savingsRatio) * 100
    );

    return this.normalizeScore(
      spendingDisciplineScore * 0.7 + savingsRatioScore * 0.3
    );
  }

  // Converts risk into a lower-is-better contribution score.
  calculateRiskScore(profile = {}) {
    const profileRiskScore = this.normalizeScore(profile.riskScore);
    return this.normalizeScore(100 - profileRiskScore);
  }

  calculateBehaviorSupportScore(profile = {}) {
    const incomeScore = this.calculateIncomeScore(profile);
    const disciplineScore = this.calculateDisciplineScore(profile);
    const paymentReliabilityScore = this.normalizeScore(
      profile.paymentReliabilityScore
    );
    const savingsRatioScore = this.normalizeScore(
      this.getNumericValue(profile.savingsRatio) * 100
    );
    const riskSupportScore = this.calculateRiskScore(profile);

    return (
      0.25 * incomeScore +
      0.2 * disciplineScore +
      0.25 * paymentReliabilityScore +
      0.1 * savingsRatioScore +
      0.2 * riskSupportScore
    );
  }

  calculatePenaltyScore(profile = {}) {
    const savingsRatio = this.getNumericValue(profile.savingsRatio);
    const paymentReliabilityScore = this.normalizeScore(
      profile.paymentReliabilityScore
    );
    const avgMonthlyIncome = this.getNumericValue(profile.avgMonthlyIncome);
    const avgMonthlyExpense = this.getNumericValue(profile.avgMonthlyExpense);
    const disposableIncome = avgMonthlyIncome - avgMonthlyExpense;

    let penalty = 0;

    if (savingsRatio < 0) {
      penalty += Math.min(22, Math.abs(savingsRatio) * 40);
    }

    if (disposableIncome <= 0) {
      penalty += 18;
    }

    if (paymentReliabilityScore < 30) {
      penalty += 12;
    } else if (paymentReliabilityScore < 60) {
      penalty += 6;
    }

    return penalty;
  }

  // Maps a weighted behavior score into the 300-900 credit score range.
  mapToCreditRange(score) {
    const normalizedScore = this.normalizeScore(score);
    return Math.round(300 + (normalizedScore / 100) * 600);
  }

  // Derives a qualitative risk level from the final credit score.
  determineRiskLevel(creditScore) {
    if (creditScore > 750) {
      return "LOW";
    }

    if (creditScore >= 550) {
      return "MEDIUM";
    }

    return "HIGH";
  }

  determineProfileSegment(profile = {}, creditScore = 300) {
    const savingsRatio = this.getNumericValue(profile.savingsRatio);
    const paymentReliabilityScore = this.normalizeScore(
      profile.paymentReliabilityScore
    );
    const avgMonthlyIncome = this.getNumericValue(profile.avgMonthlyIncome);
    const avgMonthlyExpense = this.getNumericValue(profile.avgMonthlyExpense);
    const expenseRatio =
      avgMonthlyIncome > 0 ? avgMonthlyExpense / avgMonthlyIncome : 0;
    const disposableIncome = avgMonthlyIncome - avgMonthlyExpense;

    if (
      creditScore >= 700 ||
      (savingsRatio >= 0.25 &&
        paymentReliabilityScore >= 80 &&
        expenseRatio < 0.8 &&
        disposableIncome > 0)
    ) {
      return "GOOD";
    }

    if (
      savingsRatio < 0 ||
      disposableIncome <= 0 ||
      paymentReliabilityScore < 15 ||
      expenseRatio >= 1
    ) {
      return "RISKY";
    }

    return "MEDIUM";
  }

  // Estimates confidence from available transaction and bill records.
  calculateConfidenceScore(transactionCount = 0, billCount = 0) {
    const safeTransactionCount = Math.max(0, this.getNumericValue(transactionCount));
    const safeBillCount = Math.max(0, this.getNumericValue(billCount));
    const totalRecords = safeTransactionCount + safeBillCount;

    if (totalRecords <= 0) {
      return 0;
    }

    const completenessScore = Math.min(totalRecords, 24) / 24;
    return this.normalizeScore(completenessScore * 100);
  }

  // Computes the final alternate credit score and supporting risk metadata.
  generateFinalCreditScore(profile = {}, transactionCount = 0, billCount = 0) {
    const behaviorSupportScore = this.calculateBehaviorSupportScore(profile);
    const penaltyScore = this.calculatePenaltyScore(profile);
    const normalizedBehaviorScore = this.normalizeScore(
      behaviorSupportScore - penaltyScore
    );
    const creditScore = this.mapToCreditRange(normalizedBehaviorScore);
    const riskLevel = this.determineRiskLevel(creditScore);
    const confidenceScore = this.calculateConfidenceScore(
      transactionCount,
      billCount
    );
    const profileSegment = this.determineProfileSegment(profile, creditScore);

    return {
      creditScore,
      riskLevel,
      confidenceScore,
      profileSegment,
      behaviorSupportScore: this.normalizeScore(behaviorSupportScore),
      penaltyScore: this.normalizeScore(penaltyScore),
    };
  }
}

module.exports = CreditScoreEngine;
