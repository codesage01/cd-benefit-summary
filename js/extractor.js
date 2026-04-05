/**
 * extractor.js
 * Extracts all required field values from parsed CD PDF text.
 *
 * Strategy:
 *  - Search for label keywords near dollar amounts using line-by-line proximity.
 *  - parseMoney() handles $, commas, parentheses for negatives, and blank → 0.
 *  - All values default to 0 if not found (graceful degradation).
 */

// ─── Utility ─────────────────────────────────────────────────────────────────

/**
 * Parse a dollar string like "$1,234.56" or "(1,234.56)" or "-$1,234" into a number.
 * Returns 0 for blank / null / non-numeric.
 */
function parseMoney(str) {
  if (!str || typeof str !== "string") return 0;
  const cleaned = str.replace(/[$,\s]/g, "");
  if (!cleaned) return 0;
  // Handle parentheses as negative: (1234.56) → -1234.56
  const parenMatch = cleaned.match(/^\(([0-9.]+)\)$/);
  if (parenMatch) return -parseFloat(parenMatch[1]);
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

/**
 * Find the FIRST dollar amount (possibly on the same line or the next few lines)
 * that appears after a line containing the given keyword(s).
 *
 * @param {string[]} lines  - array of text lines from a page
 * @param {string|string[]} keywords - one keyword string or array of alternatives
 * @param {number} [windowSize=6] - how many lines ahead to search
 * @returns {number}
 */
function findAmount(lines, keywords, windowSize = 6) {
  const kwArray = Array.isArray(keywords) ? keywords : [keywords];
  const dollarPattern = /\$?([\d,]+\.?\d*|\(\d[\d,]*\.?\d*\))/;

  for (let i = 0; i < lines.length; i++) {
    const upper = lines[i].toUpperCase();
    const matched = kwArray.some(kw => upper.includes(kw.toUpperCase()));
    if (!matched) continue;

    // Check same line first
    const sameLineMatch = lines[i].match(dollarPattern);
    if (sameLineMatch) return parseMoney(sameLineMatch[0]);

    // Search window ahead
    for (let j = i + 1; j < Math.min(i + windowSize, lines.length); j++) {
      const ahead = lines[j];
      const m = ahead.match(dollarPattern);
      if (m) return parseMoney(m[0]);
      // Stop if we hit another section letter or header
      if (/^[A-J]\.\s/.test(ahead)) break;
    }
  }
  return 0;
}

/**
 * Find ALL dollar amounts on lines that contain a given keyword,
 * useful for summing multiple payoff entries.
 */
function findAllAmounts(lines, keyword, windowSize = 3) {
  const dollarPattern = /\$?([\d,]+\.?\d*)/g;
  const results = [];

  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].toUpperCase().includes(keyword.toUpperCase())) continue;

    // Gather from same line and a small window
    const searchLines = lines.slice(i, Math.min(i + windowSize, lines.length));
    const combined = searchLines.join(" ");
    let m;
    while ((m = dollarPattern.exec(combined)) !== null) {
      const val = parseMoney(m[0]);
      if (val > 0) { results.push(val); break; }
    }
    dollarPattern.lastIndex = 0;
  }
  return results;
}

// ─── Section-scoped extractor ─────────────────────────────────────────────────

/**
 * Extract lines within a named section of the CD text (e.g., between "A. Origination" and "B. Services").
 * Falls back to full page lines if section boundaries not found.
 */
function getSectionLines(lines, startPattern, endPattern) {
  let start = -1, end = lines.length;
  for (let i = 0; i < lines.length; i++) {
    if (start === -1 && startPattern.test(lines[i])) { start = i; continue; }
    if (start !== -1 && endPattern && endPattern.test(lines[i])) { end = i; break; }
  }
  return start !== -1 ? lines.slice(start, end) : lines;
}

// ─── Main extractor ────────────────────────────────────────────────────────────

/**
 * Extract all fields needed for Part 1 and Part 2 from the parsed PDF.
 *
 * @param {{ pageTexts: string[], fullText: string, numPages: number }} parsed
 * @returns {Object} fields
 */
