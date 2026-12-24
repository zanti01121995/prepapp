const { Router } = require("express");
const { requireAuth } = require("../middleware/auth");
const { uploadPdf } = require("../middleware/upload");
const { limitUse } = require("../middleware/limit");
const {
  uploadBook,
  getBooks,
  indexBookById,
  searchBookById
} = require("../controllers/book.controller");

const router = Router();

// requireAuth must come first: the upload middleware needs req.user.uid.
router.use(requireAuth);
router.post("/", limitUse("books"), uploadPdf, uploadBook);
router.get("/", getBooks);
router.post("/:id/index", indexBookById);
router.post("/:id/search", searchBookById);

module.exports = router;
