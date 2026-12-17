// routes/printer.js - halaman Printer & pengaturan struk.
const express = require("express");
const { requireAuth } = require("./auth");
const pages = require("../views/pages");
const {
  getReceiptSettings,
  saveReceiptSettings
} = require("../lib/receiptSettings");

const router = express.Router();

const PRINTER_SCRIPTS =
  '<script src="/admin/public/escpos.js"></script>' +
  '<script src="/admin/public/printer.js"></script>' +
  '<script src="/admin/public/printer-settings.js"></script>';

// GET /admin/printer
router.get("/printer", requireAuth, async (req, res, next) => {
  try {
    const settings = await getReceiptSettings();
    res.send(
      pages.dashboardPage(
        req.user.username,
        "Printer",
        pages.printerPage(settings, "", req.query.saved === "1"),
        PRINTER_SCRIPTS
      )
    );
  } catch (err) {
    next(err);
  }
});

// POST /admin/printer/settings
router.post("/printer/settings", requireAuth, async (req, res, next) => {
  try {
    const name = String(req.body.store_name || "").trim();
    if (!name) {
      const settings = { ...(await getReceiptSettings()), ...req.body };
      return res.send(
        pages.dashboardPage(
          req.user.username,
          "Printer",
          pages.printerPage(settings, "Nama kedai wajib diisi."),
          PRINTER_SCRIPTS
        )
      );
    }
    await saveReceiptSettings(req.body);
    res.redirect("/admin/printer?saved=1");
  } catch (err) {
    next(err);
  }
});

module.exports = router;
