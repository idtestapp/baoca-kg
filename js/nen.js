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
// Mật khẩu ban đầu điền sẵn khi thêm tài khoản (chọn 14/12/2026): phải đổi khi đăng nhập lần đầu,
// không được đặt lại thành mật khẩu này (app chặn; máy chủ: da_doi_mat_khau, SQL 26)
const MK_MAC_DINH = '11111111';
const so = (v) => (v === null || v === undefined || v === '' ? 0 : Number(v));
const DINH_DANG_SO = new Intl.NumberFormat('vi-VN');
const fmtSo = (v) => DINH_DANG_SO.format(so(v));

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
/* Tải hết kết quả của một truy vấn, vượt giới hạn 1.000 dòng mỗi lần của máy chủ.
   Phân trang theo id (keyset): mỗi trang nhanh như nhau dù ở đầu hay cuối danh sách.
   taoQuery() trả về truy vấn đã có select + bộ lọc, CHƯA có order/limit. giam = true: id lớn trước. */
async function layHet(taoQuery, { giam = false, sapXep = null } = {}) {
  const out = [];
  for (let cuoi = null; ;) {
    let x = taoQuery();
    if (cuoi !== null) x = giam ? x.lt('id', cuoi) : x.gt('id', cuoi);
    const d = await q(x.order('id', { ascending: !giam }).limit(1000));
    out.push(...d);
    if (d.length < 1000) break;
    cuoi = d[d.length - 1].id;
  }
  if (sapXep) out.sort(sapXep);
  return out;
}
const theoNgayId = (a, b) => (a.ngay_bao_ca < b.ngay_bao_ca ? -1 : a.ngay_bao_ca > b.ngay_bao_ca ? 1 : a.id - b.id);
/* Tải một khoảng ngày lớn: chia thành nhiều đoạn ngày, tải song song (mỗi đoạn vẫn phân trang theo id).
   Thay vì 20–30 lần gọi nối tiếp nhau, chỉ mất khoảng 4–5 lượt chờ. taoQuery(tu, den) trả về truy vấn đã lọc ngày. */
async function layTheoNgay(taoQuery, tu, den, { sapXep = theoNgayId, soDoan = 24, songSong = 6 } = {}) {
  const soNgay = Math.round((new Date(den + 'T00:00:00Z') - new Date(tu + 'T00:00:00Z')) / 864e5) + 1;
  if (!(soNgay > 1)) return layHet(() => taoQuery(tu, den), { sapXep });
  const buoc = Math.max(1, Math.ceil(soNgay / soDoan));
  const doan = [];
  for (let d = tu; d <= den; d = congNgay(d, buoc)) { const c = congNgay(d, buoc - 1); doan.push([d, c < den ? c : den]); }
  const kq = new Array(doan.length);
  let tiep = 0;
  const tho = async () => { while (tiep < doan.length) { const i = tiep++; kq[i] = await layHet(() => taoQuery(doan[i][0], doan[i][1])); } };
  await Promise.all(Array.from({ length: Math.min(songSong, doan.length) }, tho));
  const out = kq.flat();
  if (sapXep) out.sort(sapXep);
  return out;
}

// Ngày giờ: luôn ngày trước, tháng sau, năm đủ 4 số, rồi đến giờ (vd 30/11/2026 14:07)
// Việt Nam cố định UTC+7, không đổi giờ theo mùa: cộng 7 giờ rồi đọc theo UTC (nhanh hơn Intl nhiều lần khi in hàng chục nghìn dòng).
function gioVN(ts) {
  if (!ts) return '';
  const d = new Date(new Date(ts).getTime() + 7 * 36e5);
  if (isNaN(d)) return '';
  const h = (n) => String(n).padStart(2, '0');
  return `${h(d.getUTCDate())}/${h(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${h(d.getUTCHours())}:${h(d.getUTCMinutes())}`;
}

/* Ô chọn ngày/tháng luôn hiện dd/mm/yyyy (hoặc mm/yyyy), không phụ thuộc ngôn ngữ của trình duyệt hay máy.
   Ô gốc của trình duyệt vẫn giữ nguyên (đọc/ghi .value dạng yyyy-mm-dd như cũ) nhưng trong suốt, phủ lên ô hiển thị;
   bấm vào thì mở lịch chọn của máy. */
