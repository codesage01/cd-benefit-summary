# CD Benefit Summary — Closing Disclosure Analyzer

A **browser-based** tool that accepts any Closing Disclosure (CD) PDF and computes two benefit summaries step by step:

- **Part 1** — Savings Depicted by Cost (Sections A + B + C + D + E, Lender's Credit)
- **Part 2** — Savings Depicted by Escrows & Payoff (Sections F + G, Payoff lines, Cash to Close)

---

## ▶️ How to Run

No installation required. No server required.

1. **Clone or download** this repository:
   ```bash
   git clone https://github.com/<your-username>/cd-benefit-summary.git
   cd cd-benefit-summary
   ```

2. **Open `index.html`** in any modern browser (Chrome or Edge recommended):
   - **Windows**: Double-click `index.html`, or right-click → Open With → Chrome
   - **Mac/Linux**: `open index.html` or `xdg-open index.html`

3. **Upload your CD PDF** by dragging it onto the drop zone or clicking "Choose PDF File".

4. **View the results** — both Part 1 and Part 2 summaries render instantly.

> ℹ️ An internet connection is required for the first load only (to fetch Google Fonts and pdf.js from CDN).

---

## 📁 Project Structure

```
cd-benefit-summary/
├── index.html          # Single-page app shell
├── style.css           # Premium dark glassmorphism theme
├── js/
│   ├── parser.js       # PDF text extraction (pdf.js wrapper)
│   ├── extractor.js    # Field extraction from CD text
│   ├── calculator.js   # Pure formula implementations
│   ├── formatter.js    # Dollar formatting & HTML row builders
│   └── app.js          # Main orchestrator (upload → compute → render)
└── README.md
```

---

## 🧮 Formulas Used

### Part 1 — Savings by Cost

| Step | Formula |
|------|---------|
| Section D | A + B + C |
| Total Cost of Loan | D + E |
| Benefits (Cost) | Total Cost of Loan + Lender's Credit |

> A **negative** Benefits (Cost) means the borrower is saving money.

### Part 2 — Savings by Escrows & Payoff

| Step | Formula |
|------|---------|
| Excess Amount over Payoff | Payoff Amount + Principal Reduction − Loan Amount |
| Prepaid (F) | Homeowners Insurance Premium + Prepaid Interest |
| Escrows (G) | G01 + G02 + G03 + G04 + Aggregate Adjustment |
| Escrows + Prepaid | Escrows (G) + Prepaid (F) |
| Escrows + Prepaid + Excess | (Escrows + Prepaid) + Excess Amount over Payoff |
| Benefits (Escrow) | (Escrows + Prepaid + Excess) − Cash to Close |

> A **positive** Benefits (Escrow) means the borrower receives money back.

---

## ⚠️ Assumptions & Edge Case Handling

| Scenario | Handling |
|----------|---------|
| Missing field / blank | Defaults to `$0.00`, calculation proceeds |
| Lender's Credit | Extracted as positive from PDF, then **negated** per spec |
| Aggregate Adjustment | Parsed from parentheses `( )` notation → stored as negative |
| Multiple payoff lines | All `Payoff to…` entries are **summed** per spec |
| Non-PDF file upload | Error displayed; extraction skipped |
| Zero Principal Reduction | Treated as `$0.00`; does not break formula |

---

## 🔧 Tech Stack

| Layer | Technology |
|-------|-----------|
| UI | Vanilla HTML + CSS (no framework) |
| PDF Parsing | [pdf.js 3.11.174](https://mozilla.github.io/pdf.js/) via CDN |
| Logic | Vanilla JavaScript (ES2020+) |
| Fonts | Inter + JetBrains Mono (Google Fonts) |

---

## 🧪 Verifying Against Sample Results

1. Obtain the sample CD PDF from the assignment.
2. Upload it to the tool.
3. Compare each extracted field and computed total against the sample results page.

Expected validation points:
- Section A, B, C values match the CD's Loan Costs table
- Lender's Credit appears as a negative number
- All payoff amounts are summed (not just the first one)
- Aggregate Adjustment is subtracted (negative) from Section G total

---

## 📜 License

MIT
