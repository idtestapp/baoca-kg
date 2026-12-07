/* App Báo ca – XN Khuôn gá · Nền: cấu hình, môi trường, trạng thái chung, tiện ích, hộp thoại */
'use strict';

// Hai môi trường: "that" (đang dùng) và "thu" (để thử thay đổi trước khi đưa lên bản thật).
// Mở app với ?moi_truong=thu để chuyển sang bản thử, ?moi_truong=that để quay lại. Lựa chọn được nhớ trên máy.
const MOI_TRUONG = {
  that: { url: 'https://gdeyqtqsiatvrqektiog.supabase.co', key: 'sb_publishable_bzxqRquRjxqw4JSHS0JgNg_iv-5i7P2' },
  thu: { url: 'https://nksvzsmbidbhhhkezeuy.supabase.co', key: 'sb_publishable_qLqHMxeUosK5ydULB1HpUg_aNZFA9FJ' },
};
const MT = (() => {
  const q = (location.search.match(/[?&]moi_truong=(that|thu)\b/) || [])[1];
  try {
    if (q) localStorage.setItem('moi-truong', q);
    const luu = localStorage.getItem('moi-truong');
    return MOI_TRUONG[luu] ? luu : 'that';
  } catch (e) { return q || 'that'; }
})();
if (MT === 'thu') document.documentElement.dataset.moiTruong = 'thu';

const CAU_HINH = {
  ...MOI_TRUONG[MT],
  duoiEmail: '@baoca-kg.local',
  phutTuDangXuat: 30,
};

const sb = window.__SB_TEST__ || supabase.createClient(CAU_HINH.url, CAU_HINH.key, {
  auth: { persistSession: true, autoRefreshToken: true },
});

const S = {
  me: null,
  dm: { nv: [], may: [], nc: [], ca: [], ld: [], ch: {} },
  dongMo: null,
};

const TRANG_THAI = { nhap: 'Nháp', cho_duyet: 'Chờ duyệt', da_duyet: 'Đã duyệt', tra_lai: 'Bị trả lại' };
const VAI_TRO = { cong_nhan: 'Công nhân', truong_ca: 'Trưởng ca', quan_doc: 'Quản đốc', quan_tri: 'Quản trị' };
const TT_DONG = { dang_lam: 'Đang làm', hoan_tat: 'Hoàn tất', dong: 'Đã đóng' };

