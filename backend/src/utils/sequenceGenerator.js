const { calculateDaysDifference, getMonthKey, parseDate } = require("./dateUtils");

function createEmptyMonthBucket(monthKey) {
  return {
    monthKey,
    income: 0,
    expense: 0,
    billsPaid: 0,
    latePayments: 0,
  };
}

function sortMonthKeys(monthKeys = []) {
  return [...monthKeys].sort((left, right) => {
    const leftDate = new Date(`${left}-01T00:00:00`);
    const rightDate = new Date(`${right}-01T00:00:00`);
    return leftDate - rightDate;
  });
}

function generateSequence(transactions = [], bills = []) {
  const monthlyData = new Map();

  transactions.forEach((transaction) => {
    const monthKey = getMonthKey(transaction.date);

    if (!monthKey) {
      return;
    }

    const currentMonth = monthlyData.get(monthKey) || createEmptyMonthBucket(monthKey);
    const amount = Number(transaction.amount) || 0;
    const type = typeof transaction.type === "string"
      ? transaction.type.toLowerCase()
      : "";

    if (type === "credit") {
      currentMonth.income += amount;
    } else if (type === "debit") {
      currentMonth.expense += amount;
    }

    monthlyData.set(monthKey, currentMonth);
  });

  bills.forEach((bill) => {
    const dueDate = parseDate(bill.dueDate);
    const paymentDate = parseDate(bill.paymentDate);
    const referenceDate = paymentDate || dueDate;
    const monthKey = getMonthKey(referenceDate);

    if (!monthKey) {
      return;
    }

    const currentMonth = monthlyData.get(monthKey) || createEmptyMonthBucket(monthKey);
    const isPaid = Boolean(paymentDate) || String(bill.status || "").toLowerCase() === "paid";
    const isLate = dueDate && paymentDate && calculateDaysDifference(dueDate, paymentDate) > 0 && paymentDate > dueDate;

    if (isPaid) {
      currentMonth.billsPaid += 1;
    }

    if (isLate) {
      currentMonth.latePayments += 1;
    }

    monthlyData.set(monthKey, currentMonth);
  });

  return sortMonthKeys([...monthlyData.keys()])
    .slice(-6)
    .map((monthKey) => {
      const month = monthlyData.get(monthKey) || createEmptyMonthBucket(monthKey);
      return [
        Number(month.income) || 0,
        Number(month.expense) || 0,
        Number(month.billsPaid) || 0,
        Number(month.latePayments) || 0,
      ];
    });
}

module.exports = {
  generateSequence,
};
