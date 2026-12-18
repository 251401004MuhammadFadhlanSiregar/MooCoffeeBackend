require('dotenv').config();
const express = require('express');
const path = require('path');
const { initDb } = require('./db');
const { router: authRoutes } = require('./routes/auth');
const posRoutes = require('./routes/pos');
const printerRoutes = require('./routes/printer');
const spreadsheetRoutes = require('./routes/spreadsheet');

const app = express();
const port = process.env.PORT || 3000;

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Assets
app.use('/admin/public', express.static(path.join(__dirname, 'public')));

// Routes
// Note: order matters. posRoutes will handle dashboard / and specific POS routes.
// authRoutes handles /login, /setup, /logout.
app.use('/admin', authRoutes);
app.use('/admin', posRoutes);
app.use('/admin', printerRoutes);
app.use('/admin/api/spreadsheet', spreadsheetRoutes);

// Redirect root to /admin
app.get('/', (req, res) => res.redirect('/admin'));

initDb().then(() => {
  app.listen(port, () => {
    console.log(`Moo Coffee server running at http://localhost:${port}`);
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});
