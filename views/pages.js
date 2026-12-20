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
    '<section class="card login-card">' +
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
    '<section class="card login-card">' +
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
    { label: "Transaksi", href: "/admin/transaksi" },
    { label: "Printer", href: "/admin/printer" }
  ];
  return (
    '<nav class="nav-links" aria-label="Navigasi admin">' +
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

// Waktu struk selalu dalam WIB, apa pun zona waktu server.
function formatReceiptDate(value) {
  return new Date(value)
    .toLocaleString("en-GB", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    })
    .replace(",", "");
}

// Data struk yang dibaca browser (receipt-print.js) untuk dikirim ke printer.
function receiptData(order, items, settings) {
  return {
    store: {
      name: settings.store_name,
      tagline: settings.store_tagline,
      address: settings.store_address,
      phone: settings.store_phone,
      footer: settings.footer_text
    },
    order: {
      code: order.order_code,
      date_text: formatReceiptDate(order.created_at),
      cashier: order.cashier_name || "",
      customer: order.customer_name || "",
      method: order.payment_method,
      total: Number(order.total_amount),
      paid: Number(order.paid_amount),
      change: Number(order.change_amount || 0)
    },
    items: items.map((item) => ({
      name: item.item_name,
      qty: Number(item.qty),
      price: Number(item.unit_price),
      subtotal: Number(item.subtotal)
    }))
  };
}

// Aman ditanam di dalam <script type="application/json">.
function jsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function receiptPage(order, items, settings) {
  const data = receiptData(order, items, settings);
  const o = data.order;
  return `
    <div class="receipt-container">
      <div class="receipt-header">
        <h1>${esc(settings.store_name)}</h1>
        ${settings.store_tagline ? `<p>${esc(settings.store_tagline)}</p>` : ""}
        ${settings.store_address ? `<p>${esc(settings.store_address)}</p>` : ""}
        ${settings.store_phone ? `<p>Telp: ${esc(settings.store_phone)}</p>` : ""}
        <hr>
        <p>Order: ${esc(o.code)}</p>
        <p>Waktu: ${esc(o.date_text)}</p>
        <p>Kasir: ${esc(o.cashier)}</p>
        ${o.customer ? `<p>Nama: ${esc(o.customer)}</p>` : ""}
      </div>
      <hr>
      <table class="receipt-table">
        ${data.items
          .map(
            (item) => `
          <tr>
            <td colspan="2">${esc(item.name)}</td>
          </tr>
          <tr>
            <td>&nbsp;&nbsp;${item.qty} x ${item.price.toLocaleString("id-ID")}</td>
            <td class="price">${item.subtotal.toLocaleString("id-ID")}</td>
          </tr>
        `
          )
          .join("")}
      </table>
      <hr>
      <table class="receipt-table totals">
        <tr>
          <td>TOTAL</td>
          <td class="price">Rp ${o.total.toLocaleString("id-ID")}</td>
        </tr>
        <tr>
          <td>BAYAR (${esc(String(o.method).toUpperCase())})</td>
          <td class="price">Rp ${o.paid.toLocaleString("id-ID")}</td>
        </tr>
        ${
          o.method === "tunai"
            ? `<tr>
          <td>KEMBALI</td>
          <td class="price">Rp ${o.change.toLocaleString("id-ID")}</td>
        </tr>`
            : ""
        }
      </table>
      <hr>
      <div class="receipt-footer">
        <p>${esc(settings.footer_text)}</p>
      </div>
    </div>
    <script type="application/json" id="receipt-data">${jsonForScript(data)}</script>
    <div class="receipt-actions no-print">
      <button type="button" id="btn-thermal" class="button-link">Cetak ke Printer Thermal</button>
      <button type="button" id="btn-browser" class="button-link secondary">Cetak via Browser</button>
      <a href="/admin/kasir" class="button-link secondary">Kembali ke Kasir</a>
    </div>
    <p id="printer-status" class="printer-status no-print" role="status"></p>
    <p class="printer-status no-print"><a href="/admin/printer">Atur printer &amp; data struk</a></p>
  `;
}

