/*
 * printer.js - mendeteksi dan mengirim data ke printer thermal dari browser.
 *
 * Tiga jalur sambungan (semuanya lewat API bawaan Chrome / Edge):
 *   usb       -> WebUSB         : printer kabel USB
 *   bluetooth -> Web Bluetooth  : printer Bluetooth jenis BLE
 *   serial    -> Web Serial     : printer Bluetooth klasik (SPP) yang sudah
 *                                 di-pairing di sistem operasi (muncul sbg port COM),
 *                                 atau printer USB-serial
 *
 * Syarat: halaman harus HTTPS (atau localhost) dan pengguna harus klik tombol
 * saat pertama kali memilih perangkat. Setelah diizinkan, USB & Serial dikenali
 * lagi otomatis tanpa klik.
 *
 * Pemakaian:
 *   ThermalPrinter.onStatus(function (s) { ... });
 *   await ThermalPrinter.pair('usb');        // dari klik tombol
 *   await ThermalPrinter.print(bytes);       // bytes dari EscPos.buildReceipt()
 */
(function (root) {
  "use strict";

  var PREF_KEY = "moocoffee.printer";

  // Layanan BLE yang umum dipakai printer thermal murah. Web Bluetooth hanya
  // boleh membaca layanan yang didaftarkan di sini.
  var BLE_SERVICES = [
    "000018f0-0000-1000-8000-00805f9b34fb",
    "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
    "49535343-fe7d-4ae5-8fa9-9fafd205e455",
    "0000ff00-0000-1000-8000-00805f9b34fb",
    "0000fff0-0000-1000-8000-00805f9b34fb",
    "0000ffe0-0000-1000-8000-00805f9b34fb",
    "0000ae30-0000-1000-8000-00805f9b34fb",
    "0000fee7-0000-1000-8000-00805f9b34fb"
  ];

  var BLE_CHUNK = 20; // aman untuk semua printer BLE; naikkan bila printer Anda kuat
  var USB_CHUNK = 4096;
  var SERIAL_CHUNK = 512;

  var current = null; // { transport, id, name, send(bytes), close() }
  var status = { state: "idle", transport: null, name: "", message: "" };
  var statusListeners = [];
  var deviceListeners = [];

  function sleep(ms) {
    return new Promise(function (r) {
      setTimeout(r, ms);
    });
  }

  function makeError(code, message) {
    var err = new Error(message);
    err.code = code;
    return err;
  }

  /* ---------- preferensi (disimpan per browser) ---------- */

  function getPrefs() {
    var defaults = { transport: "", id: "", name: "", cols: 32, baud: 9600, auto: false };
    try {
      var raw = root.localStorage.getItem(PREF_KEY);
      if (raw) {
        var saved = JSON.parse(raw);
        for (var k in saved) defaults[k] = saved[k];
      }
    } catch (e) {
      /* localStorage bisa diblokir; abaikan */
    }
    return defaults;
  }

  function savePrefs(patch) {
    var prefs = getPrefs();
    for (var k in patch) prefs[k] = patch[k];
    try {
      root.localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
    } catch (e) {
      /* abaikan */
    }
    return prefs;
  }

  /* ---------- status ---------- */

  function setStatus(state, extra) {
    status = {
      state: state,
      transport: (extra && extra.transport) || (current && current.transport) || null,
      name: (extra && extra.name) || (current && current.name) || "",
      message: (extra && extra.message) || ""
    };
    statusListeners.forEach(function (fn) {
      try {
        fn(status);
      } catch (e) {
        /* jangan biarkan listener merusak alur */
      }
    });
  }

  function emitDevices() {
    deviceListeners.forEach(function (fn) {
      try {
        fn();
      } catch (e) {
        /* abaikan */
      }
    });
  }

  /* ---------- deteksi dukungan browser ---------- */

  function support() {
    var nav = root.navigator || {};
    return {
      secure: !!root.isSecureContext,
      usb: !!nav.usb,
      bluetooth: !!nav.bluetooth,
      serial: !!nav.serial
    };
  }

  /* ---------- USB ---------- */

  function usbId(dev) {
    return "usb:" + dev.vendorId + ":" + dev.productId + ":" + (dev.serialNumber || "");
  }

  function usbName(dev) {
    return (
      dev.productName ||
      "USB " + dev.vendorId.toString(16) + ":" + dev.productId.toString(16)
    );
  }

  // Cari antarmuka yang punya endpoint bulk OUT (jalur kirim data ke printer).
  function findBulkOut(dev) {
    var best = null;
    (dev.configuration ? dev.configuration.interfaces : []).forEach(function (iface) {
      iface.alternates.forEach(function (alt) {
        alt.endpoints.forEach(function (ep) {
          if (ep.direction === "out" && ep.type === "bulk") {
            var cand = {
              interfaceNumber: iface.interfaceNumber,
              alternateSetting: alt.alternateSetting,
              endpointNumber: ep.endpointNumber,
              isPrinterClass: alt.interfaceClass === 7
            };
            if (!best || (cand.isPrinterClass && !best.isPrinterClass)) best = cand;
          }
        });
      });
    });
    return best;
  }

  async function connectUsb(dev) {
    try {
      await dev.open();
      if (dev.configuration === null) await dev.selectConfiguration(1);
      var found = findBulkOut(dev);
      if (!found) {
        throw makeError("NO_ENDPOINT", "Perangkat USB ini bukan printer (tidak ada jalur kirim data).");
      }
      await dev.claimInterface(found.interfaceNumber);
      if (found.alternateSetting) {
        await dev.selectAlternateInterface(found.interfaceNumber, found.alternateSetting);
      }
      return {
        transport: "usb",
        id: usbId(dev),
        name: usbName(dev),
        send: async function (bytes) {
          for (var i = 0; i < bytes.length; i += USB_CHUNK) {
            await dev.transferOut(found.endpointNumber, bytes.slice(i, i + USB_CHUNK));
          }
        },
        close: async function () {
          try {
            await dev.releaseInterface(found.interfaceNumber);
          } catch (e) {
            /* abaikan */
          }
          try {
            await dev.close();
          } catch (e) {
            /* abaikan */
          }
        }
      };
    } catch (err) {
      try {
        await dev.close();
      } catch (e) {
        /* abaikan */
      }
      if (err && (err.name === "SecurityError" || /claim|access denied/i.test(err.message || ""))) {
        throw makeError(
          "USB_BUSY",
          "Printer USB dipakai driver sistem. Di Windows pasang driver WinUSB (lewat Zadig) " +
            "untuk printer ini, atau pakai jalur Serial/Bluetooth. Di Android/Chromebook/Linux biasanya langsung bisa."
        );
      }
      throw err;
    }
  }

  /* ---------- Serial (COM / Bluetooth klasik) ---------- */

  function serialId(port) {
    var info = port.getInfo ? port.getInfo() : {};
    if (info.usbVendorId != null) return "serial:" + info.usbVendorId + ":" + info.usbProductId;
    if (info.bluetoothServiceClassId) return "serial:bt:" + info.bluetoothServiceClassId;
    return "serial:port";
  }

  function serialName(port) {
    var info = port.getInfo ? port.getInfo() : {};
    if (info.usbVendorId != null) {
      return "Serial USB " + info.usbVendorId.toString(16) + ":" + info.usbProductId.toString(16);
    }
    if (info.bluetoothServiceClassId) return "Serial Bluetooth";
    return "Port serial";
  }

  async function connectSerial(port) {
    var baud = Number(getPrefs().baud) || 9600;
    await port.open({ baudRate: baud });
    var writer = port.writable.getWriter();
    return {
      transport: "serial",
      id: serialId(port),
      name: serialName(port),
      send: async function (bytes) {
        for (var i = 0; i < bytes.length; i += SERIAL_CHUNK) {
          await writer.write(bytes.slice(i, i + SERIAL_CHUNK));
        }
      },
      close: async function () {
        try {
          writer.releaseLock();
        } catch (e) {
          /* abaikan */
        }
        try {
          await port.close();
        } catch (e) {
          /* abaikan */
        }
      }
    };
  }

  /* ---------- Bluetooth Low Energy ---------- */

  async function connectBle(device) {
    var server = await device.gatt.connect();
    var services = await server.getPrimaryServices();
    var target = null;
    for (var i = 0; i < services.length && !target; i++) {
      var chars = await services[i].getCharacteristics();
      for (var j = 0; j < chars.length; j++) {
        var p = chars[j].properties;
        if (p.writeWithoutResponse || p.write) {
          target = chars[j];
          break;
        }
      }
    }
    if (!target) {
      try {
        device.gatt.disconnect();
      } catch (e) {
        /* abaikan */
      }
      throw makeError(
        "NO_CHARACTERISTIC",
        "Perangkat Bluetooth ini tidak punya jalur cetak yang dikenal. " +
          "Kemungkinan printer Bluetooth klasik: pairing di sistem lalu pakai jalur Serial."
      );
    }
    var noResponse = !!target.properties.writeWithoutResponse;
    return {
      transport: "bluetooth",
      id: "ble:" + device.id,
      name: device.name || "Printer Bluetooth",
      device: device,
      send: async function (bytes) {
        for (var k = 0; k < bytes.length; k += BLE_CHUNK) {
          var part = bytes.slice(k, k + BLE_CHUNK);
          if (noResponse) await target.writeValueWithoutResponse(part);
          else await target.writeValueWithResponse(part);
          await sleep(8);
        }
      },
      close: async function () {
        try {
          if (device.gatt.connected) device.gatt.disconnect();
        } catch (e) {
          /* abaikan */
        }
      }
    };
  }

  /* ---------- daftar perangkat yang sudah diizinkan ---------- */

  // Mengembalikan perangkat yang pernah diizinkan pengguna di browser ini.
  async function listKnown() {
    var sup = support();
    var out = [];
    if (sup.usb) {
      try {
        (await root.navigator.usb.getDevices()).forEach(function (d) {
          out.push({ transport: "usb", id: usbId(d), name: usbName(d), ref: d });
        });
      } catch (e) {
        /* abaikan */
      }
    }
    if (sup.serial) {
      try {
        (await root.navigator.serial.getPorts()).forEach(function (p) {
          out.push({ transport: "serial", id: serialId(p), name: serialName(p), ref: p });
        });
      } catch (e) {
        /* abaikan */
      }
    }
    if (sup.bluetooth && root.navigator.bluetooth.getDevices) {
      try {
        (await root.navigator.bluetooth.getDevices()).forEach(function (d) {
          out.push({ transport: "bluetooth", id: "ble:" + d.id, name: d.name || "Printer Bluetooth", ref: d });
        });
      } catch (e) {
        /* abaikan */
      }
    }
    return out;
  }

  /* ---------- sambung / putus ---------- */

  async function disconnect() {
    var c = current;
    current = null;
    if (c) await c.close();
    setStatus("idle", { transport: null, name: "" });
  }

  async function connectEntry(entry) {
    await disconnect();
    setStatus("connecting", { transport: entry.transport, name: entry.name });
    try {
      var conn;
      if (entry.transport === "usb") conn = await connectUsb(entry.ref);
      else if (entry.transport === "serial") conn = await connectSerial(entry.ref);
      else conn = await connectBle(entry.ref);
      current = conn;
      savePrefs({ transport: conn.transport, id: conn.id, name: conn.name });
      if (entry.transport === "bluetooth") {
        entry.ref.addEventListener("gattserverdisconnected", function () {
          if (current && current.device === entry.ref) {
            current = null;
            setStatus("idle", { transport: entry.transport, name: entry.name, message: "Bluetooth terputus." });
          }
        });
      }
      setStatus("connected");
      return conn;
    } catch (err) {
      current = null;
      setStatus("error", {
        transport: entry.transport,
        name: entry.name,
        message: friendly(err)
      });
      throw err;
    }
  }

  function friendly(err) {
    if (!err) return "Gagal terhubung ke printer.";
    if (err.code === "USB_BUSY" || err.code === "NO_ENDPOINT" || err.code === "NO_CHARACTERISTIC") {
      return err.message;
    }
    if (err.name === "NotFoundError") return "Tidak ada perangkat yang dipilih.";
    if (err.name === "NetworkError") return "Printer tidak terjangkau. Pastikan printer menyala dan dekat.";
    if (err.name === "SecurityError") return "Izin ditolak. Buka lewat HTTPS dan izinkan akses perangkat.";
    return err.message || "Gagal terhubung ke printer.";
  }

  // Dipanggil dari klik tombol: memunculkan jendela pilih perangkat bawaan browser.
  async function pair(transport) {
    var sup = support();
    if (!sup.secure) {
      throw makeError("INSECURE", "Halaman harus dibuka lewat HTTPS (atau localhost).");
    }
    if (!sup[transport]) {
      throw makeError("UNSUPPORTED", "Browser ini tidak mendukung jalur " + transport + ". Gunakan Chrome atau Edge.");
    }
    var ref;
    try {
      if (transport === "usb") ref = await root.navigator.usb.requestDevice({ filters: [] });
      else if (transport === "serial") ref = await root.navigator.serial.requestPort();
      else
        ref = await root.navigator.bluetooth.requestDevice({
          acceptAllDevices: true,
          optionalServices: BLE_SERVICES
        });
    } catch (err) {
      setStatus("idle", { message: friendly(err) });
      throw err;
    }
    var entry = {
      transport: transport,
      ref: ref,
      name:
        transport === "usb"
          ? usbName(ref)
          : transport === "serial"
            ? serialName(ref)
            : ref.name || "Printer Bluetooth"
    };
    var conn = await connectEntry(entry);
    emitDevices();
    return conn;
  }

  // Sambung ke printer yang tersimpan tanpa perlu klik (bila browser mengizinkan).
  async function autoConnect() {
    if (current) return current;
    var prefs = getPrefs();
    if (!prefs.id) return null;
    var known = await listKnown();
    for (var i = 0; i < known.length; i++) {
      if (known[i].id === prefs.id) {
        try {
          return await connectEntry(known[i]);
        } catch (e) {
          return null;
        }
      }
    }
    return null;
  }

  // Kirim byte ke printer. Menyambung otomatis bila perlu.
  async function print(bytes) {
    if (!current) await autoConnect();
    if (!current) {
      throw makeError("NOT_CONNECTED", "Printer belum terhubung.");
    }
    try {
      await current.send(bytes);
    } catch (err) {
      // Koneksi bisa saja sudah mati (kabel dicabut, printer mati). Coba sekali lagi.
      var prefs = getPrefs();
      await disconnect();
      var again = await autoConnect();
      if (!again) {
        setStatus("error", { transport: prefs.transport, name: prefs.name, message: friendly(err) });
        throw err;
      }
      await again.send(bytes);
    }
  }

  /* ---------- peristiwa colok / cabut ---------- */

  (function watch() {
    var nav = root.navigator || {};
    if (nav.usb && nav.usb.addEventListener) {
      nav.usb.addEventListener("connect", emitDevices);
      nav.usb.addEventListener("disconnect", function (ev) {
        if (current && current.transport === "usb" && current.id === usbId(ev.device)) {
          current = null;
          setStatus("idle", { transport: "usb", name: usbName(ev.device), message: "Kabel USB dicabut." });
        }
        emitDevices();
      });
    }
    if (nav.serial && nav.serial.addEventListener) {
      nav.serial.addEventListener("connect", emitDevices);
      nav.serial.addEventListener("disconnect", function () {
        if (current && current.transport === "serial") {
          current = null;
          setStatus("idle", { transport: "serial", message: "Port serial terputus." });
        }
        emitDevices();
      });
    }
  })();

  root.ThermalPrinter = {
    support: support,
    listKnown: listKnown,
    pair: pair,
    connect: connectEntry,
    autoConnect: autoConnect,
    disconnect: disconnect,
    print: print,
    getPrefs: getPrefs,
    savePrefs: savePrefs,
    friendlyError: friendly,
    getStatus: function () {
      return status;
    },
    isConnected: function () {
      return !!current;
    },
    onStatus: function (fn) {
      statusListeners.push(fn);
    },
    onDevicesChanged: function (fn) {
      deviceListeners.push(fn);
    }
  };
})(window);