/* ---------- Tiện ích ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const so = (v) => (v === null || v === undefined || v === '' ? 0 : Number(v));
const fmtSo = (v) => so(v).toLocaleString('vi-VN');

function homNay() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
}
function congNgay(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function ngayVN(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}
function gioVN(ts) {
  if (!ts) return '';
  return new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' }).format(new Date(ts));
}
function phutCa(ca) {
  if (!ca) return 480;
  const p = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  let d = p(ca.gio_ket_thuc) - p(ca.gio_bat_dau);
  if (d <= 0) d += 1440;
  return d;
}
function caHienTai() {
  const now = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  const [h, m] = now.split(':').map(Number);
  const t = h * 60 + m;
  const p = (x) => { const [a, b] = x.split(':').map(Number); return a * 60 + b; };
  const ca = S.dm.ca.filter((c) => c.dang_dung);
  return ca.find((c) => {
    const a = p(c.gio_bat_dau), b = p(c.gio_ket_thuc);
    return a < b ? t >= a && t < b : t >= a || t < b;
  }) || ca[0];
}
function thongBaoLoi(e) {
  if (!e) return 'Lỗi không xác định';
  const m = e.message || String(e);
  if (e.code === '23505' || /duplicate key/.test(m)) {
    if (/bao_ca_nhan_vien_id_ngay_bao_ca/.test(m)) return 'Ngày này đã có báo ca.';
    if (/bao_ca_gia_cong/.test(m)) return 'Đã có dòng cùng chi tiết, nguyên công và máy trong báo ca này.';
    if (/ma_may/.test(m)) return 'Mã máy đã tồn tại.';
    return 'Dữ liệu bị trùng.';
  }
  if (/ng_can_bien_ban/.test(m)) return 'Có NG thì phải ghi số biên bản nhập phế.';
  if (/dung_may_can_may/.test(m)) return 'Dừng máy thì phải chọn máy.';
  if (/row-level security|permission denied/.test(m)) return 'Bạn không có quyền làm việc này.';
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Mất kết nối mạng. Kiểm tra mạng rồi thử lại.';
  if (/Invalid login credentials/i.test(m)) return 'Sai mã nhân viên hoặc mật khẩu.';
  if (/banned/i.test(m)) return 'Tài khoản đã bị khóa.';
  return m;
}
function toast(msg, loi = false) {
  const d = document.createElement('div');
  d.textContent = msg;
  if (loi) d.className = 'err';
  $('#toast').appendChild(d);
  setTimeout(() => d.remove(), loi ? 6000 : 3000);
}
async function q(promise) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}
async function chay(btn, fn) {
  if (btn) btn.disabled = true;
  try { return await fn(); }
  catch (e) { console.error(e); toast(thongBaoLoi(e), true); return undefined; }
  finally { if (btn) btn.disabled = false; }
}
const coVai = (v) => !!S.me && S.me.vai_tro.includes(v);
const laQT = () => coVai('quan_tri');
const laQD = () => coVai('quan_doc') || laQT();
const laDuyet = () => coVai('truong_ca') || laQD();
const tenNV = (id) => (S.dm.nv.find((n) => n.id === id) || {}).ho_ten || '—';
const maNV = (id) => (S.dm.nv.find((n) => n.id === id) || {}).ma_nv || '';
const tenCa = (id) => (S.dm.ca.find((c) => c.id === id) || {}).ten || '—';
const tenNC = (id) => (S.dm.nc.find((c) => c.id === id) || {}).ten || '—';
const tenMay = (id) => { const m = S.dm.may.find((c) => c.id === id); return m ? `${m.ma_may} · ${m.ten_may}` : '—'; };
const maMay = (id) => (S.dm.may.find((c) => c.id === id) || {}).ma_may || '—';
const tenLD = (id) => (S.dm.ld.find((c) => c.id === id) || {}).ten || '—';
const badge = (tt) => `<span class="badge ${esc(tt)}">${esc(TRANG_THAI[tt] || TT_DONG[tt] || tt)}</span>`;

/* ---------- Hộp thoại ---------- */
function moModal(html, onMo) {
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-bg"><div class="modal">${html}</div></div>`;
  const bg = $('.modal-bg', root);
  bg.addEventListener('click', (e) => { if (e.target === bg) dongModal(); });
  if (onMo) onMo($('.modal', root));
}
function dongModal() { $('#modal-root').innerHTML = ''; }
// Hộp hỏi nằm chồng lên trên, không làm mất form đang mở
function hopChong(html) {
  const el = document.createElement('div');
  el.className = 'modal-bg';
  el.style.zIndex = 55;
  el.innerHTML = `<div class="modal">${html}</div>`;
  document.body.appendChild(el);
  return el;
}
function hoi(tieuDe, noiDung, nutDongY = 'Đồng ý', nguyHiem = false) {
  return new Promise((res) => {
    const el = hopChong(`<h3>${esc(tieuDe)}</h3><p>${noiDung}</p>
      <div class="actions"><button class="btn ${nguyHiem ? 'do ' : ''}chinh" data-ok>${esc(nutDongY)}</button>
      <button class="btn" data-huy>Hủy</button></div>`);
    $('[data-ok]', el).onclick = () => { el.remove(); res(true); };
    $('[data-huy]', el).onclick = () => { el.remove(); res(false); };
  });
}
function nhapLyDo(tieuDe, goiY = '') {
  return new Promise((res) => {
    const el = hopChong(`<h3>${esc(tieuDe)}</h3>
      <label class="f"><span>Lý do</span><textarea rows="3" class="ld-in">${esc(goiY)}</textarea></label>
      <div class="actions"><button class="btn chinh" data-ok>Xác nhận</button><button class="btn" data-huy>Hủy</button></div>`);
    const ta = $('.ld-in', el); ta.focus();
    $('[data-ok]', el).onclick = () => {
      if (!ta.value.trim()) { toast('Phải ghi lý do', true); return; }
      el.remove(); res(ta.value.trim());
    };
    $('[data-huy]', el).onclick = () => { el.remove(); res(null); };
  });
}
