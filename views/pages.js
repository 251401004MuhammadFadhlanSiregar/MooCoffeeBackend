// views/pages.js - tampilan HTML sederhana untuk halaman admin.
function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function layout(title, body, extraScripts = "") {
  return (
    '<!doctype html>\n<html lang="id">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' +
    esc(title) +
    ' - Moo Coffee</title>\n<link rel="stylesheet" href="/admin/public/admin.css">\n</head>\n<body>\n<main class="wrap">\n' +
    body +
    "\n</main>\n" +
    extraScripts +
    "\n</body>\n</html>"
  );
}

function errorBox(message) {
  return message ? '<p class="error">' + esc(message) + "</p>" : "";
}

function loginPage(message) {
  const body =
    '<section class="card">' +
    '<h1>Moo Coffee</h1><p class="subtitle">Dashboard Admin</p>' +
    errorBox(message) +
    '<form method="post" action="/admin/login">' +
    '<label>Username<input name="username" autocomplete="username" required></label>' +
    '<label>Password<input type="password" name="password" autocomplete="current-password" required></label>' +
    '<button type="submit">Masuk</button></form></section>';
  return layout("Login", body);
}

function setupPage(message) {
  const body =
    '<section class="card">' +
    '<h1>Buat akun admin pertama</h1><p class="subtitle">Belum ada akun admin. Buat satu akun untuk mulai.</p>' +
    errorBox(message) +
    '<form method="post" action="/admin/setup">' +
    '<label>Username<input name="username" autocomplete="username" required></label>' +
    '<label>Password<input type="password" name="password" autocomplete="new-password" required minlength="8"></label>' +
    '<label>Konfirmasi password<input type="password" name="confirm" autocomplete="new-password" required minlength="8"></label>' +
    '<button type="submit">Buat akun</button></form></section>';
  return layout("Buat akun admin pertama", body);
}

function nav(active) {
  const items = [
    { label: "Beranda", href: "/admin" },
    { label: "Kasir", href: "/admin/kasir" },
    { label: "Menu", href: "/admin/menu" },
    { label: "Transaksi", href: "/admin/transaksi" }
  ];
  return (
    '<nav class="nav-links">' +
    items
      .map(
        (item) =>
          '<a href="' +
          item.href +
          '" class="' +
          (active === item.label ? "active" : "") +
          '">' +
          item.label +
          "</a>"
      )
      .join("") +
    "</nav>"
  );
}

function dashboardPage(username, activeNav, content, extraScripts = "") {
  const body =
    '<section class="card wide">' +
    '<header class="topbar"><div><h1>Moo Coffee</h1>' +
    '<p class="subtitle">Halo, ' +
    esc(username) +
    "</p></div>" +
    '<a class="button-link logout" href="/admin/logout">Logout</a></header>' +
    nav(activeNav) +
    '<div class="content-area">' +
    content +
    "</div>" +
    "</section>";
  return layout(activeNav + " - Admin", body, extraScripts);
}

function dashboardSummary(data) {
  return `
    <div class="summary-grid">
      <div class="summary-item">
        <h3>Total Omzet Hari Ini</h3>
        <p class="amount">Rp ${Number(data.revenueToday || 0).toLocaleString("id-ID")}</p>
      </div>
      <div class="summary-item">
        <h3>Transaksi Hari Ini</h3>
        <p class="count">${Number(data.ordersToday || 0)}</p>
      </div>
      <div class="summary-item">
        <h3>Menu Aktif</h3>
        <p class="count">${Number(data.activeMenuItems || 0)}</p>
      </div>
    </div>
    <div class="quick-nav">
      <a href="/admin/kasir" class="button-link large">Buka Kasir</a>
    </div>
  `;
}

