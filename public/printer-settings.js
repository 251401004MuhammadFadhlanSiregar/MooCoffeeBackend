/*
 * printer-settings.js - halaman /admin/printer: hubungkan printer,
 * atur lebar kertas, pratinjau struk, dan cetak uji.
 */
(function () {
  "use strict";

  var $ = function (id) {
    return document.getElementById(id);
  };

  var statusEl = $("printer-status");
  var knownEl = $("known-devices");
  var colsEl = $("paper-cols");
  var baudEl = $("baud");
  var autoEl = $("auto-print");
  var previewEl = $("preview");
  var buttons = {
    usb: $("btn-usb"),
    bluetooth: $("btn-ble"),
    serial: $("btn-serial")
  };
  var TRANSPORT_LABEL = { usb: "USB", bluetooth: "Bluetooth", serial: "Serial" };

  /* ---------- dukungan browser ---------- */

  function renderSupport() {
    var s = ThermalPrinter.support();
    var rows = [
      [s.secure, "Halaman aman (HTTPS / localhost)"],
      [s.usb, "WebUSB (printer kabel USB)"],
      [s.bluetooth, "Web Bluetooth (printer BLE)"],
      [s.serial, "Web Serial (Bluetooth klasik / COM)"]
    ];
    $("support-info").innerHTML = rows
      .map(function (r) {
        return '<li class="' + (r[0] ? "ok" : "no") + '">' + r[1] + "</li>";
      })
      .join("");
    buttons.usb.disabled = !(s.secure && s.usb);
    buttons.bluetooth.disabled = !(s.secure && s.bluetooth);
    buttons.serial.disabled = !(s.secure && s.serial);
    $("baud-group").style.display = s.serial ? "" : "none";
  }

  /* ---------- status ---------- */

  function renderStatus(st) {
    var text;
    var kind = "";
    if (st.state === "connected") {
      text = "Terhubung: " + st.name + " (" + TRANSPORT_LABEL[st.transport] + ")";
      kind = "ok";
    } else if (st.state === "connecting") {
      text = "Menyambung ke " + (st.name || "printer") + "...";
    } else if (st.state === "error") {
      text = st.message;
      kind = "bad";
    } else {
      text = st.message || "Belum ada printer terhubung.";
      if (st.message) kind = "bad";
    }
    statusEl.textContent = text;
    statusEl.className = "printer-status" + (kind ? " " + kind : "");
    $("btn-test").disabled = st.state === "connecting";
    $("btn-disconnect").disabled = st.state !== "connected";
    refreshKnown();
  }

  /* ---------- daftar perangkat ---------- */

  async function refreshKnown() {
    var list = await ThermalPrinter.listKnown();
    var prefs = ThermalPrinter.getPrefs();
    knownEl.innerHTML = "";
    if (list.length === 0) {
      knownEl.innerHTML =
        '<li class="hint">Belum ada. Klik salah satu tombol Hubungkan di atas dan pilih printer Anda.</li>';
      return;
    }
    list.forEach(function (entry) {
      var li = document.createElement("li");
      var label = document.createElement("span");
      label.textContent = entry.name;
      var badge = document.createElement("span");
      badge.className = "badge-transport";
      badge.textContent = TRANSPORT_LABEL[entry.transport];
      label.appendChild(badge);
      if (entry.id === prefs.id) {
        var star = document.createElement("small");
        star.textContent = " (dipakai)";
        label.appendChild(star);
      }
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-small";
      btn.textContent = "Pakai";
      btn.addEventListener("click", function () {
        ThermalPrinter.connect(entry).catch(function () {
          /* pesan sudah ditampilkan lewat status */
        });
      });
      li.appendChild(label);
      li.appendChild(btn);
      knownEl.appendChild(li);
    });
  }

  /* ---------- pratinjau ---------- */

  function formValue(name) {
    var el = document.querySelector('[name="' + name + '"]');
    return el ? el.value : "";
  }

  function renderPreview() {
    var cols = Number(colsEl.value) || 32;
    var sample = {
      store: {
        name: formValue("store_name"),
        tagline: formValue("store_tagline"),
        address: formValue("store_address"),
        phone: formValue("store_phone"),
        footer: formValue("footer_text")
      },
      order: {
        code: "MC-20261217-0001",
        date_text: "17/12/2026 19:45",
        cashier: "admin",
        customer: "Budi",
        method: "tunai",
        total: 48000,
        paid: 50000,
        change: 2000
      },
      items: [
        { name: "Kopi Susu", qty: 2, price: 18000, subtotal: 36000 },
        { name: "Roti Bakar", qty: 1, price: 12000, subtotal: 12000 }
      ]
    };
    previewEl.textContent = EscPos.buildReceipt(sample, { cols: cols }).text;
  }

  /* ---------- aksi ---------- */

  function pairWith(transport) {
    ThermalPrinter.pair(transport).catch(function (err) {
      // Batal memilih perangkat bukan kesalahan yang perlu dipamerkan.
      if (err && err.name === "NotFoundError") return;
      statusEl.textContent = ThermalPrinter.friendlyError(err);
      statusEl.className = "printer-status bad";
    });
  }

  buttons.usb.addEventListener("click", function () {
    pairWith("usb");
  });
  buttons.bluetooth.addEventListener("click", function () {
    pairWith("bluetooth");
  });
  buttons.serial.addEventListener("click", function () {
    pairWith("serial");
  });

  $("btn-disconnect").addEventListener("click", function () {
    ThermalPrinter.disconnect();
  });

  $("btn-test").addEventListener("click", async function () {
    var cols = Number(colsEl.value) || 32;
    var bytes = EscPos.buildTestPage({ cols: cols, storeName: formValue("store_name") }).bytes;
    try {
      await ThermalPrinter.print(bytes);
      statusEl.textContent = "Cetak uji terkirim.";
      statusEl.className = "printer-status ok";
    } catch (err) {
      statusEl.textContent =
        err.code === "NOT_CONNECTED"
          ? "Belum ada printer terhubung. Pilih printer dulu."
          : ThermalPrinter.friendlyError(err);
      statusEl.className = "printer-status bad";
    }
  });

  colsEl.addEventListener("change", function () {
    ThermalPrinter.savePrefs({ cols: Number(colsEl.value) });
    renderPreview();
  });
  baudEl.addEventListener("change", function () {
    ThermalPrinter.savePrefs({ baud: Number(baudEl.value) });
  });
  autoEl.addEventListener("change", function () {
    ThermalPrinter.savePrefs({ auto: autoEl.checked });
  });
  document.querySelectorAll("#settings-form input, #settings-form textarea").forEach(function (el) {
    el.addEventListener("input", renderPreview);
  });

  ThermalPrinter.onStatus(renderStatus);
  ThermalPrinter.onDevicesChanged(refreshKnown);

  /* ---------- awal ---------- */

  var prefs = ThermalPrinter.getPrefs();
  colsEl.value = String(prefs.cols);
  baudEl.value = String(prefs.baud);
  autoEl.checked = !!prefs.auto;
  renderSupport();
  renderPreview();
  renderStatus(ThermalPrinter.getStatus());
  if (prefs.id) ThermalPrinter.autoConnect();
})();