function extractFields(parsed) {
  const { pageTexts, numPages } = parsed;

  // Helper: split a page text into lines
  const getLines = (pageIndex) =>
    pageIndex < pageTexts.length
      ? pageTexts[pageIndex].split("\n").map(l => l.trim()).filter(Boolean)
      : [];

  // ── Identify pages ──────────────────────────────────────────────────────
  // Page 1 usually has "Loan Amount" and "Cash to Close" summary table
  // Loan Costs pages (A,B,C), Other Costs (E,F,G), Section J (credits)
  // Payoffs page – search for "Payoff" across all pages

  const page1Lines = getLines(0);
  const allLines = [];
  for (let i = 0; i < pageTexts.length; i++) allLines.push(...getLines(i));

  // ── Part 1 — Page 2 (Loan Costs / Other Costs) ─────────────────────────
  // Find the page containing "A. Origination Charges"
  let loanCostPageLines = allLines; // fallback: search all
  for (let i = 0; i < pageTexts.length; i++) {
    if (/origination charges/i.test(pageTexts[i])) {
      loanCostPageLines = getLines(i);
      break;
    }
  }

  // Section A — Origination Charges total (look for label then subtotal)
  const sectionALines = getSectionLines(
    loanCostPageLines,
    /A\.\s*Origination/i,
    /B\.\s*Services/i
  );
  const sectionA = findAmount(sectionALines, ["Origination Charges", "Total Loan Costs", "A. Origination"], 10)
    || findAmount(loanCostPageLines, "A. Origination Charges", 10)
    || findAmount(loanCostPageLines, "Origination Charges", 8);

  // Section B — Services You Cannot Shop For
  const sectionBLines = getSectionLines(
    loanCostPageLines,
    /B\.\s*Services You Cannot/i,
    /C\.\s*Services You Can/i
  );
  const sectionB = findAmount(sectionBLines, ["Services You Cannot Shop"], 10)
    || findAmount(loanCostPageLines, "Services You Cannot Shop For", 8);

  // Section C — Services You Can Shop For
  const sectionCLines = getSectionLines(
    loanCostPageLines,
    /C\.\s*Services You Can/i,
    /D\.\s*TOTAL|Other Costs/i
  );
  const sectionC = findAmount(sectionCLines, ["Services You Can Shop"], 10)
    || findAmount(loanCostPageLines, "Services You Can Shop For", 8);

  // Section E — Taxes and Other Government Fees
  const sectionE = findAmount(allLines, "Taxes and Other Government Fees", 8)
    || findAmount(allLines, "E. Taxes", 8);

  // Lender's Credit — Section J (other credits)
  // Often labeled "Lender Credits" or "Lender's Credit" — store as NEGATIVE per spec
  let lendersCredit = 0;
  {
    // Try to find in context of section J or credits table
    const jLines = getSectionLines(allLines, /J\.\s*(Other Credits|Lender)/i, /K\.|Total/i);
    let raw = findAmount(jLines, ["Lender Credit", "Lender's Credit"], 5)
      || findAmount(allLines, "Lender Credits", 5)
      || findAmount(allLines, "Lender's Credit", 5);
    // Raw from PDF is usually positive — negate per spec
    lendersCredit = raw > 0 ? -raw : raw;
  }

  // ── Part 2 ──────────────────────────────────────────────────────────────
  // Loan Amount — Page 1 summary
  const loanAmount = findAmount(page1Lines, "Loan Amount", 6)
    || findAmount(allLines, "Loan Amount", 4);

  // Cash to Close — Page 1
  const cashToClose = findAmount(page1Lines, "Cash to Close", 6)
    || findAmount(allLines, "Cash to Close", 4);

  // Payoff Amount — Find payoffs page (search all pages for "Payoff to")
  let payoffPageLines = [];
  for (let i = 0; i < pageTexts.length; i++) {
    if (/payoff\s+to/i.test(pageTexts[i]) || /payoffs\s+and\s+payments/i.test(pageTexts[i])) {
      payoffPageLines = getLines(i);
      break;
    }
  }
  if (payoffPageLines.length === 0) payoffPageLines = allLines; // fallback

  const payoffAmounts = findAllAmounts(payoffPageLines, "Payoff to", 4);
  const payoffAmount = payoffAmounts.reduce((a, b) => a + b, 0);

  // Principal Reduction — separate line item
  const principalReduction = findAmount(payoffPageLines, "Principal Reduction", 6)
    || findAmount(allLines, "Principal Reduction", 5);

  // Prepaid (Section F) = Homeowners Insurance + Prepaid Interest
  const sectionFLines = getSectionLines(allLines, /F\.\s*Prepaids/i, /G\.\s*Initial/i);
  const prepaidHOI = findAmount(sectionFLines, ["Homeowner", "Home Owner", "Hazard Insurance", "Insurance Premium"], 5)
    || findAmount(allLines, "Homeowner", 4);
  const prepaidInterest = findAmount(sectionFLines, ["Prepaid Interest", "Per Diem", "Daily Interest"], 5)
    || findAmount(allLines, "Prepaid Interest", 5);

  // Escrows (Section G)
  const sectionGLines = getSectionLines(allLines, /G\.\s*Initial Escrow/i, /H\.\s*Other|I\.\s*|J\./i);
  const g01HOI = findAmount(sectionGLines, ["01 Homeowner", "Homeowner's Insurance", "Homeowners Insurance per month"], 5)
    || findAmount(sectionGLines, "Homeowner", 4);
  const g02MI  = findAmount(sectionGLines, ["02 Mortgage Insurance", "Mortgage Insurance per month"], 5)
    || findAmount(sectionGLines, "Mortgage Insurance", 4);
  const g03PropertyTax = findAmount(sectionGLines, ["03 Property Tax", "Property Taxes per month"], 5)
    || findAmount(sectionGLines, "Property Tax", 4);
  const g04CityTax = findAmount(sectionGLines, ["04 City Property Tax", "City Property", "City Tax"], 5);

  // Aggregate Adjustment — often negative, handle specially
  let aggregateAdj = 0;
  {
    for (let i = 0; i < sectionGLines.length; i++) {
      if (/aggregate/i.test(sectionGLines[i])) {
        // Look for negative: "(123.45)" or "-123.45"
        const combined = sectionGLines.slice(i, Math.min(i + 4, sectionGLines.length)).join(" ");
        const negMatch = combined.match(/\((\d[\d,.]*)\)/);
        const posMatch = combined.match(/-?\$?([\d,]+\.?\d*)/);
        if (negMatch) { aggregateAdj = -parseMoney(negMatch[1]); break; }
        if (posMatch) { aggregateAdj = parseMoney(posMatch[0]); break; }
      }
    }
  }

  return {
    // Part 1
    sectionA,
    sectionB,
    sectionC,
    sectionE,
    lendersCredit,

    // Part 2
    loanAmount,
    cashToClose,
    payoffAmount,
    payoffAmounts,       // array of individual payoff line items
    principalReduction,
    prepaidHOI,
    prepaidInterest,
    g01HOI,
    g02MI,
    g03PropertyTax,
    g04CityTax,
    aggregateAdj,
  };
}
