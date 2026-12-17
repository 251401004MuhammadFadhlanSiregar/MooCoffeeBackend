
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

module.exports = { getSpreadsheetData };