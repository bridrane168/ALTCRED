const fs = require("fs");
const path = require("path");

const ROOT_DIR = path.resolve(__dirname, "../../..");
const XGB_DATASET_PATH = path.join(ROOT_DIR, "xgboost_data.csv");
const MASTER_DATASET_PATH = path.join(ROOT_DIR, "master_dataset.csv");
const GRU_SEQUENCE_SCRIPT_PATH = path.join(ROOT_DIR, "gru_sequences_data.py");

const cache = {
  xgbRows: null,
  masterSequences: null,
  scriptSequences: null,
};

function parseCsv(filePath) {
  if (!fs.existsSync(filePath)) {
    return [];
  }

  const content = fs.readFileSync(filePath, "utf8").trim();

  if (!content) {
    return [];
  }

  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return [];
  }

  const headers = lines[0].split(",").map((header) => header.trim());

  return lines.slice(1).map((line) => {
    const values = line.split(",").map((value) => value.trim());
    return headers.reduce((row, header, index) => {
      row[header] = values[index];
      return row;
    }, {});
  });
}

function toNumber(value) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : 0;
}

function loadXgbRows() {
  if (cache.xgbRows) {
    return cache.xgbRows;
  }

  const rows = parseCsv(XGB_DATASET_PATH).map((row) => ({
    avgMonthlyIncome: toNumber(row.avgMonthlyIncome),
    avgMonthlyExpense: toNumber(row.avgMonthlyExpense),
    savingsRatio: toNumber(row.savingsRatio),
    incomeStabilityScore: toNumber(row.incomeStabilityScore),
    spendingDisciplineScore: toNumber(row.spendingDisciplineScore),
    paymentReliabilityScore: toNumber(row.paymentReliabilityScore),
    riskScore: toNumber(row.riskScore),
    creditScore: toNumber(row.creditScore),
  }));

  cache.xgbRows = rows;
  return rows;
}

function buildTargetFromSequence(sequence = []) {
  if (!Array.isArray(sequence) || sequence.length === 0) {
    return 0;
  }

  const averageIncome =
    sequence.reduce((sum, row) => sum + toNumber(row[0]), 0) / sequence.length;
  const averageExpense =
    sequence.reduce((sum, row) => sum + toNumber(row[1]), 0) / sequence.length;
  const averageBillsPaid =
    sequence.reduce((sum, row) => sum + toNumber(row[2]), 0) / sequence.length;
  const averageLatePayments =
    sequence.reduce((sum, row) => sum + toNumber(row[3]), 0) / sequence.length;

  const savingsRatio =
    averageIncome > 0 ? Math.max(0, (averageIncome - averageExpense) / averageIncome) : 0;
  const reliabilityRatio =
    averageBillsPaid / Math.max(averageBillsPaid + averageLatePayments, 1);

  return Math.max(
    0,
    Math.min(
      100,
      45 + savingsRatio * 35 + reliabilityRatio * 25 - averageLatePayments * 6
    )
  );
}

function loadMasterSequences() {
  if (cache.masterSequences) {
    return cache.masterSequences;
  }

  const rows = parseCsv(MASTER_DATASET_PATH).map((row) => ({
    userId: row.userId,
    month: row.month,
    income: toNumber(row.income),
    expense: toNumber(row.expense),
    billsPaid: toNumber(row.billsPaid),
    latePayments: toNumber(row.latePayments),
  }));

  const monthOrder = {
    Jan: 1,
    Feb: 2,
    Mar: 3,
    Apr: 4,
    May: 5,
    Jun: 6,
    Jul: 7,
    Aug: 8,
    Sep: 9,
    Oct: 10,
    Nov: 11,
    Dec: 12,
  };

  const grouped = rows.reduce((accumulator, row) => {
    if (!accumulator[row.userId]) {
      accumulator[row.userId] = [];
    }
    accumulator[row.userId].push(row);
    return accumulator;
  }, {});

  const sequences = Object.values(grouped)
    .map((userRows) =>
      userRows
        .sort((left, right) => (monthOrder[left.month] || 0) - (monthOrder[right.month] || 0))
        .map((row) => [row.income, row.expense, row.billsPaid, row.latePayments])
    )
    .filter((sequence) => sequence.length > 0)
    .map((sequence) => ({
      sequence,
      target: buildTargetFromSequence(sequence),
    }));

  cache.masterSequences = sequences;
  return sequences;
}

function loadScriptSequences() {
  if (cache.scriptSequences) {
    return cache.scriptSequences;
  }

  if (!fs.existsSync(GRU_SEQUENCE_SCRIPT_PATH)) {
    cache.scriptSequences = [];
    return cache.scriptSequences;
  }

  const fileContent = fs.readFileSync(GRU_SEQUENCE_SCRIPT_PATH, "utf8");
  const match = fileContent.match(/gru_sequences\s*=\s*(\[[\s\S]*?\n\])/);

  if (!match) {
    cache.scriptSequences = [];
    return cache.scriptSequences;
  }

  const normalizedText = match[1]
    .replace(/#.*$/gm, "")
    .replace(/\n/g, "")
    .replace(/\s+/g, " ");

  let sequences = [];

  try {
    sequences = Function(`"use strict"; return (${normalizedText});`)();
  } catch (error) {
    sequences = [];
  }

  cache.scriptSequences = Array.isArray(sequences)
    ? sequences.map((sequence) => ({
        sequence: Array.isArray(sequence) ? sequence : [],
        target: buildTargetFromSequence(sequence),
      }))
    : [];

  return cache.scriptSequences;
}

function loadGruReferenceSequences() {
  return [...loadMasterSequences(), ...loadScriptSequences()].filter(
    (entry) => Array.isArray(entry.sequence) && entry.sequence.length > 0
  );
}

module.exports = {
  loadGruReferenceSequences,
  loadXgbRows,
};
