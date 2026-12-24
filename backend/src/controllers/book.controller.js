const { createBook, listBooks } = require("../services/book.service");
const { indexBook } = require("../services/index.service");
const { searchBook } = require("../services/retrieve.service");

async function uploadBook(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Attach a PDF in the 'file' field" });
    }
    const book = await createBook(req.user.uid, req.file);
    res.status(201).json({ success: true, book });
  } catch (err) {
    next(err);
  }
}

async function getBooks(req, res, next) {
  try {
    const books = await listBooks(req.user.uid);
    res.json({ success: true, books });
  } catch (err) {
    next(err);  
  }
}

async function indexBookById(req, res, next) {
  try {
    const result = await indexBook(req.user.uid, req.params.id);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

async function searchBookById(req, res, next) {
  try {
    const { query, k } = req.body;
    const results = await searchBook(req.user.uid, req.params.id, query, k);
    res.json({ success: true, results });
  } catch (err) {
    next(err);
  }
}

module.exports = { uploadBook, getBooks, indexBookById, searchBookById };