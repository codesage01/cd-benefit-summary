/**
 * calculator.js
 * Pure formula implementations for Part 1 and Part 2 benefit summaries.
 * All inputs are plain numbers; returns structured result objects.
 *
 * Negative conventions (per spec):
 *  - Lender's Credit: already stored negative in extractor
 *  - Aggregate Adjustment: already stored negative in extractor
 *  - Benefits (Cost): negative → borrower is SAVING money
 *  - Benefits (Escrow): positive → borrower RECEIVES money back
 */

/**
 * Part 1 — Savings Depicted by Cost (How Benefits Received)
 */
function calcPart1(fields) {
  const { sectionA, sectionB, sectionC, sectionE, lendersCredit } = fields;

  const sectionD       = sectionA + sectionB + sectionC;        // D = A + B + C
  const totalCostLoan  = sectionD + sectionE;                    // Total Cost of Loan
  const benefitsCost   = totalCostLoan + lendersCredit;          // + Lender's Credit (negative)

  return {
    sectionA,
    sectionB,
    sectionC,
    sectionD,
    sectionE,
    totalCostLoan,
    lendersCredit,
    benefitsCost,
  };
}

/**
 * Part 2 — Savings Depicted by Escrows & Payoff
 */
function calcPart2(fields) {
  const {
    loanAmount,
    cashToClose,
    payoffAmount,
    principalReduction,
    prepaidHOI,
    prepaidInterest,
    g01HOI,
    g02MI,
    g03PropertyTax,
    g04CityTax,
    aggregateAdj,
  } = fields;

  // Excess Amount over Payoff = Payoff + PrincipalReduction − LoanAmount
  const excessOverPayoff = payoffAmount + principalReduction - loanAmount;

  // Prepaid (Section F) = HOI premium + Prepaid Interest
  const prepaid = prepaidHOI + prepaidInterest;

  // Escrows (Section G) = 01 + 02 + 03 + 04 + Aggregate Adjustment (often negative)
  const escrows = g01HOI + g02MI + g03PropertyTax + g04CityTax + aggregateAdj;

  // Escrows + Prepaid
  const escrowsPlusPrepaid = escrows + prepaid;

  // Escrows + Prepaid + Excess Payoff
  const escrowsPlusPrepaidPlusExcess = escrowsPlusPrepaid + excessOverPayoff;

  // Benefits (Escrow) = (Escrows + Prepaid + Excess) − Cash to Close
  const benefitsEscrow = escrowsPlusPrepaidPlusExcess - cashToClose;

  return {
    loanAmount,
    payoffAmount,
    principalReduction,
    excessOverPayoff,
    prepaidHOI,
    prepaidInterest,
    prepaid,
    g01HOI,
    g02MI,
    g03PropertyTax,
    g04CityTax,
    aggregateAdj,
    escrows,
    escrowsPlusPrepaid,
    escrowsPlusPrepaidPlusExcess,
    cashToClose,
    benefitsEscrow,
  };
}
