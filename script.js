// ============================================================
// KONFIGURASI — ganti YOUR_SCRIPT_ID dengan ID Web App kamu
// ============================================================
const API_URL = 'https://script.google.com/macros/s/AKfycbzyyEfDUwvTomniJHGdp6T61Bk7jSVsJySqdDZYjPSKZErmmFVpmrNXrdRuwRH0Hr0kaw/exec';

// Daftar tugas lokal (array JS)
let localTasks = [];

// Data terakhir dari spreadsheet (untuk WhatsApp & modal)
let lastFormData = {};

// ============================================================
// NAVIGASI
// ============================================================
const PAGES = ['home', 'jadwal', 'tentang', 'lokasi', 'riwayat'];

function showPage(page) {
  PAGES.forEach(p => document.getElementById(`page-${p}`).classList.add('hidden'));
  document.getElementById(`page-${page}`).classList.remove('hidden');

  // Update active nav link
  document.querySelectorAll('.nav-link').forEach(el => el.classList.remove('active'));

  if (page === 'home')    fetchSchedule();
  if (page === 'riwayat') fetchHistory();
}

function toggleMenu() {
  const menu = document.getElementById('mobile-menu');
  const iconOpen  = document.getElementById('icon-open');
  const iconClose = document.getElementById('icon-close');
  menu.classList.toggle('hidden');
  iconOpen.classList.toggle('hidden');
  iconClose.classList.toggle('hidden');
}

// ============================================================
// TOAST
// ============================================================
let toastTimer = null;
function showToast(msg, type = 'default', duration = 3000) {
  const toast = document.getElementById('toast');
  const msgEl  = document.getElementById('toast-msg');
  const colors = { default: 'bg-gray-800', success: 'bg-green-600', error: 'bg-red-500', warn: 'bg-orange-500' };
  msgEl.className = `text-white text-sm px-5 py-3 rounded-xl shadow-lg ${colors[type] || colors.default}`;
  msgEl.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), duration);
}

// ============================================================
// MODAL
// ============================================================
function showModal(msg, waUrl = '') {
  document.getElementById('modal-msg').textContent = msg;
  const waBtn = document.getElementById('modal-wa-btn');
  if (waUrl) {
    waBtn.classList.remove('hidden');
    waBtn.onclick = () => window.open(waUrl, '_blank');
  } else {
    waBtn.classList.add('hidden');
  }
  document.getElementById('modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal').classList.add('hidden');
}

// ============================================================
// FORMAT HELPERS
// ============================================================
function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d)) return dateStr;
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatStatus(status) {
  const map = {
    'belum selesai':    { label: 'Belum Selesai', cls: 'bg-[#800000] text-[#F2E8C6]' },
    'sedang dikerjakan':{ label: 'Dikerjakan',    cls: 'bg-[#982B1C] text-[#F2E8C6]' },
    'selesai':          { label: 'Selesai',        cls: 'bg-[#DAD4B5] text-[#800000]' },
  };
  const s = (status || '').toLowerCase();
  return map[s] || { label: status || '-', cls: 'bg-[#DAD4B5] text-[#800000]' };
}

function isDeadlineSoon(dateStr) {
  if (!dateStr) return false;
  const diff = (new Date(dateStr) - new Date()) / 864e5;
  return diff >= 0 && diff <= 3;
}

function isOverdue(dateStr) {
  if (!dateStr) return false;
  return new Date(dateStr) < new Date();
}

// ============================================================
// HELPER — ambil field dengan berbagai kemungkinan nama key
// ============================================================
function getField(item, ...keys) {
  for (const key of keys) {
    // cek exact
    if (item[key] !== undefined && item[key] !== '') return item[key];
    // cek case-insensitive
    const found = Object.keys(item).find(k => k.toLowerCase().trim() === key.toLowerCase().trim());
    if (found && item[found] !== undefined && item[found] !== '') return item[found];
  }
  return '-';
}

