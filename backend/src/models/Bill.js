// Data model representing a bill payment record.
class Bill {
  constructor({
    billType = "",
    amount = 0,
    dueDate = null,
    paymentDate = null,
    status = "pending",
  } = {}) {
    const normalizedAmount = Number(amount);

    this.billType = billType || "";
    this.amount = Number.isFinite(normalizedAmount) ? normalizedAmount : 0;
    this.dueDate = dueDate ? new Date(dueDate) : null;
    this.paymentDate = paymentDate ? new Date(paymentDate) : null;
    this.status = status || "pending";
  }
}

module.exports = Bill;
