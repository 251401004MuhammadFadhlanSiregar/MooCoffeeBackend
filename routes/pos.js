const express = require("express");
const { pool } = require("../db");
const { requireAuth } = require("./auth");
const pages = require("../views/pages");
const { getReceiptSettings } = require("../lib/receiptSettings");

const router = express.Router();

function generateOrderCode() {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `MC-${dateStr}-${rand}`;
}

// GET /admin - Dashboard summary
router.get("/", requireAuth, async (req, res, next) => {
  try {
    const [[{ revenueToday }]] = await pool.query(
      "SELECT COALESCE(SUM(total_amount), 0) as revenueToday FROM orders WHERE DATE(created_at) = CURDATE()"
    );
    const [[{ ordersToday }]] = await pool.query(
      "SELECT COUNT(*) as ordersToday FROM orders WHERE DATE(created_at) = CURDATE()"
    );
    const [[{ activeMenuItems }]] = await pool.query(
      "SELECT COUNT(*) as activeMenuItems FROM menu_items WHERE is_available = 1"
    );

    const summary = pages.dashboardSummary({
      revenueToday,
      ordersToday,
      activeMenuItems
    });
    res.send(pages.dashboardPage(req.user.username, "Beranda", summary));
  } catch (err) {
    next(err);
  }
});

// GET /admin/kasir - POS Page
router.get("/kasir", requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      "SELECT * FROM menu_items WHERE is_available = 1 ORDER BY category, name"
    );
    const categories = {};
    rows.forEach((item) => {
      if (!categories[item.category]) categories[item.category] = [];
      categories[item.category].push(item);
    });
    res.send(
      pages.dashboardPage(
        req.user.username,
        "Kasir",
        pages.kasirPage(categories),
        '<script src="/admin/public/pos.js"></script>'
      )
    );
  } catch (err) {
    next(err);
  }
});

// POST /admin/kasir/checkout - Process transaction
router.post("/kasir/checkout", requireAuth, async (req, res, next) => {
  let connection;
  try {
    const {
      customer_name,
      payment_method,
      paid_amount: paidRaw,
      form_data
    } = req.body;
    const cart = JSON.parse(form_data || "[]");
    if (cart.length === 0) return res.redirect("/admin/kasir");

    const method = ["tunai", "qris", "transfer"].includes(payment_method)
      ? payment_method
      : "tunai";
    const rawPaid = parseInt(paidRaw, 10);

    connection = await pool.getConnection();
    await connection.beginTransaction();

    let totalAmount = 0;
    const orderItems = [];

    for (const item of cart) {
      const [rows] = await connection.query(
        "SELECT id, name, price FROM menu_items WHERE id = ?",
        [item.itemId]
      );
      if (rows.length === 0)
        throw new Error(`Menu item ID ${item.itemId} tidak ditemukan.`);
      const menu = rows[0];
      const qty = parseInt(item.qty, 10) || 0;
      if (qty <= 0) continue;
      const subtotal = menu.price * qty;
      totalAmount += subtotal;
      orderItems.push([null, menu.id, menu.name, menu.price, qty, subtotal]);
    }

    if (orderItems.length === 0) {
      await connection.rollback();
      return res.redirect("/admin/kasir");
    }

    const paidAmount =
      method === "tunai"
        ? Number.isNaN(rawPaid)
          ? 0
          : rawPaid
        : Number.isNaN(rawPaid) || rawPaid <= 0
          ? totalAmount
          : rawPaid;

    if (method === "tunai" && paidAmount < totalAmount) {
      throw new Error("Jumlah bayar kurang dari total belanja.");
    }

    const changeAmount = method === "tunai" ? paidAmount - totalAmount : 0;
    const orderCode = generateOrderCode();

    const [orderResult] = await connection.query(
      "INSERT INTO orders (order_code, customer_name, total_amount, paid_amount, change_amount, payment_method, cashier_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        orderCode,
        customer_name ? String(customer_name).trim() || null : null,
        totalAmount,
        paidAmount,
        changeAmount,
        method,
        req.user.id
      ]
    );

    const orderId = orderResult.insertId;
    for (const row of orderItems) {
      row[0] = orderId;
    }

    await connection.query(
      "INSERT INTO order_items (order_id, menu_item_id, item_name, unit_price, qty, subtotal) VALUES ?",
      [orderItems]
    );

    await connection.commit();
    // ?baru=1 memberi tahu halaman struk bahwa ini transaksi baru (untuk cetak otomatis)
    res.redirect(`/admin/transaksi/${orderId}?baru=1`);
  } catch (err) {
    if (connection) await connection.rollback();
    next(err);
  } finally {
    if (connection) connection.release();
  }
});

