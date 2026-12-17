/*
 * escpos.js - pembuat struk dalam format ESC/POS (bahasa printer thermal).
 *
 * Tidak bergantung pada apa pun dan tidak menyentuh printer. Hanya mengubah
 * data transaksi menjadi:
 *   - bytes : Uint8Array yang siap dikirim ke printer (lihat printer.js)
 *   - text  : tampilan teks biasa untuk pratinjau di layar
 *
 * Lebar kertas:  58mm = 32 kolom,  80mm = 48 kolom.
 */
(function (root) {
  "use strict";

  var ESC = 0x1b;
  var GS = 0x1d;
  var LF = 0x0a;

  // Printer thermal murah hanya mengerti ASCII, jadi huruf lain dibersihkan.
  // Spasi di dalam teks dipertahankan (dipakai untuk perataan kolom).
  function clean(value) {
    return String(value == null ? "" : value)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201c\u201d]/g, '"')
      .replace(/[\u2013\u2014]/g, "-")
      .replace(/[\r\n\t]+/g, " ")
      .replace(/[^\x20-\x7e]/g, "?");
  }

  // Versi rapi: spasi ganda diringkas dan ujung dipangkas.
  function toAscii(value) {
    return clean(value).replace(/ {2,}/g, " ").trim();
  }

  // 15000 -> "15.000"
  function formatNumber(n) {
    var num = Math.round(Number(n) || 0);
    var sign = num < 0 ? "-" : "";
    return sign + String(Math.abs(num)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  function formatRp(n) {
    return "Rp " + formatNumber(n);
  }

  // Pecah teks menjadi baris-baris selebar `width` (tanpa memotong kata bila bisa).
  function wrap(text, width) {
    var out = [];
    var words = toAscii(text).split(" ");
    var line = "";
    words.forEach(function (word) {
      while (word.length > width) {
        if (line) {
          out.push(line);
          line = "";
        }
        out.push(word.slice(0, width));
        word = word.slice(width);
      }
      if (!line) line = word;
      else if ((line + " " + word).length <= width) line += " " + word;
      else {
        out.push(line);
        line = word;
      }
    });
    if (line || out.length === 0) out.push(line);
    return out;
  }

  function repeat(ch, n) {
    return new Array(Math.max(0, n) + 1).join(ch);
  }

  function Encoder(cols) {
    this.cols = cols || 32;
    this.bytes = [];
    this.preview = [];
    this._align = "left";
    this._w = 1; // pengali lebar huruf (1 atau 2)
  }

  Encoder.prototype._raw = function () {
    for (var i = 0; i < arguments.length; i++) this.bytes.push(arguments[i]);
    return this;
  };

  Encoder.prototype._eff = function () {
    return Math.floor(this.cols / this._w);
  };

  // ESC @ : reset printer
  Encoder.prototype.init = function () {
    return this._raw(ESC, 0x40);
  };

  // ESC a n : rata kiri / tengah / kanan
  Encoder.prototype.align = function (a) {
    this._align = a;
    return this._raw(ESC, 0x61, a === "center" ? 1 : a === "right" ? 2 : 0);
  };

  // ESC E n : huruf tebal
  Encoder.prototype.bold = function (on) {
    return this._raw(ESC, 0x45, on ? 1 : 0);
  };

  // GS ! n : ukuran huruf (lebar 1-2, tinggi 1-2)
  Encoder.prototype.size = function (w, h) {
    w = w === 2 ? 2 : 1;
    h = h === 2 ? 2 : 1;
    this._w = w;
    return this._raw(GS, 0x21, ((w - 1) << 4) | (h - 1));
  };

  // Cetak satu baris (sudah harus muat) lalu pindah baris.
  Encoder.prototype.line = function (str) {
    var s = clean(str);
    for (var i = 0; i < s.length; i++) this.bytes.push(s.charCodeAt(i));
    this.bytes.push(LF);
    var eff = this._eff();
    var pv = s;
    if (this._align === "center") pv = repeat(" ", Math.floor((eff - s.length) / 2)) + s;
    else if (this._align === "right") pv = repeat(" ", eff - s.length) + s;
    this.preview.push(pv);
    return this;
  };

  // Cetak teks panjang: dipecah otomatis sesuai lebar.
  Encoder.prototype.print = function (str) {
    var self = this;
    wrap(str, this._eff()).forEach(function (l) {
      self.line(l);
    });
    return this;
  };

  Encoder.prototype.sep = function (ch) {
    var prev = this._align;
    this.align("left");
    this.line(repeat(ch || "-", this._eff()));
    return this.align(prev);
  };

  // Kiri dan kanan dalam satu baris: "Kopi Susu          18.000"
  Encoder.prototype.row = function (left, right) {
    var eff = this._eff();
    var indent = (clean(left).match(/^ */) || [""])[0];
    var l = toAscii(left);
    var r = toAscii(right);
    var prev = this._align;
    this.align("left");
    var room = eff - r.length - 1 - indent.length;
    if (room < 1) {
      this.print(l);
      this.align("right");
      this.line(r);
    } else {
      var parts = wrap(l, room).map(function (p) {
        return indent + p;
      });
      var last = parts.pop();
      var self = this;
      parts.forEach(function (p) {
        self.line(p);
      });
      this.line(last + repeat(" ", eff - last.length - r.length) + r);
    }
    return this.align(prev);
  };

  Encoder.prototype.feed = function (n) {
    for (var i = 0; i < n; i++) this.preview.push("");
    return this._raw(ESC, 0x64, n); // ESC d n
  };

  // GS V 1 : potong sebagian (diabaikan printer tanpa pemotong)
  Encoder.prototype.cut = function () {
    return this._raw(GS, 0x56, 0x01);
  };

  // ESC p 0 25 250 : buka laci uang (bila terpasang di port printer)
  Encoder.prototype.openDrawer = function () {
    return this._raw(ESC, 0x70, 0x00, 0x19, 0xfa);
  };

  Encoder.prototype.result = function () {
    return {
      bytes: new Uint8Array(this.bytes),
      text: this.preview.join("\n")
    };
  };

  /*
   * data = {
   *   store: { name, tagline, address, phone, footer },
   *   order: { code, date_text, cashier, customer, method, total, paid, change },
   *   items: [ { name, qty, price, subtotal } ]
   * }
   * opts = { cols: 32|48, cut: true, openDrawer: false }
   */
  function buildReceipt(data, opts) {
    opts = opts || {};
    var cols = opts.cols || 32;
    var st = data.store || {};
    var o = data.order || {};
    var e = new Encoder(cols).init();

    e.align("center");
    var name = toAscii(st.name || "");
    if (name) {
      var big = name.length <= Math.floor(cols / 2);
      e.bold(true);
      if (big) e.size(2, 2);
      e.print(name);
      if (big) e.size(1, 1);
      e.bold(false);
    }
    if (st.tagline) e.print(st.tagline);
    if (st.address) e.print(st.address);
    if (st.phone) e.print("Telp: " + st.phone);
    e.sep("-");

    e.align("left");
    e.print("Order: " + (o.code || "-"));
    if (o.date_text) e.print("Waktu: " + o.date_text);
    if (o.cashier) e.print("Kasir: " + o.cashier);
    if (o.customer) e.print("Nama: " + o.customer);
    e.sep("-");

    (data.items || []).forEach(function (it) {
      e.print(it.name);
      e.row(
        "  " + it.qty + " x " + formatNumber(it.price),
        formatNumber(it.subtotal)
      );
    });
    e.sep("-");

    var method = String(o.method || "").toUpperCase();
    e.bold(true);
    e.row("TOTAL", formatRp(o.total));
    e.bold(false);
    e.row("BAYAR" + (method ? " (" + method + ")" : ""), formatRp(o.paid));
    if (String(o.method).toLowerCase() === "tunai") {
      e.row("KEMBALI", formatRp(o.change));
    }
    e.sep("-");

    e.align("center");
    if (st.footer) e.print(st.footer);
    e.feed(3);
    if (opts.openDrawer) e.openDrawer();
    if (opts.cut !== false) e.cut();
    return e.result();
  }

  // Cetak uji: dipakai di halaman pengaturan printer.
  function buildTestPage(opts) {
    opts = opts || {};
    var cols = opts.cols || 32;
    var e = new Encoder(cols).init();
    e.align("center").bold(true).size(2, 2).print("TEST PRINT");
    e.size(1, 1).bold(false);
    e.print(opts.storeName || "Moo Coffee");
    e.sep("=");
    e.align("left");
    e.print("Printer terhubung dengan baik.");
    e.print("Lebar kertas: " + (cols >= 48 ? "80mm" : "58mm") + " (" + cols + " kolom)");
    e.row("Kiri", "Kanan");
    e.row("Kopi Susu", "18.000");
    e.sep("-");
    e.align("center").print("Selesai");
    e.feed(3);
    if (opts.cut !== false) e.cut();
    return e.result();
  }

  var api = {
    Encoder: Encoder,
    buildReceipt: buildReceipt,
    buildTestPage: buildTestPage,
    toAscii: toAscii,
    wrap: wrap,
    formatNumber: formatNumber,
    formatRp: formatRp
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.EscPos = api;
})(typeof window !== "undefined" ? window : this);