const GIA_TRI_O = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
function hienNgayO(inp) {
  const v = GIA_TRI_O.get.call(inp);
  if (!v) return '';
  if (inp.type === 'month') { const [y, m] = v.split('-'); return `${m}/${y}`; }
  return ngayVN(v);
}
function boocONgay(inp) {
  if (inp.dataset.boc || !inp.parentNode) return;
  inp.dataset.boc = '1';
  const vo = document.createElement('div');
  vo.className = 'o-ngay';
  const hien = document.createElement('div');
  hien.className = 'o-ngay-hien';
  hien.setAttribute('aria-hidden', 'true');
  inp.parentNode.insertBefore(vo, inp);
  vo.appendChild(hien);
  vo.appendChild(inp);
  const cap = () => {
    const t = hienNgayO(inp);
    hien.innerHTML = `<span class="${t ? '' : 'muted'}">${t || (inp.type === 'month' ? 'mm/yyyy' : 'dd/mm/yyyy')}</span>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>`;
    vo.classList.toggle('tat', inp.disabled);
  };
  // Gán .value bằng mã cũng cập nhật phần hiển thị
  Object.defineProperty(inp, 'value', { configurable: true, get() { return GIA_TRI_O.get.call(this); }, set(v) { GIA_TRI_O.set.call(this, v); cap(); } });
  inp.addEventListener('input', cap);
  inp.addEventListener('change', cap);
  inp.addEventListener('click', () => { try { inp.showPicker(); } catch (e) { /* trình duyệt cũ: tự mở khi chạm */ } });
  inp.addEventListener('focus', () => vo.classList.add('dang-chon'));
  inp.addEventListener('blur', () => vo.classList.remove('dang-chon'));
  cap();
}
function boocMoiONgay(goc = document) { goc.querySelectorAll?.('input[type=date]:not([data-boc]), input[type=month]:not([data-boc])').forEach(boocONgay); }
new MutationObserver((ds) => { for (const d of ds) d.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.matches('input[type=date], input[type=month]')) boocONgay(n); else boocMoiONgay(n); } }); })
  .observe(document.documentElement, { childList: true, subtree: true });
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
  // Thông báo từ máy chủ có ngày dạng 2026-12-07: đổi sang 07/12/2026
  return m.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3/$2/$1');
}
function toast(msg, loi = false) {
  const d = document.createElement('div');
  d.textContent = msg;
  if (loi) d.className = 'err';
  $('#toast').appendChild(d);
  setTimeout(() => d.remove(), loi ? 6000 : 3000);
}
/* Gọi máy chủ. Nếu trong lúc chờ người dùng đã chuyển sang màn hình khác (S.luot đổi) thì dừng luôn phần việc cũ,
   tránh việc màn hình cũ ghi đè hoặc báo lỗi lên màn hình mới. */
