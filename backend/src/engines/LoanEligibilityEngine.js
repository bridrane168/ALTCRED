// Estimates a safe loan amount from the user's financial profile.
class LoanEligibilityEngine {
  // Safely converts a value into a valid number.
  getNumericValue(value) {
    const numericValue = Number(value);
    return Number.isFinite(numericValue) ? numericValue : 0;
  }

  // Rounds monetary values into a clean two-decimal format.
  roundCurrency(value) {
    return Math.round(this.getNumericValue(value) * 100) / 100;
  }

  // Calculates how much money remains after average monthly expenses.
  calculateDisposableIncome(profile = {}) {
    const avgMonthlyIncome = this.getNumericValue(profile.avgMonthlyIncome);
    const avgMonthlyExpense = this.getNumericValue(profile.avgMonthlyExpense);
    const disposableIncome = avgMonthlyIncome - avgMonthlyExpense;

    return this.roundCurrency(Math.max(0, disposableIncome));
  }

  // Limits EMI to a conservative portion of disposable income.
  calculateSafeEMI(disposableIncome) {
    const safeDisposableIncome = Math.max(0, this.getNumericValue(disposableIncome));
    return this.roundCurrency(safeDisposableIncome * 0.35);
  }

  // Adjusts loan capacity using income stability bands.
  calculateStabilityFactor(profile = {}) {
    const stabilityScore = this.getNumericValue(profile.incomeStabilityScore);

    if (stabilityScore > 80) {
      return 1.2;
    }

    if (stabilityScore >= 50) {
      return 1.0;
    }

    return 0.8;
  }

  // Estimates the maximum loan amount using safe EMI and repayment tenure.
  estimateMaxLoanAmount(profile = {}, tenureMonths = 24) {
    const validTenure = Math.max(0, Math.floor(this.getNumericValue(tenureMonths)));
    const disposableIncome = this.calculateDisposableIncome(profile);
    const safeEMI = this.calculateSafeEMI(disposableIncome);
    const stabilityFactor = this.calculateStabilityFactor(profile);
    const maxLoanAmount = this.roundCurrency(
      safeEMI * validTenure * stabilityFactor
    );

    return {
      maxLoanAmount,
      safeEMI,
      disposableIncome,
    };
  }
}

module.exports = LoanEligibilityEngine;
