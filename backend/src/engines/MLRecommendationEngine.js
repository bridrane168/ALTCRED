const { getXGBScore } = require("../services/xgbService");
const { getGRUScore } = require("../services/gruService");

// Generates ML-driven what-if recommendations and sequence insights.
class MLRecommendationEngine {
  toNumber(value) {
    const numericValue = Number(value);
    return Number.isFinite(numericValue) ? numericValue : 0;
  }

  isImprovement(baseScore, updatedScore) {
    return Number.isFinite(baseScore) && Number.isFinite(updatedScore)
      ? updatedScore > baseScore
      : Number.isFinite(updatedScore);
  }

  formatScore(score) {
    const numericScore = Number(score);
    return Number.isFinite(numericScore) ? Math.round(numericScore * 100) / 100 : 0;
  }

  describeImprovement(delta) {
    const numericDelta = this.toNumber(delta);

    if (numericDelta >= 25) {
      return "strong";
    }

    if (numericDelta >= 10) {
      return "moderate";
    }

    return "small";
  }

  addUnique(messages, message) {
    if (!message || messages.includes(message)) {
      return;
    }

    messages.push(message);
  }

  cloneSequence(sequence = []) {
    return Array.isArray(sequence) ? sequence.map((row) => [...row]) : [];
  }

  buildScenarioDefinitions(baseFeatures = [], baseSequence = []) {
    const reducedExpensesFeatures = [...baseFeatures];
    reducedExpensesFeatures[1] = Math.max(0, this.toNumber(baseFeatures[1]) * 0.9);
    reducedExpensesFeatures[2] = Math.min(
      1,
      this.toNumber(baseFeatures[2]) + 0.08
    );
    reducedExpensesFeatures[4] = Math.min(
      100,
      this.toNumber(baseFeatures[4]) + 10
    );
    reducedExpensesFeatures[6] = Math.max(
      0,
      this.toNumber(baseFeatures[6]) - 8
    );

    const reducedExpensesSequence = this.cloneSequence(baseSequence).map((row) => {
      const updatedRow = [...row];
      updatedRow[1] = Math.max(0, this.toNumber(updatedRow[1]) * 0.9);
      return updatedRow;
    });

    const improvedSavingsFeatures = [...baseFeatures];
    improvedSavingsFeatures[2] = Math.min(
      1,
      this.toNumber(baseFeatures[2]) + 0.15
    );
    improvedSavingsFeatures[4] = Math.min(
      100,
      this.toNumber(baseFeatures[4]) + 6
    );
    improvedSavingsFeatures[6] = Math.max(
      0,
      this.toNumber(baseFeatures[6]) - 5
    );

    const improvedSavingsSequence = this.cloneSequence(baseSequence).map((row) => {
      const updatedRow = [...row];
      updatedRow[0] = Math.max(0, this.toNumber(updatedRow[0]) * 1.05);
      updatedRow[1] = Math.max(0, this.toNumber(updatedRow[1]) * 0.95);
      return updatedRow;
    });

    const reducedLatePaymentsFeatures = [...baseFeatures];
    reducedLatePaymentsFeatures[5] = Math.min(
      100,
      this.toNumber(baseFeatures[5]) + 15
    );
    reducedLatePaymentsFeatures[6] = Math.max(
      0,
      this.toNumber(baseFeatures[6]) - 10
    );

    const reducedLatePaymentsSequence = this.cloneSequence(baseSequence).map((row) => {
      const updatedRow = [...row];
      updatedRow[2] = Math.max(this.toNumber(updatedRow[2]), this.toNumber(updatedRow[2]) + 1);
      updatedRow[3] = Math.max(0, this.toNumber(updatedRow[3]) - 1);
      return updatedRow;
    });

    const stabilizedIncomeFeatures = [...baseFeatures];
    stabilizedIncomeFeatures[0] = Math.max(
      0,
      this.toNumber(baseFeatures[0]) * 1.03
    );
    stabilizedIncomeFeatures[3] = Math.min(
      100,
      this.toNumber(baseFeatures[3]) + 12
    );
    stabilizedIncomeFeatures[6] = Math.max(
      0,
      this.toNumber(baseFeatures[6]) - 6
    );

    const stabilizedIncomeSequence = this.cloneSequence(baseSequence).map(
      (row, index, sequence) => {
        const updatedRow = [...row];
        const averageIncome =
          sequence.reduce((sum, currentRow) => sum + this.toNumber(currentRow[0]), 0) /
          Math.max(sequence.length, 1);
        updatedRow[0] =
          index === sequence.length - 1
            ? Math.max(this.toNumber(updatedRow[0]), averageIncome)
            : this.toNumber(updatedRow[0]);
        return updatedRow;
      }
    );

    return [
      {
        key: "reduce-expenses",
        label: "reduce expenses",
        features: reducedExpensesFeatures,
        sequence: reducedExpensesSequence,
      },
      {
        key: "improve-savings",
        label: "improve savings",
        features: improvedSavingsFeatures,
        sequence: improvedSavingsSequence,
      },
      {
        key: "reduce-late-payments",
        label: "reduce late payments",
        features: reducedLatePaymentsFeatures,
        sequence: reducedLatePaymentsSequence,
      },
      {
        key: "stabilize-income",
        label: "stabilize monthly income",
        features: stabilizedIncomeFeatures,
        sequence: stabilizedIncomeSequence,
      },
    ];
  }

