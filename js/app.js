/**
 * app.js
 * Main orchestrator — wires upload → parse → extract → calculate → render.
 */

// ── Init ──────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  initPdfJs(); // from parser.js

  const dropZone   = document.getElementById("drop-zone");
  const fileInput  = document.getElementById("file-input");
  const uploadBtn  = document.getElementById("upload-btn");
  const results    = document.getElementById("results");
  const statusMsg  = document.getElementById("status-msg");
  const errorBox   = document.getElementById("error-box");
  const loader     = document.getElementById("loader");

  // ── Drag & Drop ─────────────────────────────────────────────────────────
  dropZone.addEventListener("dragover", e => {
    e.preventDefault();
    dropZone.classList.add("dragging");
  });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragging"));
  dropZone.addEventListener("drop", e => {
    e.preventDefault();
    dropZone.classList.remove("dragging");
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  });

  // ── Click to upload ──────────────────────────────────────────────────────
  uploadBtn.addEventListener("click", () => fileInput.click());
  dropZone.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    if (fileInput.files[0]) handleFile(fileInput.files[0]);
  });

  // ── Main pipeline ────────────────────────────────────────────────────────
  async function handleFile(file) {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      showError("Please upload a PDF file.");
      return;
    }

    // Reset UI
    hideError();
    results.style.display = "none";
    loader.style.display  = "flex";
    statusMsg.textContent = `Parsing "${file.name}"…`;

    try {
      // 1. Parse PDF
      const parsed = await parsePDF(file);
      statusMsg.textContent = `Extracted ${parsed.numPages} pages. Analyzing fields…`;

      // 2. Extract fields
      const fields = extractFields(parsed);

      // 3. Calculate
      const part1 = calcPart1(fields);
      const part2 = calcPart2(fields);

      // 4. Render
      renderResults(file.name, fields, part1, part2);

      loader.style.display  = "none";
      results.style.display = "block";
      results.scrollIntoView({ behavior: "smooth" });

    } catch (err) {
      loader.style.display = "none";
      showError(`Error processing PDF: ${err.message}`);
      console.error(err);
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────
  function renderResults(filename, fields, p1, p2) {
    document.getElementById("file-label").textContent = filename;

    // ---- Part 1 table ----
    const p1TableBody = document.getElementById("part1-body");
    p1TableBody.innerHTML = [
      buildDividerRow("Loan Costs"),
      buildRow("Section A — Origination Charges",           p1.sectionA),
      buildRow("Section B — Services You Cannot Shop For",  p1.sectionB),
      buildRow("Section C — Services You Can Shop For",     p1.sectionC),
      buildTotalRow("Section D (A + B + C)",                p1.sectionD, "subtotal-row"),
      buildDividerRow("Other Costs"),
      buildRow("Section E — Taxes & Other Government Fees", p1.sectionE),
      buildTotalRow("Total Cost of Loan (D + E)",           p1.totalCostLoan, "subtotal-row"),
      buildDividerRow("Credits"),
      buildRow("Lender's Credit (negative = credit given)", p1.lendersCredit),
      buildTotalRow("Benefits (Cost) — negative = savings", p1.benefitsCost, "result-row"),
    ].join("");

    // Benefit badge
    const b1Badge = document.getElementById("benefit1-badge");
    b1Badge.textContent = formatDollar(p1.benefitsCost);
    b1Badge.className   = "benefit-badge " + (p1.benefitsCost < 0 ? "saving" : "cost");
    document.getElementById("benefit1-note").textContent =
      p1.benefitsCost < 0
        ? "Borrower saves this amount on closing costs."
        : "Net cost to borrower after lender credit.";

    // ---- Part 2 table ----
    const p2TableBody = document.getElementById("part2-body");
    const payoffDetail = fields.payoffAmounts.length > 1
      ? `<small>(${fields.payoffAmounts.map(v => formatDollar(v)).join(" + ")})</small>`
      : "";

    p2TableBody.innerHTML = [
      buildDividerRow("Loan & Payoff"),
      buildRow("Loan Amount",                               p2.loanAmount),
      buildRow(`Payoff Amount (all payoff lines) ${payoffDetail}`, p2.payoffAmount),
      buildRow("Principal Reduction to Consumer",           p2.principalReduction),
      buildTotalRow("Excess Amount over Payoff (Payoff + PrinRed − Loan)", p2.excessOverPayoff, "subtotal-row"),
      buildDividerRow("Section F — Prepaids"),
      buildRow("Homeowners Insurance Premium",              p2.prepaidHOI),
      buildRow("Prepaid Interest",                          p2.prepaidInterest),
      buildTotalRow("Prepaid (Section F)",                  p2.prepaid, "subtotal-row"),
      buildDividerRow("Section G — Initial Escrow Payment"),
      buildRow("01 Homeowner's Insurance / month",          p2.g01HOI),
      buildRow("02 Mortgage Insurance / month",             p2.g02MI),
      buildRow("03 Property Taxes / month",                 p2.g03PropertyTax),
      buildRow("04 City Property Tax / month",              p2.g04CityTax),
      buildRow("Aggregate Adjustment",                      p2.aggregateAdj),
      buildTotalRow("Escrows (Section G)",                  p2.escrows, "subtotal-row"),
      buildDividerRow("Combined"),
      buildTotalRow("Escrows + Prepaid",                    p2.escrowsPlusPrepaid, "subtotal-row"),
      buildTotalRow("Escrows + Prepaid + Excess Payoff",    p2.escrowsPlusPrepaidPlusExcess, "subtotal-row"),
      buildDividerRow("Cash to Close"),
      buildRow("Cash to Close (from Page 1)",               p2.cashToClose),
      buildTotalRow("Benefits (Escrow) = (E+P+Excess) − Cash to Close", p2.benefitsEscrow, "result-row"),
    ].join("");

    const b2Badge = document.getElementById("benefit2-badge");
    b2Badge.textContent = formatDollar(p2.benefitsEscrow);
    b2Badge.className   = "benefit-badge " + (p2.benefitsEscrow > 0 ? "saving" : "cost");
    document.getElementById("benefit2-note").textContent =
      p2.benefitsEscrow > 0
        ? "Borrower receives this amount back through escrows & payoff savings."
        : "Borrower owes net additional amount.";
  }

  // ── Helpers ──────────────────────────────────────────────────────────────
  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.style.display = "block";
    statusMsg.textContent = "";
  }
  function hideError() {
    errorBox.textContent = "";
    errorBox.style.display = "none";
  }
});