function kasirPage(menuCategories) {
  const entries = Object.entries(menuCategories);
  const categoriesHtml =
    entries.length === 0
      ? '<p class="empty-msg">Belum ada menu tersedia. Tambahkan menu di halaman Menu.</p>'
      : entries
          .map(
            ([category, items]) => `
    <div class="category-section">
      <h3 class="category-title">${esc(category)}</h3>
      <div class="menu-grid">
        ${items
          .map(
            (item) => `
          <div class="menu-item" data-id="${item.id}" data-name="${esc(item.name)}" data-price="${item.price}">
            <div class="item-info">
              <span class="item-name">${esc(item.name)}</span>
              <span class="item-price">Rp ${Number(item.price).toLocaleString("id-ID")}</span>
            </div>
            <button type="button" class="btn-add">+</button>
          </div>
        `
          )
          .join("")}
      </div>
    </div>
  `
          )
          .join("");

  return `
    <div class="pos-container">
      <div class="menu-panel">
        ${categoriesHtml}
      </div>
      <div class="cart-panel">
        <h3>Keranjang</h3>
        <div id="cart-list" class="cart-list">
          <p class="empty-msg">Keranjang kosong</p>
        </div>
        <div class="cart-summary">
          <div class="total-row">
            <span>Total</span>
            <span id="total-amount">Rp 0</span>
          </div>
          <form id="checkout-form" method="post" action="/admin/kasir/checkout">
            <input type="hidden" name="form_data" id="form_data">
            <label>Nama Pelanggan (Opsional)
              <input type="text" name="customer_name" placeholder="Misal: Budi">
            </label>
            <label>Metode Pembayaran
              <select name="payment_method" id="payment-method">
                <option value="tunai">Tunai</option>
                <option value="qris">QRIS</option>
                <option value="transfer">Transfer</option>
              </select>
            </label>
            <div id="cash-input-group">
              <label>Jumlah Bayar (Rp)
                <input type="number" id="paid-amount" name="paid_amount" min="0" placeholder="0">
              </label>
              <div class="change-row">
                <span>Kembalian:</span>
                <span id="change-amount">Rp 0</span>
              </div>
            </div>
            <button type="submit" class="btn-checkout">Checkout</button>
            <button type="button" class="btn-clear">Hapus Semua</button>
          </form>
        </div>
      </div>
    </div>
  `;
}

