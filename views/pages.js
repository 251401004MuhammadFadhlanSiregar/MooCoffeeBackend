// views/pages.js - tampilan HTML sederhana untuk halaman admin.
function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function layout(title, body) {
  return '<!doctype html>\n<html lang="id">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + esc(title) + ' - Moo Coffee</title>\n<link rel="stylesheet" href="/admin/public/admin.css">\n</head>\n<body>\n<main class="wrap">\n' + body + '\n</main>\n</body>\n</html>';
}

function errorBox(message) {
  return message ? '<p class="error">' + esc(message) + '</p>' : '';
}

function loginPage(message) {
  const body = '<section class="card">'
    + '<h1>Moo Coffee</h1><p class="subtitle">Dashboard Admin</p>'
    + errorBox(message)
    + '<form method="post" action="/admin/login">'
    + '<label>Username<input name="username" autocomplete="username" required></label>'
    + '<label>Password<input type="password" name="password" autocomplete="current-password" required></label>'
    + '<button type="submit">Masuk</button></form></section>';
  return layout('Login', body);
}

function setupPage(message) {
  const body = '<section class="card">'
    + '<h1>Buat akun admin pertama</h1><p class="subtitle">Belum ada akun admin. Buat satu akun untuk mulai.</p>'
    + errorBox(message)
    + '<form method="post" action="/admin/setup">'
    + '<label>Username<input name="username" autocomplete="username" required></label>'
    + '<label>Password<input type="password" name="password" autocomplete="new-password" required minlength="8"></label>'
    + '<label>Konfirmasi password<input type="password" name="confirm" autocomplete="new-password" required minlength="8"></label>'
    + '<button type="submit">Buat akun</button></form></section>';
  return layout('Buat akun admin pertama', body);
}

function dashboardPage(username) {
  const body = '<section class="card wide">'
    + '<header class="topbar"><div><h1>Dashboard Admin Moo Coffee</h1>'
    + '<p class="subtitle">Masuk sebagai ' + esc(username) + '</p></div>'
    + '<a class="button-link" href="/admin/logout">Logout</a></header>'
    + '<div class="placeholder"><h2>Konten akan ditambahkan nanti</h2>'
    + '<p>Halaman ini masih kerangka kosong. Isinya akan dikembangkan selanjutnya.</p></div>'
    + '</section>';
  return layout('Dashboard Admin', body);
}

module.exports = { loginPage, setupPage, dashboardPage };
