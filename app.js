
require("dotenv").config();

const express = require("express");
const path = require("path");
const { initDb } = require("./db");

const { router: authRoutes } = require("./routes/auth");
const posRoutes = require("./routes/pos");
const spreadsheetRoutes = require("./routes/spreadsheet");

const app = express();
const port = process.env.PORT || 3000;

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Assets
app.use("/admin/public", express.static(path.join(__dirname, "public")));

// Routes login dan autentikasi
app.use("/admin", authRoutes);

// Routes kasir dan dashboard Axel
app.use("/admin", posRoutes);

// API Google Spreadsheet (khusus admin yang sudah login)
app.use("/admin/api/spreadsheet", spreadsheetRoutes);

// Redirect root ke /admin
app.get("/", (req, res) => res.redirect("/admin"));

initDb()
  .then(() => {
    app.listen(port, () => {
      console.log(`Moo Coffee server running at http://localhost:${port}`);
    });
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err);
    process.exit(1);
  });
