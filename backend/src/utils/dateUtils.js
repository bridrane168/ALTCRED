// Safely converts an input value into a valid JavaScript Date object.
function parseDate(dateString) {
  if (!dateString) {
    return null;
  }

  const parsedDate = new Date(dateString);
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
}

// Builds a stable YYYY-MM key for monthly grouping operations.
function getMonthKey(date) {
  const parsedDate = date instanceof Date ? date : parseDate(date);

  if (!parsedDate) {
    return "";
  }

  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");

  return `${year}-${month}`;
}

// Returns the absolute difference in days between two dates.
function calculateDaysDifference(date1, date2) {
  const firstDate = date1 instanceof Date ? date1 : parseDate(date1);
  const secondDate = date2 instanceof Date ? date2 : parseDate(date2);

  if (!firstDate || !secondDate) {
    return 0;
  }

  const millisecondsPerDay = 1000 * 60 * 60 * 24;
  const differenceInMilliseconds = Math.abs(secondDate - firstDate);

  return Math.floor(differenceInMilliseconds / millisecondsPerDay);
}

module.exports = {
  parseDate,
  getMonthKey,
  calculateDaysDifference,
};
