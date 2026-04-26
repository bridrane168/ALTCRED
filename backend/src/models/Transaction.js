// Data model representing a financial transaction entry.
class Transaction {
  constructor({
    date = null,
    amount = 0,
    type = "",
    category = "",
    balanceAfter = 0,
  } = {}) {
    const normalizedAmount = Number(amount);
    const normalizedBalanceAfter = Number(balanceAfter);

    this.date = date || null;
    this.amount = Number.isFinite(normalizedAmount) ? normalizedAmount : 0;
    this.type = typeof type === "string" ? type.toLowerCase() : "";
    this.category = category || "";
    this.balanceAfter = Number.isFinite(normalizedBalanceAfter)
      ? normalizedBalanceAfter
      : 0;
  }
}

module.exports = Transaction;
