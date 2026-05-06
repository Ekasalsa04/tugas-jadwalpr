// ================================================================
// GOOGLE APPS SCRIPT — Jadwal PR
// Tempel seluruh kode ini di: https://script.google.com
// ================================================================
//
// STRUKTUR SPREADSHEET:
//   Sheet "Jadwal"  → kolom: Mata Pelajaran | Deadline | Deskripsi | Status
//   Sheet "Riwayat" → kolom: Timestamp | Nama | Mata Pelajaran | Deadline | Deskripsi | Status
//
// ================================================================

const SHEET_JADWAL  = 'Jadwal';
const SHEET_RIWAYAT = 'Riwayat';

// ----------------------------------------------------------------
// GET — ambil jadwal atau riwayat
// ----------------------------------------------------------------
function doGet(e) {
  const action = e.parameter.action;
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  try {
    if (action === 'getJadwal') {
      return jsonResponse(sheetToJson(ss.getSheetByName(SHEET_JADWAL)));
    }

    if (action === 'getRiwayat') {
      return jsonResponse(sheetToJson(ss.getSheetByName(SHEET_RIWAYAT)));
    }

    return jsonResponse({ status: 'error', message: 'Unknown action' });
  } catch (err) {
    return jsonResponse({ status: 'error', message: err.message });
  }
}

// ----------------------------------------------------------------
// POST — simpan PR baru ke sheet Riwayat
// ----------------------------------------------------------------
function doPost(e) {
  try {
    const body   = JSON.parse(e.postData.contents);
    const action = body.action;
    const ss     = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'addPR') {
      const sheet = ss.getSheetByName(SHEET_RIWAYAT);
      sheet.appendRow([
        body.timestamp  || new Date().toISOString(),
        body.nama       || '',
        body.mapel      || '',
        body.deadline   || '',
        body.deskripsi  || '',
        body.status     || 'belum selesai',
      ]);
      return jsonResponse({ status: 'success', message: 'PR berhasil disimpan' });
    }

    return jsonResponse({ status: 'error', message: 'Unknown action' });
  } catch (err) {
    return jsonResponse({ status: 'error', message: err.message });
  }
}

// ----------------------------------------------------------------
// HELPERS
// ----------------------------------------------------------------
function sheetToJson(sheet) {
  if (!sheet) return [];
  const rows    = sheet.getDataRange().getValues();
  const headers = rows[0];
  return rows.slice(1)
    .filter(row => row.some(cell => cell !== ''))
    .map(row => {
      const obj = {};
      headers.forEach((h, i) => {
        // Format tanggal jika berupa Date object
        obj[h] = row[i] instanceof Date
          ? Utilities.formatDate(row[i], Session.getScriptTimeZone(), 'yyyy-MM-dd')
          : row[i];
      });
      return obj;
    });
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