// ============================================================
// FETCH JADWAL dari Spreadsheet (GET)
// ============================================================
async function fetchSchedule() {
  const grid = document.getElementById('schedule-grid');
  grid.innerHTML = '<div class="col-span-full text-center text-gray-400 py-10 text-sm">⏳ Memuat jadwal...</div>';

  try {
    const res  = await fetch(`${API_URL}?action=getJadwal`);
    const data = await res.json();

    if (!Array.isArray(data) || !data.length) {
      grid.innerHTML = '<div class="col-span-full text-center text-gray-400 py-10 text-sm">📭 Belum ada jadwal.</div>';
      updateStats([]);
      return;
    }

    updateStats(data);

    grid.innerHTML = data.map((item, i) => {
      const mapel    = getField(item, 'Mata Pelajaran', 'mata pelajaran', 'mapel', 'subject');
      const deskripsi = getField(item, 'Deskripsi', 'deskripsi', 'description', 'tugas');
      const deadline  = getField(item, 'Deadline', 'deadline', 'batas waktu');
      const status    = getField(item, 'Status', 'status');
      const st      = formatStatus(status);
      const overdue = isOverdue(deadline);
      const soon    = isDeadlineSoon(deadline);
      const urgentBar = overdue ? 'border-t-4 border-t-red-500' : soon ? 'border-t-4 border-t-orange-400' : 'border-t-4 border-t-maroon';
      return `
        <div class="bg-white rounded-2xl shadow-md ${urgentBar} p-4 card-lift animate-fadeIn flex flex-col gap-3"
             style="animation-delay:${i * 50}ms">
          <div class="flex items-start justify-between gap-2">
            <span class="text-xs font-bold bg-maroon text-[#F2E8C6] px-2.5 py-1 rounded-lg truncate max-w-[60%]">${mapel}</span>
            <span class="text-xs px-2 py-1 rounded-lg shrink-0 font-semibold ${st.cls}">${st.label}</span>
          </div>
          <p class="text-sm font-semibold text-gray-700 leading-snug line-clamp-2">${deskripsi}</p>
          <div class="flex items-center gap-1.5 text-xs text-gray-400">
            <span>📅</span>
            <span>${formatDate(deadline)}</span>
            ${overdue ? '<span class="text-red-500 font-semibold ml-1">⚠ Terlambat</span>' : soon ? '<span class="text-orange-500 font-semibold ml-1">⏰ Segera!</span>' : ''}
          </div>
          <button onclick='addTask(${JSON.stringify(item)})'
            class="mt-auto w-full text-xs bg-maroon hover:bg-darkred transition text-[#F2E8C6] px-3 py-2 rounded-xl font-bold shadow-sm">
            ➕ Tambah ke Daftar
          </button>
        </div>`;
    }).join('');
  } catch (err) {
    grid.innerHTML = '<div class="col-span-full text-center text-red-400 py-10 text-sm">❌ Gagal memuat jadwal. Cek URL API.</div>';
    console.error(err);
  }
}

// ============================================================
// UPDATE STATS (Home)
// ============================================================
function updateStats(data) {
  document.getElementById('stat-total').textContent   = data.length;
  document.getElementById('stat-soon').textContent    = data.filter(d => isDeadlineSoon(getField(d, 'Deadline', 'deadline'))).length;
  document.getElementById('stat-overdue').textContent = data.filter(d => isOverdue(getField(d, 'Deadline', 'deadline'))).length;
  document.getElementById('stat-done').textContent    = data.filter(d => getField(d, 'Status', 'status').toLowerCase() === 'selesai').length;
}

// ============================================================
// TAMBAH KE DAFTAR LOKAL
// ============================================================
function addTask(item) {
  const mapel = getField(item, 'Mata Pelajaran', 'mata pelajaran', 'mapel', 'subject');
  const desk  = getField(item, 'Deskripsi', 'deskripsi', 'description', 'tugas');
  const dl    = getField(item, 'Deadline', 'deadline', 'batas waktu');

  localTasks.push({ mapel, desk, dl });
  renderLocalTasks();
  showToast(`✅ "${mapel}" ditambahkan ke daftar!`, 'success');
}

function renderLocalTasks() {
  const el = document.getElementById('task-list');
  const countEl = document.getElementById('task-count');
  if (countEl) countEl.textContent = localTasks.length;

  if (!localTasks.length) {
    el.innerHTML = '<p class="text-xs text-gray-400 text-center py-2">Belum ada tugas. Klik "Tambah" pada card jadwal.</p>';
    return;
  }
  el.innerHTML = localTasks.map((t, i) => `
    <div class="flex items-center justify-between bg-[#fffdf5] border border-maroon/10 rounded-xl px-4 py-2.5 shadow-sm text-sm animate-slideIn">
      <div class="flex items-center gap-2 min-w-0">
        <span class="w-2 h-2 bg-maroon rounded-full shrink-0"></span>
        <span class="font-semibold text-maroon truncate">${t.mapel}</span>
        <span class="text-gray-400 text-xs truncate hidden sm:block">— ${t.desk}</span>
      </div>
      <div class="flex items-center gap-3 shrink-0 ml-2">
        <span class="text-xs text-gray-400 hidden sm:block">📅 ${formatDate(t.dl)}</span>
        <button onclick="removeTask(${i})" class="text-maroon/40 hover:text-maroon transition text-base leading-none font-bold">✕</button>
      </div>
    </div>`).join('');
}

function removeTask(index) {
  localTasks.splice(index, 1);
  renderLocalTasks();
}

