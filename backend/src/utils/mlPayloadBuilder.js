function toNumber(value) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : 0;
}

function serializeTransaction(transaction = {}) {
  return {
    date: transaction.date ? new Date(transaction.date).toISOString() : null,
    amount: toNumber(transaction.amount),
    type: transaction.type || "",
    category: transaction.category || "",
    balanceAfter: toNumber(transaction.balanceAfter),
  };
}

function serializeBill(bill = {}) {
  return {
    billType: bill.billType || "",
    amount: toNumber(bill.amount),
    dueDate: bill.dueDate ? new Date(bill.dueDate).toISOString() : null,
    paymentDate: bill.paymentDate
      ? new Date(bill.paymentDate).toISOString()
      : null,
    status: bill.status || "",
  };
}

function buildMlPayload({
  user = {},
  financialProfile = {},
  creditScoreResult = {},
  loanEligibility = {},
  transactions = [],
  bills = [],
} = {}) {
  return {
    applicant: {
      userId: user.userId || "",
      name: user.name || "",
      jobType: user.jobType || "",
      salary: toNumber(user.salary),
      employmentDuration: toNumber(user.employmentDuration),
      dependents: toNumber(user.dependents),
    },
    structuredFeatures: {
      avgMonthlyIncome: toNumber(financialProfile.avgMonthlyIncome),
      avgMonthlyExpense: toNumber(financialProfile.avgMonthlyExpense),
      savingsRatio: toNumber(financialProfile.savingsRatio),
      incomeStabilityScore: toNumber(financialProfile.incomeStabilityScore),
      spendingDisciplineScore: toNumber(
        financialProfile.spendingDisciplineScore
      ),
      paymentReliabilityScore: toNumber(
        financialProfile.paymentReliabilityScore
      ),
      riskScore: toNumber(financialProfile.riskScore),
      ruleBasedCreditScore: toNumber(creditScoreResult.creditScore),
      ruleBasedConfidenceScore: toNumber(creditScoreResult.confidenceScore),
      maxLoanAmount: toNumber(loanEligibility.maxLoanAmount),
      safeEMI: toNumber(loanEligibility.safeEMI),
      disposableIncome: toNumber(loanEligibility.disposableIncome),
      transactionCount: Array.isArray(transactions) ? transactions.length : 0,
      billCount: Array.isArray(bills) ? bills.length : 0,
    },
    behavioralSequence: {
      transactions: Array.isArray(transactions)
        ? transactions.map(serializeTransaction)
        : [],
      bills: Array.isArray(bills) ? bills.map(serializeBill) : [],
    },
    metadata: {
      generatedAt: new Date().toISOString(),
      source: "alternate-credit-scoring-backend",
    },
  };
}

module.exports = {
  buildMlPayload,
};