  async simulateScenario(scenario = {}, baseXgbScore, baseGruScore) {
    const [updatedXgbScore, updatedGruScore] = await Promise.all([
      getXGBScore(scenario.features),
      getGRUScore(scenario.sequence),
    ]);

    const messages = [];

    if (this.isImprovement(baseXgbScore, updatedXgbScore)) {
      const uplift = this.describeImprovement(updatedXgbScore - baseXgbScore);
      messages.push(
        `If you ${scenario.label}, XGBoost expects a ${uplift} improvement in your structured credit outlook.`
      );
    }

    if (this.isImprovement(baseGruScore, updatedGruScore)) {
      const uplift = this.describeImprovement(updatedGruScore - baseGruScore);
      messages.push(
        `If you ${scenario.label}, GRU sequence analysis expects a ${uplift} improvement in behavioral repayment quality.`
      );
    }

    return messages;
  }

  detectIncreasingExpenses(sequence = []) {
    if (!Array.isArray(sequence) || sequence.length < 3) {
      return null;
    }

    const expenses = sequence.map((row) => this.toNumber(row[1]));
    const increasingMonths = expenses.slice(1).filter((value, index) => value > expenses[index]);

    if (increasingMonths.length >= Math.ceil((expenses.length - 1) * 0.6)) {
      return "GRU indicates an increasing expense pattern across recent months.";
    }

    return null;
  }

  detectFrequentLatePayments(sequence = []) {
    if (!Array.isArray(sequence) || sequence.length === 0) {
      return null;
    }

    const latePaymentMonths = sequence.filter(
      (row) => this.toNumber(row[3]) > 0
    ).length;
    const totalLatePayments = sequence.reduce(
      (sum, row) => sum + this.toNumber(row[3]),
      0
    );

    if (latePaymentMonths >= 2 || totalLatePayments >= 3) {
      return "GRU detected frequent late-payment behavior in the recent sequence.";
    }

    return null;
  }

  detectUnstableIncome(sequence = []) {
    if (!Array.isArray(sequence) || sequence.length < 3) {
      return null;
    }

    const incomes = sequence.map((row) => this.toNumber(row[0]));
    const averageIncome =
      incomes.reduce((sum, value) => sum + value, 0) / incomes.length;

    if (averageIncome <= 0) {
      return "GRU found limited income consistency in the available monthly sequence.";
    }

    const variance =
      incomes.reduce((sum, value) => {
        const difference = value - averageIncome;
        return sum + difference * difference;
      }, 0) / incomes.length;
    const coefficientOfVariation = Math.sqrt(variance) / averageIncome;

    if (coefficientOfVariation > 0.25) {
      return "GRU suggests income is unstable across the last six months.";
    }

    return null;
  }

