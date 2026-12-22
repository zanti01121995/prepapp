const { Router } = require("express");
const { requireAuth } = require("../middleware/auth");
const { uploadPdf } = require("../middleware/upload");
const { uploadBook, getBooks } = require("../controllers/book.controller");

const router = Router();

router.use(requireAuth);
router.post("/", uploadPdf, uploadBook);
router.get("/", getBooks);

module.exports = router;