// routes/auth.js - login, setup admin pertama, logout, dan sesi.
const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../db');
const pages = require('../views/pages');

const router = express.Router();
const COOKIE = 'moocoffee_admin_session';
const attempts = new Map();

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function getCookie(req, name) {
  const raw = req.headers.cookie || '';
  const parts = raw.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx > -1 && part.slice(0, idx).trim() === name) return part.slice(idx + 1).trim();
  }
  return '';
}

async function currentUser(req) {
  const token = getCookie(req, COOKIE);
  if (!token) return null;
  const [rows] = await pool.query(
    'SELECT u.id, u.username FROM admin_sessions s JOIN admin_users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > NOW()',
    [hashToken(token)]
  );
  return rows[0] || null;
}

function clientKey(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return (fwd || req.ip || 'unknown') + '|' + String(req.body && req.body.username || '').toLowerCase();
}

function tooManyAttempts(key) {
  const now = Date.now();
  const list = (attempts.get(key) || []).filter(function (t) { return now - t < 15 * 60 * 1000; });
  attempts.set(key, list);
  return list.length >= 5;
}

function recordAttempt(key) {
  const list = attempts.get(key) || [];
  list.push(Date.now());
  attempts.set(key, list);
}

async function userCount() {
  const [rows] = await pool.query('SELECT COUNT(*) AS total FROM admin_users');
  return rows[0].total;
}

async function createSession(req, res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await pool.query('INSERT INTO admin_sessions (id, user_id, expires_at) VALUES (?, ?, ?)', [hashToken(token), userId, expires]);
  const secure = process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https';
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'Lax', secure: secure, path: '/admin', maxAge: 7 * 24 * 60 * 60 * 1000 });
}

router.get('/', async function (req, res, next) {
  try {
    const user = await currentUser(req);
    if (user) return res.send(pages.dashboardPage(user.username));
    if ((await userCount()) === 0) return res.send(pages.setupPage(''));
    return res.send(pages.loginPage(''));
  } catch (err) { next(err); }
});

router.get('/login', async function (req, res, next) {
  try {
    if (await currentUser(req)) return res.redirect('/admin/');
    if ((await userCount()) === 0) return res.redirect('/admin/setup');
    return res.send(pages.loginPage(''));
  } catch (err) { next(err); }
});

router.get('/setup', async function (req, res, next) {
  try {
    if (await currentUser(req)) return res.redirect('/admin/');
    if ((await userCount()) > 0) return res.redirect('/admin/login');
    return res.send(pages.setupPage(''));
  } catch (err) { next(err); }
});

router.post('/setup', async function (req, res, next) {
  try {
    if ((await userCount()) > 0) return res.redirect('/admin/login');
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    const confirm = String(req.body.confirm || '');
    if (!/^[A-Za-z0-9_.-]{3,50}$/.test(username)) return res.send(pages.setupPage('Username 3-50 karakter: huruf, angka, titik, garis bawah, atau strip.'));
    if (password.length < 8) return res.send(pages.setupPage('Password minimal 8 karakter.'));
    if (password !== confirm) return res.send(pages.setupPage('Konfirmasi password tidak sama.'));
    const hash = await bcrypt.hash(password, 12);
    const [result] = await pool.query('INSERT INTO admin_users (username, password_hash) VALUES (?, ?)', [username, hash]);
    await createSession(req, res, result.insertId);
    return res.redirect('/admin/');
  } catch (err) { next(err); }
});

router.post('/login', async function (req, res, next) {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    const key = clientKey(req);
    if (tooManyAttempts(key)) return res.send(pages.loginPage('Terlalu banyak percobaan login. Coba lagi nanti.'));
    const [rows] = await pool.query('SELECT id, password_hash FROM admin_users WHERE username = ?', [username]);
    const user = rows[0];
    const ok = user ? await bcrypt.compare(password, user.password_hash) : false;
    if (!ok) {
      recordAttempt(key);
      return res.send(pages.loginPage('Username atau password salah'));
    }
    attempts.delete(key);
    await createSession(req, res, user.id);
    return res.redirect('/admin/');
  } catch (err) { next(err); }
});

async function logout(req, res, next) {
  try {
    const token = getCookie(req, COOKIE);
    if (token) await pool.query('DELETE FROM admin_sessions WHERE id = ?', [hashToken(token)]);
    res.clearCookie(COOKIE, { path: '/admin' });
    return res.redirect('/admin/login');
  } catch (err) { next(err); }
}
router.get('/logout', logout);
router.post('/logout', logout);

module.exports = router;
