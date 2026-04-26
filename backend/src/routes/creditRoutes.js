const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const creditController = require("../controllers/CreditController");

const router = express.Router();
const uploadsDirectory = path.join(__dirname, "../../uploads");

// Configures CSV uploads for the credit analysis endpoint.
const storage = multer.diskStorage({
  destination(req, file, cb) {
    fs.mkdirSync(uploadsDirectory, { recursive: true });
    cb(null, uploadsDirectory);
  },
  filename(req, file, cb) {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniqueSuffix}-${file.originalname}`);
  },
});

const upload = multer({ storage });

router.post("/analyze", upload.single("file"), (req, res) =>
  creditController.analyzeUser(req, res)
);

module.exports = router;
