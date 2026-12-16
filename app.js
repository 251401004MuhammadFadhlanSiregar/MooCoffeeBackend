// app.js - titik masuk dashboard admin Moo Coffee.
require('dotenv').config();
const path = require('path');
const express = require('express');
const { initDb } = require('./db');
const authRoutes = require('./routes/auth');

const app = express();
app.disable('x-powered-by');
app.use(express.urlencoded({ extended: false }));

// Header keamanan sederhana.
app.use(function (req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

// Di cPanel aplikasi dipasang di /admin. Hilangkan awalan itu bila ada,
// supaya routing di bawah tetap sederhana (/login, /setup, /logout).
app.use(function (req, res, next) {
  if (req.url === '/admin') req.url = '/';
  else if (req.url.startsWith('/admin/')) req.url = req.url.slice(6);
  next();
});

app.use('/public', express.static(path.join(__dirname, 'public'), { index: false }));
app.get('/health', function (req, res) { res.send('ok'); });
app.use('/', authRoutes);

// Penanganan error terakhir: jangan tampilkan detail error ke pengunjung.
app.use(function (err, req, res, next) {
  console.error(err);
  res.status(500).send('Terjadi kesalahan. Silakan coba lagi nanti.');
});

const port = process.env.PORT || 3000;
initDb()
  .then(function () {
    app.listen(port, function () {
      console.log('Admin Moo Coffee berjalan di port ' + port);
    });
  })
  .catch(function (err) {
    console.error('Gagal memulai aplikasi:', err);
    process.exit(1);
  });
