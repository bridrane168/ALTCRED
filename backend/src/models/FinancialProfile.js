// Data model representing summarized financial behavior metrics.
class FinancialProfile {
  constructor({
    avgMonthlyIncome = 0,
    avgMonthlyExpense = 0,
    savingsRatio = 0,
    incomeStabilityScore = 0,
    spendingDisciplineScore = 0,
    paymentReliabilityScore = 0,
    riskScore = 0,
  } = {}) {
    this.avgMonthlyIncome = Number.isFinite(Number(avgMonthlyIncome))
      ? Number(avgMonthlyIncome)
      : 0;
    this.avgMonthlyExpense = Number.isFinite(Number(avgMonthlyExpense))
      ? Number(avgMonthlyExpense)
      : 0;
    this.savingsRatio = Number.isFinite(Number(savingsRatio))
      ? Number(savingsRatio)
      : 0;
    this.incomeStabilityScore = Number.isFinite(Number(incomeStabilityScore))
      ? Number(incomeStabilityScore)
      : 0;
    this.spendingDisciplineScore = Number.isFinite(Number(spendingDisciplineScore))
      ? Number(spendingDisciplineScore)
      : 0;
    this.paymentReliabilityScore = Number.isFinite(Number(paymentReliabilityScore))
      ? Number(paymentReliabilityScore)
      : 0;
    this.riskScore = Number.isFinite(Number(riskScore)) ? Number(riskScore) : 0;
  }
}

module.exports = FinancialProfile;
