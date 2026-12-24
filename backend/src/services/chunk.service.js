// Splits a book into overlapping chunks, and remembers which pages each chunk came from.
//
// Why chunks? One embedding for a whole page mixes several topics, and one for the
// whole book is useless. Small pieces keep one idea each, so search can find them.
// Why overlap? An idea can sit on the border of two chunks; the overlap keeps it whole.
function chunkPages(pages, { size = 3000, overlap = 400 } = {}) {
  // 1. Glue all pages into one text and remember where each page starts.
  let full = "";
  const starts = [];
  for (const p of pages) {
    if (!p.text) continue;
    starts.push({ page: p.page, start: full.length });
    full += p.text + "\n\n";
  }

  // 2. Which page does a character position belong to?
  function pageAt(offset) {
    let page = starts.length ? starts[0].page : 1;
    for (const s of starts) {
      if (s.start <= offset) page = s.page;
      else break;
    }
    return page;
  }

  // 3. Slide a window over the text, ending each chunk at a sentence or word edge.
  const chunks = [];
  let start = 0;
  while (start < full.length) {
    let end = Math.min(start + size, full.length);
    if (end < full.length) {
      const window = full.slice(start, end);
      const floor = Math.floor(size * 0.6);
      const cut = Math.max(window.lastIndexOf(". "), window.lastIndexOf("\n"), window.lastIndexOf(" "));
      if (cut > floor) end = start + cut + 1;
    }

    const text = full.slice(start, end).trim();
    if (text) {
      chunks.push({
        index: chunks.length,
        text,
        pageStart: pageAt(start),
        pageEnd: pageAt(Math.max(start, end - 1)),
      });
    }

    if (end >= full.length) break;
    const next = end - overlap;
    start = next > start ? next : end; // always move forward
  }
  return chunks;
}

module.exports = { chunkPages };