// GET /admin/menu - Manage menu
router.get("/menu", requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      "SELECT * FROM menu_items ORDER BY category, name"
    );
    const content = pages.menuManagePage(rows);
    res.send(pages.dashboardPage(req.user.username, "Menu", content));
  } catch (err) {
    next(err);
  }
});

// GET /admin/menu/add - Add menu form
router.get("/menu/add", requireAuth, async (req, res, next) => {
  const content = pages.menuFormPage();
  res.send(pages.dashboardPage(req.user.username, "Menu", content));
});

// POST /admin/menu/add - Save new menu
router.post("/menu/add", requireAuth, async (req, res, next) => {
  try {
    const { name, category, price, is_available } = req.body;
    await pool.query(
      "INSERT INTO menu_items (name, category, price, is_available) VALUES (?, ?, ?, ?)",
      [name, category, parseInt(price, 10) || 0, is_available ? 1 : 0]
    );
    res.redirect("/admin/menu");
  } catch (err) {
    next(err);
  }
});

// GET /admin/menu/edit/:id - Edit menu form
router.get("/menu/edit/:id", requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.query("SELECT * FROM menu_items WHERE id = ?", [
      req.params.id
    ]);
    if (rows.length === 0) return res.redirect("/admin/menu");
    const content = pages.menuFormPage(rows[0]);
    res.send(pages.dashboardPage(req.user.username, "Menu", content));
  } catch (err) {
    next(err);
  }
});

// POST /admin/menu/edit/:id - Save menu changes
router.post("/menu/edit/:id", requireAuth, async (req, res, next) => {
  try {
    const { name, category, price, is_available } = req.body;
    await pool.query(
      "UPDATE menu_items SET name = ?, category = ?, price = ?, is_available = ? WHERE id = ?",
      [
        name,
        category,
        parseInt(price, 10) || 0,
        is_available ? 1 : 0,
        req.params.id
      ]
    );
    res.redirect("/admin/menu");
  } catch (err) {
    next(err);
  }
});

// POST /admin/menu/toggle/:id - Toggle availability
router.post("/menu/toggle/:id", requireAuth, async (req, res, next) => {
  try {
    await pool.query(
      "UPDATE menu_items SET is_available = 1 - is_available WHERE id = ?",
      [req.params.id]
    );
    res.redirect("/admin/menu");
  } catch (err) {
    next(err);
  }
});

// GET /admin/transaksi - History
router.get("/transaksi", requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.query(`
      SELECT o.*, u.username as cashier_name
      FROM orders o
      LEFT JOIN admin_users u ON u.id = o.cashier_id
      ORDER BY o.created_at DESC LIMIT 100
    `);
    const [[{ totalRevenue }]] = await pool.query(
      "SELECT COALESCE(SUM(total_amount), 0) as totalRevenue FROM orders WHERE DATE(created_at) = CURDATE()"
    );
    const content = pages.historyPage(rows, totalRevenue);
    res.send(pages.dashboardPage(req.user.username, "Transaksi", content));
  } catch (err) {
    next(err);
  }
});

// GET /admin/transaksi/:id - Receipt
router.get("/transaksi/:id", requireAuth, async (req, res, next) => {
  try {
    const [orders] = await pool.query(
      `
      SELECT o.*, u.username as cashier_name
      FROM orders o
      LEFT JOIN admin_users u ON u.id = o.cashier_id
      WHERE o.id = ?
    `,
      [req.params.id]
    );
    if (orders.length === 0) return res.redirect("/admin/transaksi");
    const [items] = await pool.query(
      "SELECT * FROM order_items WHERE order_id = ?",
      [req.params.id]
    );

    const settings = await getReceiptSettings();
    const body = pages.receiptPage(orders[0], items, settings);
    res.send(
      pages.layout(
        "Struk " + orders[0].order_code,
        body,
        '<script src="/admin/public/escpos.js"></script>' +
          '<script src="/admin/public/printer.js"></script>' +
          '<script src="/admin/public/receipt-print.js"></script>'
      )
    );
  } catch (err) {
    next(err);
  }
});

module.exports = router;
