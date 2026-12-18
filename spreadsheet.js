
async function getSpreadsheetData() {
  const scriptUrl = process.env.GOOGLE_SCRIPT_URL;
  const apiToken = process.env.GOOGLE_SCRIPT_TOKEN;

  if (!scriptUrl || !apiToken) {
    throw new Error("Konfigurasi Google Spreadsheet belum lengkap.");
  }

  const url = new URL(scriptUrl);
  url.searchParams.set("token", apiToken);

  const response = await fetch(url.toString());

  if (!response.ok) {
    throw new Error("Gagal menghubungi Google Spreadsheet API.");
  }

  const result = await response.json();

  if (!result.success) {
    throw new Error(result.message || "Gagal mengambil data spreadsheet.");
  }

  return result.data;
}


// Mengirim data dari website ke Google Spreadsheet
async function sendSpreadsheetData(action, data) {
  const scriptUrl = process.env.GOOGLE_SCRIPT_URL;
  const apiToken = process.env.GOOGLE_SCRIPT_TOKEN;

  if (!scriptUrl || !apiToken) {
    throw new Error("Konfigurasi Google Spreadsheet belum lengkap.");
  }

  const url = new URL(scriptUrl);
  url.searchParams.set("token", apiToken);

  const response = await fetch(url.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      action,
      data
    })
  });

  if (!response.ok) {
    throw new Error("Gagal mengirim data ke Google Spreadsheet.");
  }

  const result = await response.json();

  if (!result.success) {
    throw new Error(result.message || "Gagal mengirim data spreadsheet.");
  }

  return result;
}


// Mengirim stok terbaru MySQL ke Google Spreadsheet
async function syncStockToSpreadsheet(id, stok) {
  return await sendSpreadsheetData("updateAvailability", {
    id: String(id),
    stok: Number(stok)
  });
}


// Mencatat transaksi tanpa mengurangi stok lagi
async function logTransactionToSpreadsheet(data) {
  return await sendSpreadsheetData("logTransaction", data);
}


module.exports = {
  getSpreadsheetData,
  sendSpreadsheetData,
  syncStockToSpreadsheet,
  logTransactionToSpreadsheet
};