class DaChuyenManHinh extends Error { constructor() { super('Đã chuyển màn hình'); this.daRoi = true; } }
async function q(promise) {
  const luot = S.luot;
  const { data, error } = await promise;
  if (luot !== S.luot) throw new DaChuyenManHinh();
  if (error) throw error;
  return data;
}
// Lỗi "đã chuyển màn hình" không phải lỗi thật: bỏ qua, không báo
window.addEventListener('unhandledrejection', (e) => { if (e.reason && e.reason.daRoi) e.preventDefault(); });
// Thư viện Excel (~330 KB nén) chỉ tải khi dùng tới: xuất Excel, tải file mẫu, đọc file Excel.
// Đổi phiên bản thư viện thì đổi tên file ở đây (xem .github/workflows/thu-vien.yml).
const FILE_XLSX = 'js/thu-vien/xlsx-0.20.3.full.min.js';
let choXLSX = null;
function napXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (!choXLSX) {
    choXLSX = new Promise((xong, loi) => {
      const s = document.createElement('script');
      s.src = FILE_XLSX;
      s.onload = () => (window.XLSX ? xong(window.XLSX) : loi(new Error('Thư viện Excel tải về bị lỗi, tải lại trang rồi thử lại')));
      s.onerror = () => { s.remove(); loi(new Error('Không tải được thư viện Excel, kiểm tra mạng rồi thử lại')); };
      document.head.appendChild(s);
    }).catch((e) => { choXLSX = null; throw e; });
  }
  return choXLSX;
}
// Đoạn hướng dẫn dưới tiêu đề màn hình: thu gọn thành nút "Hướng dẫn", ai cần thì bấm để xem (html đã esc)
// Nội dung để trong <template>, chỉ đưa vào trang khi mở lần đầu (trang nhẹ, không lẫn chữ nút trong hướng dẫn với nút thật)
function huongDan(html) { return `<details class="huong-dan"><summary>Hướng dẫn</summary><template>${html}</template><div class="phu-de hd"></div></details>`; }
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (!d.open || !d.classList?.contains('huong-dan')) return;
  const tp = d.querySelector(':scope > template'), o = d.querySelector(':scope > .hd');
  if (tp && o && !o.childElementCount) o.append(tp.content.cloneNode(true));
}, true);
// Chạy một thao tác từ nút bấm: nút bị khóa và hiện vòng quay trong lúc chạy, bấm thêm lần nữa cũng không chạy lại
async function chay(btn, fn) {
  if (btn) {
    if (btn.dataset.dangChay) return undefined;
    btn.dataset.dangChay = '1'; btn.disabled = true; btn.classList.add('dang-chay'); btn.setAttribute('aria-busy', 'true');
  }
  try { return await fn(); }
  catch (e) { if (e && e.daRoi) return undefined; console.error(e); ghiLoi('nut', e); toast(thongBaoLoi(e), true); return undefined; }
  finally { if (btn) { delete btn.dataset.dangChay; btn.disabled = false; btn.classList.remove('dang-chay'); btn.removeAttribute('aria-busy'); } }
}
/* ---------- Ghi lỗi bất ngờ về máy chủ (bảng loi_giao_dien, xem ở Quản trị › Lỗi app) ----------
   Chỉ ghi lỗi lạ: lỗi JavaScript, màn hình/nút lỗi không rõ lý do, máy chủ quá thời gian hoặc báo lỗi lạ.
   Không ghi thông báo nghiệp vụ có chủ đích (mã P0001), dữ liệu trùng, sai ràng buộc, không có quyền, mất mạng, đăng nhập.
   Mỗi lần mở app gửi tối đa 20 lỗi khác nhau; chưa đăng nhập hoặc mất mạng thì giữ lại gửi sau. */
const PHIEN_BAN = ((document.querySelector('script[src*="nen.js?v="]') || {}).src || '').match(/v=(\w+)/)?.[1] || '';
const LOI_CHO = [];
const LOI_DA_GHI = new Set();
function laLoiBatNgo(e) {
  if (!e || e.daRoi) return false;
  const m = String(e.message || e);
  if (/Failed to fetch|NetworkError|Load failed|network|Invalid login|banned|JWT expired|refresh token/i.test(m)) return false;
  if (/^Auth/.test(e.name || '')) return false;
  if (['P0001', '23505', '23514', '23502', '42501', 'PGRST301'].includes(e.code)) return false;
  return true;
}
function ghiLoi(loai, e) {
  try {
    if (!laLoiBatNgo(e)) return;
    const td = String(e.message || e).slice(0, 500);
    if (LOI_DA_GHI.has(td) || LOI_DA_GHI.size >= 20) return;
    LOI_DA_GHI.add(td);
    const ct = [e.code ? 'Mã: ' + e.code : '', e.details ? 'Chi tiết: ' + e.details : '', e.hint ? 'Gợi ý: ' + e.hint : '', e.stack || ''].filter(Boolean).join('\n');
    LOI_CHO.push({ loai, thong_diep: td, chi_tiet: ct.slice(0, 3000), trang: location.hash || '#/', phien_ban: PHIEN_BAN,
      trinh_duyet: navigator.userAgent.slice(0, 300), man_hinh: `${window.innerWidth}x${window.innerHeight}`, lan: 0 });
    guiLoi();
  } catch (x) { /* ghi lỗi không được thì thôi, không để gây thêm lỗi */ }
}
async function guiLoi() {
  if (guiLoi.dang || !S.me || !LOI_CHO.length) return;
  guiLoi.dang = true;
  try {
    while (LOI_CHO.length && S.me) {
      const { lan, ...l } = LOI_CHO[0];
      const { error } = await sb.rpc('ghi_loi_giao_dien', { p_loi: l });
      if (error && ++LOI_CHO[0].lan < 3) break; // mất mạng: thử lại lần sau, tối đa 3 lần
      LOI_CHO.shift();
    }
  } catch (x) { /* bỏ qua */ } finally { guiLoi.dang = false; }
}
setInterval(guiLoi, 30 * 1000);
window.addEventListener('error', (ev) => {
  const t = ev.target;
  if (t && t !== window && t.tagName === 'SCRIPT') { ghiLoi('tai-file', { message: 'Không tải được file ' + (t.src || '').replace(location.origin, '') }); return; }
  if (t === window || !t) ghiLoi('js', ev.error || { message: `${ev.message || 'Lỗi JavaScript'}${ev.filename ? ` (${ev.filename.split('/').pop()}:${ev.lineno})` : ''}` });
}, true);
window.addEventListener('unhandledrejection', (e) => { if (!(e.reason && e.reason.daRoi)) ghiLoi('promise', e.reason || { message: 'Promise bị từ chối không rõ lý do' }); });

