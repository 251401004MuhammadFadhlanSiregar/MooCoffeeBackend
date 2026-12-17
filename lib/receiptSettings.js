// lib/receiptSettings.js - baca/simpan pengaturan struk (tabel receipt_settings).
const { pool } = require("../db");

// Nilai bawaan dipakai bila belum pernah disimpan di database.
const DEFAULTS = {
  store_name: "MOO COFFEE",
  store_tagline: "Kedai Kopi Moo",
  store_address: "",
  store_phone: "",
  footer_text: "Terima kasih atas kunjungannya!"
};

// Batas panjang per field (cocok dengan struk 32 kolom / kertas 58mm).
const LIMITS = {
  store_name: 32,
  store_tagline: 48,
  store_address: 200,
  store_phone: 32,
  footer_text: 200
};

async function getReceiptSettings() {
  const [rows] = await pool.query(
    "SELECT setting_key, setting_value FROM receipt_settings"
  );
  const settings = { ...DEFAULTS };
  for (const row of rows) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, row.setting_key)) {
      settings[row.setting_key] = row.setting_value;
    }
  }
  return settings;
}

async function saveReceiptSettings(input) {
  const entries = Object.keys(DEFAULTS).map((key) => {
    const value = String(input[key] == null ? "" : input[key])
      .replace(/\r/g, "")
      .trim()
      .slice(0, LIMITS[key]);
    // Kosong -> pakai nilai bawaan (untuk field yang punya bawaan).
    return [key, value === "" ? DEFAULTS[key] : value];
  });
  await pool.query(
    "INSERT INTO receipt_settings (setting_key, setting_value) VALUES ? " +
      "ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
    [entries]
  );
}

module.exports = { DEFAULTS, LIMITS, getReceiptSettings, saveReceiptSettings };
