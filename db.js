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
      { name: "Kopi Hitam", category: "Kopi", price: 15000, is_available: 1 },
      { name: "Kopi Susu", category: "Kopi", price: 18000, is_available: 1 },
      {
        name: "Teh Manis",
        category: "Non-Kopi",
        price: 12000,
        is_available: 1
      },
      {
        name: "Air Tawar",
        category: "Non-Kopi",
        price: 13000,
        is_available: 1
      },
      { name: "Cappuccino", category: "Kopi", price: 20000, is_available: 1 },
      { name: "Espresso", category: "Kopi", price: 17000, is_available: 1 },
      {
        name: "Roti Bakar",
        category: "Makanan",
        price: 25000,
        is_available: 1
      },
      { name: "Pie Coklat", category: "Makanan", price: 30000, is_available: 1 }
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
