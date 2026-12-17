/*
 * receipt-print.js - tombol cetak di halaman struk (/admin/transaksi/:id).
 * Memakai escpos.js (membuat struk) dan printer.js (mengirim ke printer).
 */
(function () {
  "use strict";

  var dataEl = document.getElementById("receipt-data");
  var statusEl = document.getElementById("printer-status");
  var btnThermal = document.getElementById("btn-thermal");
  var btnBrowser = document.getElementById("btn-browser");
  if (!dataEl || !btnThermal) return;

  var data = JSON.parse(dataEl.textContent);

  function setMsg(text, kind) {
    statusEl.textContent = text;
    statusEl.className = "printer-status no-print" + (kind ? " " + kind : "");
  }

  function buildBytes() {
    var cols = Number(ThermalPrinter.getPrefs().cols) || 32;
    return EscPos.buildReceipt(data, { cols: cols }).bytes;
  }

  function deviceLabel() {
    var prefs = ThermalPrinter.getPrefs();
    return prefs.name || "printer";
  }

  // fromAuto = true bila dipicu otomatis (tanpa klik pengguna).
  async function printThermal(fromAuto) {
    var bytes = buildBytes();
    btnThermal.disabled = true;
    setMsg("Mengirim ke printer...");
    try {
      try {
        await ThermalPrinter.print(bytes);
      } catch (err) {
        if (err.code !== "NOT_CONNECTED") throw err;
        var prefs = ThermalPrinter.getPrefs();
        if (!prefs.transport) {
          setMsg("Belum ada printer yang diatur. Buka halaman Printer untuk menghubungkan.", "bad");
          return;
        }
        if (fromAuto) {
          setMsg(
            "Printer " + deviceLabel() + " perlu dihubungkan ulang. Klik \"Cetak ke Printer Thermal\".",
            "bad"
          );
          return;
        }
        // Dari klik pengguna: boleh memunculkan jendela pilih perangkat.
        await ThermalPrinter.pair(prefs.transport);
        await ThermalPrinter.print(bytes);
      }
      setMsg("Struk terkirim ke " + deviceLabel() + ".", "ok");
    } catch (err) {
      setMsg(ThermalPrinter.friendlyError(err), "bad");
    } finally {
      btnThermal.disabled = false;
    }
  }

  btnThermal.addEventListener("click", function () {
    printThermal(false);
  });

  btnBrowser.addEventListener("click", function () {
    window.print();
  });

  // Transaksi baru (?baru=1) + cetak otomatis aktif -> langsung cetak sekali saja.
  var params = new URLSearchParams(window.location.search);
  if (params.get("baru") === "1") {
    params.delete("baru");
    var rest = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (rest ? "?" + rest : ""));
    var prefs = ThermalPrinter.getPrefs();
    if (prefs.auto && prefs.id) printThermal(true);
  }
})();