  detectExpensePressure(sequence = []) {
    if (!Array.isArray(sequence) || sequence.length === 0) {
      return null;
    }

    const monthsAboveIncome = sequence.filter(
      (row) => this.toNumber(row[1]) >= this.toNumber(row[0])
    ).length;

    if (monthsAboveIncome >= Math.ceil(sequence.length / 2)) {
      return "Behavioral analysis shows expenses matching or exceeding income in many recent months.";
    }

    return null;
  }

  detectLowSavingsBuffer(sequence = []) {
    if (!Array.isArray(sequence) || sequence.length === 0) {
      return null;
    }

    const averageIncome =
      sequence.reduce((sum, row) => sum + this.toNumber(row[0]), 0) /
      sequence.length;
    const averageExpense =
      sequence.reduce((sum, row) => sum + this.toNumber(row[1]), 0) /
      sequence.length;
    const savingsRatio =
      averageIncome > 0 ? (averageIncome - averageExpense) / averageIncome : 0;

    if (savingsRatio < 0.1) {
      return "Recent sequence behavior suggests a very thin savings buffer after monthly spending.";
    }

    return null;
  }

  detectLatePaymentRecovery(sequence = []) {
    if (!Array.isArray(sequence) || sequence.length < 4) {
      return null;
    }

    const latePayments = sequence.map((row) => this.toNumber(row[3]));
    const firstHalf =
      latePayments.slice(0, Math.floor(latePayments.length / 2)).reduce((sum, value) => sum + value, 0);
    const secondHalf =
      latePayments.slice(Math.floor(latePayments.length / 2)).reduce((sum, value) => sum + value, 0);

    if (firstHalf > 0 && secondHalf < firstHalf) {
      return "Late-payment pressure appears to be easing in the more recent part of the sequence.";
    }

    return null;
  }

  generateBehavioralRecommendations(sequence = []) {
    const recommendations = [];

    if (!Array.isArray(sequence) || sequence.length === 0) {
      return recommendations;
    }

    const averageIncome =
      sequence.reduce((sum, row) => sum + this.toNumber(row[0]), 0) /
      sequence.length;
    const averageExpense =
      sequence.reduce((sum, row) => sum + this.toNumber(row[1]), 0) /
      sequence.length;
    const latePaymentMonths = sequence.filter(
      (row) => this.toNumber(row[3]) > 0
    ).length;

    if (averageIncome > 0 && averageExpense / averageIncome > 0.75) {
      this.addUnique(
        recommendations,
        "AI suggests reducing recurring monthly expenses because the recent expense-to-income burden is suppressing behavioral strength."
      );
    }

    if (latePaymentMonths >= 2) {
      this.addUnique(
        recommendations,
        "AI suggests prioritizing on-time bill clearance over new borrowing because repeated late-payment months are a strong negative behavioral signal."
      );
    }

    if (averageIncome > 0 && (averageIncome - averageExpense) / averageIncome < 0.15) {
      this.addUnique(
        recommendations,
        "AI suggests building a larger monthly surplus before loan application, since recent sequence data shows limited residual cash after spending."
      );
    }

    return recommendations;
  }

  generateGruInsights(sequence = []) {
    return [
      this.detectIncreasingExpenses(sequence),
      this.detectFrequentLatePayments(sequence),
      this.detectUnstableIncome(sequence),
      this.detectExpensePressure(sequence),
      this.detectLowSavingsBuffer(sequence),
      this.detectLatePaymentRecovery(sequence),
    ].filter(Boolean);
  }

  async generateRecommendations({
    baseFeatures = [],
    baseSequence = [],
    xgbScore = null,
    gruScore = null,
  } = {}) {
    const scenarios = this.buildScenarioDefinitions(baseFeatures, baseSequence);
    const scenarioMessages = await Promise.all(
      scenarios.map((scenario) =>
        this.simulateScenario(scenario, xgbScore, gruScore)
      )
    );
    const behavioralRecommendations =
      this.generateBehavioralRecommendations(baseSequence);

    return {
      mlRecommendations: [
        ...scenarioMessages.flat().filter(Boolean),
        ...behavioralRecommendations,
      ].filter(Boolean),
      gruInsights: this.generateGruInsights(baseSequence),
    };
  }
}

module.exports = MLRecommendationEngine;
