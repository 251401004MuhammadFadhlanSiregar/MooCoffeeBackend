
const express = require("express");
const router = express.Router();

const {
  getSpreadsheetData,
  sendSpreadsheetData
} = require("../spreadsheet");

const { requireAuth } = require("./auth");
const { pool } = require("../db");

// Mengambil data Spreadsheet
router.get("/", requireAuth, async function (req, res) {
  try {
    const data = await getSpreadsheetData();

    res.json({
      success: true,
      message: "Data spreadsheet berhasil diambil.",
      data
    });
  } catch (error) {
    console.error("Gagal mengambil data spreadsheet:", error.message);

    res.status(500).json({
      success: false,
      message: "Gagal mengambil data spreadsheet."
    });
  }
});

// Mengirim data ke Spreadsheet
router.post("/", requireAuth, async function (req, res) {
  try {
    const { action, data } = req.body;

    const allowedActions = [
      "addMenu",
      "updateMenu",
      "updateAvailability",
      "recordTransaction"
    ];

    if (!allowedActions.includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Aksi tidak valid."
      });
    }

    const result = await sendSpreadsheetData(action, data);

    res.json(result);

  } catch (error) {
    console.error("Gagal mengirim data spreadsheet:", error.message);

    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Sinkronisasi Spreadsheet ke MySQL
router.post("/sync", requireAuth, async function (req, res) {
  let connection;

  try {
    const spreadsheetData = await getSpreadsheetData();
    const menu = spreadsheetData.menu;

    if (!Array.isArray(menu) || menu.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Data menu Spreadsheet kosong."
      });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    await connection.query(
      "UPDATE menu_items SET is_available = 0 WHERE spreadsheet_id IS NULL"
    );

    for (const item of menu) {
      const spreadsheetId = String(item["ID Produk"] || "").trim();
      const name = String(item["Nama Produk"] || "").trim();
      const category = String(item["Kategori"] || "").trim();

      const price = Number(item["Harga"]) || 0;
      const cold = item["Harga Cold"] === "" ? null : Number(item["Harga Cold"]);
      const hot = item["Harga Hot"] === "" ? null : Number(item["Harga Hot"]);
      const stock = Number(item["Stok"]);

      if (
        !spreadsheetId ||
        !name ||
        !category ||
        !Number.isFinite(stock) ||
        stock < 0
      ) {
        throw new Error("Ada data menu Spreadsheet yang tidak valid.");
      }

      await connection.query(
        `INSERT INTO menu_items
          (spreadsheet_id, name, category, price, harga_cold, harga_hot, stock, is_available)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
          name = VALUES(name),
          category = VALUES(category),
          price = VALUES(price),
          harga_cold = VALUES(harga_cold),
          harga_hot = VALUES(harga_hot),
          stock = VALUES(stock),
          is_available = VALUES(is_available)`,
        [
          spreadsheetId,
          name,
          category,
          price,
          Number.isFinite(cold) ? cold : null,
          Number.isFinite(hot) ? hot : null,
          stock,
          stock > 0 ? 1 : 0
        ]
      );
    }

    await connection.commit();

    res.json({
      success: true,
      message: `${menu.length} menu berhasil disinkronkan ke MySQL.`
    });

  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Sinkronisasi Spreadsheet gagal:", error.message);

    res.status(500).json({
      success: false,
      message: "Sinkronisasi gagal. Data MySQL tidak disimpan."
    });

  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// Menerima perubahan stok dari Google Spreadsheet ke MySQL
router.post("/sync-stock-from-sheet", async function (req, res) {
  let connection;

  try {
    const token = req.headers["x-sync-token"];
    const envToken = process.env.SPREADSHEET_SYNC_TOKEN;

    // Pemeriksaan konfigurasi token (tanpa menampilkan nilai rahasia)
    console.log("TOKEN HEADER ADA:", !!token);
    console.log("TOKEN ENV ADA:", !!envToken);
    console.log("TOKEN COCOK:", !!token && token === envToken);

    if (!envToken || token !== envToken) {
      return res.status(401).json({
        success: false,
        message: "Akses tidak diizinkan."
      });
    }

    const { id, stok } = req.body;

    if (
      !id ||
      stok === undefined ||
      stok === null ||
      stok === "" ||
      !Number.isInteger(Number(stok)) ||
      Number(stok) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "ID produk atau stok tidak valid."
      });
    }

    connection = await pool.getConnection();

    const [products] = await connection.query(
      "SELECT id FROM menu_items WHERE spreadsheet_id = ? LIMIT 1",
      [String(id)]
    );

    if (products.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Produk tidak ditemukan di MySQL."
      });
    }

    await connection.query(
      "UPDATE menu_items SET stock = ? WHERE spreadsheet_id = ?",
      [Number(stok), String(id)]
    );

    res.json({
      success: true,
      message: "Stok MySQL berhasil diperbarui."
    });

  } catch (error) {
    console.error("Sinkronisasi stok gagal:", error.message);

    res.status(500).json({
      success: false,
      message: "Gagal memperbarui stok MySQL."
    });

  } finally {
    if (connection) connection.release();
  }
});

module.exports = router;
