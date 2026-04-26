// Generates user-friendly suggestions from a financial profile.
class RecommendationEngine {
  // Safely converts profile values into usable numbers.
  getNumericValue(value) {
    const numericValue = Number(value);
    return Number.isFinite(numericValue) ? numericValue : 0;
  }

  // Adds a suggestion only if it is meaningful and not already included.
  addSuggestion(suggestions, message) {
    if (!message || suggestions.includes(message)) {
      return;
    }

    suggestions.push(message);
  }

  formatPercent(value) {
    return `${Math.round(this.getNumericValue(value) * 100)}%`;
  }

  // Builds improvement suggestions based on profile weaknesses.
  generateImprovementSuggestions(profile = {}) {
    const suggestions = [];
    const avgMonthlyIncome = this.getNumericValue(profile.avgMonthlyIncome);
    const avgMonthlyExpense = this.getNumericValue(profile.avgMonthlyExpense);
    const savingsRatio = this.getNumericValue(profile.savingsRatio);
    const paymentReliabilityScore = this.getNumericValue(
      profile.paymentReliabilityScore
    );
    const incomeStabilityScore = this.getNumericValue(
      profile.incomeStabilityScore
    );
    const spendingDisciplineScore = this.getNumericValue(
      profile.spendingDisciplineScore
    );
    const riskScore = this.getNumericValue(profile.riskScore);
    const disposableIncome = Math.max(0, avgMonthlyIncome - avgMonthlyExpense);
    const expenseRatio =
      avgMonthlyIncome > 0 ? avgMonthlyExpense / avgMonthlyIncome : 0;

    if (avgMonthlyIncome <= 0 && avgMonthlyExpense <= 0) {
      return [];
    }

    if (savingsRatio < 0.1) {
      this.addSuggestion(
        suggestions,
        `Your savings ratio is only ${this.formatPercent(
          savingsRatio
        )}. Build an automatic reserve of at least 10% to 20% of monthly income to improve resilience.`
      );
    } else if (savingsRatio < 0.2) {
      this.addSuggestion(
        suggestions,
        "Your savings buffer is still thin. A modest increase in monthly savings can improve both score stability and loan readiness."
      );
    }

    if (expenseRatio > 0.85) {
      this.addSuggestion(
        suggestions,
        "Your expenses are exceeding or nearly exhausting your income. Prioritize cutting discretionary spending immediately to restore positive cash flow."
      );
    } else if (expenseRatio > 0.7) {
      this.addSuggestion(
        suggestions,
        "Your expenses are taking up a large share of your income. Reducing non-essential spending can improve your financial stability."
      );
    }

    if (paymentReliabilityScore < 60) {
      this.addSuggestion(
        suggestions,
        "Repeated delayed bill payments are materially hurting your credit profile. Set reminders or autopay for fixed monthly obligations."
      );
    } else if (paymentReliabilityScore < 80) {
      this.addSuggestion(
        suggestions,
        "Your bill payment reliability needs improvement. Paying bills on or before the due date will strengthen your credit profile."
      );
    }

    if (incomeStabilityScore < 50) {
      this.addSuggestion(
        suggestions,
        "Your income appears inconsistent. Maintaining more regular monthly income can improve your score and loan eligibility."
      );
    } else if (incomeStabilityScore < 75) {
      this.addSuggestion(
        suggestions,
        "Income volatility is moderate. Smoother monthly inflows will reduce risk and make your profile more predictable to lenders."
      );
    }

    if (spendingDisciplineScore < 40) {
      this.addSuggestion(
        suggestions,
        "Spending discipline is weak relative to your income. A monthly category budget can help you regain control over recurring outflows."
      );
    }

    if (disposableIncome <= 0) {
      this.addSuggestion(
        suggestions,
        "Your current profile shows no safe disposable income for EMI planning. Increase surplus cash flow before taking on new debt."
      );
    }

    if (riskScore >= 70) {
      this.addSuggestion(
        suggestions,
        "Your overall financial risk is very high. Focus first on restoring repayment regularity, lowering expense pressure, and rebuilding cash reserves."
      );
    } else if (riskScore > 50) {
      this.addSuggestion(
        suggestions,
        "Your financial risk level is high. Focus on lowering expenses, improving payment discipline, and building savings reserves."
      );
    }

    return suggestions;
  }
}

module.exports = RecommendationEngine;
