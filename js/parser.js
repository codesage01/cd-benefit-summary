/**
 * parser.js
 * Loads a PDF file using pdf.js and returns per-page text content.
 */

const PDFJS_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const PDFJS_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

/**
 * Ensure pdf.js is loaded (called once on startup via index.html script tag).
 * Sets the worker source.
 */
function initPdfJs() {
  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  }
}

/**
 * Parse a PDF File object and return a map: { pageNumber (1-based): fullPageText }
 * @param {File} file
 * @returns {Promise<{ pageTexts: string[], fullText: string }>}
 */
async function parsePDF(file) {
  if (!window.pdfjsLib) {
    throw new Error("pdf.js is not loaded. Please check your internet connection.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = window.pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pageTexts = [];
  const allLines = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();

    // Sort items by vertical position (y desc) then horizontal (x asc) for reading order
    const items = content.items.slice().sort((a, b) => {
      const yDiff = b.transform[5] - a.transform[5];
      if (Math.abs(yDiff) > 2) return yDiff;
      return a.transform[4] - b.transform[4];
    });

    const lines = items.map(item => item.str.trim()).filter(s => s.length > 0);
    const pageText = lines.join("\n");
    pageTexts.push(pageText);
    allLines.push(...lines);
  }

  return {
    pageTexts,           // Array indexed 0 = page 1
    fullText: allLines.join("\n"),
    numPages: pdf.numPages
  };
}
