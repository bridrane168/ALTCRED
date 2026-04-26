const FinancialProfile = require("../models/FinancialProfile");
const {
  parseDate,
  getMonthKey,
  calculateDaysDifference,
} = require("../utils/dateUtils");

// Analyzes transactions and bills to build a summarized financial profile.
class FinancialAnalyzer {
  // Clamps any score into the standard 0-100 range.
  normalizeScore(score) {
    const numericScore = Number(score);

    if (!Number.isFinite(numericScore)) {
      return 0;
    }

    return Math.max(0, Math.min(100, Math.round(numericScore)));
  }

  // Groups credit transactions by month and returns average monthly income.
  calculateMonthlyIncome(transactions = []) {
    const monthlyIncome = {};

    transactions.forEach((transaction) => {
      const date = parseDate(transaction.date);
      const monthKey = getMonthKey(date);
      const amount = Number(transaction.amount);
      const type =
        typeof transaction.type === "string" ? transaction.type.toLowerCase() : "";

      if (!monthKey || type !== "credit" || !Number.isFinite(amount)) {
        return;
      }

      monthlyIncome[monthKey] = (monthlyIncome[monthKey] || 0) + amount;
    });

    const totals = Object.values(monthlyIncome);

    if (totals.length === 0) {
      return 0;
    }

    const totalIncome = totals.reduce((sum, amount) => sum + amount, 0);
    return totalIncome / totals.length;
  }

  // Groups debit transactions by month and returns average monthly expenses.
  calculateMonthlyExpenses(transactions = []) {
    const monthlyExpenses = {};

    transactions.forEach((transaction) => {
      const date = parseDate(transaction.date);
      const monthKey = getMonthKey(date);
      const amount = Number(transaction.amount);
      const type =
        typeof transaction.type === "string" ? transaction.type.toLowerCase() : "";

      if (!monthKey || type !== "debit" || !Number.isFinite(amount)) {
        return;
      }

      monthlyExpenses[monthKey] = (monthlyExpenses[monthKey] || 0) + amount;
    });

    const totals = Object.values(monthlyExpenses);

    if (totals.length === 0) {
      return 0;
    }

    const totalExpenses = totals.reduce((sum, amount) => sum + amount, 0);
    return totalExpenses / totals.length;
  }

  // Calculates what portion of income remains after expenses.
  calculateSavingsRatio(income, expenses) {
    const safeIncome = Number(income);
    const safeExpenses = Number(expenses);

    if (!Number.isFinite(safeIncome) || safeIncome <= 0) {
      return 0;
    }

    if (!Number.isFinite(safeExpenses)) {
      return 0;
    }

    return (safeIncome - safeExpenses) / safeIncome;
  }

  // Measures how consistent monthly income is and converts it to a stability score.
  detectIncomeVariance(transactions = []) {
    const monthlyIncome = {};

    transactions.forEach((transaction) => {
      const date = parseDate(transaction.date);
      const monthKey = getMonthKey(date);
      const amount = Number(transaction.amount);
      const type =
        typeof transaction.type === "string" ? transaction.type.toLowerCase() : "";

      if (!monthKey || type !== "credit" || !Number.isFinite(amount)) {
        return;
      }

      monthlyIncome[monthKey] = (monthlyIncome[monthKey] || 0) + amount;
    });

    const incomeValues = Object.values(monthlyIncome);

    if (incomeValues.length === 0) {
      return 0;
    }

    if (incomeValues.length === 1) {
      return 100;
    }

    const averageIncome =
      incomeValues.reduce((sum, amount) => sum + amount, 0) / incomeValues.length;
    const variance =
      incomeValues.reduce((sum, amount) => {
        const difference = amount - averageIncome;
        return sum + difference * difference;
      }, 0) / incomeValues.length;
    const standardDeviation = Math.sqrt(variance);

    if (averageIncome <= 0) {
      return 0;
    }

    const coefficientOfVariation = standardDeviation / averageIncome;
    const stabilityScore = 100 - coefficientOfVariation * 40;

    return this.normalizeScore(stabilityScore);
  }

  // Scores bill payment behavior by reducing points for late or missing payments.
  calculateBillPunctuality(bills = []) {
  if (!Array.isArray(bills) || bills.length === 0) {
    // No bill data → neutral score (not zero)
    return 75;
  }

  let validBills = 0;
  let punctualityPoints = 0;

  bills.forEach((bill) => {
    const dueDate = parseDate(bill.dueDate);
    const paymentDate = parseDate(bill.paymentDate);

    // Ignore invalid or incomplete bill data
    if (!dueDate || !paymentDate) {
      return;
    }

    validBills++;

    if (paymentDate <= dueDate) {
      punctualityPoints += 100;
      return;
    }

    const lateDays = calculateDaysDifference(dueDate, paymentDate);

    if (lateDays <= 3) {
      punctualityPoints += 70;
      return;
    }

    if (lateDays <= 7) {
      punctualityPoints += 45;
      return;
    }

    if (lateDays <= 15) {
      punctualityPoints += 20;
    }
  });

  // If no valid bills found → return neutral score
  if (validBills === 0) {
    return 75;
  }

  return this.normalizeScore(punctualityPoints / validBills);
}



  // Converts expense pressure into a financial stress score.
  detectFinancialStress(income, expenses) {
    const safeIncome = Number(income);
    const safeExpenses = Number(expenses);

    if (!Number.isFinite(safeIncome) || safeIncome <= 0) {
      return 100;
    }

    if (!Number.isFinite(safeExpenses) || safeExpenses <= 0) {
      return 0;
    }

    const expenseRatio = safeExpenses / safeIncome;

    if (expenseRatio <= 0.4) {
      return 20;
    }

    if (expenseRatio <= 0.7) {
      return 45;
    }

    if (expenseRatio <= 0.95) {
      return 70;
    }

    return this.normalizeScore(expenseRatio * 100);
  }

  // Builds the financial profile by combining income, expense, bill, and risk signals.
  generateFinancialProfile(user, transactions = [], bills = []) {
    const avgMonthlyIncome = this.calculateMonthlyIncome(transactions);
    const avgMonthlyExpense = this.calculateMonthlyExpenses(transactions);
    const savingsRatio = this.calculateSavingsRatio(
      avgMonthlyIncome,
      avgMonthlyExpense
    );
    const incomeStabilityScore = this.detectIncomeVariance(transactions);
    const paymentReliabilityScore = this.calculateBillPunctuality(bills);
    const financialStressScore = this.detectFinancialStress(
      avgMonthlyIncome,
      avgMonthlyExpense
    );

    const spendingDisciplineScore = this.normalizeScore(
      100 - financialStressScore
    );

    const lateBillDays = bills
      .map((bill) => {
        const dueDate = parseDate(bill.dueDate);
        const paymentDate = parseDate(bill.paymentDate);

        if (!dueDate || !paymentDate || paymentDate <= dueDate) {
          return 0;
        }

        return calculateDaysDifference(dueDate, paymentDate);
      })
      .reduce((total, days) => total + days, 0);

    const billDelayPenalty = Math.min(20, lateBillDays);
    const riskScore = this.normalizeScore(
      financialStressScore * 0.5 +
        (100 - incomeStabilityScore) * 0.3 +
        (100 - paymentReliabilityScore) * 0.2 +
        billDelayPenalty
    );

    return new FinancialProfile({
      avgMonthlyIncome,
      avgMonthlyExpense,
      savingsRatio,
      incomeStabilityScore,
      spendingDisciplineScore,
      paymentReliabilityScore,
      riskScore,
    });
  }
}

module.exports = FinancialAnalyzer;
