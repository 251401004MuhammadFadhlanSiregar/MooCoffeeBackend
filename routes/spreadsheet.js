
const express = require("express");
const router = express.Router();

const { getSpreadsheetData } = require("../spreadsheet");
const { requireAuth } = require("./auth");

// Endpoint khusus admin yang sudah login.
router.get("/", requireAuth, async function (req, res) {
  try {
    const data = await getSpreadsheetData();

    res.json({
      success: true,
      message: "Data spreadsheet berhasil diambil.",
      data: data
    });
  } catch (error) {
    console.error("Gagal mengambil data spreadsheet:", error.message);

    res.status(500).json({
      success: false,
      message: "Gagal mengambil data spreadsheet."
    });
  }
});

module.exports = router;
