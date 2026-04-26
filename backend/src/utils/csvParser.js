const fs = require("fs");
const csv = require("csv-parser");
const Transaction = require("../models/Transaction");
const Bill = require("../models/Bill");
const { parseDate } = require("./dateUtils");

// Checks whether a CSV row contains any meaningful value.
function isEmptyRow(row) {
  if (!row || typeof row !== "object") {
    return true;
  }

  return Object.values(row).every((value) => {
    if (value === null || value === undefined) {
      return true;
    }

    return String(value).trim() === "";
  });
}

// Determines whether a row matches the transaction CSV structure.
function isTransactionRow(row) {
  return (
    Object.prototype.hasOwnProperty.call(row, "date") ||
    Object.prototype.hasOwnProperty.call(row, "type") ||
    Object.prototype.hasOwnProperty.call(row, "category") ||
    Object.prototype.hasOwnProperty.call(row, "balanceAfter")
  );
}

// Determines whether a row matches the bill CSV structure.
function isBillRow(row) {
  return (
    Object.prototype.hasOwnProperty.call(row, "billType") ||
    Object.prototype.hasOwnProperty.call(row, "dueDate") ||
    Object.prototype.hasOwnProperty.call(row, "paymentDate") ||
    Object.prototype.hasOwnProperty.call(row, "status")
  );
}

// Safely parses a transaction or bill CSV file into model objects.
function parseCSV(filePath) {
  return new Promise((resolve) => {
    const result = {
      transactions: [],
      bills: [],
    };

    try {
      if (!filePath || !fs.existsSync(filePath)) {
        resolve(result);
        return;
      }

      fs.createReadStream(filePath)
        .on("error", () => resolve(result))
        .pipe(csv())
        .on("data", (row) => {
          try {
            if (isEmptyRow(row)) {
              return;
            }

            const isTransaction = isTransactionRow(row);
            const isBill = isBillRow(row);

            if (isTransaction) {
              result.transactions.push(
                new Transaction({
                  date: parseDate(row.date),
                  amount: Number(row.amount),
                  type: row.type,
                  category: row.category || "",
                  balanceAfter: Number(row.balanceAfter),
                })
              );
            }

            if (isBill) {
              result.bills.push(
                new Bill({
                  billType: row.billType || "",
                  amount: Number(row.amount),
                  dueDate: parseDate(row.dueDate),
                  paymentDate: parseDate(row.paymentDate),
                  status: row.status || "pending",
                })
              );
            }
          } catch (error) {
            return;
          }
        })
        .on("end", () => resolve(result))
        .on("error", () => resolve({ transactions: [], bills: [] }));
    } catch (error) {
      resolve(result);
    }
  });
}

module.exports = {
  parseCSV,
};