function printerPage(settings, message = "", saved = false) {
  const field = (name, label, maxlength, extra = "") => `
      <label>${label}
        <input name="${name}" maxlength="${maxlength}" value="${esc(settings[name])}" ${extra}>
      </label>`;
  return `
    <div class="manage-header">
      <h2>Printer &amp; Struk</h2>
    </div>
    ${errorBox(message)}
    ${saved ? '<p class="notice">Pengaturan struk tersimpan.</p>' : ""}
    <div class="printer-grid">
      <div>
        <section class="panel">
          <h3>Data Struk</h3>
          <form method="post" action="/admin/printer/settings" id="settings-form">
            ${field("store_name", "Nama Kedai", 32, "required")}
            ${field("store_tagline", "Keterangan (opsional)", 48)}
            <label>Alamat (opsional)
              <textarea name="store_address" maxlength="200" rows="2">${esc(settings.store_address)}</textarea>
            </label>
            ${field("store_phone", "Telepon (opsional)", 32)}
            <label>Pesan di bawah struk
              <textarea name="footer_text" maxlength="200" rows="2">${esc(settings.footer_text)}</textarea>
            </label>
            <button type="submit">Simpan</button>
          </form>
        </section>

        <section class="panel">
          <h3>Koneksi Printer</h3>
          <p class="hint">Pengaturan di bagian ini disimpan di browser perangkat ini, karena printer tersambung ke perangkat yang dipakai kasir.</p>
          <ul id="support-info" class="support-info"></ul>
          <div class="connect-buttons">
            <button type="button" id="btn-usb">Hubungkan USB</button>
            <button type="button" id="btn-ble">Hubungkan Bluetooth</button>
            <button type="button" id="btn-serial">Hubungkan Serial / BT Klasik</button>
          </div>
          <p id="printer-status" class="printer-status" role="status">Belum ada printer terhubung.</p>

          <h4>Perangkat yang sudah diizinkan</h4>
          <ul id="known-devices" class="known-devices"><li class="hint">Mencari...</li></ul>

          <label>Lebar kertas
            <select id="paper-cols">
              <option value="32">58 mm (32 kolom)</option>
              <option value="48">80 mm (48 kolom)</option>
            </select>
          </label>
          <label id="baud-group">Kecepatan serial (baud)
            <select id="baud">
              <option value="9600">9600</option>
              <option value="19200">19200</option>
              <option value="38400">38400</option>
              <option value="115200">115200</option>
            </select>
          </label>
          <label class="inline-check">
            <input type="checkbox" id="auto-print"> Cetak otomatis setelah checkout
          </label>
          <div class="connect-buttons">
            <button type="button" id="btn-test" class="btn-checkout">Cetak Uji</button>
            <button type="button" id="btn-disconnect" class="secondary-btn">Putuskan</button>
          </div>
        </section>
      </div>

      <div>
        <section class="panel">
          <h3>Pratinjau Struk</h3>
          <pre id="preview" class="receipt-preview"></pre>
        </section>
        <section class="panel">
          <h3>Catatan jenis printer</h3>
          <ul class="notes">
            <li><b>USB:</b> di Android, Chromebook, Linux, dan macOS biasanya langsung bisa. Di Windows, driver printer bawaan merebut perangkatnya; ganti ke driver WinUSB dengan Zadig, atau pakai jalur Serial.</li>
            <li><b>Bluetooth:</b> hanya printer jenis BLE yang muncul di tombol Bluetooth. Printer Bluetooth klasik (SPP): pairing dulu di pengaturan Bluetooth perangkat, lalu pakai tombol Serial.</li>
            <li>Gunakan Chrome atau Edge. Safari dan Firefox tidak mendukung, gunakan tombol <i>Cetak via Browser</i>.</li>
            <li>Halaman harus dibuka lewat HTTPS (atau localhost).</li>
          </ul>
        </section>
      </div>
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
  receiptPage,
  printerPage
};
