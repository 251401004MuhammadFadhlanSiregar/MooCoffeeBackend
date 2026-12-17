const mysql = require("mysql2/promise");
const pool = mysql.createPool({
  allowPublicKeyRetrieval: process.env.NODE_ENV !== "production",
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 5
});

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(50) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_sessions (
      id CHAR(64) PRIMARY KEY,
      user_id INT UNSIGNED NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_expires_at (expires_at),
      CONSTRAINT fk_admin_sessions_user FOREIGN KEY (user_id) REFERENCES admin_users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // New tables for POS
  await pool.query(`
    CREATE TABLE IF NOT EXISTS menu_items (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      category VARCHAR(50) NOT NULL,
      price INT NOT NULL,
      is_available TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      order_code VARCHAR(50) NOT NULL UNIQUE,
      customer_name VARCHAR(255) NULL,
      total_amount INT NOT NULL,
      paid_amount INT NOT NULL,
      change_amount INT NULL,
      payment_method ENUM('tunai', 'qris', 'transfer') NOT NULL,
      cashier_id INT UNSIGNED NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_orders_cashier FOREIGN KEY (cashier_id) REFERENCES admin_users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      order_id INT UNSIGNED NOT NULL,
      menu_item_id INT UNSIGNED NULL,
      item_name VARCHAR(255) NOT NULL,
      unit_price INT NOT NULL,
      qty INT NOT NULL,
      subtotal INT NOT NULL,
      CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      CONSTRAINT fk_order_items_menu FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // Pengaturan struk (nama kedai, alamat, footer, dll) - format key/value
  await pool.query(`
    CREATE TABLE IF NOT EXISTS receipt_settings (
      setting_key VARCHAR(50) PRIMARY KEY,
      setting_value VARCHAR(500) NOT NULL DEFAULT '',
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [menuItems] = await pool.query(
    "SELECT COUNT(*) AS total FROM menu_items"
  );
  if (menuItems[0].total === 0) {
    const sampleItems = [
      // Coffee
      { name: "Moo Coffee", category: "Coffee", price: 24000, is_available: 1 },
      { name: "Tiramioosu", category: "Coffee", price: 28000, is_available: 1 },
      {
        name: "Salted Buttermоо",
        category: "Coffee",
        price: 27000,
        is_available: 1
      },
      {
        name: "Moo De Blanc",
        category: "Coffee",
        price: 27000,
        is_available: 1
      },
      {
        name: "Caramel Moo-Chiato",
        category: "Coffee",
        price: 25000,
        is_available: 1
      },
      {
        name: "Sanger (Cold)",
        category: "Coffee",
        price: 20000,
        is_available: 1
      },
      {
        name: "Sanger (Hot)",
        category: "Coffee",
        price: 18000,
        is_available: 1
      },
      {
        name: "Ameri Moo (Cold)",
        category: "Coffee",
        price: 19000,
        is_available: 1
      },
      {
        name: "Ameri Moo (Hot)",
        category: "Coffee",
        price: 17000,
        is_available: 1
      },
      {
        name: "On The Rock",
        category: "Coffee",
        price: 22000,
        is_available: 1
      },
      {
        name: "Honey Berry Amerimoo",
        category: "Coffee",
        price: 25000,
        is_available: 1
      },
      {
        name: "Triple Peach Amerimoo",
        category: "Coffee",
        price: 26000,
        is_available: 1
      },

      // Non-Coffee
      {
        name: "Choco Moo (Cold)",
        category: "Non-Coffee",
        price: 23000,
        is_available: 1
      },
      {
        name: "Choco Moo (Hot)",
        category: "Non-Coffee",
        price: 21000,
        is_available: 1
      },
      {
        name: "Matcha (Cold)",
        category: "Non-Coffee",
        price: 23000,
        is_available: 1
      },
      {
        name: "Matcha (Hot)",
        category: "Non-Coffee",
        price: 21000,
        is_available: 1
      },
      {
        name: "Choco Strawberry (Cold)",
        category: "Non-Coffee",
        price: 24000,
        is_available: 1
      },
      {
        name: "Choco Strawberry (Hot)",
        category: "Non-Coffee",
        price: 22000,
        is_available: 1
      },
      {
        name: "Choco Hazelnut (Cold)",
        category: "Non-Coffee",
        price: 24000,
        is_available: 1
      },
      {
        name: "Choco Hazelnut (Hot)",
        category: "Non-Coffee",
        price: 22000,
        is_available: 1
      },
      {
        name: "Lemon Tea (Cold)",
        category: "Non-Coffee",
        price: 19000,
        is_available: 1
      },
      {
        name: "Lemon Tea (Hot)",
        category: "Non-Coffee",
        price: 17000,
        is_available: 1
      },
      {
        name: "Lychee Tea",
        category: "Non-Coffee",
        price: 19000,
        is_available: 1
      },
      { name: "Air Doa", category: "Non-Coffee", price: 7000, is_available: 1 },

      // Snack
      {
        name: "Kentang Ting Tung",
        category: "Snack",
        price: 24000,
        is_available: 1
      },
      {
        name: "Kentang Ting Tung Cheezy",
        category: "Snack",
        price: 26000,
        is_available: 1
      },
      { name: "Moo Platter", category: "Snack", price: 32000, is_available: 1 },
      {
        name: "Mie Goreng Uhuy",
        category: "Snack",
        price: 16000,
        is_available: 1
      },
      {
        name: "Mie Kuah Uhuy",
        category: "Snack",
        price: 16000,
        is_available: 1
      },
      {
        name: "Mie Goreng Anjay",
        category: "Snack",
        price: 20000,
        is_available: 1
      },
      {
        name: "Mie Kuah Anjay",
        category: "Snack",
        price: 20000,
        is_available: 1
      },

      // Add-on
      { name: "Extra Shot", category: "Add-on", price: 3000, is_available: 1 },
      { name: "Nasi", category: "Add-on", price: 5000, is_available: 1 }
    ];

    const values = sampleItems.map((item) => [
      item.name,
      item.category,
      item.price,
      item.is_available ? 1 : 0
    ]);

    await pool.query(
      "INSERT INTO menu_items (name, category, price, is_available) VALUES ?",
      [values]
    );
  }
}
module.exports = { pool, initDb };