function menuManagePage(menuItems, message = "") {
  const rows = menuItems
    .map(
      (item) => `
    <tr>
      <td>${esc(item.name)}</td>
      <td>${esc(item.category)}</td>
      <td>Rp ${Number(item.price).toLocaleString("id-ID")}</td>
      <td>${item.is_available ? '<span class="status-on">Tersedia</span>' : '<span class="status-off">Habis</span>'}</td>
      <td class="actions">
        <a href="/admin/menu/edit/${item.id}" class="btn-small">Edit</a>
        <form method="post" action="/admin/menu/toggle/${item.id}" style="display:inline">
          <button type="submit" class="btn-small secondary">${item.is_available ? "Set Habis" : "Set Tersedia"}</button>
        </form>
      </td>
    </tr>
  `
    )
    .join("");

  return `
    <div class="manage-header">
      <h2>Daftar Menu</h2>
      <a href="/admin/menu/add" class="button-link">Tambah Menu Baru</a>
    </div>
    ${errorBox(message)}
    <div class="table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>Nama</th>
            <th>Kategori</th>
            <th>Harga</th>
            <th>Status</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}

function menuFormPage(item = null, message = "") {
  const isEdit = !!item;
  return `
    <div class="form-header">
      <h2>${isEdit ? "Edit Menu" : "Tambah Menu Baru"}</h2>
    </div>
    ${errorBox(message)}
    <form method="post" action="${isEdit ? "/admin/menu/edit/" + item.id : "/admin/menu/add"}" class="admin-form">
      <label>Nama Menu
        <input name="name" required value="${isEdit ? esc(item.name) : ""}" placeholder="Misal: Espresso">
      </label>
      <label>Kategori
<select name="category" required>
  <option value="Coffee" ${isEdit && item.category === "Coffee" ? "selected" : ""}>Coffee</option>
  <option value="Non-Coffee" ${isEdit && item.category === "Non-Coffee" ? "selected" : ""}>Non-Coffee</option>
  <option value="Snack" ${isEdit && item.category === "Snack" ? "selected" : ""}>Snack</option>
  <option value="Add-on" ${isEdit && item.category === "Add-on" ? "selected" : ""}>Add-on</option>
</select>
      </label>
      <label>Harga (Rp)
        <input type="number" name="price" required value="${isEdit ? item.price : ""}" placeholder="0">
      </label>
      <label>
        <input type="checkbox" name="is_available" value="1" ${!isEdit || item.is_available ? "checked" : ""} style="width:auto; margin-right:8px">
        Tersedia
      </label>
      <div class="form-actions">
        <button type="submit">${isEdit ? "Simpan Perubahan" : "Tambah Menu"}</button>
        <a href="/admin/menu" class="button-link secondary">Batal</a>
      </div>
    </form>
  `;
}

function historyPage(transactions, totalRevenue) {
  const rows = transactions
    .map(
      (t) => `
    <tr>
      <td>${esc(t.order_code)}</td>
      <td>${new Date(t.created_at).toLocaleString("id-ID")}</td>
      <td>${esc(t.customer_name || "-")}</td>
      <td>Rp ${Number(t.total_amount).toLocaleString("id-ID")}</td>
      <td><span class="badge ${esc(t.payment_method)}">${esc(t.payment_method)}</span></td>
      <td><a href="/admin/transaksi/${t.id}" class="btn-small">Struk</a></td>
    </tr>
  `
    )
    .join("");

  return `
    <div class="manage-header">
      <h2>Riwayat Transaksi</h2>
      <div class="revenue-today">Total Omzet: <strong>Rp ${Number(totalRevenue || 0).toLocaleString("id-ID")}</strong></div>
    </div>
    <div class="table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>Kode</th>
            <th>Waktu</th>
            <th>Pelanggan</th>
            <th>Total</th>
            <th>Metode</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}

function receiptPage(order, items) {
  return `
    <div class="receipt-container">
      <div class="receipt-header">
        <h1>MOO COFFEE</h1>
        <p>Kedai Kopi Moo</p>
        <hr>
        <p>Order: ${esc(order.order_code)}</p>
        <p>Waktu: ${new Date(order.created_at).toLocaleString("id-ID")}</p>
        <p>Kasir: ${esc(order.cashier_name)}</p>
      </div>
      <hr>
      <table class="receipt-table">
        ${items
          .map(
            (item) => `
          <tr>
            <td>${esc(item.item_name)} x ${Number(item.qty)}</td>
            <td class="price">Rp ${(Number(item.unit_price) * Number(item.qty)).toLocaleString("id-ID")}</td>
          </tr>
        `
          )
          .join("")}
      </table>
      <hr>
      <table class="receipt-table totals">
        <tr>
          <td>TOTAL</td>
          <td class="price">Rp ${Number(order.total_amount).toLocaleString("id-ID")}</td>
        </tr>
        <tr>
          <td>BAYAR (${esc(order.payment_method)})</td>
          <td class="price">Rp ${Number(order.paid_amount).toLocaleString("id-ID")}</td>
        </tr>
        <tr>
          <td>KEMBALI</td>
          <td class="price">Rp ${Number(order.change_amount).toLocaleString("id-ID")}</td>
        </tr>
      </table>
      <hr>
      <div class="receipt-footer">
        <p>Terima kasih atas kunjungannya!</p>
      </div>
    </div>
    <div class="receipt-actions no-print">
      <button onclick="window.print()" class="button-link">Cetak Struk</button>
      <a href="/admin/kasir" class="button-link secondary">Kembali ke Kasir</a>
    </div>
  `;
}

module.exports = {
  layout,
  loginPage,
  setupPage,
  dashboardPage,
  dashboardSummary,
  kasirPage,
  menuManagePage,
  menuFormPage,
  historyPage,
  receiptPage
};
