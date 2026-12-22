const { createBook, listBooks } = require("../services/book.service");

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

module.exports = { uploadBook, getBooks };