/* ---------- Nhập dở: giữ trên máy phần đang gõ trong các hộp nhập ----------
   Lỡ đóng hộp, mất mạng lúc bấm Lưu, hay bị tự đăng xuất giữa chừng thì không mất phần đang gõ: mở lại sẽ điền sẵn.
   Lưu trong trình duyệt của máy này, tách riêng từng tài khoản (máy dùng chung không thấy của nhau), tự bỏ sau 3 ngày.
   Lưu lên máy chủ thành công, bấm Hủy hoặc bấm Đăng xuất thì xóa. */
const NHAP_DO_GIU = 3 * 864e5;
const nhapDoKhoa = () => (S.me ? 'nhap-do:' + S.me.id : null);
function nhapDoLuu(o) {
  const k = nhapDoKhoa(); if (!k) return;
  try { if (Object.keys(o).length) localStorage.setItem(k, JSON.stringify(o)); else localStorage.removeItem(k); } catch (e) { /* bộ nhớ trình duyệt bị chặn: bỏ qua */ }
}
function nhapDoDoc() {
  const k = nhapDoKhoa(); if (!k) return {};
  try {
    const o = JSON.parse(localStorage.getItem(k) || '{}') || {};
    let doi = false;
    for (const [x, v] of Object.entries(o)) if (!v || !(Date.now() - v.luc < NHAP_DO_GIU)) { delete o[x]; doi = true; }
    if (doi) nhapDoLuu(o);
    return o;
  } catch (e) { return {}; }
}
const nhapDoLay = (khoa) => nhapDoDoc()[khoa] || null;
function nhapDoXoa(khoa) { const o = nhapDoDoc(); if (khoa in o) { delete o[khoa]; nhapDoLuu(o); } }
const nhapDoCuaBaoCa = (id) => Object.entries(nhapDoDoc()).filter(([, v]) => v.baoCa === id).map(([khoa, v]) => ({ khoa, ...v }));
/* Gắn tự lưu vào hộp m: mỗi lần gõ/chọn (chờ 300 ms) ghi lại layDuLieu(). Chưa gõ gì thì không tạo nhập dở. */
function ganNhapDo(m, khoa, thongTin, layDuLieu) {
  let hen = null;
  const ghi = () => {
    clearTimeout(hen); hen = null;
    if (!S.me || !m.isConnected) return;
    try { const o = nhapDoDoc(); o[khoa] = { ...thongTin, luc: Date.now(), duLieu: layDuLieu() }; nhapDoLuu(o); } catch (e) { /* bỏ qua */ }
  };
  const henGhi = () => { clearTimeout(hen); hen = setTimeout(ghi, 300); };
  m.addEventListener('input', henGhi);
  m.addEventListener('change', henGhi);
  return { henGhi, xoa: () => { clearTimeout(hen); hen = null; nhapDoXoa(khoa); } };
}
// Dòng báo trong hộp khi vừa điền lại phần nhập dở
const tinNhapDo = (nd) => (nd ? `<div class="tin row sb nhap-do-tin"><span>Đã điền lại phần nhập dở lúc ${gioVN(nd.luc)} (chưa lưu).</span>
  <button type="button" class="btn nho" data-bo-nhap-do>Bỏ, nhập lại từ đầu</button></div>` : '');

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

