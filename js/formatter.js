/**
 * formatter.js
 * Formatting utilities for dollar values and HTML table rows.
 */

/**
 * Format a number as a dollar string: "$1,234.56" or "($1,234.56)" for negatives.
 * @param {number} n
 * @returns {string}
 */
function formatDollar(n) {
  if (n === null || n === undefined || isNaN(n)) return "$0.00";
  const abs = Math.abs(n);
  const formatted = abs.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return n < 0 ? `($${formatted})` : `$${formatted}`;
}

/**
 * Build an HTML table row for the benefit summary.
 * @param {string} label
 * @param {number} value
 * @param {string} [rowClass] - optional extra CSS class
 * @returns {string}
 */
function buildRow(label, value, rowClass = "") {
  const isNeg = value < 0;
  const valueClass = isNeg ? "value negative" : "value positive";
  return `
    <tr class="${rowClass}">
      <td class="label">${label}</td>
      <td class="${valueClass}">${formatDollar(value)}</td>
    </tr>`;
}

/**
 * Build a highlighted subtotal / total row.
 */
function buildTotalRow(label, value, rowClass = "total-row") {
  const isNeg = value < 0;
  const valueClass = isNeg ? "value negative" : "value positive";
  return `
    <tr class="${rowClass}">
      <td class="label"><strong>${label}</strong></td>
      <td class="${valueClass} total-value"><strong>${formatDollar(value)}</strong></td>
    </tr>`;
}

/**
 * Build a section divider row (no value).
 */
function buildDividerRow(label) {
  return `
    <tr class="section-header">
      <td colspan="2">${label}</td>
    </tr>`;
}