// ============================================================
// KIRIM PR ke Spreadsheet (POST)
// ============================================================
async function sendTask() {
  const nama      = document.getElementById('f-nama').value.trim();
  const mapel     = document.getElementById('f-mapel').value.trim();
  const deadline  = document.getElementById('f-deadline').value;
  const deskripsi = document.getElementById('f-deskripsi').value.trim();

  if (!nama || !mapel || !deadline || !deskripsi) {
    showToast('⚠ Semua field wajib diisi!', 'warn');
    return;
  }

  lastFormData = { nama, mapel, deadline, deskripsi };
  showToast('📤 Mengirim PR...', 'default');

  const payload = {
    action: 'addPR',
    nama, mapel, deadline, deskripsi,
    timestamp: new Date().toISOString(),
    status: 'belum selesai'
  };

  try {
    await fetch(API_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(payload),
    });

    // no-cors → tidak bisa baca response, anggap sukses
    clearForm();
    const waUrl = buildWhatsAppUrl(nama, mapel, deadline, deskripsi);
    showModal(`PR "${mapel}" dari ${nama} berhasil dikirim!`, waUrl);
    showToast('✅ PR berhasil dikirim!', 'success');
  } catch (err) {
    showToast('❌ Gagal mengirim: ' + err.message, 'error');
    console.error(err);
  }
}

function clearForm() {
  ['f-nama', 'f-mapel', 'f-deadline', 'f-deskripsi'].forEach(id => {
    document.getElementById(id).value = '';
  });
}

// ============================================================
// BAGIKAN VIA WHATSAPP
// ============================================================
function buildWhatsAppUrl(nama, mapel, deadline, deskripsi) {
  const msg = `📚 *Jadwal PR*\n👤 Nama: ${nama}\n📖 Mapel: ${mapel}\n📅 Deadline: ${formatDate(deadline)}\n📝 Deskripsi: ${deskripsi}\n\nStatus: Belum Selesai`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

function shareWhatsApp() {
  const nama      = document.getElementById('f-nama').value.trim();
  const mapel     = document.getElementById('f-mapel').value.trim();
  const deadline  = document.getElementById('f-deadline').value;
  const deskripsi = document.getElementById('f-deskripsi').value.trim();

  if (!nama || !mapel || !deadline || !deskripsi) {
    showToast('⚠ Isi form terlebih dahulu!', 'warn');
    return;
  }
  window.open(buildWhatsAppUrl(nama, mapel, deadline, deskripsi), '_blank');
}

// ============================================================
// FETCH RIWAYAT dari sheet Riwayat (GET)
// ============================================================
async function fetchHistory() {
  const container = document.getElementById('riwayat');
  container.innerHTML = '<div class="text-center text-gray-400 py-10 text-sm">⏳ Memuat riwayat...</div>';

  try {
    const res  = await fetch(`${API_URL}?action=getRiwayat`);
    const data = await res.json();

    if (!Array.isArray(data) || !data.length) {
      container.innerHTML = '<div class="text-center text-gray-400 py-10 text-sm">📭 Belum ada riwayat.</div>';
      return;
    }

    container.innerHTML = [...data].reverse().map((item, i) => {
      const mapel     = getField(item, 'Mata Pelajaran', 'mata pelajaran', 'mapel', 'subject');
      const nama      = getField(item, 'Nama', 'nama', 'name');
      const deskripsi = getField(item, 'Deskripsi', 'deskripsi', 'description', 'tugas');
      const deadline  = getField(item, 'Deadline', 'deadline');
      const timestamp = getField(item, 'Timestamp', 'timestamp', 'tanggal');
      const status    = getField(item, 'Status', 'status');
      const st = formatStatus(status);
      return `
        <div class="bg-white rounded-2xl shadow-md border border-maroon/10 overflow-hidden animate-fadeIn card-lift"
             style="animation-delay:${i * 40}ms">
          <div class="flex items-center gap-3 bg-gradient-to-r from-maroon to-darkred px-4 py-3">
            <span class="text-xs font-bold bg-[#F2E8C6] text-maroon px-2.5 py-1 rounded-lg">${mapel}</span>
            <span class="text-xs px-2.5 py-1 rounded-lg font-semibold ${st.cls}">${st.label}</span>
          </div>
          <div class="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p class="font-bold text-sm text-gray-800">${nama}</p>
              <p class="text-xs text-gray-500 mt-0.5">${deskripsi}</p>
            </div>
            <div class="text-xs text-gray-400 flex flex-col sm:items-end gap-1 shrink-0">
              <span class="flex items-center gap-1">📅 <span>${formatDate(deadline)}</span></span>
              <span class="flex items-center gap-1">🕐 <span>${formatDate(timestamp)}</span></span>
            </div>
          </div>
        </div>`;
    }).join('');
  } catch (err) {
    container.innerHTML = '<div class="text-center text-red-400 py-10 text-sm">❌ Gagal memuat riwayat.</div>';
    console.error(err);
  }
}

// ============================================================
// INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  showPage('home');

  // Auto refresh riwayat setiap 60 detik jika halaman aktif
  setInterval(() => {
    if (!document.getElementById('page-riwayat').classList.contains('hidden')) {
      fetchHistory();
    }
  }, 60000);
});
