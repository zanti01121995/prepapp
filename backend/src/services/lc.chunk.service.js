// The same job as chunk.service.js, done with LangChain's splitter.
const { RecursiveCharacterTextSplitter } = require("@langchain/textsplitters");

async function chunkPagesLC(pages, { size = 3000, overlap = 400 } = {}) {
  // 1. Glue the pages together, remembering where each page starts (same as before).
  let full = "";
  const starts = [];
  for (const p of pages) {
    if (!p.text) continue;
    starts.push({ page: p.page, start: full.length });
    full += p.text + "\n\n";
  }

  function pageAt(offset) {
    let page = starts.length ? starts[0].page : 1;
    for (const s of starts) {
      if (s.start <= offset) page = s.page;
      else break;
    }
    return page;
  }

  // 2. LangChain does the cutting. It tries paragraph breaks first, then lines,
  //    then spaces, so chunks end at natural edges.
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: size,
    chunkOverlap: overlap,
  });
    const docs = await splitter.createDocuments([full]);

  // 3. The JS splitter does not tell us where a chunk began, so we find it ourselves.
  //    Chunks come in order, so search forward from just after the previous start.
  let from = 0;
  return docs.map((d, i) => {
    let start = full.indexOf(d.pageContent, from);
    if (start === -1) start = from; // should not happen; stay safe
    from = start + 1;
    const end = start + d.pageContent.length - 1;
    return { index: i, text: d.pageContent, pageStart: pageAt(start), pageEnd: pageAt(Math.max(start, end)) };
  });
}

module.exports = { chunkPagesLC };