const fs = require("fs");
async function extractPages(filePath) {
  const data = new Uint8Array(fs.readFileSync(filePath));
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data, verbosity: 0 }).promise;
    const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    const text = content.items.map((item) => item.str).join(" ").trim();
    pages.push({ page: n, text });
  }
  return pages; 
}
module.exports = { extractPages };