/* ---------- Bảng vừa khung: không phải kéo ngang ----------
   Bảng nằm trong khung .scroll mà rộng hơn khung thì chuyển sang dạng thẻ (mỗi hàng một thẻ, nhãn cột cạnh giá trị;
   màn rộng xếp nhiều thẻ một hàng). Bảng nằm trong khối 2 cột (.luoi-khoi) thì trước hết cho khối đó chiếm cả hàng.
   Chỉ xét lại khi nội dung bảng đổi (MutationObserver, chỉ thay đổi bên trong khung đó) hoặc khung đổi bề ngang
   (ResizeObserver): mỗi lần xét phải dàn trang bảng hai lần, bảng dài vài trăm hàng mất vài trăm mili giây, nên không
   xét lại khi chỗ khác trên trang đổi (thông báo, vòng quay…). Khung có lớp khong-the thì bỏ qua. */
function vuaBang(sc) {
  const bang = [...sc.querySelectorAll(':scope > table, :scope > .khoi-sau table')];
  if (!bang.length || sc.classList.contains('khong-the')) return;
  // Khóa = lần đổi nội dung + bề ngang khung, lấy sau khi đã đặt dạng: cùng khóa thì kết quả như lần trước
  const khoa = () => `${sc._phienBang || 0}|${sc.clientWidth}`;
  if (sc._khoaVua === khoa()) return;
  datDangBang(sc, bang);
  sc._khoaVua = khoa();
}
function datDangBang(sc, bang) {
  const sec = sc.closest('.luoi-khoi > section');
  bang.forEach((b) => b.classList.remove('dang-the'));
  if (sec && sec.dataset.tuRong) { sec.classList.remove('rong'); delete sec.dataset.tuRong; }
  if (!sc.clientWidth) return;
  const tran = () => sc.scrollWidth > sc.clientWidth + 2;
  if (!tran()) return;
  if (sec && !sec.classList.contains('rong')) { sec.classList.add('rong'); sec.dataset.tuRong = '1'; if (!tran()) return; }
  // Nhãn cho ô chưa có data-nhan: lấy chữ ở hàng tiêu đề cùng cột (bỏ mũi tên sắp xếp)
  const dau = bang[0].rows[0];
  const nhan = dau && dau.querySelector('th') ? [...dau.cells].map((c) => c.textContent.replace(/[↓↑]/g, '').trim()) : [];
  bang.forEach((b) => {
    b.classList.add('dang-the');
    for (const tr of b.rows) {
      if (tr === dau) continue;
      [...tr.cells].forEach((td, i) => { if (td.tagName === 'TD' && !td.hasAttribute('data-nhan') && nhan[i]) td.dataset.nhan = nhan[i]; });
    }
  });
}
(() => {
  const roBang = new ResizeObserver((ds) => { for (const d of ds) vuaBang(d.target); });
  const theoDoi = (sc) => { if (!sc._theoDoi) { sc._theoDoi = true; roBang.observe(sc); } }; // lần đầu theo dõi cũng xét một lần
  const boTheoDoi = (sc) => { if (sc._theoDoi) { sc._theoDoi = false; roBang.unobserve(sc); } };
  const cho = new Set(); let hen = false;
  const xetLai = () => { hen = false; for (const sc of cho) if (sc.isConnected) vuaBang(sc); cho.clear(); };
  const khiDoi = (ds) => {
    for (const d of ds) {
      const t = d.target;
      // Khối hàng dựng dần khi cuộn (.khoi-sau) đã dựng đúng dạng của bảng đầu; chữ trong nút đổi không ảnh hưởng bề ngang bảng
      if (!t.closest || t.closest('.khoi-sau, button')) continue;
      for (const n of d.addedNodes) if (n.nodeType === 1) { if (n.matches('.scroll')) theoDoi(n); else if (n.firstElementChild) n.querySelectorAll('.scroll').forEach(theoDoi); }
      for (const n of d.removedNodes) if (n.nodeType === 1 && !n.isConnected) { if (n.matches('.scroll')) boTheoDoi(n); else if (n.firstElementChild) n.querySelectorAll('.scroll').forEach(boTheoDoi); }
      const sc = t.closest('.scroll');
      if (sc) { sc._phienBang = (sc._phienBang || 0) + 1; cho.add(sc); }
    }
    if (cho.size && !hen) { hen = true; requestAnimationFrame(xetLai); }
  };
  const bd = () => { new MutationObserver(khiDoi).observe(document.body, { childList: true, subtree: true }); document.querySelectorAll('.scroll').forEach(theoDoi); };
  if (document.body) bd(); else document.addEventListener('DOMContentLoaded', bd);
})();
