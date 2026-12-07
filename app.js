/* =====================================================================
   APP BÁO CA – XÍ NGHIỆP KHUÔN GÁ
   Giao diện web một trang, dữ liệu trên Supabase.
   ===================================================================== */
'use strict';

const CAU_HINH = {
  url: 'https://gdeyqtqsiatvrqektiog.supabase.co',
  key: 'sb_publishable_bzxqRquRjxqw4JSHS0JgNg_iv-5i7P2',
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

/* ---------- Đăng nhập ---------- */
let hetGioTimer = null;
function datLaiHetGio() {
  clearTimeout(hetGioTimer);
  hetGioTimer = setTimeout(async () => {
    if (S.me) { await sb.auth.signOut(); toast('Đã tự đăng xuất do lâu không thao tác'); location.hash = ''; khoiDong(); }
  }, CAU_HINH.phutTuDangXuat * 60 * 1000);
}
['click', 'keydown', 'touchstart'].forEach((ev) => document.addEventListener(ev, datLaiHetGio, { passive: true }));

function manHinhDangNhap(loi = '') {
  S.me = null;
  $('#nav').innerHTML = '';
  $('#who').innerHTML = ''; $('#who-m').innerHTML = '';
  document.body.classList.add('dang-xuat');
  $('#main').innerHTML = `<div class="login card">
    <h1>Đăng nhập</h1>
    ${loi ? `<div class="loi">${esc(loi)}</div>` : ''}
    <form id="f-dn">
      <label class="f"><span>Mã nhân viên</span><input type="text" id="dn-ma" autocomplete="username" autocapitalize="characters" required></label>
      <label class="f"><span>Mật khẩu</span><input type="password" id="dn-mk" autocomplete="current-password" required></label>
      <button class="btn chinh full" type="submit">Đăng nhập</button>
    </form>
    <p class="muted">Quên mật khẩu: nhờ quản trị đặt lại.</p></div>`;
  $('#dn-ma').focus();
  $('#f-dn').onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('button', e.target);
    const ma = $('#dn-ma').value.trim().toLowerCase();
    await chay(btn, async () => {
      const { error } = await sb.auth.signInWithPassword({ email: ma + CAU_HINH.duoiEmail, password: $('#dn-mk').value });
      if (error) throw error;
      await khoiDong();
    });
  };
}

async function taiDanhMuc() {
  const [nv, may, nc, ca, ld, ch, nhom, to, loi] = await Promise.all([
    q(sb.from('nhan_vien').select('id, ma_nv, ho_ten, vai_tro, dang_lam, phai_doi_mat_khau, nhom_id, to_id, loai_ld, he_so, dien_giai').order('ma_nv')),
    q(sb.from('may_moc').select('*').order('ma_may')),
    q(sb.from('nguyen_cong').select('*').order('thu_tu', { nullsFirst: false })),
    q(sb.from('ca_lam_viec').select('*').order('gio_bat_dau')),
    q(sb.from('ly_do_dung').select('*').order('id')),
    q(sb.from('cau_hinh').select('*')),
    q(sb.from('nhom').select('*').order('thu_tu', { nullsFirst: false })),
    q(sb.from('to_sx').select('*').order('ten')),
    q(sb.from('nguyen_nhan_loi').select('*').order('thu_tu', { nullsFirst: false })),
  ]);
  S.dm = { nv, may, nc, ca, ld, nhom, to, loi, ch: Object.fromEntries(ch.map((r) => [r.khoa, r.gia_tri])) };
}

async function khoiDong() {
  try {
    const { data } = await sb.auth.getSession();
    if (!data.session) return manHinhDangNhap();
    const uid = data.session.user.id;
    const me = await q(sb.from('nhan_vien').select('*').eq('id', uid).maybeSingle());
    if (!me) { await sb.auth.signOut(); return manHinhDangNhap('Tài khoản chưa có hồ sơ nhân viên. Báo quản trị.'); }
    if (!me.dang_lam) { await sb.auth.signOut(); return manHinhDangNhap('Tài khoản đã ngừng hoạt động.'); }
    S.me = me;
    await taiDanhMuc();
    veNguoiDung(me);
    document.body.classList.remove('dang-xuat');
    datLaiHetGio();
    if (me.phai_doi_mat_khau) return manHinhDoiMatKhau(true);
    veNav();
    dieuHuong();
  } catch (e) {
    console.error(e);
    $('#main').innerHTML = `<div class="loi">${esc(thongBaoLoi(e))}</div><button class="btn" onclick="location.reload()">Tải lại</button>`;
  }
}

function manHinhDoiMatKhau(batBuoc) {
  if (batBuoc) $('#nav').innerHTML = '';
  $('#main').innerHTML = `<div class="login card"><h1>Đổi mật khẩu</h1>
    ${batBuoc ? '<div class="tin">Lần đầu đăng nhập, bạn cần đặt mật khẩu mới.</div>' : ''}
    <form id="f-mk">
      <label class="f"><span>Mật khẩu mới (tối thiểu 6 ký tự)</span><input type="password" id="mk1" autocomplete="new-password" required minlength="6"></label>
      <label class="f"><span>Nhập lại mật khẩu mới</span><input type="password" id="mk2" autocomplete="new-password" required minlength="6"></label>
      <button class="btn chinh full" type="submit">Lưu mật khẩu</button>
    </form></div>`;
  $('#f-mk').onsubmit = async (e) => {
    e.preventDefault();
    const a = $('#mk1').value, b = $('#mk2').value;
    if (a !== b) return toast('Hai mật khẩu không khớp', true);
    await chay($('button', e.target), async () => {
      const { error } = await sb.auth.updateUser({ password: a });
      if (error) throw error;
      await q(sb.rpc('da_doi_mat_khau'));
      S.me.phai_doi_mat_khau = false;
      toast('Đã đổi mật khẩu');
      veNav();
      location.hash = '#/bao-ca';
      dieuHuong();
    });
  };
}

/* ---------- Giao diện sáng / tối ---------- */
const ICON = {
  baoCa: '<path d="M9 4h6v3H9zM7 5H5v16h14V5h-2"/><path d="M9 12h6M9 16h4"/>',
  duyet: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 10"/>',
  phieu: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  quanTri: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  baoCao: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  taiKhoan: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  mat: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  trang: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  lamMoi: '<path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16m0 4v-4h-4"/>',
};
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
function datGiaoDien(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('giao-dien', t); } catch (e) { /* bỏ qua */ }
  const nut = $('#doi-giao-dien');
  nut.innerHTML = svg(t === 'toi' ? 'mat' : 'trang');
  nut.title = t === 'toi' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối';
  document.querySelector('meta[name=theme-color]').content = t === 'toi' ? '#0b1723' : '#f4efe4';
}
datGiaoDien(document.documentElement.dataset.theme === 'toi' ? 'toi' : 'sang');
// Chiều cao thanh trên, để menu dính ngay bên dưới trên điện thoại
new ResizeObserver(() => document.documentElement.style.setProperty('--cao-top', $('#topbar').offsetHeight + 'px')).observe($('#topbar'));
$('#doi-giao-dien').onclick = () => datGiaoDien(document.documentElement.dataset.theme === 'toi' ? 'sang' : 'toi');
$('#lam-moi').innerHTML = svg('lamMoi');
$('#lam-moi').onclick = () => lamMoi();

function veNguoiDung(me) {
  const vai = me.vai_tro.map((v) => VAI_TRO[v]).join(', ');
  const chu = (me.ho_ten.replace(/\(.*?\)/g, ' ').trim().split(/\s+/).pop() || me.ma_nv).charAt(0).toUpperCase();
  $('#who').innerHTML = `<span class="avatar">${esc(chu)}</span><div class="ten"><b>${esc(me.ho_ten)}</b><small>${esc(me.ma_nv)} · ${esc(vai)}</small></div>
    <button id="who-out" title="Đăng xuất">Đăng xuất</button>`;
  $('#who-m').innerHTML = `<b>${esc(me.ho_ten)}</b>${esc(me.ma_nv)} · ${esc(vai)}`;
  $('#who-out').onclick = async () => { await sb.auth.signOut(); location.hash = ''; manHinhDangNhap(); };
}

/* ---------- Điều hướng ---------- */
const PHU_DE = {
  'bao-ca': 'Báo ca của bạn theo từng ngày. Bản nháp sửa được; gửi duyệt rồi thì chờ trưởng ca hoặc quản đốc duyệt.',
  duyet: 'Báo ca và yêu cầu sửa đang chờ duyệt. Người tự nhập hoặc nhập hộ không tự duyệt được.',
  phieu: 'Phiếu giao việc của xí nghiệp. Phiếu khẩn cấp và sắp đến hạn hiện lên trước.',
  'quan-tri': 'Tài khoản, danh mục, cấu hình, chốt kỳ và nhật ký sửa.',
  'tai-khoan': 'Thông tin đăng nhập và đổi mật khẩu.',
};
function veNav() {
  const muc = [['#/bao-ca', 'baoCa', 'Báo ca']];
  if (laDuyet()) muc.push(['#/duyet', 'duyet', 'Duyệt']);
  if (laDuyet()) muc.push(['#/phieu', 'phieu', 'Phiếu giao việc', 'Phiếu']);
  muc.push(laDuyet() ? ['#/bao-cao', 'baoCao', 'Báo cáo'] : ['#/bao-cao/phieu-thang', 'baoCao', 'Phiếu tháng']);
  if (laQT()) muc.push(['#/quan-tri', 'quanTri', 'Quản trị']);
  muc.push(['#/tai-khoan', 'taiKhoan', 'Tài khoản']);
  $('#nav').innerHTML = muc.map(([h, i, t, ngan]) => `<a href="${h}" data-h="${h}">${svg(i)}<span class="nhan-dai">${t}</span><span class="nhan-ngan">${ngan || t}</span><span class="dem hide"></span></a>`).join('');
  capNhatSoChoDuyet();
}
// Thêm dòng mô tả dưới tiêu đề các màn hình danh sách
function themPhuDe(p) {
  if (p[1] && p[0] !== 'quan-tri') return;
  const h1 = $('#main h1');
  if (!h1 || $('#main .phu-de') || !PHU_DE[p[0]]) return;
  const cha = h1.parentElement;
  const pd = document.createElement('p');
  pd.className = 'phu-de'; pd.textContent = PHU_DE[p[0]];
  if (cha.classList.contains('row') && cha.classList.contains('sb')) {
    const khoi = document.createElement('div');
    cha.insertBefore(khoi, h1); khoi.append(h1, pd);
    cha.className = 'dau-trang';
  } else h1.after(pd);
}
async function capNhatSoChoDuyet() {
  if (!laDuyet()) return;
  try {
    const [{ count: a }, { count: b }] = await Promise.all([
      sb.from('bao_ca').select('id', { count: 'exact', head: true }).eq('trang_thai', 'cho_duyet'),
      sb.from('yeu_cau_sua').select('id', { count: 'exact', head: true }).eq('trang_thai', 'cho'),
    ]);
    const n = (a || 0) + (b || 0);
    const el = $('#nav a[data-h="#/duyet"] .dem');
    if (el) { el.textContent = n; el.classList.toggle('hide', !n); }
    // Đang ở màn hình Duyệt mà có báo ca mới gửi lên: báo để bấm tải lại (không tự tải để khỏi mất ô đã tick)
    if ((location.hash || '').startsWith('#/duyet') && S.soChoLucVe !== undefined && n !== S.soChoLucVe && !$('#co-moi')) {
      $('#main').insertAdjacentHTML('afterbegin', `<div class="tin row sb" id="co-moi"><span>Danh sách chờ duyệt vừa thay đổi (${n} mục).</span><button class="btn nho chinh" id="co-moi-nap">Tải lại</button></div>`);
      $('#co-moi-nap').onclick = () => lamMoi();
    }
    S.soChoMoiNhat = n;
  } catch (e) { /* bỏ qua */ }
}
// Nút làm mới: tải lại dữ liệu màn hình đang xem, giữ nguyên vị trí cuộn
async function lamMoi() {
  if (!S.me || S.me.phai_doi_mat_khau) return;
  const nut = $('#lam-moi'), y = window.scrollY;
  if (nut) nut.classList.add('dang-quay');
  try { await taiDanhMuc(); await dieuHuong(); window.scrollTo(0, y); } finally { if (nut) nut.classList.remove('dang-quay'); }
}
// Cứ 1 phút cập nhật số chờ duyệt; quay lại app sau khi chuyển tab cũng cập nhật ngay
setInterval(() => { if (S.me && document.visibilityState === 'visible') capNhatSoChoDuyet(); }, 60 * 1000);
document.addEventListener('visibilitychange', () => { if (S.me && document.visibilityState === 'visible') capNhatSoChoDuyet(); });
window.addEventListener('hashchange', () => { if (S.me && !S.me.phai_doi_mat_khau) dieuHuong(); });

async function dieuHuong() {
  const h = location.hash || '#/bao-ca';
  const p = h.slice(2).split('/');
  $$('#nav a').forEach((a) => a.classList.toggle('on', h === a.dataset.h || h.startsWith(a.dataset.h + '/')));
  $('#main').innerHTML = '<div class="loading">Đang tải…</div>';
  $('#main').onclick = null;
  dongModal();
  capNhatSoChoDuyet();
  try {
    await veManHinh(p);
    themPhuDe(p);
  } catch (e) {
    console.error(e);
    $('#main').innerHTML = `<div class="loi">${esc(thongBaoLoi(e))}</div>`;
  }
}
async function veManHinh(p) {
  {
    if (p[0] === 'bao-ca' && p[1]) return await manHinhBaoCa(p[1]);
    if (p[0] === 'bao-ca') return await danhSachBaoCa();
    if (p[0] === 'duyet' && laDuyet()) return await manHinhDuyet();
    if (p[0] === 'phieu' && p[1] === 'moi' && laQD()) return manHinhPhieuMoi();
    if (p[0] === 'phieu' && p[1] === 'nhap' && laQD()) return manHinhNhapPhieu();
    if (p[0] === 'phieu' && p[1] && laDuyet()) return await chiTietPhieu(Number(p[1]));
    if (p[0] === 'phieu' && laDuyet()) return await danhSachPhieu();
    if (p[0] === 'quan-tri' && laQT()) return await manHinhQuanTri(p[1] || 'cau-hinh');
    if (p[0] === 'bao-cao') return await manHinhBaoCao(p[1]);
    if (p[0] === 'tai-khoan') return manHinhTaiKhoan();
    location.hash = '#/bao-ca';
  }
}

/* =====================================================================
   BÁO CA
   ===================================================================== */
function tongBaoCa(b) {
  const g = b.bao_ca_gia_cong || [];
  const ok = g.reduce((s, x) => s + x.sl_ok, 0);
  const ng = g.reduce((s, x) => s + x.sl_ng, 0);
  const phut = g.reduce((s, x) => s + x.phut_may, 0);
  const dung = (b.bao_ca_dung || []).reduce((s, x) => s + x.phut, 0);
  return { ok, ng, phut, dung, dong: g.length, heSo: b.gio_cong_phut ? phut / b.gio_cong_phut : 0 };
}

async function danhSachBaoCa() {
  const duyet = laDuyet();
  const tu = congNgay(homNay(), duyet ? -7 : -45);
  let query = sb.from('bao_ca').select('*, bao_ca_gia_cong(sl_ok, sl_ng, phut_may), bao_ca_dung(phut)')
    .gte('ngay_bao_ca', tu).order('ngay_bao_ca', { ascending: false }).order('id', { ascending: false });
  if (!duyet) query = query.eq('nhan_vien_id', S.me.id);
  const ds = await q(query);
  $('#main').innerHTML = `
    <div class="row sb"><h1>${duyet ? 'Báo ca 7 ngày gần đây' : 'Báo ca của tôi'}</h1>
      <div class="row"><a class="btn" href="#/bao-cao/phieu-thang">In phiếu tháng</a><a class="btn chinh" href="#/bao-ca/moi">${duyet ? '+ Nhập hộ' : '+ Báo ca mới'}</a></div></div>
    ${duyet ? `<div class="row" style="margin-bottom:10px"><input type="search" id="loc-bc" class="grow" placeholder="Lọc theo tên, mã NV, trạng thái…"></div>` : ''}
    <div id="ds-bc">${ds.length ? '' : '<div class="card muted">Chưa có báo ca nào.</div>'}</div>`;
  const ve = (loc = '') => {
    const l = loc.toLowerCase();
    $('#ds-bc').innerHTML = ds.filter((b) => !l || `${tenNV(b.nhan_vien_id)} ${maNV(b.nhan_vien_id)} ${TRANG_THAI[b.trang_thai]}`.toLowerCase().includes(l))
      .map((b) => {
        const t = tongBaoCa(b);
        return `<div class="card click" data-id="${b.id}">
          <div class="row sb"><b>${ngayVN(b.ngay_bao_ca)} · ${esc(tenCa(b.ca_id))}</b>${badge(b.trang_thai)}</div>
          ${duyet ? `<div>${esc(tenNV(b.nhan_vien_id))} <span class="muted">${esc(maNV(b.nhan_vien_id))}</span></div>` : ''}
          <div class="muted">${t.dong} dòng · OK ${fmtSo(t.ok)} · NG ${fmtSo(t.ng)} · ${fmtSo(t.phut)} phút máy / ${fmtSo(b.gio_cong_phut)} phút công
          ${b.nguoi_nhap_ho ? ' · nhập hộ' : ''}</div>
          ${b.trang_thai === 'tra_lai' ? `<div class="loi small">Bị trả lại: ${esc(b.ly_do_tra_lai)}</div>` : ''}
        </div>`;
      }).join('') || '<div class="card muted">Không có báo ca phù hợp.</div>';
  };
  if (ds.length) ve();
  $('#ds-bc').onclick = (e) => { const c = e.target.closest('[data-id]'); if (c) location.hash = '#/bao-ca/' + c.dataset.id; };
  if (duyet) $('#loc-bc').oninput = (e) => ve(e.target.value);
}

/* ---- Tạo báo ca mới ---- */
function manHinhBaoCaMoi() {
  const duyet = laDuyet();
  const lui = so(S.dm.ch.so_ngay_lui || 2);
  const hn = homNay();
  const caGoiY = caHienTai();
  const congNhan = S.dm.nv.filter((n) => n.dang_lam && n.vai_tro.includes('cong_nhan'));
  $('#main').innerHTML = `<h1>${duyet ? 'Nhập hộ báo ca' : 'Báo ca mới'}</h1>
    <div class="card"><form id="f-bc">
      ${duyet ? `<label class="f"><span>Công nhân</span><select id="bc-nv" required><option value="">— Chọn công nhân —</option>
        ${congNhan.map((n) => `<option value="${n.id}">${esc(n.ma_nv)} · ${esc(n.ho_ten)}</option>`).join('')}</select></label>` : ''}
      <div class="grid3">
        <label class="f"><span>Ngày báo ca</span><input type="date" id="bc-ngay" value="${hn}" max="${hn}" ${duyet ? '' : `min="${congNgay(hn, -lui)}"`} required></label>
        <label class="f"><span>Ca làm việc</span><select id="bc-ca" required>
          ${S.dm.ca.filter((c) => c.dang_dung).map((c) => `<option value="${c.id}" ${caGoiY && c.id === caGoiY.id ? 'selected' : ''}>${esc(c.ten)} (${c.gio_bat_dau.slice(0, 5)}–${c.gio_ket_thuc.slice(0, 5)})</option>`).join('')}
        </select></label>
        <label class="f"><span>Giờ công (phút)</span><input type="number" id="bc-gc" min="1" step="1" value="${phutCa(caGoiY)}" required></label>
      </div>
      ${duyet ? '' : `<p class="muted">Được báo lùi tối đa ${lui} ngày. Ca đêm qua 0 giờ thì chọn ngày bắt đầu ca.</p>`}
      <div class="actions"><button class="btn chinh" type="submit">Tạo báo ca</button><a class="btn" href="#/bao-ca">Quay lại</a></div>
    </form></div>`;
  $('#bc-ca').onchange = (e) => { $('#bc-gc').value = phutCa(S.dm.ca.find((c) => c.id === Number(e.target.value))); };
  ganTaoNhanh($('#bc-ca'), 'ca');
  $('#f-bc').onsubmit = async (e) => {
    e.preventDefault();
    const nvId = duyet ? $('#bc-nv').value : S.me.id;
    const ngay = $('#bc-ngay').value;
    await chay($('button', e.target), async () => {
      const { data, error } = await sb.from('bao_ca').insert({
        nhan_vien_id: nvId, ngay_bao_ca: ngay, ca_id: Number($('#bc-ca').value), gio_cong_phut: Number($('#bc-gc').value),
      }).select('id').single();
      if (error) {
        if (error.code === '23505') {
          const cu = await q(sb.from('bao_ca').select('id').eq('nhan_vien_id', nvId).eq('ngay_bao_ca', ngay).maybeSingle());
          if (cu) { toast('Ngày này đã có báo ca, mở báo ca đó'); location.hash = '#/bao-ca/' + cu.id; return; }
        }
        throw error;
      }
      location.hash = '#/bao-ca/' + data.id;
    });
  };
}

async function taiDongMo(force = false) {
  if (S.dongMo && !force) return S.dongMo;
  const ds = await q(sb.from('dong_cong_viec')
    .select('id, stt, ten_san_pham, chi_tiet, sl_giao, trang_thai, phieu_id, phieu_giao_viec!inner(so_phieu, so_lenh_kh, uu_tien, trang_thai, tien_do_hoan_thanh), dong_cv_nguyen_cong(nguyen_cong_id, thu_tu)')
    .eq('phieu_giao_viec.trang_thai', 'mo').neq('trang_thai', 'dong').order('phieu_id', { ascending: false }).order('stt'));
  ds.sort((a, b) => (b.phieu_giao_viec.uu_tien === 'khan_cap') - (a.phieu_giao_viec.uu_tien === 'khan_cap'));
  S.dongMo = ds;
  return ds;
}
async function taiDong(ids) {
  if (!ids.length) return [];
  return q(sb.from('dong_cong_viec').select('id, stt, ten_san_pham, chi_tiet, sl_giao, trang_thai, phieu_giao_viec(so_phieu, so_lenh_kh)').in('id', ids));
}

/* ---- Màn hình một báo ca ---- */
async function manHinhBaoCa(idStr) {
  if (idStr === 'moi') return manHinhBaoCaMoi();
  const id = Number(idStr);
  const b = await q(sb.from('bao_ca').select('*, bao_ca_gia_cong(*), bao_ca_dung(*)').eq('id', id).maybeSingle());
  if (!b) { $('#main').innerHTML = '<div class="loi">Không tìm thấy báo ca hoặc bạn không có quyền xem.</div>'; return; }
  const yc = await q(sb.from('yeu_cau_sua').select('*').eq('bao_ca_id', id).order('id', { ascending: false }));
  const dongIds = [...new Set(b.bao_ca_gia_cong.map((g) => g.dong_cv_id))];
  const dongs = await taiDong(dongIds);
  const dongMap = Object.fromEntries(dongs.map((d) => [d.id, d]));
  const laChu = b.nhan_vien_id === S.me.id || b.nguoi_nhap_ho === S.me.id;
  const suaDuoc = laChu && ['nhap', 'tra_lai'].includes(b.trang_thai);
  const duyetDuoc = laDuyet() && b.trang_thai === 'cho_duyet' && b.nguoi_nhap_ho !== S.me.id && b.nhan_vien_id !== S.me.id;
  const ycCho = yc.find((y) => y.trang_thai === 'cho');
  const t = tongBaoCa(b);
  const ca = S.dm.ca.find((c) => c.id === b.ca_id);

  b.bao_ca_gia_cong.sort((x, y) => x.id - y.id);
  const dongGC = b.bao_ca_gia_cong.map((g) => {
    const d = dongMap[g.dong_cv_id] || {};
    return `<div class="card line ${g.sl_ng ? 'ng' : ''}">
      <div class="row sb"><b>${esc(d.chi_tiet || '')}</b><span class="muted">${esc(d.phieu_giao_viec?.so_phieu || '')}</span></div>
      <div class="muted small">${esc(d.ten_san_pham || '')}</div>
      <div class="row" style="margin-top:4px"><span>${esc(tenNC(g.nguyen_cong_id))}</span><span class="muted">·</span><span>${esc(tenMay(g.may_id))}</span></div>
      <div class="tong" style="margin-top:4px"><span>OK <b>${g.sl_ok}</b></span><span>NG <b>${g.sl_ng}</b></span>
        <span><b>${g.phut_may}</b> phút</span>${g.so_bien_ban ? `<span class="muted">BB: ${esc(g.so_bien_ban)}</span>` : ''}
        ${!g.sl_ok && !g.sl_ng ? '<span class="badge">Gia công dở</span>' : ''}</div>
      ${g.sl_ng ? `<div class="small" style="margin-top:4px;color:var(--do)">${g.ng_chi_tiet ? 'Lỗi: ' + esc(fmtNgCT(g.ng_chi_tiet)) : 'Chưa ghi nguyên nhân lỗi'}</div>` : ''}
      ${suaDuoc ? `<div class="actions"><button class="btn nho" data-sua-gc="${g.id}">Sửa</button><button class="btn nho do" data-xoa-gc="${g.id}">Xóa</button></div>` : ''}
    </div>`;
  }).join('');
  const dongDung = (b.bao_ca_dung || []).map((x) => `<div class="card line dung">
      <div class="row sb"><b>${x.loai === 'dung_may' ? 'Dừng máy' : 'Chờ việc'}: ${esc(tenLD(x.ly_do_id))}</b><span><b>${x.phut}</b> phút</span></div>
      ${x.may_id ? `<div class="muted">${esc(tenMay(x.may_id))}</div>` : ''}${x.ghi_chu ? `<div class="muted">${esc(x.ghi_chu)}</div>` : ''}
      ${suaDuoc ? `<div class="actions"><button class="btn nho do" data-xoa-dung="${x.id}">Xóa</button></div>` : ''}</div>`).join('');

  $('#main').innerHTML = `
    <div class="row sb"><h1>Báo ca ${ngayVN(b.ngay_bao_ca)}</h1>${badge(b.trang_thai)}</div>
    <div class="card"><dl class="kv">
      <dt>Công nhân</dt><dd>${esc(tenNV(b.nhan_vien_id))} (${esc(maNV(b.nhan_vien_id))})</dd>
      <dt>Ca</dt><dd>${esc(tenCa(b.ca_id))}${ca ? ` (${ca.gio_bat_dau.slice(0, 5)}–${ca.gio_ket_thuc.slice(0, 5)})` : ''}</dd>
      <dt>Giờ công</dt><dd>${b.gio_cong_phut} phút</dd>
      ${b.nguoi_nhap_ho ? `<dt>Nhập hộ</dt><dd>${esc(tenNV(b.nguoi_nhap_ho))}</dd>` : ''}
      <dt>Vào dữ liệu</dt><dd>${gioVN(b.thoi_diem_nhap)}</dd>
      ${b.nguoi_duyet ? `<dt>Duyệt</dt><dd>${esc(tenNV(b.nguoi_duyet))} · ${gioVN(b.thoi_diem_duyet)}</dd>` : ''}
    </dl>
    ${b.trang_thai === 'tra_lai' ? `<div class="loi">Bị trả lại: ${esc(b.ly_do_tra_lai)}</div>` : ''}
    ${suaDuoc ? '<div class="actions"><button class="btn nho" id="sua-dau">Sửa ngày, ca, giờ công</button></div>' : ''}
    </div>
    <div class="card"><div class="tong"><span>OK <b>${fmtSo(t.ok)}</b></span><span>NG <b>${fmtSo(t.ng)}</b></span>
      <span>Phút máy <b>${fmtSo(t.phut)}</b></span><span>Giờ công <b>${fmtSo(b.gio_cong_phut)}</b></span>
      <span>Hệ số đứng máy <b>${t.heSo.toFixed(2)}</b></span>${t.dung ? `<span>Dừng/chờ <b>${fmtSo(t.dung)}</b> phút</span>` : ''}</div></div>
    <h2>Gia công (${b.bao_ca_gia_cong.length} dòng)</h2>
    ${dongGC || '<div class="card muted">Chưa có dòng gia công.</div>'}
    ${suaDuoc ? '<button class="btn full" id="them-gc">+ Thêm dòng gia công</button>' : ''}
    <h2>Dừng máy, chờ việc <span class="muted small">(không bắt buộc)</span></h2>
    ${dongDung || '<div class="muted small" style="margin-bottom:8px">Không có.</div>'}
    ${suaDuoc ? '<button class="btn full" id="them-dung">+ Thêm dừng máy / chờ việc</button>' : ''}
    <div class="actions" id="nut-bc"></div>
    ${yc.length ? `<h2>Yêu cầu sửa</h2>${yc.map((y) => theYeuCau(y, b, dongMap)).join('')}` : ''}
    <div class="actions"><a class="btn" href="#/bao-ca">← Danh sách</a></div>`;

  const nut = $('#nut-bc');
  const them = (html, fn) => { const el = document.createElement('span'); el.innerHTML = html; const btn = el.firstElementChild; btn.onclick = () => fn(btn); nut.appendChild(btn); };
  if (suaDuoc) {
    them('<button class="btn chinh">Gửi duyệt</button>', (btn) => chay(btn, async () => {
      await q(sb.rpc('gui_duyet', { p_id: id })); toast('Đã gửi duyệt'); dieuHuong();
    }));
    if (b.trang_thai === 'nhap') them('<button class="btn do">Xóa báo ca</button>', async (btn) => {
      if (!(await hoi('Xóa báo ca', 'Xóa báo ca nháp này và mọi dòng trong đó?', 'Xóa', true))) return;
      await chay(btn, async () => { await q(sb.from('bao_ca').delete().eq('id', id)); toast('Đã xóa'); location.hash = '#/bao-ca'; });
    });
  }
  if (laChu && b.trang_thai === 'cho_duyet') them('<button class="btn">Rút lại để sửa</button>', (btn) => chay(btn, async () => {
    await q(sb.rpc('rut_lai', { p_id: id })); toast('Đã rút lại'); dieuHuong();
  }));
  if (duyetDuoc) {
    them('<button class="btn chinh">Duyệt</button>', (btn) => chay(btn, async () => {
      const n = await q(sb.rpc('duyet', { p_ids: [id] })); toast(n ? 'Đã duyệt' : 'Báo ca này đã có người khác xử lý', !n); capNhatSoChoDuyet(); dieuHuong();
    }));
    them('<button class="btn do">Trả lại</button>', async (btn) => {
      const ld = await nhapLyDo('Trả lại báo ca'); if (!ld) return;
      await chay(btn, async () => { await q(sb.rpc('tra_lai', { p_id: id, p_ly_do: ld })); toast('Đã trả lại'); capNhatSoChoDuyet(); dieuHuong(); });
    });
    them('<button class="btn">Sửa số liệu</button>', () => moSuaSoLieu(b, dongMap, 'truc_tiep'));
  }
  if (b.trang_thai === 'da_duyet' && b.nhan_vien_id === S.me.id && !ycCho) {
    them('<button class="btn">Yêu cầu sửa</button>', () => moSuaSoLieu(b, dongMap, 'yeu_cau'));
  }
  if (b.trang_thai === 'da_duyet' && laQT()) {
    them('<button class="btn">Sửa trực tiếp (quản trị)</button>', () => moSuaSoLieu(b, dongMap, 'truc_tiep'));
    them('<button class="btn do">Hủy duyệt</button>', async (btn) => {
      const ld = await nhapLyDo('Hủy duyệt báo ca'); if (!ld) return;
      await chay(btn, async () => { await q(sb.rpc('huy_duyet', { p_id: id, p_ly_do: ld })); toast('Đã hủy duyệt'); dieuHuong(); });
    });
  }
  if (suaDuoc) {
    $('#them-gc').onclick = () => moFormGiaCong(b, null, async (v) => {
      const { error } = await sb.from('bao_ca_gia_cong').insert({ bao_ca_id: id, ...v });
      if (error && error.code === '23505') {
        const cu = b.bao_ca_gia_cong.find((g) => g.dong_cv_id === v.dong_cv_id && g.nguyen_cong_id === v.nguyen_cong_id && g.may_id === v.may_id);
        if (cu && await hoi('Dòng đã có', `Đã có dòng cùng chi tiết, nguyên công và máy (OK ${cu.sl_ok}, NG ${cu.sl_ng}, ${cu.phut_may} phút). Cộng thêm vào dòng đó?`, 'Cộng thêm')) {
          await q(sb.from('bao_ca_gia_cong').update({
            sl_ok: cu.sl_ok + v.sl_ok, sl_ng: cu.sl_ng + v.sl_ng, phut_may: cu.phut_may + v.phut_may,
            so_bien_ban: [cu.so_bien_ban, v.so_bien_ban].filter(Boolean).join(', ') || null,
            ng_chi_tiet: cu.sl_ng + v.sl_ng ? gopNgCT(cu.ng_chi_tiet || (cu.sl_ng ? [{ loi_id: (S.dm.loi.find((l) => l.ten === 'Khác') || {}).id, sl: cu.sl_ng }] : []), v.ng_chi_tiet) : null,
          }).eq('id', cu.id));
          return true;
        }
        return false;
      }
      if (error) throw error;
      return true;
    });
    $('#them-dung').onclick = () => moFormDung(b);
    $('#sua-dau').onclick = () => moSuaDau(b);
    $('#main').onclick = async (e) => {
      const s = e.target.closest('[data-sua-gc]'), x = e.target.closest('[data-xoa-gc]'), xd = e.target.closest('[data-xoa-dung]');
      if (s) {
        const g = b.bao_ca_gia_cong.find((z) => z.id === Number(s.dataset.suaGc));
        moFormGiaCong(b, g, async (v) => { await q(sb.from('bao_ca_gia_cong').update(v).eq('id', g.id)); return true; });
      }
      if (x && await hoi('Xóa dòng', 'Xóa dòng gia công này?', 'Xóa', true)) {
        await chay(x, async () => { await q(sb.from('bao_ca_gia_cong').delete().eq('id', Number(x.dataset.xoaGc))); dieuHuong(); });
      }
      if (xd && await hoi('Xóa', 'Xóa dòng dừng máy / chờ việc này?', 'Xóa', true)) {
        await chay(xd, async () => { await q(sb.from('bao_ca_dung').delete().eq('id', Number(xd.dataset.xoaDung))); dieuHuong(); });
      }
    };
  }
  $$('[data-ycok]').forEach((el) => { el.onclick = () => xuLyYeuCau(Number(el.dataset.ycok), true, el); });
  $$('[data-yctc]').forEach((el) => { el.onclick = () => xuLyYeuCau(Number(el.dataset.yctc), false, el); });
}

function moSuaDau(b) {
  moModal(`<h3>Sửa ngày, ca, giờ công</h3>
    <label class="f"><span>Ngày báo ca</span><input type="date" id="sd-ngay" value="${b.ngay_bao_ca}" max="${homNay()}"></label>
    <label class="f"><span>Ca</span><select id="sd-ca">${S.dm.ca.map((c) => `<option value="${c.id}" ${c.id === b.ca_id ? 'selected' : ''}>${esc(c.ten)}</option>`).join('')}</select></label>
    <label class="f"><span>Giờ công (phút)</span><input type="number" id="sd-gc" min="1" value="${b.gio_cong_phut}"></label>
    <div class="actions"><button class="btn chinh" id="sd-ok">Lưu</button><button class="btn" id="sd-huy">Hủy</button></div>`, (m) => {
    $('#sd-huy', m).onclick = dongModal;
    ganTaoNhanh($('#sd-ca', m), 'ca');
    $('#sd-ok', m).onclick = (e) => chay(e.target, async () => {
      await q(sb.from('bao_ca').update({ ngay_bao_ca: $('#sd-ngay', m).value, ca_id: Number($('#sd-ca', m).value), gio_cong_phut: Number($('#sd-gc', m).value) }).eq('id', b.id));
      dongModal(); toast('Đã lưu'); dieuHuong();
    });
  });
}

/* ---------- Thêm nhanh danh mục ngay trong ô chọn ---------- */
const MOI = '__moi';
const DM_NHANH = {
  may: { ten: 'máy', bang: 'may_moc', dm: 'may', quyen: () => laQD(), truong: [['ma_may', 'Mã máy'], ['ten_may', 'Tên máy']], nhan: (r) => `${r.ma_may} · ${r.ten_may}` },
  nc: { ten: 'nguyên công', bang: 'nguyen_cong', dm: 'nc', quyen: () => laQD(), truong: [['ten', 'Tên nguyên công']] },
  ld: { ten: 'lý do dừng', bang: 'ly_do_dung', dm: 'ld', quyen: () => laQD(), truong: [['ten', 'Lý do']] },
  loi: { ten: 'nguyên nhân lỗi', bang: 'nguyen_nhan_loi', dm: 'loi', quyen: () => laDuyet(), truong: [['ten', 'Nguyên nhân lỗi']] },
  ca: { ten: 'ca làm việc', bang: 'ca_lam_viec', dm: 'ca', quyen: () => laQT(), truong: [['ten', 'Tên ca'], ['gio_bat_dau', 'Giờ bắt đầu', 'time'], ['gio_ket_thuc', 'Giờ kết thúc', 'time']],
    nhan: (r) => `${r.ten} (${String(r.gio_bat_dau).slice(0, 5)}–${String(r.gio_ket_thuc).slice(0, 5)})` },
  nhom: { ten: 'nhóm', bang: 'nhom', dm: 'nhom', quyen: () => laQT(), truong: [['ten', 'Tên nhóm']] },
  to: { ten: 'tổ', bang: 'to_sx', dm: 'to', quyen: () => laQT(), truong: [['ten', 'Tên tổ'], ['nhom_id', 'Thuộc nhóm', 'nhom']] },
};
const chuanTen = (v) => String(v ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
// Mở hộp thêm mục mới; trả về bản ghi vừa tạo (hoặc mục trùng tên có sẵn), null nếu hủy
function taoNhanhDM(loai) {
  const c = DM_NHANH[loai];
  return new Promise((res) => {
    const el = hopChong(`<h3>Thêm ${c.ten} mới</h3>
      ${c.truong.map(([k, t, kieu]) => (kieu === 'nhom' ? `<label class="f"><span>${t}</span><select data-k="${k}">${optNhom(null)}</select></label>`
        : `<label class="f"><span>${t}</span><input type="${kieu || 'text'}" data-k="${k}"></label>`)).join('')}
      <p class="muted small">Mục mới được lưu vào danh mục ${c.ten} và chọn luôn vào ô đang điền.</p>
      <div class="actions"><button class="btn chinh" data-ok>Thêm và chọn</button><button class="btn" data-huy>Hủy</button></div>`);
    const xong = (r) => { el.remove(); res(r); };
    $('[data-huy]', el).onclick = () => xong(null);
    const dau = $('input', el); if (dau) dau.focus();
    $$('input', el).forEach((i) => { i.onkeydown = (e) => { if (e.key === 'Enter') $('[data-ok]', el).click(); }; });
    $('[data-ok]', el).onclick = (e) => chay(e.target, async () => {
      const v = {};
      $$('[data-k]', el).forEach((i) => { v[i.dataset.k] = i.tagName === 'SELECT' ? (Number(i.value) || null) : i.value.trim(); });
      if (c.truong.some(([k, , kieu]) => kieu !== 'nhom' && !v[k])) throw new Error('Điền đủ thông tin');
      const khoa = c.truong[0][0], ds = S.dm[c.dm];
      const co = ds.find((x) => chuanTen(x[khoa]) === chuanTen(v[khoa]));
      if (co) {
        if (!co.dang_dung) throw new Error(`"${co[khoa]}" đã có nhưng đang ngừng dùng. Nhờ quản trị bật lại trong danh mục.`);
        toast('Đã có sẵn trong danh mục, chọn luôn mục đó'); xong(co); return;
      }
      const r = await q(sb.from(c.bang).insert(v).select().single());
      ds.push(r);
      toast(`Đã thêm ${c.ten} "${r[khoa]}"`);
      xong(r);
    });
  });
}
// Gắn dòng "＋ Thêm … mới" vào cuối ô chọn; gọi lại sau mỗi lần vẽ lại danh sách lựa chọn
function ganTaoNhanh(sel, loai, sauKhiTao) {
  const c = DM_NHANH[loai];
  if (!sel || !c.quyen()) return;
  if (!sel.querySelector(`option[value="${MOI}"]`)) sel.insertAdjacentHTML('beforeend', `<option value="${MOI}">＋ Thêm ${c.ten} mới…</option>`);
  if (sel.dataset.tn) return;
  sel.dataset.tn = loai;
  sel.dataset.truoc = sel.value === MOI ? '' : sel.value;
  sel.addEventListener('change', async (e) => {
    if (sel.value !== MOI) { sel.dataset.truoc = sel.value; return; }
    e.stopImmediatePropagation();
    const r = await taoNhanhDM(loai);
    if (!r) { sel.value = sel.dataset.truoc; return; }
    if (!sel.querySelector(`option[value="${r.id}"]`)) sel.insertBefore(new Option((c.nhan || ((x) => x.ten))(r), r.id), sel.querySelector(`option[value="${MOI}"]`));
    sel.value = String(r.id);
    if (sauKhiTao) sauKhiTao(r);
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }, true);
}

/* ---------- NG tách theo nguyên nhân lỗi ---------- */
const tenLoi = (id) => (S.dm.loi.find((x) => x.id === id) || {}).ten || '?';
const fmtNgCT = (ct) => (ct || []).map((x) => `${tenLoi(x.loi_id)}: ${x.sl}`).join('; ');
const chuanNgCT = (ct) => JSON.stringify((ct || []).map((x) => [Number(x.loi_id), Number(x.sl)]).sort((a, b) => a[0] - b[0]));
function kiemNgCT(ct, ng) {
  if (!ng) return null;
  if (!ct || !ct.length) return 'Có NG thì phải ghi nguyên nhân lỗi';
  if (ct.some((x) => !x.loi_id)) return 'Chọn nguyên nhân lỗi cho từng dòng NG';
  if (ct.some((x) => !(Number.isInteger(x.sl) && x.sl > 0))) return 'Số lượng NG của mỗi nguyên nhân phải là số nguyên lớn hơn 0';
  if (new Set(ct.map((x) => x.loi_id)).size !== ct.length) return 'Mỗi nguyên nhân lỗi chỉ chọn một lần';
  const t = ct.reduce((s, x) => s + x.sl, 0);
  if (t !== ng) return `Tổng NG theo nguyên nhân (${t}) phải bằng số NG (${ng})`;
  return null;
}
// Khối nhập NG theo nguyên nhân. layNG() trả về số NG hiện tại của dòng.
function oNgLoi(el, banDau, layNG) {
  let ds = (banDau || []).map((x) => ({ loi_id: x.loi_id, sl: x.sl }));
  const tongTxt = () => {
    const ng = layNG(), t = ds.reduce((s, x) => s + (Number(x.sl) || 0), 0);
    const sp = $('.da-phan', el);
    if (sp) { sp.textContent = `Đã phân ${t}/${ng} NG`; sp.className = 'small da-phan ' + (t === ng ? 'ok-chu' : 'loi-chu'); }
  };
  const ve = () => {
    const ng = layNG();
    el.classList.toggle('hide', !(ng > 0));
    if (!(ng > 0)) return;
    if (!ds.length) ds = [{ loi_id: null, sl: ng }];
    el.innerHTML = `<div class="nhan-loi">Nguyên nhân lỗi <span class="muted small">— tách số NG theo từng lỗi</span></div>
      ${ds.map((x, i) => `<div class="dong-loi" data-i="${i}"><select data-k="loi_id"><option value="">— Chọn nguyên nhân —</option>
          ${S.dm.loi.filter((l) => l.dang_dung || l.id === x.loi_id).map((l) => `<option value="${l.id}" ${l.id === x.loi_id ? 'selected' : ''}>${esc(l.ten)}</option>`).join('')}</select>
        <input type="number" min="1" step="1" inputmode="numeric" data-k="sl" value="${x.sl ?? ''}" placeholder="SL" aria-label="Số NG">
        <button type="button" class="btn nho do" data-xoa-loi="${i}" ${ds.length < 2 ? 'disabled' : ''} aria-label="Bỏ dòng">✕</button></div>`).join('')}
      <div class="row sb" style="margin-top:6px"><button type="button" class="btn nho" data-them-loi>＋ Thêm nguyên nhân</button><span class="small da-phan"></span></div>`;
    $$('select[data-k]', el).forEach((s) => ganTaoNhanh(s, 'loi'));
    tongTxt();
  };
  const doc = (e) => {
    const r = e.target.closest('.dong-loi'); if (!r) return;
    const x = ds[Number(r.dataset.i)]; const k = e.target.dataset.k;
    if (k === 'loi_id' && e.target.value !== MOI) x.loi_id = Number(e.target.value) || null;
    if (k === 'sl') x.sl = e.target.value === '' ? null : Number(e.target.value);
    tongTxt();
  };
  el.addEventListener('input', doc);
  el.addEventListener('change', doc);
  el.addEventListener('click', (e) => {
    const x = e.target.closest('[data-xoa-loi]');
    if (x) { ds.splice(Number(x.dataset.xoaLoi), 1); ve(); }
    if (e.target.closest('[data-them-loi]')) {
      const con = layNG() - ds.reduce((s, z) => s + (Number(z.sl) || 0), 0);
      ds.push({ loi_id: null, sl: con > 0 ? con : null }); ve();
    }
  });
  ve();
  return {
    ve,
    // NG đổi: nếu chỉ có một nguyên nhân thì số NG của nó đi theo
    doiNG: () => { if (ds.length === 1) ds[0].sl = layNG() || null; ve(); },
    lay: () => (layNG() > 0 ? ds.map((x) => ({ loi_id: x.loi_id, sl: x.sl })) : null),
    loi: () => kiemNgCT(layNG() > 0 ? ds : null, layNG()),
  };
}
function gopNgCT(a, b) {
  const m = new Map();
  [...(a || []), ...(b || [])].forEach((x) => m.set(x.loi_id, (m.get(x.loi_id) || 0) + x.sl));
  return [...m].map(([loi_id, sl]) => ({ loi_id, sl }));
}

/* ---- Form thêm / sửa dòng gia công ---- */
async function moFormGiaCong(b, g, luu) {
  const dongs = await chay(null, () => taiDongMo());
  if (!dongs) return;
  let dongChon = g ? (dongs.find((d) => d.id === g.dong_cv_id) || (await taiDong([g.dong_cv_id]))[0]) : null;
  let tienDo = [];
  const nhanDong = (d) => `${d.phieu_giao_viec?.uu_tien === 'khan_cap' ? '🔴 ' : ''}${d.chi_tiet} — ${d.ten_san_pham}`;
  moModal(`<h3>${g ? 'Sửa dòng gia công' : 'Thêm dòng gia công'}</h3>
    <label class="f"><span>Dòng công việc</span>
      <input type="search" id="gc-tim" placeholder="Gõ tên chi tiết, sản phẩm, số phiếu, KH lệnh…" ${g ? 'disabled' : ''}>
      <div class="pick ${g ? 'hide' : ''}" id="gc-ds"></div>
      <div id="gc-dong" class="tin ${dongChon ? '' : 'hide'}"></div></label>
    <label class="f"><span>Nguyên công</span><select id="gc-nc"></select><div class="muted small" id="gc-con"></div></label>
    <label class="f"><span>Máy</span><input type="search" id="gc-may-tim" placeholder="Gõ mã hoặc tên máy để lọc">
      <select id="gc-may" size="5" style="min-height:120px">${S.dm.may.filter((m) => m.dang_dung || (g && m.id === g.may_id)).map((m) => `<option value="${m.id}" ${g && g.may_id === m.id ? 'selected' : ''}>${esc(m.ma_may)} · ${esc(m.ten_may)}</option>`).join('')}</select></label>
    <div class="grid3">
      <label class="f"><span>SL OK</span><input type="number" id="gc-ok" min="0" step="1" value="${g ? g.sl_ok : 0}" inputmode="numeric"></label>
      <label class="f"><span>SL NG</span><input type="number" id="gc-ng" min="0" step="1" value="${g ? g.sl_ng : 0}" inputmode="numeric"></label>
      <label class="f"><span>Phút máy chạy</span><input type="number" id="gc-phut" min="1" step="1" value="${g ? g.phut_may : ''}" inputmode="numeric"></label>
    </div>
    <label class="f ${g && g.sl_ng ? '' : 'hide'}" id="gc-bb-wrap"><span>Số biên bản nhập phế (bắt buộc khi có NG)</span><input type="text" id="gc-bb" value="${esc(g?.so_bien_ban || '')}"></label>
    <div class="o-loi hide" id="gc-loi"></div>
    <p class="muted small">Chưa xong chiếc nào trong ngày thì để OK = 0, NG = 0 và chỉ ghi phút máy (gia công dở).</p>
    <div class="actions"><button class="btn chinh" id="gc-luu">Lưu</button><button class="btn" id="gc-huy">Hủy</button></div>`, (m) => {
    const veDs = (loc = '') => {
      const l = loc.toLowerCase();
      $('#gc-ds', m).innerHTML = dongs.filter((d) => !l || `${d.chi_tiet} ${d.ten_san_pham} ${d.phieu_giao_viec.so_phieu} ${d.phieu_giao_viec.so_lenh_kh || ''}`.toLowerCase().includes(l))
        .slice(0, 60).map((d) => `<div data-d="${d.id}" class="${dongChon && dongChon.id === d.id ? 'on' : ''}">${esc(nhanDong(d))}
          <small>${esc(d.phieu_giao_viec.so_phieu)}${d.phieu_giao_viec.so_lenh_kh ? ' · KH ' + esc(d.phieu_giao_viec.so_lenh_kh) : ''} · giao ${d.sl_giao}</small></div>`).join('')
        || '<div class="muted">Không có dòng công việc đang mở phù hợp.</div>';
    };
    const veNC = async () => {
      if (!dongChon) { $('#gc-nc', m).innerHTML = '<option value="">— Chọn dòng công việc trước —</option>'; return; }
      $('#gc-dong', m).classList.remove('hide');
      $('#gc-dong', m).innerHTML = `<b>${esc(dongChon.chi_tiet)}</b> — ${esc(dongChon.ten_san_pham)}<br><span class="small">${esc(dongChon.phieu_giao_viec?.so_phieu || '')} · giao ${dongChon.sl_giao}</span>`;
      tienDo = await q(sb.rpc('tien_do_dong', { p_dong_ids: [dongChon.id] }));
      const ds = dongChon.dong_cv_nguyen_cong && dongChon.dong_cv_nguyen_cong.length
        ? dongChon.dong_cv_nguyen_cong.slice().sort((a, c) => (a.thu_tu ?? 99) - (c.thu_tu ?? 99)).map((x) => x.nguyen_cong_id)
        : S.dm.nc.filter((n) => n.dang_dung).map((n) => n.id);
      if (g && !ds.includes(g.nguyen_cong_id)) ds.push(g.nguyen_cong_id);
      const coDs = !!(dongChon.dong_cv_nguyen_cong && dongChon.dong_cv_nguyen_cong.length);
      $('#gc-nc', m).innerHTML = (ds.length > 1 || !coDs ? '<option value="">— Chọn nguyên công —</option>' : '') + ds.map((ncId) => {
        const td = tienDo.find((x) => x.nguyen_cong_id === ncId);
        const con = td ? td.con_lai : dongChon.sl_giao;
        return `<option value="${ncId}" ${g && g.nguyen_cong_id === ncId ? 'selected' : ''}>${esc(tenNC(ncId))} — còn ${con}</option>`;
      }).join('');
      if (!coDs) ganTaoNhanh($('#gc-nc', m), 'nc');
      hienCon();
    };
    const hienCon = () => {
      const ncId = Number($('#gc-nc', m).value);
      const td = tienDo.find((x) => x.nguyen_cong_id === ncId);
      $('#gc-con', m).textContent = ncId ? (td
        ? `Giao ${td.sl_giao} · đã duyệt OK ${td.ok_duyet}, NG ${td.ng_duyet} · đang chờ duyệt ${td.dang_cho} · còn ${td.con_lai}${g ? ' (chưa trừ dòng đang sửa nếu chưa gửi)' : ''}`
        : `Giao ${dongChon.sl_giao} · chưa ai khai`) : '';
    };
    veDs();
    veNC();
    $('#gc-tim', m).oninput = (e) => veDs(e.target.value);
    $('#gc-ds', m).onclick = (e) => {
      const d = e.target.closest('[data-d]'); if (!d) return;
      dongChon = dongs.find((x) => x.id === Number(d.dataset.d));
      veDs($('#gc-tim', m).value); veNC();
    };
    $('#gc-nc', m).onchange = hienCon;
    $('#gc-may-tim', m).oninput = (e) => {
      const l = e.target.value.toLowerCase();
      $$('#gc-may option', m).forEach((o) => { o.hidden = o.value !== MOI && l && !o.textContent.toLowerCase().includes(l); });
    };
    ganTaoNhanh($('#gc-may', m), 'may');
    const oLoi = oNgLoi($('#gc-loi', m), g?.ng_chi_tiet, () => Number($('#gc-ng', m).value || 0));
    $('#gc-ng', m).oninput = (e) => { $('#gc-bb-wrap', m).classList.toggle('hide', !(Number(e.target.value) > 0)); oLoi.doiNG(); };
    $('#gc-huy', m).onclick = dongModal;
    $('#gc-luu', m).onclick = (e) => chay(e.target, async () => {
      const v = {
        dong_cv_id: dongChon && dongChon.id, nguyen_cong_id: Number($('#gc-nc', m).value), may_id: Number($('#gc-may', m).value),
        sl_ok: Number($('#gc-ok', m).value || 0), sl_ng: Number($('#gc-ng', m).value || 0),
        phut_may: Number($('#gc-phut', m).value || 0), so_bien_ban: $('#gc-bb', m).value.trim() || null,
      };
      if (!v.dong_cv_id) throw new Error('Chưa chọn dòng công việc');
      if (!v.nguyen_cong_id) throw new Error('Chưa chọn nguyên công');
      if (!v.may_id) throw new Error('Chưa chọn máy');
      if (v.sl_ok < 0 || v.sl_ng < 0 || !Number.isInteger(v.sl_ok) || !Number.isInteger(v.sl_ng)) throw new Error('Số lượng phải là số nguyên không âm');
      if (!(v.phut_may > 0)) throw new Error('Phải nhập phút máy chạy');
      if (v.phut_may > b.gio_cong_phut) throw new Error(`Phút máy vượt giờ công (${b.gio_cong_phut} phút)`);
      if (v.sl_ng > 0 && !v.so_bien_ban) throw new Error('Có NG thì phải ghi số biên bản nhập phế');
      const loiNG = oLoi.loi(); if (loiNG) throw new Error(loiNG);
      v.ng_chi_tiet = oLoi.lay();
      if (!v.sl_ng) v.so_bien_ban = null;
      const td = tienDo.find((x) => x.nguyen_cong_id === v.nguyen_cong_id);
      if (td && !g && v.sl_ok + v.sl_ng > td.con_lai) {
        if (!(await hoi('Vượt số còn lại', `Nguyên công này chỉ còn ${td.con_lai} cái. Vẫn lưu nháp? (Khi gửi duyệt sẽ bị chặn nếu vẫn vượt.)`, 'Vẫn lưu'))) return;
      }
      const ok = await luu(v);
      if (ok) { dongModal(); toast('Đã lưu'); dieuHuong(); }
    });
  });
}

function moFormDung(b) {
  moModal(`<h3>Dừng máy / chờ việc</h3>
    <label class="f"><span>Loại</span><select id="du-loai"><option value="dung_may">Dừng máy</option><option value="cho_viec">Chờ việc</option></select></label>
    <label class="f" id="du-may-wrap"><span>Máy</span><select id="du-may"><option value="">— Chọn máy —</option>${S.dm.may.filter((m) => m.dang_dung).map((m) => `<option value="${m.id}">${esc(m.ma_may)} · ${esc(m.ten_may)}</option>`).join('')}</select></label>
    <label class="f"><span>Lý do</span><select id="du-ld">${S.dm.ld.filter((l) => l.dang_dung).map((l) => `<option value="${l.id}">${esc(l.ten)}</option>`).join('')}</select></label>
    <div class="grid2"><label class="f"><span>Thời gian (phút)</span><input type="number" id="du-phut" min="1" inputmode="numeric"></label>
    <label class="f"><span>Ghi chú</span><input type="text" id="du-gc"></label></div>
    <div class="actions"><button class="btn chinh" id="du-luu">Lưu</button><button class="btn" id="du-huy">Hủy</button></div>`, (m) => {
    $('#du-loai', m).onchange = (e) => $('#du-may-wrap', m).classList.toggle('hide', e.target.value !== 'dung_may');
    ganTaoNhanh($('#du-may', m), 'may'); ganTaoNhanh($('#du-ld', m), 'ld');
    $('#du-huy', m).onclick = dongModal;
    $('#du-luu', m).onclick = (e) => chay(e.target, async () => {
      const loai = $('#du-loai', m).value;
      const v = { bao_ca_id: b.id, loai, may_id: loai === 'dung_may' ? Number($('#du-may', m).value) || null : null,
        ly_do_id: Number($('#du-ld', m).value), phut: Number($('#du-phut', m).value || 0), ghi_chu: $('#du-gc', m).value.trim() || null };
      if (loai === 'dung_may' && !v.may_id) throw new Error('Chọn máy bị dừng');
      if (!(v.phut > 0)) throw new Error('Nhập số phút');
      await q(sb.from('bao_ca_dung').insert(v));
      dongModal(); toast('Đã lưu'); dieuHuong();
    });
  });
}

/* ---- Sửa số liệu: trưởng ca/quản trị sửa trực tiếp, hoặc công nhân gửi yêu cầu sửa ---- */
function moSuaSoLieu(b, dongMap, cheDo) {
  const yeuCau = cheDo === 'yeu_cau';
  const ds = b.bao_ca_gia_cong;
  moModal(`<h3>${yeuCau ? 'Yêu cầu sửa báo ca đã duyệt' : 'Sửa số liệu báo ca'}</h3>
    <p class="muted small">Sửa trực tiếp vào ô. Tick "Xóa" để bỏ dòng. ${yeuCau ? 'Yêu cầu sẽ được trưởng ca hoặc quản đốc xem xét.' : 'Mọi thay đổi được ghi nhật ký kèm lý do.'}</p>
    <label class="f"><span>Giờ công (phút)</span><input type="number" id="ss-gc" min="1" value="${b.gio_cong_phut}"></label>
    <div class="scroll"><table class="t"><tr><th>Chi tiết / nguyên công / máy</th><th class="n">OK</th><th class="n">NG</th><th>Số BB</th><th>Nguyên nhân lỗi</th><th class="n">Phút</th><th>Xóa</th></tr>
    ${ds.map((g) => `<tr data-g="${g.id}"><td class="small">${esc(dongMap[g.dong_cv_id]?.chi_tiet || '')}<br><span class="muted">${esc(tenNC(g.nguyen_cong_id))} · ${esc(maMay(g.may_id))}</span></td>
      <td><input type="number" min="0" data-k="sl_ok" value="${g.sl_ok}" style="width:64px"></td>
      <td><input type="number" min="0" data-k="sl_ng" value="${g.sl_ng}" style="width:64px"></td>
      <td><input type="text" data-k="so_bien_ban" value="${esc(g.so_bien_ban || '')}" style="width:90px"></td>
      <td style="min-width:150px"><span class="small ct-txt">${esc(fmtNgCT(g.ng_chi_tiet))}</span> <button type="button" class="btn nho" data-ct="${g.id}">Ghi lỗi</button></td>
      <td><input type="number" min="1" data-k="phut_may" value="${g.phut_may}" style="width:70px"></td>
      <td><input type="checkbox" class="chk" data-xoa></td></tr>`).join('')}
    </table></div>
    <label class="f" style="margin-top:10px"><span>Lý do</span><textarea id="ss-ld" rows="2"></textarea></label>
    <div class="actions"><button class="btn chinh" id="ss-ok">${yeuCau ? 'Gửi yêu cầu' : 'Lưu thay đổi'}</button><button class="btn" id="ss-huy">Hủy</button></div>`, (m) => {
    $('#ss-huy', m).onclick = dongModal;
    const ct = Object.fromEntries(ds.map((g) => [g.id, g.ng_chi_tiet ? g.ng_chi_tiet.map((x) => ({ ...x })) : null]));
    $$('[data-ct]', m).forEach((nut) => {
      nut.onclick = () => {
        const tr = nut.closest('tr'), id = Number(nut.dataset.ct);
        const layNG = () => Number($('[data-k="sl_ng"]', tr).value || 0);
        if (!(layNG() > 0)) { toast('Dòng này không có NG', true); return; }
        const el = hopChong(`<h3>Nguyên nhân lỗi (${layNG()} NG)</h3><div class="o-loi" id="hl-loi"></div>
          <div class="actions"><button class="btn chinh" data-ok>Xong</button><button class="btn" data-huy>Hủy</button></div>`);
        const o = oNgLoi($('#hl-loi', el), ct[id], layNG);
        $('[data-huy]', el).onclick = () => el.remove();
        $('[data-ok]', el).onclick = () => {
          const l = o.loi(); if (l) { toast(l, true); return; }
          ct[id] = o.lay(); $('.ct-txt', tr).textContent = fmtNgCT(ct[id]); el.remove();
        };
      };
    });
    $('#ss-ok', m).onclick = (e) => chay(e.target, async () => {
      const nd = { sua: [], xoa: [] };
      const gc = Number($('#ss-gc', m).value);
      if (gc !== b.gio_cong_phut) nd.gio_cong_phut = gc;
      $$('tr[data-g]', m).forEach((tr) => {
        const g = ds.find((x) => x.id === Number(tr.dataset.g));
        if ($('[data-xoa]', tr).checked) { nd.xoa.push(g.id); return; }
        const moi = { id: g.id };
        let doi = false;
        $$('[data-k]', tr).forEach((inp) => {
          const k = inp.dataset.k;
          const v = k === 'so_bien_ban' ? (inp.value.trim() || null) : Number(inp.value);
          if ((g[k] ?? null) !== v) { moi[k] = v; doi = true; }
        });
        const ngMoi = 'sl_ng' in moi ? moi.sl_ng : g.sl_ng;
        if (chuanNgCT(ngMoi ? ct[g.id] : null) !== chuanNgCT(g.sl_ng ? g.ng_chi_tiet : null)) { moi.ng_chi_tiet = ngMoi ? ct[g.id] : null; doi = true; }
        if (doi) {
          if (ngMoi > 0 && !('so_bien_ban' in moi ? moi.so_bien_ban : g.so_bien_ban)) throw new Error('Dòng có NG phải ghi số biên bản');
          if (ngMoi > 0 && ('sl_ng' in moi || 'ng_chi_tiet' in moi)) {
            const l = kiemNgCT(ct[g.id], ngMoi);
            if (l) throw new Error(`${dongMap[g.dong_cv_id]?.chi_tiet || 'Dòng'} – ${tenNC(g.nguyen_cong_id)}: ${l}. Bấm "Ghi lỗi" ở dòng đó.`);
          }
          nd.sua.push(moi);
        }
      });
      if (!nd.sua.length && !nd.xoa.length && !('gio_cong_phut' in nd)) throw new Error('Chưa có thay đổi nào');
      const ld = $('#ss-ld', m).value.trim();
      if (!ld) throw new Error('Phải ghi lý do');
      if (yeuCau) {
        await q(sb.rpc('gui_yeu_cau_sua', { p_bao_ca_id: b.id, p_nd: nd, p_ly_do: ld }));
        toast('Đã gửi yêu cầu sửa');
      } else {
        await q(sb.rpc('sua_bao_ca', { p_bao_ca_id: b.id, p_nd: nd, p_ly_do: ld }));
        toast('Đã sửa');
      }
      dongModal(); dieuHuong();
    });
  });
}

function theYeuCau(y, b, dongMap) {
  const nd = y.noi_dung || {};
  const dong = (id) => b.bao_ca_gia_cong.find((g) => g.id === id);
  const nhan = (g) => g ? `${esc(dongMap[g.dong_cv_id]?.chi_tiet || '')} · ${esc(tenNC(g.nguyen_cong_id))} · ${esc(maMay(g.may_id))}` : 'Dòng đã thay đổi';
  const TEN = { sl_ok: 'OK', sl_ng: 'NG', so_bien_ban: 'BB', phut_may: 'Phút', may_id: 'Máy', ng_chi_tiet: 'Nguyên nhân lỗi' };
  const gtri = (k, v) => (k === 'ng_chi_tiet' ? fmtNgCT(v) || '—' : k === 'may_id' ? maMay(v) : v ?? '');
  const chiTiet = [
    'gio_cong_phut' in nd ? `<li>Giờ công: <del>${b.gio_cong_phut}</del> → <ins>${nd.gio_cong_phut}</ins></li>` : '',
    ...(nd.sua || []).map((s) => { const g = dong(s.id); return `<li>${nhan(g)}: ${Object.keys(s).filter((k) => k !== 'id').map((k) => `${TEN[k] || k} <del>${esc(g ? gtri(k, g[k]) : '?')}</del> → <ins>${esc(gtri(k, s[k]))}</ins>`).join(', ')}</li>`; }),
    ...(nd.xoa || []).map((id) => `<li>Xóa dòng: ${nhan(dong(id))}</li>`),
    ...(nd.them || []).map((t) => `<li>Thêm: ${esc(tenNC(t.nguyen_cong_id))} · ${esc(maMay(t.may_id))} · OK ${t.sl_ok || 0}, NG ${t.sl_ng || 0}, ${t.phut_may} phút</li>`),
  ].join('');
  const tt = { cho: 'Chờ xử lý', chap_nhan: 'Đã chấp nhận', tu_choi: 'Đã từ chối' }[y.trang_thai];
  const cls = { cho: 'cho_duyet', chap_nhan: 'da_duyet', tu_choi: 'tra_lai' }[y.trang_thai];
  const xuLyDuoc = y.trang_thai === 'cho' && laDuyet() && y.nguoi_de_nghi !== S.me.id;
  return `<div class="card"><div class="row sb"><b>#${y.id} · ${gioVN(y.tao_luc)}</b><span class="badge ${cls}">${tt}</span></div>
    <div class="muted small">Người đề nghị: ${esc(tenNV(y.nguoi_de_nghi))} · Lý do: ${esc(y.ly_do)}</div>
    <ul class="diff small">${chiTiet}</ul>
    ${y.trang_thai === 'tu_choi' ? `<div class="loi small">Từ chối: ${esc(y.ly_do_tu_choi)}</div>` : ''}
    ${y.nguoi_xu_ly ? `<div class="muted small">Xử lý: ${esc(tenNV(y.nguoi_xu_ly))} · ${gioVN(y.thoi_diem_xu_ly)}</div>` : ''}
    ${xuLyDuoc ? `<div class="actions"><button class="btn chinh nho" data-ycok="${y.id}">Chấp nhận</button><button class="btn do nho" data-yctc="${y.id}">Từ chối</button></div>` : ''}</div>`;
}
async function xuLyYeuCau(id, chapNhan, btn) {
  let ld = null;
  if (!chapNhan) { ld = await nhapLyDo('Từ chối yêu cầu sửa'); if (!ld) return; }
  await chay(btn, async () => {
    await q(sb.rpc('xu_ly_yeu_cau_sua', { p_id: id, p_chap_nhan: chapNhan, p_ly_do: ld }));
    toast(chapNhan ? 'Đã chấp nhận, báo ca đã được sửa' : 'Đã từ chối');
    capNhatSoChoDuyet(); dieuHuong();
  });
}

/* =====================================================================
   DUYỆT
   ===================================================================== */
async function manHinhDuyet() {
  S.soChoLucVe = undefined;
  const [ds, yc] = await Promise.all([
    q(sb.from('bao_ca').select('*, bao_ca_gia_cong(*), bao_ca_dung(*)').eq('trang_thai', 'cho_duyet').order('ngay_bao_ca').order('id')),
    q(sb.from('yeu_cau_sua').select('*').eq('trang_thai', 'cho').order('id')),
  ]);
  S.soChoLucVe = ds.length + yc.length;
  const nguong = so(S.dm.ch.nguong_gio_cong_phut);
  const theBC = (b) => {
    const t = tongBaoCa(b);
    const tuNhap = b.nguoi_nhap_ho === S.me.id || b.nhan_vien_id === S.me.id;
    const canh = [];
    if (t.ng) canh.push(`NG ${t.ng}`);
    if (t.heSo > 3) canh.push(`hệ số đứng máy ${t.heSo.toFixed(1)}`);
    if (nguong && b.gio_cong_phut > nguong) canh.push('giờ công vượt ngưỡng');
    if (!t.dong) canh.push('không có dòng gia công');
    return `<div class="card ${canh.length ? 'line ng' : ''}"><div class="row">
      ${tuNhap ? '<span class="muted small">Tự nhập hộ</span>' : `<input type="checkbox" class="chk" data-chon="${b.id}">`}
      <div class="grow click" data-mo="${b.id}" style="cursor:pointer">
        <div class="row sb"><b>${esc(tenNV(b.nhan_vien_id))} <span class="muted">${esc(maNV(b.nhan_vien_id))}</span></b>
        <span class="muted">${ngayVN(b.ngay_bao_ca)} · ${esc(tenCa(b.ca_id))}</span></div>
        <div class="muted small">${t.dong} dòng · OK ${t.ok} · NG ${t.ng} · ${t.phut}/${b.gio_cong_phut} phút${t.dung ? ` · dừng ${t.dung} phút` : ''}${b.nguoi_nhap_ho ? ' · nhập hộ bởi ' + esc(tenNV(b.nguoi_nhap_ho)) : ''}</div>
        ${canh.length ? `<div class="small" style="color:var(--do)">⚠ ${canh.join(' · ')}</div>` : ''}
      </div></div></div>`;
  };
  ds.sort((a, c) => (tongBaoCa(c).ng > 0) - (tongBaoCa(a).ng > 0));
  let ycHtml = '';
  if (yc.length) {
    const bcIds = [...new Set(yc.map((y) => y.bao_ca_id))];
    const bcs = await q(sb.from('bao_ca').select('*, bao_ca_gia_cong(*)').in('id', bcIds));
    const dongs = await taiDong([...new Set(bcs.flatMap((x) => x.bao_ca_gia_cong.map((g) => g.dong_cv_id)))]);
    const dm = Object.fromEntries(dongs.map((d) => [d.id, d]));
    ycHtml = yc.map((y) => {
      const b = bcs.find((x) => x.id === y.bao_ca_id);
      return `<div class="muted small" style="margin:8px 0 2px">Báo ca <a href="#/bao-ca/${b.id}">${ngayVN(b.ngay_bao_ca)} · ${esc(tenNV(b.nhan_vien_id))}</a></div>${theYeuCau(y, b, dm)}`;
    }).join('');
  }
  $('#main').innerHTML = `<h1>Duyệt báo ca</h1>
    <div class="row sb"><h2>Chờ duyệt (${ds.length})</h2>
      ${ds.length ? '<div class="row"><button class="btn nho" id="chon-het">Chọn tất cả</button><button class="btn chinh" id="duyet-chon">Duyệt đã chọn</button></div>' : ''}</div>
    ${ds.map(theBC).join('') || '<div class="card muted">Không có báo ca chờ duyệt.</div>'}
    <h2>Yêu cầu sửa chờ xử lý (${yc.length})</h2>
    ${ycHtml || '<div class="card muted">Không có yêu cầu sửa.</div>'}`;
  $('#main').onclick = (e) => { const mo = e.target.closest('[data-mo]'); if (mo) location.hash = '#/bao-ca/' + mo.dataset.mo; };
  if (ds.length) {
    $('#chon-het').onclick = () => { const all = $$('[data-chon]'); const het = all.every((c) => c.checked); all.forEach((c) => { c.checked = !het; }); };
    $('#duyet-chon').onclick = (e) => {
      const ids = $$('[data-chon]').filter((c) => c.checked).map((c) => Number(c.dataset.chon));
      if (!ids.length) return toast('Chưa chọn báo ca nào', true);
      chay(e.target, async () => {
        const n = await q(sb.rpc('duyet', { p_ids: ids }));
        toast(`Đã duyệt ${n} báo ca${n < ids.length ? ` · ${ids.length - n} báo ca đã có người khác xử lý` : ''}`); capNhatSoChoDuyet(); dieuHuong();
      });
    };
  }
  $$('[data-ycok]').forEach((el) => { el.onclick = (e) => { e.stopPropagation(); xuLyYeuCau(Number(el.dataset.ycok), true, el); }; });
  $$('[data-yctc]').forEach((el) => { el.onclick = (e) => { e.stopPropagation(); xuLyYeuCau(Number(el.dataset.yctc), false, el); }; });
}

/* =====================================================================
   PHIẾU GIAO VIỆC
   ===================================================================== */
async function danhSachPhieu() {
  const loc = sessionStorage.getItem('loc-phieu') || 'mo';
  let query = sb.from('phieu_giao_viec').select('*, dong_cong_viec(id, sl_giao, trang_thai)').order('id', { ascending: false }).limit(200);
  if (loc !== 'tat_ca') query = query.eq('trang_thai', loc);
  const [ds, ngBu] = await Promise.all([q(query), laQD() ? q(sb.rpc('ng_chua_giao_bu')) : Promise.resolve([])]);
  ds.sort((a, b) => (b.uu_tien === 'khan_cap') - (a.uu_tien === 'khan_cap') || (a.tien_do_hoan_thanh || '9') .localeCompare(b.tien_do_hoan_thanh || '9'));
  let ngHtml = '';
  if (ngBu.length) {
    const dongs = await taiDong(ngBu.map((x) => x.dong_cv_id));
    ngHtml = `<h2>NG chưa giao bù</h2>${ngBu.map((x) => { const d = dongs.find((z) => z.id === x.dong_cv_id) || {};
      return `<div class="card line ng"><div class="row sb"><div><b>${esc(d.chi_tiet)}</b> <span class="muted">${esc(d.phieu_giao_viec?.so_phieu || '')}</span><div class="muted small">${esc(d.ten_san_pham)}</div></div>
        <div class="right">NG đã duyệt ${x.ng_duyet} · đã bù ${x.da_giao_bu}<br><b>Còn phải bù ${x.con_phai_bu}</b></div></div>
        <div class="actions"><button class="btn nho chinh" data-bu="${x.dong_cv_id}">Tạo phiếu bù ${x.con_phai_bu} cái</button></div></div>`; }).join('')}`;
  }
  const hn = homNay();
  $('#main').innerHTML = `<div class="row sb"><h1>Phiếu giao việc</h1>
      ${laQD() ? '<div class="row"><a class="btn" href="#/phieu/nhap">Nhập từ Excel</a><a class="btn chinh" href="#/phieu/moi">+ Phiếu mới</a></div>' : ''}</div>
    ${ngHtml}
    <div class="tabs" style="margin-top:12px">${[['mo', 'Đang mở'], ['dong', 'Đã đóng'], ['tat_ca', 'Tất cả']].map(([k, t]) => `<a href="javascript:void 0" data-loc="${k}" class="${loc === k ? 'on' : ''}">${t}</a>`).join('')}</div>
    <input type="search" id="tim-phieu" placeholder="Tìm số phiếu, KH lệnh, ghi chú…" style="margin-bottom:10px">
    <div id="ds-phieu"></div>`;
  const ve = (l = '') => {
    l = l.toLowerCase();
    $('#ds-phieu').innerHTML = ds.filter((p) => !l || `${p.so_phieu} ${p.so_lenh_kh || ''} ${p.ghi_chu || ''}`.toLowerCase().includes(l)).map((p) => {
      const n = p.dong_cong_viec.length, xong = p.dong_cong_viec.filter((d) => d.trang_thai !== 'dang_lam').length;
      const quaHan = p.trang_thai === 'mo' && p.tien_do_hoan_thanh && p.tien_do_hoan_thanh < hn;
      return `<div class="card click" data-p="${p.id}"><div class="row sb"><b>${esc(p.so_phieu)}${p.so_lenh_kh ? ' · KH ' + esc(p.so_lenh_kh) : ''}</b>
        <span>${p.uu_tien === 'khan_cap' ? '<span class="badge khan_cap">Khẩn cấp</span> ' : ''}${p.trang_thai === 'dong' ? '<span class="badge dong">Đã đóng</span>' : ''}</span></div>
        <div class="muted small">Lập ${ngayVN(p.ngay_lap)}${p.tien_do_hoan_thanh ? ` · hạn <span style="${quaHan ? 'color:var(--do);font-weight:700' : ''}">${ngayVN(p.tien_do_hoan_thanh)}${quaHan ? ' (quá hạn)' : ''}</span>` : ''} · ${n} dòng, xong ${xong}</div>
        <div class="prog"><i style="width:${n ? Math.round(xong / n * 100) : 0}%"></i></div>${p.ghi_chu ? `<div class="muted small">${esc(p.ghi_chu)}</div>` : ''}</div>`;
    }).join('') || '<div class="card muted">Không có phiếu.</div>';
  };
  ve();
  $('#tim-phieu').oninput = (e) => ve(e.target.value);
  $('#ds-phieu').onclick = (e) => { const c = e.target.closest('[data-p]'); if (c) location.hash = '#/phieu/' + c.dataset.p; };
  $$('[data-loc]').forEach((a) => { a.onclick = () => { sessionStorage.setItem('loc-phieu', a.dataset.loc); dieuHuong(); }; });
  $$('[data-bu]').forEach((b) => { b.onclick = () => chay(b, async () => {
    const id = await q(sb.rpc('tao_phieu_bu', { p_dong_id: Number(b.dataset.bu) }));
    S.dongMo = null; toast('Đã tạo phiếu bù'); location.hash = '#/phieu/' + id;
  }); });
}

/* ---------- Đọc Excel phiếu giao việc (một hoặc nhiều phiếu) ---------- */
// [khóa, tiêu đề trong file mẫu, các tên cột chấp nhận (không dấu), thuộc phiếu 'p' hay dòng 'd', độ rộng cột]
const COT_PHIEU = [
  ['nhom', 'Phiếu số', ['phieu so', 'so phieu', 'ma phieu', 'nhom phieu', 'phieu'], 'p', 9],
  ['so_lenh_kh', 'KH lệnh', ['kh lenh', 'lenh kh', 'so lenh', 'lenh sx', 'lenh'], 'p', 10],
  ['ngay_lap', 'Ngày lập', ['ngay lap'], 'p', 11],
  ['tien_do_hoan_thanh', 'Tiến độ hoàn thành', ['tien do hoan thanh', 'tien do', 'han hoan thanh'], 'p', 12],
  ['ngay_xl_nhiet', 'Ngày tác nghiệp XL nhiệt', ['ngay tac nghiep xl nhiet', 'tac nghiep xl nhiet', 'ngay xl nhiet', 'xl nhiet'], 'p', 12],
  ['uu_tien', 'Khẩn cấp (x)', ['khan cap', 'uu tien'], 'p', 9],
  ['thang_kh', 'Tháng KH', ['thang kh', 'thang'], 'p', 7],
  ['nam_kh', 'Năm KH', ['nam kh', 'nam'], 'p', 7],
  ['tuan_kh', 'Tuần KH', ['tuan kh', 'tuan'], 'p', 7],
  ['nguoi_thuc_hien_du_kien', 'Người thực hiện dự kiến', ['nguoi thuc hien du kien', 'thuc hien du kien', 'nguoi thuc hien'], 'p', 16],
  ['ghi_chu', 'Ghi chú phiếu', ['ghi chu phieu', 'ghi chu'], 'p', 16],
  ['stt', 'STT', ['stt', 'tt'], 'd', 5],
  ['ten_san_pham', 'Tên sản phẩm', ['ten san pham', 'san pham', 'ten sp'], 'd', 30],
  ['chi_tiet', 'Chi tiết', ['chi tiet', 'ten chi tiet'], 'd', 22],
  ['dvt', 'ĐVT', ['dvt', 'don vi tinh', 'don vi'], 'd', 6],
  ['vat_lieu', 'Vật liệu', ['vat lieu'], 'd', 9],
  ['quy_cach', 'Quy cách', ['quy cach'], 'd', 12],
  ['dang_vt', 'Dạng VT', ['dang vt', 'dang vat tu'], 'd', 8],
  ['noi_cap', 'Nơi cấp', ['noi cap'], 'd', 8],
  ['ngay_cap', 'Ngày cấp', ['ngay cap'], 'd', 10],
  ['sl_giao', 'SL', ['sl', 'so luong', 'sl giao'], 'd', 6],
  ['nguyen_cong', 'Nguyên công (cách nhau bằng ;)', ['nguyen cong'], 'd', 32],
  ['tg', 'T/G định mức (phút, cách nhau bằng ;)', ['t/g', 'tg', 'thoi gian dinh muc', 'dinh muc'], 'd', 18],
];
const COT_DONG = COT_PHIEU.filter((c) => c[3] === 'd' && c[0] !== 'stt').map((c) => c[0]);

const boDau = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .toLowerCase().replace(/\s+/g, ' ').trim();
const gonNC = (s) => boDau(s).replace(/[\s+/.-]/g, '');

function khoangCach(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 9;
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let truoc = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, truoc + (a[i - 1] === b[j - 1] ? 0 : 1));
      truoc = t;
    }
  }
  return d[b.length];
}
function timNC(ten) {
  const t = String(ten || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!t) return null;
  return S.dm.nc.find((n) => n.ten.toLowerCase().replace(/\s+/g, ' ') === t)
    || S.dm.nc.find((n) => n.ten.toLowerCase().replace(/[\s+/]/g, '') === t.replace(/[\s+/]/g, ''));
}
// Gợi ý tên gần đúng (gõ thiếu dấu, sai 1–2 ký tự) cho nguyên công chưa có trong danh mục
function goiYNC(ten) {
  const g = gonNC(ten);
  if (!g) return null;
  const cung = S.dm.nc.find((n) => gonNC(n.ten) === g);
  if (cung) return cung;
  let tot = null, min = 99;
  S.dm.nc.forEach((n) => { const k = khoangCach(g, gonNC(n.ten)); if (k < min) { min = k; tot = n; } });
  return min <= (g.length > 6 ? 2 : 1) ? tot : null;
}
const tachNC = (s) => String(s ?? '').split(/[;,\n]/).map((x) => x.trim()).filter(Boolean);

function iso(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
// Trả về 'yyyy-mm-dd', '' nếu trống, hoặc undefined nếu không hiểu được
function oNgay(v) {
  if (v === null || v === undefined || v === '') return '';
  if (v instanceof Date) return isNaN(v) ? undefined : iso(new Date(v.getTime() + 12 * 3600e3));
  if (typeof v === 'number') return v > 20000 && v < 80000 ? iso(new Date(Date.UTC(1899, 11, 30) + v * 86400e3 + 12 * 3600e3)) : undefined;
  const s = String(v).trim();
  if (!s) return '';
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return kiemNgay(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (m) return kiemNgay(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  return undefined;
}
function kiemNgay(y, mo, d) {
  const x = new Date(y, mo - 1, d);
  return x.getFullYear() === y && x.getMonth() === mo - 1 && x.getDate() === d ? iso(x) : undefined;
}
function oChu(v) {
  if (v instanceof Date) { const s = oNgay(v); return s ? ngayVN(s) : ''; }
  return String(v ?? '').trim();
}

async function docFileExcel(f) {
  const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true });
  // Lấy sheet đầu tiên có dòng tiêu đề hợp lệ (bỏ qua sheet danh mục nguyên công)
  for (const ten of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[ten], { header: 1, raw: true, defval: '' });
    const kq = phanTichPhieu(rows);
    if (kq) return kq;
  }
  throw new Error('Không tìm thấy dòng tiêu đề có cột "Chi tiết" và "SL". Hãy dùng file mẫu.');
}

function anhXaCot(hang) {
  const ten = hang.map((h) => boDau(String(h).replace(/\(.*?\)/g, '')));
  const map = {};
  const gan = (thuDung) => ten.forEach((h, i) => {
    if (!h || Object.values(map).includes(i)) return;
    const c = COT_PHIEU.find(([k, , ali]) => map[k] === undefined && ali.some((a) => thuDung(h, a)));
    if (c) map[c[0]] = i;
  });
  gan((h, a) => h === a);
  gan((h, a) => h.startsWith(a + ' ') || h.startsWith(a + '/'));
  return map;
}

// rows: mảng các hàng của sheet. Trả về { phieu: [{nhom, hang, dau, dong:[...]}], map } hoặc null
function phanTichPhieu(rows) {
  let iTD = -1, map = null;
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const m = anhXaCot(rows[i] || []);
    if (m.chi_tiet !== undefined && m.sl_giao !== undefined) { iTD = i; map = m; break; }
  }
  if (iTD < 0) return null;
  const lay = (r, k) => (map[k] === undefined ? '' : r[map[k]]);
  const phieu = [], theoNhom = new Map();
  let cur = null;
  for (let i = iTD + 1; i < rows.length; i++) {
    const r = rows[i] || [];
    if (!r.some((c) => String(c ?? '').trim() !== '')) continue;
    const nhom = oChu(lay(r, 'nhom')), lenh = oChu(lay(r, 'so_lenh_kh'));
    let p = null;
    if (map.nhom !== undefined && nhom) p = theoNhom.get(nhom);
    else if (map.nhom === undefined && map.so_lenh_kh !== undefined && lenh && cur && cur.dau.so_lenh_kh !== lenh) p = null;
    else p = cur;
    if (!p || (map.nhom !== undefined && nhom && p.nhom !== nhom)) {
      p = { nhom: nhom || lenh || String(phieu.length + 1), hang: i + 1, dau: {}, dong: [] };
      phieu.push(p);
      if (nhom) theoNhom.set(nhom, p);
    }
    cur = p;
    COT_PHIEU.filter((c) => c[3] === 'p' && c[0] !== 'nhom').forEach(([k]) => {
      const v = lay(r, k);
      if (p.dau[k] === undefined || p.dau[k] === '') p.dau[k] = k.startsWith('ngay') || k.startsWith('tien_do') ? v : oChu(v);
    });
    const d = { hang: i + 1 };
    COT_DONG.forEach((k) => { d[k] = oChu(lay(r, k)); });
    if (COT_DONG.some((k) => d[k] !== '')) p.dong.push(d);
  }
  return { phieu, map };
}

// Kiểm tra một phiếu đã đọc; gom nguyên công chưa có vào thieu (Map tên không dấu -> {ten, so})
function kiemTraPhieu(p, thieu, nhanHang = true) {
  const loi = [];
  const dau = {};
  const vt = (d, i) => (nhanHang ? `Hàng ${d.hang}` : `Dòng ${i + 1}`);
  [['ngay_lap', 'Ngày lập'], ['tien_do_hoan_thanh', 'Tiến độ hoàn thành'], ['ngay_xl_nhiet', 'Ngày XL nhiệt']].forEach(([k, t]) => {
    const v = oNgay(p.dau[k]);
    if (v === undefined) loi.push(`${t} "${oChu(p.dau[k])}" không đúng dạng ngày (dd/mm/yyyy)`);
    else dau[k] = v || null;
  });
  const ut = boDau(p.dau.uu_tien);
  dau.uu_tien = ut && !['0', 'khong', 'thuong', 'no', 'false'].includes(ut) ? 'khan_cap' : 'thuong';
  [['thang_kh', 'Tháng KH', 1, 12], ['nam_kh', 'Năm KH', 2000, 2100], ['tuan_kh', 'Tuần KH', 1, 6]].forEach(([k, t, a, b]) => {
    const s = String(p.dau[k] ?? '').trim();
    if (!s) { dau[k] = null; return; }
    const n = parseInt(s.replace(/^[^\d]*/, ''), 10);
    if (!(n >= a && n <= b)) loi.push(`${t} "${s}" phải từ ${a} đến ${b}`);
    else dau[k] = n;
  });
  ['so_lenh_kh', 'nguoi_thuc_hien_du_kien', 'ghi_chu'].forEach((k) => { dau[k] = String(p.dau[k] ?? '').trim() || null; });
  if (!p.dong.length) loi.push('Phiếu không có dòng công việc nào');
  let spTruoc = '';
  const dong = p.dong.map((d, i) => {
    const sp = d.ten_san_pham || spTruoc; // ô gộp (merge) trong Excel: dùng tên sản phẩm của dòng trên
    spTruoc = sp;
    if (!sp) loi.push(`${vt(d, i)}: thiếu tên sản phẩm`);
    if (!d.chi_tiet) loi.push(`${vt(d, i)}: thiếu chi tiết`);
    const sl = Number(String(d.sl_giao).replace(/[.,]0+$/, ''));
    if (!Number.isInteger(sl) || sl <= 0) loi.push(`${vt(d, i)}: SL "${d.sl_giao}" phải là số nguyên dương`);
    const tgs = String(d.tg ?? '').split(/[;,\n]/).map((x) => x.trim());
    const nc = [];
    tachNC(d.nguyen_cong).forEach((ten, j) => {
      const n = timNC(ten);
      if (!n) {
        const k = boDau(ten);
        const x = thieu.get(k) || { ten, so: 0 };
        x.so++; thieu.set(k, x);
      } else if (nc.some((z) => z.id === n.id)) loi.push(`${vt(d, i)}: nguyên công "${ten}" bị lặp`);
      else {
        const tg = tgs[j] ? Number(tgs[j].replace(',', '.')) : null;
        if (tgs[j] && !(tg > 0)) loi.push(`${vt(d, i)}: T/G "${tgs[j]}" phải là số phút > 0`);
        nc.push({ id: n.id, tg: tg > 0 ? tg : null });
      }
    });
    return { ten_san_pham: sp, chi_tiet: d.chi_tiet, dvt: d.dvt, vat_lieu: d.vat_lieu, quy_cach: d.quy_cach, dang_vt: d.dang_vt,
      noi_cap: d.noi_cap, ngay_cap: d.ngay_cap, sl_giao: sl, nc };
  });
  return { loi, dau, dong };
}

// Khung báo nguyên công chưa có trong danh mục: sao chép, thêm vào danh mục, hoặc thay bằng tên gợi ý
function veNCThieu(el, thieu, { thayThe, daThem }) {
  if (!thieu.size) { el.innerHTML = ''; return; }
  const ds = [...thieu.values()].map((x) => ({ ...x, gy: goiYNC(x.ten) }));
  el.innerHTML = `<div class="canh-bao nc-thieu">
    <b>${ds.length} nguyên công chưa có trong danh mục</b>
    <div class="muted small">Nếu tên đúng, thêm vào danh mục rồi kiểm tra lại. Nếu gõ sai, bấm "Dùng" tên gợi ý để sửa tất cả các dòng.</div>
    <table class="t" style="margin-top:8px"><tr><th>Tên trong file</th><th class="n">Số lần</th><th>Gợi ý trong danh mục</th></tr>
      ${ds.map((x, i) => `<tr><td><b>${esc(x.ten)}</b></td><td class="n">${x.so}</td>
        <td>${x.gy ? `${esc(x.gy.ten)} <button class="btn nho" data-dung="${i}">Dùng</button>` : '<span class="muted">—</span>'}</td></tr>`).join('')}
    </table>
    <label class="f" style="margin-top:8px"><span>Danh sách để sao chép (mỗi tên một dòng)</span>
      <textarea rows="${Math.min(ds.length, 6)}" readonly class="nc-copy">${esc(ds.map((x) => x.ten).join('\n'))}</textarea></label>
    <div class="actions"><button class="btn nho" data-copy>Sao chép danh sách</button>
      ${laQD() ? '<button class="btn nho chinh" data-them>Thêm tất cả vào danh mục</button>' : ''}</div></div>`;
  $('[data-copy]', el).onclick = async () => {
    const ta = $('.nc-copy', el);
    try { await navigator.clipboard.writeText(ta.value); } catch (e) { ta.select(); document.execCommand('copy'); }
    toast('Đã sao chép ' + ds.length + ' tên');
  };
  $$('[data-dung]', el).forEach((b) => { b.onclick = () => { const x = ds[Number(b.dataset.dung)]; thayThe(x.ten, x.gy.ten); }; });
  const nutThem = $('[data-them]', el);
  if (nutThem) {
    nutThem.onclick = () => chay(nutThem, async () => {
      if (!await hoi('Thêm vào danh mục nguyên công', `Thêm ${ds.length} nguyên công mới:<br><b>${ds.map((x) => esc(x.ten)).join(', ')}</b>`, 'Thêm')) return;
      await q(sb.rpc('them_nguyen_cong', { p_ten: ds.map((x) => x.ten) }));
      await taiDanhMuc();
      toast(`Đã thêm ${ds.length} nguyên công vào danh mục`);
      daThem();
    });
  }
}
function thayNCTrongDong(dongs, cu, moi) {
  const k = boDau(cu);
  dongs.forEach((d) => { d.nguyen_cong = tachNC(d.nguyen_cong).map((t) => (boDau(t) === k ? moi : t)).join('; '); });
}

function taiFileMau() {
  const v = (o) => COT_PHIEU.map(([k]) => o[k] ?? '');
  const ws = XLSX.utils.aoa_to_sheet([COT_PHIEU.map((c) => c[1]),
    v({ nhom: 1, so_lenh_kh: '26-0304', ngay_lap: '07/12/2026', tien_do_hoan_thanh: '20/12/2026', uu_tien: 'x', thang_kh: 12, nam_kh: 2026, tuan_kh: 2, nguoi_thuc_hien_du_kien: 'Tổ tiện', ghi_chu: '',
      stt: 1, ten_san_pham: 'Kdsp CAS-1365-002 máy dập 500T', chi_tiet: 'Vỏ cối dập hình', dvt: 'Cái', vat_lieu: 'C45', quy_cach: 'F145x105', dang_vt: 'pc', noi_cap: 'xn', sl_giao: 10, nguyen_cong: 'Cưa; Tiện vn mềm; Phay vn' }),
    v({ nhom: 1, stt: 2, ten_san_pham: 'Kdsp CAS-1365-002 máy dập 500T', chi_tiet: 'Lõi cối dập hình', dvt: 'Cái', vat_lieu: 'SKD61', quy_cach: 'F145x105', dang_vt: 'pc', noi_cap: 'xn', sl_giao: 10, nguyen_cong: 'Cưa; Tiện vn mềm; Mài phẳng' }),
    v({ nhom: 2, so_lenh_kh: '26-0311', ngay_lap: '07/12/2026', tien_do_hoan_thanh: '31/12/2026', thang_kh: 12, nam_kh: 2026,
      stt: 1, ten_san_pham: 'Gá kẹp phôi GK-12', chi_tiet: 'Thân gá', dvt: 'Bộ', vat_lieu: 'CT3', sl_giao: 4, nguyen_cong: 'Cưa; Phay vn; Khoan' }),
  ]);
  ws['!cols'] = COT_PHIEU.map((c) => ({ wch: c[4] }));
  const hd = XLSX.utils.aoa_to_sheet([['HƯỚNG DẪN'],
    ['• Mỗi hàng là một dòng công việc. Các hàng có cùng "Phiếu số" gộp thành một phiếu.'],
    ['• Thông tin phiếu (KH lệnh, ngày, tiến độ, khẩn cấp…) chỉ cần ghi ở hàng đầu của phiếu; hàng sau để trống.'],
    ['• "Phiếu số" chỉ để nhóm hàng; app tự đánh số phiếu GV-YYMM-NNNN. Để trống "Phiếu số" = thuộc phiếu của hàng trên.'],
    ['• Tên sản phẩm để trống (ô gộp) = lấy tên sản phẩm của hàng trên.'],
    ['• Khẩn cấp: ghi x. Ngày ghi dạng dd/mm/yyyy.'],
    ['• Nguyên công cách nhau bằng dấu ;, đúng tên trong sheet "Nguyen cong". T/G định mức (phút) theo đúng thứ tự nguyên công, có thể để trống.'],
    ['• Có thể dùng file riêng của xí nghiệp: app nhận cột theo tên tiêu đề, không cần đúng thứ tự.']]);
  hd['!cols'] = [{ wch: 110 }];
  const ds = XLSX.utils.aoa_to_sheet([['Danh mục nguyên công'], ...S.dm.nc.filter((n) => n.dang_dung).map((n) => [n.ten])]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Phieu giao viec');
  XLSX.utils.book_append_sheet(wb, hd, 'Huong dan');
  XLSX.utils.book_append_sheet(wb, ds, 'Nguyen cong');
  XLSX.writeFile(wb, 'Mau_phieu_giao_viec.xlsx');
}

/* ---------- Nhập nhiều phiếu từ Excel ---------- */
function manHinhNhapPhieu() {
  let kq = S.nhapTam || null; // dữ liệu chuyển từ màn hình phiếu mới
  S.nhapTam = null;
  let tenFile = kq?.tenFile || '';
  $('#main').innerHTML = `<div class="dau-trang"><div><h1>Nhập phiếu giao việc từ Excel</h1>
      <p class="phu-de">Một file có thể chứa nhiều phiếu. Kiểm tra lại trước khi tạo; chỉ khi bấm "Tạo phiếu" dữ liệu mới được lưu.</p></div>
      <div class="row"><button class="btn" id="n-mau">Tải file mẫu</button>
      <label class="btn chinh">Chọn file Excel<input type="file" id="n-file" accept=".xlsx,.xls,.csv" class="hide"></label></div></div>
    <div id="n-kq"></div>`;
  $('#n-mau').onclick = taiFileMau;
  $('#n-file').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { kq = await docFileExcel(f); tenFile = f.name; trungLenh = null; await ve(); } catch (err) { toast('Không đọc được file: ' + thongBaoLoi(err), true); }
    e.target.value = '';
  };
  let trungLenh = null;
  async function ve() {
    const el = $('#n-kq');
    if (!kq) { el.innerHTML = '<div class="card muted">Chưa chọn file. Bấm "Tải file mẫu" để xem cách ghi, hoặc chọn file Excel đang dùng.</div>'; return; }
    const thieu = new Map();
    const ds = kq.phieu.map((p) => ({ p, ...kiemTraPhieu(p, thieu) }));
    const lenh = [...new Set(ds.map((x) => x.dau.so_lenh_kh).filter(Boolean))];
    if (trungLenh === null) {
      trungLenh = {};
      if (lenh.length) {
      const co = await q(sb.from('phieu_giao_viec').select('so_phieu, so_lenh_kh').in('so_lenh_kh', lenh.slice(0, 300)));
      co.forEach((x) => { (trungLenh[x.so_lenh_kh] ||= []).push(x.so_phieu); });
      }
    }
    const hong = ds.filter((x) => x.loi.length || x.p.dong.some((d) => tachNC(d.nguyen_cong).some((t) => !timNC(t))));
    const tot = ds.filter((x) => !hong.includes(x));
    const tongDong = ds.reduce((s, x) => s + x.dong.length, 0);
    const coTruong = COT_PHIEU.filter(([k]) => kq.map[k] !== undefined).map((c) => c[1].replace(/ \(.*/, ''));
    el.innerHTML = `<div class="the-so">
        <div class="o-so"><span>File</span><b>${esc(tenFile)}</b></div>
        <div class="o-so"><span>Số phiếu</span><b>${ds.length}</b></div>
        <div class="o-so"><span>Dòng công việc</span><b>${tongDong}</b></div>
        <div class="o-so ${hong.length ? 'xau' : 'tot'}"><span>Phiếu có lỗi</span><b>${hong.length}</b></div></div>
      <p class="muted small">Cột nhận được: ${esc(coTruong.join(', '))}</p>
      <div id="n-thieu"></div>
      ${ds.map((x, i) => {
        const tl = x.dau.so_lenh_kh && trungLenh[x.dau.so_lenh_kh];
        const tongSL = x.dong.reduce((s, d) => s + (d.sl_giao || 0), 0);
        const ncLoi = x.p.dong.flatMap((d) => tachNC(d.nguyen_cong).filter((t) => !timNC(t)));
        return `<details class="card phieu-nhap ${hong.includes(x) ? 'co-loi' : ''}" ${hong.includes(x) ? 'open' : ''}>
          <summary><div class="row sb"><div><b>Phiếu ${esc(x.p.nhom)}${x.dau.so_lenh_kh ? ' · KH ' + esc(x.dau.so_lenh_kh) : ''}</b>
            ${x.dau.uu_tien === 'khan_cap' ? ' <span class="badge khan_cap">Khẩn cấp</span>' : ''}
            ${hong.includes(x) ? ' <span class="badge do">Có lỗi</span>' : ' <span class="badge hoan_tat">Hợp lệ</span>'}
            <div class="muted small">Từ hàng ${x.p.hang} · ${x.dong.length} dòng · tổng SL ${tongSL}${x.dau.tien_do_hoan_thanh ? ' · hạn ' + ngayVN(x.dau.tien_do_hoan_thanh) : ''}${x.dau.nguoi_thuc_hien_du_kien ? ' · ' + esc(x.dau.nguoi_thuc_hien_du_kien) : ''}</div></div></div></summary>
          ${tl ? `<div class="canh-bao small">KH lệnh ${esc(x.dau.so_lenh_kh)} đã có phiếu ${esc(tl.join(', '))}. Kiểm tra để tránh nhập trùng.</div>` : ''}
          ${x.loi.length || ncLoi.length ? `<div class="loi small">${[...x.loi, ...(ncLoi.length ? [`Nguyên công chưa có trong danh mục: ${[...new Set(ncLoi)].join(', ')}`] : [])].map(esc).join('<br>')}</div>` : ''}
          <div class="scroll"><table class="t"><tr><th>Hàng</th><th>Sản phẩm</th><th>Chi tiết</th><th>ĐVT</th><th>Vật liệu</th><th>Quy cách</th><th class="n">SL</th><th>Nguyên công</th></tr>
            ${x.dong.map((d, j) => `<tr><td class="muted">${x.p.dong[j].hang}</td><td>${esc(d.ten_san_pham)}</td><td>${esc(d.chi_tiet)}</td><td>${esc(d.dvt)}</td>
              <td>${esc(d.vat_lieu)}</td><td>${esc(d.quy_cach)}</td><td class="n">${Number.isInteger(d.sl_giao) ? d.sl_giao : `<span style="color:var(--do)">${esc(x.p.dong[j].sl_giao)}</span>`}</td>
              <td>${tachNC(x.p.dong[j].nguyen_cong).map((t) => (timNC(t) ? esc(timNC(t).ten) : `<span style="color:var(--do);font-weight:600">${esc(t)}</span>`)).join('; ')}</td></tr>`).join('')}
          </table></div></details>`;
      }).join('')}
      <div class="thanh-duoi">
        ${hong.length ? `<span class="muted small">${hong.length} phiếu có lỗi sẽ <b>không</b> được tạo. Sửa trong file rồi chọn lại, hoặc xử lý nguyên công ở trên.</span>` : '<span class="muted small">Tất cả phiếu hợp lệ.</span>'}
        <button class="btn chinh" id="n-tao" ${tot.length ? '' : 'disabled'}>Tạo ${tot.length} phiếu</button></div>`;
    veNCThieu($('#n-thieu'), thieu, {
      thayThe: (cu, moi) => { kq.phieu.forEach((p) => thayNCTrongDong(p.dong, cu, moi)); ve(); },
      daThem: () => ve(),
    });
    $('#n-tao').onclick = (e) => chay(e.target, async () => {
      if (!await hoi('Tạo phiếu giao việc', `Tạo <b>${tot.length}</b> phiếu với ${tot.reduce((s, x) => s + x.dong.length, 0)} dòng công việc${hong.length ? `, bỏ qua ${hong.length} phiếu có lỗi` : ''}?`, 'Tạo phiếu')) return;
      const r = await q(sb.rpc('tao_nhieu_phieu', { p_ds: tot.map((x) => ({ phieu: x.dau, dong: x.dong })) }));
      S.dongMo = null;
      toast(`Đã tạo ${r.length} phiếu`);
      $('#main').innerHTML = `<div class="dau-trang"><div><h1>Đã tạo ${r.length} phiếu</h1>
          <p class="phu-de">${hong.length ? `${hong.length} phiếu có lỗi chưa được tạo: ${esc(hong.map((x) => 'Phiếu ' + x.p.nhom).join(', '))}.` : 'Tất cả phiếu trong file đã được tạo.'}</p></div>
          <div class="row"><a class="btn" href="#/phieu">Về danh sách phiếu</a></div></div>
        ${r.map((x, i) => `<a class="card click row sb" href="#/phieu/${x.r_id}" style="text-decoration:none;color:inherit"><b>${esc(x.r_so_phieu)}</b>
          <span class="muted small">${tot[i].dau.so_lenh_kh ? 'KH ' + esc(tot[i].dau.so_lenh_kh) + ' · ' : ''}${tot[i].dong.length} dòng</span></a>`).join('')}`;
    });
  }
  ve();
}

/* ---------- Tạo một phiếu (nhập tay hoặc từ Excel) ---------- */
function manHinhPhieuMoi() {
  const hn = homNay();
  const [y, m] = hn.split('-').map(Number);
  let dong = [{ stt: 1 }];
  $('#main').innerHTML = `<div class="dau-trang"><div><h1>Phiếu giao việc mới</h1>
      <p class="phu-de">Nhập tay hoặc lấy từ Excel. File có nhiều phiếu thì dùng "Nhập nhiều phiếu".</p></div>
      <a class="btn" href="#/phieu/nhap">Nhập nhiều phiếu từ Excel</a></div>
    <div class="card"><div class="grid3">
      <label class="f"><span>KH lệnh</span><input type="text" id="p-lenh" placeholder="vd 26-0304"></label>
      <label class="f"><span>Ngày lập</span><input type="date" id="p-ngay" value="${hn}"></label>
      <label class="f"><span>Tiến độ hoàn thành</span><input type="date" id="p-han"></label>
      <label class="f"><span>Ngày tác nghiệp XL nhiệt</span><input type="date" id="p-xln"></label>
      <label class="f"><span>Mức ưu tiên</span><select id="p-ut"><option value="thuong">Thường</option><option value="khan_cap">Khẩn cấp</option></select></label>
      <label class="f"><span>Người thực hiện dự kiến</span><input type="text" id="p-th" placeholder="tham khảo"></label>
      <label class="f"><span>Tháng KH</span><input type="number" id="p-thang" min="1" max="12" value="${m}"></label>
      <label class="f"><span>Năm KH</span><input type="number" id="p-nam" value="${y}"></label>
      <label class="f"><span>Tuần KH</span><input type="number" id="p-tuan" min="1" max="6"></label>
    </div><label class="f"><span>Ghi chú</span><input type="text" id="p-gc"></label></div>
    <div class="row sb"><h2>Các dòng công việc</h2><div class="row">
      <label class="btn nho">Lấy từ Excel<input type="file" id="p-file" accept=".xlsx,.xls,.csv" class="hide"></label>
      <button class="btn nho" id="p-mau">File mẫu</button></div></div>
    <p class="muted small">Nguyên công gõ cách nhau bằng dấu chấm phẩy, đúng tên trong danh mục (vd: Cưa; Tiện vn mềm; Phay vn). Để trống nếu chưa xác định.</p>
    <datalist id="dl-nc">${S.dm.nc.map((n) => `<option value="${esc(n.ten)}">`).join('')}</datalist>
    <div class="scroll"><table class="t" id="p-bang"></table></div>
    <div class="actions"><button class="btn" id="p-them">+ Thêm dòng</button></div>
    <div id="p-thieu"></div><div id="p-loi"></div>
    <div class="actions"><button class="btn chinh" id="p-luu">Tạo phiếu</button><a class="btn" href="#/phieu">Hủy</a></div>`;
  const truong = [['ten_san_pham', 'Tên sản phẩm', 200], ['chi_tiet', 'Chi tiết', 160], ['dvt', 'ĐVT', 55], ['vat_lieu', 'Vật liệu', 70], ['quy_cach', 'Quy cách', 90],
    ['dang_vt', 'Dạng VT', 60], ['noi_cap', 'Nơi cấp', 60], ['ngay_cap', 'Ngày cấp', 80], ['sl_giao', 'SL', 55], ['nguyen_cong', 'Nguyên công', 220], ['tg', 'T/G (phút)', 100]];
  const docBang = () => {
    dong = $$('#p-bang tr[data-i]').map((tr, i) => {
      const o = { stt: i + 1 };
      $$('[data-k]', tr).forEach((inp) => { o[inp.dataset.k] = inp.value; });
      return o;
    });
  };
  const ve = () => {
    $('#p-bang').innerHTML = `<tr><th>STT</th>${truong.map(([, t]) => `<th>${t}</th>`).join('')}<th></th></tr>` + dong.map((d, i) => `<tr data-i="${i}"><td>${i + 1}</td>
      ${truong.map(([k, , w]) => `<td><input type="${k === 'sl_giao' ? 'number' : 'text'}" data-k="${k}" value="${esc(d[k] ?? '')}" style="min-width:${w}px" ${k === 'nguyen_cong' ? 'list="dl-nc"' : ''}></td>`).join('')}
      <td><button class="btn nho do" data-xoa="${i}">✕</button></td></tr>`).join('');
  };
  ve();
  $('#p-them').onclick = () => { docBang(); dong.push({ stt: dong.length + 1, ten_san_pham: dong.length ? dong[dong.length - 1].ten_san_pham : '' }); ve(); };
  $('#p-bang').onclick = (e) => { const x = e.target.closest('[data-xoa]'); if (x) { docBang(); dong.splice(Number(x.dataset.xoa), 1); ve(); } };
  $('#p-mau').onclick = taiFileMau;
  $('#p-file').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    e.target.value = '';
    try {
      const kq = await docFileExcel(f);
      if (!kq.phieu.length) throw new Error('File không có dòng dữ liệu nào');
      if (kq.phieu.length > 1) {
        if (await hoi('File có nhiều phiếu', `File này có <b>${kq.phieu.length}</b> phiếu. Chuyển sang màn hình nhập nhiều phiếu để tạo một lần?`, 'Chuyển')) {
          S.nhapTam = { ...kq, tenFile: f.name }; location.hash = '#/phieu/nhap';
        }
        return;
      }
      const p = kq.phieu[0];
      const dat = (id, v) => { if (v !== undefined && v !== null && String(v).trim() !== '') $(id).value = v; };
      dat('#p-lenh', oChu(p.dau.so_lenh_kh)); dat('#p-th', oChu(p.dau.nguoi_thuc_hien_du_kien)); dat('#p-gc', oChu(p.dau.ghi_chu));
      dat('#p-ngay', oNgay(p.dau.ngay_lap)); dat('#p-han', oNgay(p.dau.tien_do_hoan_thanh)); dat('#p-xln', oNgay(p.dau.ngay_xl_nhiet));
      dat('#p-thang', parseInt(p.dau.thang_kh, 10) || ''); dat('#p-nam', parseInt(p.dau.nam_kh, 10) || ''); dat('#p-tuan', parseInt(p.dau.tuan_kh, 10) || '');
      if (boDau(p.dau.uu_tien) && !['0', 'khong', 'thuong'].includes(boDau(p.dau.uu_tien))) $('#p-ut').value = 'khan_cap';
      let sp = '';
      dong = p.dong.map((d, i) => { sp = d.ten_san_pham || sp; return { ...d, ten_san_pham: sp, stt: i + 1 }; });
      ve(); kiemTra();
      toast(`Đã đọc ${dong.length} dòng từ Excel. Kiểm tra rồi bấm Tạo phiếu.`);
    } catch (err) { toast('Không đọc được file: ' + thongBaoLoi(err), true); }
  };
  // Kiểm tra bảng hiện tại; trả về dữ liệu sẵn sàng lưu hoặc null nếu còn lỗi
  function kiemTra() {
    docBang();
    const sach = dong.filter((d) => Object.entries(d).some(([k, v]) => k !== 'stt' && String(v ?? '').trim()));
    const thieu = new Map();
    const p = { dau: {}, dong: sach.map((d) => ({ ...Object.fromEntries(COT_DONG.map((k) => [k, String(d[k] ?? '').trim()])) })) };
    const kt = kiemTraPhieu(p, thieu, false);
    veNCThieu($('#p-thieu'), thieu, {
      thayThe: (cu, moi) => { docBang(); thayNCTrongDong(dong, cu, moi); ve(); kiemTra(); },
      daThem: () => { $('#dl-nc').innerHTML = S.dm.nc.map((n) => `<option value="${esc(n.ten)}">`).join(''); kiemTra(); },
    });
    const loi = kt.loi.map((x) => x.replace('Phiếu không có dòng công việc nào', 'Phiếu chưa có dòng nào'));
    if (thieu.size) loi.push(`Còn ${thieu.size} nguyên công chưa có trong danh mục (xem khung ở trên)`);
    $('#p-loi').innerHTML = loi.length ? `<div class="loi">${loi.map(esc).join('<br>')}</div>` : '';
    return loi.length ? null : kt;
  }
  $('#p-luu').onclick = (e) => {
    const kt = kiemTra();
    if (!kt) return;
    chay(e.target, async () => {
      const giaTri = (id) => $(id).value.trim() || null;
      const dau = {
        so_lenh_kh: giaTri('#p-lenh'), ngay_lap: $('#p-ngay').value || hn, tien_do_hoan_thanh: giaTri('#p-han'), ngay_xl_nhiet: giaTri('#p-xln'),
        uu_tien: $('#p-ut').value, thang_kh: Number($('#p-thang').value) || null, nam_kh: Number($('#p-nam').value) || null,
        tuan_kh: Number($('#p-tuan').value) || null, nguoi_thuc_hien_du_kien: giaTri('#p-th'), ghi_chu: giaTri('#p-gc'),
      };
      const [r] = await q(sb.rpc('tao_nhieu_phieu', { p_ds: [{ phieu: dau, dong: kt.dong }] }));
      S.dongMo = null;
      toast(`Đã tạo phiếu ${r.r_so_phieu}`);
      location.hash = '#/phieu/' + r.r_id;
    });
  };
}

async function chiTietPhieu(id) {
  const p = await q(sb.from('phieu_giao_viec').select('*, dong_cong_viec(*, dong_cv_nguyen_cong(*))').eq('id', id).maybeSingle());
  if (!p) { $('#main').innerHTML = '<div class="loi">Không tìm thấy phiếu.</div>'; return; }
  p.dong_cong_viec.sort((a, b) => a.stt - b.stt);
  const td = await q(sb.rpc('tien_do_dong', { p_dong_ids: p.dong_cong_viec.map((d) => d.id) }));
  const mo = p.trang_thai === 'mo';
  $('#main').innerHTML = `<div class="row sb"><h1>${esc(p.so_phieu)}</h1><span>${p.uu_tien === 'khan_cap' ? '<span class="badge khan_cap">Khẩn cấp</span> ' : ''}${mo ? '<span class="badge cho_duyet">Đang mở</span>' : '<span class="badge dong">Đã đóng</span>'}</span></div>
    <div class="card"><dl class="kv">
      <dt>KH lệnh</dt><dd>${esc(p.so_lenh_kh || '—')}</dd><dt>Ngày lập</dt><dd>${ngayVN(p.ngay_lap)}</dd>
      <dt>Tiến độ hoàn thành</dt><dd>${ngayVN(p.tien_do_hoan_thanh) || '—'}</dd><dt>Tác nghiệp XL nhiệt</dt><dd>${ngayVN(p.ngay_xl_nhiet) || '—'}</dd>
      <dt>Tháng/tuần KH</dt><dd>${p.thang_kh ? `T${p.thang_kh}/${p.nam_kh || ''}` : '—'}${p.tuan_kh ? ` · tuần ${p.tuan_kh}` : ''}</dd>
      <dt>Người giao</dt><dd>${esc(tenNV(p.nguoi_giao))}</dd><dt>Thực hiện dự kiến</dt><dd>${esc(p.nguoi_thuc_hien_du_kien || '—')}</dd>
      <dt>Ghi chú</dt><dd>${esc(p.ghi_chu || '—')}</dd></dl>
      ${laQD() ? `<div class="actions"><button class="btn nho" id="p-sua">Sửa thông tin phiếu</button>
        ${mo ? '<button class="btn nho" id="p-them-dong">+ Thêm dòng</button><button class="btn nho do" id="p-dong">Đóng phiếu</button>' : (laQT() ? '<button class="btn nho" id="p-mo">Mở lại phiếu</button>' : '')}</div>` : ''}
    </div>
    ${p.dong_cong_viec.map((d) => {
      const ds = td.filter((x) => x.dong_cv_id === d.id);
      const coDs = d.dong_cv_nguyen_cong.length > 0;
      const tgMap = Object.fromEntries(d.dong_cv_nguyen_cong.map((x) => [x.nguyen_cong_id, x.tg_dinh_muc_phut]));
      ds.sort((a, b) => ((d.dong_cv_nguyen_cong.find((x) => x.nguyen_cong_id === a.nguyen_cong_id) || {}).thu_tu ?? 99) - ((d.dong_cv_nguyen_cong.find((x) => x.nguyen_cong_id === b.nguyen_cong_id) || {}).thu_tu ?? 99));
      return `<div class="card"><div class="row sb"><div><b>${d.stt}. ${esc(d.chi_tiet)}</b> ${badge(d.trang_thai)}${d.dong_goc_id ? ' <span class="badge">Bù NG</span>' : ''}
        <div class="muted small">${esc(d.ten_san_pham)} · ${esc([d.dvt, d.vat_lieu, d.quy_cach, d.dang_vt, d.noi_cap, d.ngay_cap].filter(Boolean).join(' · '))}</div></div>
        <div class="right"><b>Giao ${d.sl_giao}</b></div></div>
        ${ds.length ? `<div class="scroll" style="margin-top:8px"><table class="t"><tr><th>Nguyên công</th><th class="n">OK</th><th class="n">NG</th><th class="n">Chờ duyệt</th><th class="n">Còn</th><th class="n">Phút TT</th><th class="n">T/G ĐM</th><th>Tiến độ</th></tr>
          ${ds.map((x) => `<tr><td>${esc(tenNC(x.nguyen_cong_id))}</td><td class="n">${x.ok_duyet}</td><td class="n">${x.ng_duyet}</td><td class="n">${x.dang_cho}</td>
          <td class="n">${x.con_lai}</td><td class="n">${x.phut_thuc_te}</td><td class="n">${tgMap[x.nguyen_cong_id] ?? '—'}</td>
          <td><div class="prog"><i style="width:${Math.min(100, Math.round((x.ok_duyet + x.ng_duyet) / x.sl_giao * 100))}%"></i></div></td></tr>`).join('')}</table></div>`
          : '<div class="muted small" style="margin-top:6px">Chưa có nguyên công và chưa có báo ca.</div>'}
        ${!coDs ? '<div class="muted small">Dòng không có danh sách nguyên công: công nhân chọn từ danh mục chung, quản đốc bấm Hoàn tất khi xong.</div>' : ''}
        ${mo && d.trang_thai !== 'dong' ? `<div class="actions">
          <button class="btn nho" data-them-nc="${d.id}">+ Nguyên công</button>
          ${laQD() ? `<button class="btn nho" data-sl="${d.id}">Sửa SL giao</button>
            ${!coDs && d.trang_thai === 'dang_lam' ? `<button class="btn nho" data-ht="${d.id}">Hoàn tất</button>` : ''}
            ${!coDs && d.trang_thai === 'hoan_tat' ? `<button class="btn nho" data-mlai="${d.id}">Mở lại</button>` : ''}
            <button class="btn nho do" data-dongd="${d.id}">Đóng dòng</button>` : ''}</div>` : ''}
        ${mo && d.trang_thai === 'dong' && laQD() ? `<div class="actions"><button class="btn nho" data-mold="${d.id}">Mở lại dòng</button></div>` : ''}
      </div>`;
    }).join('')}
    <div class="actions"><a class="btn" href="#/phieu">← Danh sách phiếu</a></div>`;
  const capNhatDong = (dongId, v, thongBao) => chay(null, async () => { await q(sb.from('dong_cong_viec').update(v).eq('id', dongId)); S.dongMo = null; toast(thongBao); dieuHuong(); });
  $$('[data-them-nc]').forEach((b) => { b.onclick = () => {
    const d = p.dong_cong_viec.find((x) => x.id === Number(b.dataset.themNc));
    const da = d.dong_cv_nguyen_cong.map((x) => x.nguyen_cong_id);
    moModal(`<h3>Bổ sung nguyên công: ${esc(d.chi_tiet)}</h3>
      <label class="f"><span>Nguyên công</span><select id="nc-chon">${S.dm.nc.filter((n) => n.dang_dung && !da.includes(n.id)).map((n) => `<option value="${n.id}">${esc(n.ten)}</option>`).join('')}</select></label>
      <label class="f"><span>T/G định mức (phút, không bắt buộc)</span><input type="number" id="nc-tg" min="1"></label>
      ${!da.length ? '<div class="canh-bao small">Dòng này đang chưa có danh sách nguyên công. Sau khi thêm, công nhân chỉ chọn được các nguyên công trong danh sách.</div>' : ''}
      <div class="actions"><button class="btn chinh" id="nc-ok">Thêm</button><button class="btn" id="nc-huy">Hủy</button></div>`, (m) => {
      $('#nc-huy', m).onclick = dongModal;
      ganTaoNhanh($('#nc-chon', m), 'nc');
      $('#nc-ok', m).onclick = (e) => chay(e.target, async () => {
        const tg = Number($('#nc-tg', m).value);
        await q(sb.from('dong_cv_nguyen_cong').insert({ dong_cv_id: d.id, nguyen_cong_id: Number($('#nc-chon', m).value), thu_tu: da.length + 1, tg_dinh_muc_phut: tg > 0 ? tg : null }));
        S.dongMo = null; dongModal(); toast('Đã thêm nguyên công'); dieuHuong();
      });
    });
  }; });
  $$('[data-sl]').forEach((b) => { b.onclick = () => {
    const d = p.dong_cong_viec.find((x) => x.id === Number(b.dataset.sl));
    moModal(`<h3>Sửa SL giao: ${esc(d.chi_tiet)}</h3><label class="f"><span>SL giao</span><input type="number" id="sl-moi" min="1" value="${d.sl_giao}"></label>
      <div class="actions"><button class="btn chinh" id="sl-ok">Lưu</button><button class="btn" id="sl-huy">Hủy</button></div>`, (m) => {
      $('#sl-huy', m).onclick = dongModal;
      $('#sl-ok', m).onclick = (e) => chay(e.target, async () => { await q(sb.from('dong_cong_viec').update({ sl_giao: Number($('#sl-moi', m).value) }).eq('id', d.id)); S.dongMo = null; dongModal(); toast('Đã lưu'); dieuHuong(); });
    });
  }; });
  $$('[data-ht]').forEach((b) => { b.onclick = () => capNhatDong(Number(b.dataset.ht), { trang_thai: 'hoan_tat' }, 'Đã đánh dấu hoàn tất'); });
  $$('[data-mlai]').forEach((b) => { b.onclick = () => capNhatDong(Number(b.dataset.mlai), { trang_thai: 'dang_lam' }, 'Đã mở lại dòng'); });
  $$('[data-mold]').forEach((b) => { b.onclick = async () => {
    const ld = await nhapLyDo('Mở lại dòng đã đóng'); if (!ld) return;
    chay(b, async () => { await q(sb.rpc('mo_lai_dong', { p_dong_id: Number(b.dataset.mold), p_ly_do: ld })); S.dongMo = null; toast('Đã mở lại dòng'); dieuHuong(); });
  }; });
  $$('[data-dongd]').forEach((b) => { b.onclick = async () => {
    if (await hoi('Đóng dòng', 'Đóng dòng công việc này? Công nhân sẽ không báo ca vào dòng này được nữa.', 'Đóng dòng', true)) capNhatDong(Number(b.dataset.dongd), { trang_thai: 'dong' }, 'Đã đóng dòng');
  }; });
  if (laQD()) {
    $('#p-sua').onclick = () => moSuaPhieu(p);
    if (mo) {
      $('#p-dong').onclick = async (e) => { if (await hoi('Đóng phiếu', 'Đóng phiếu này? Không nhận thêm báo ca vào phiếu.', 'Đóng phiếu', true)) chay(e.target, async () => { await q(sb.from('phieu_giao_viec').update({ trang_thai: 'dong' }).eq('id', id)); S.dongMo = null; toast('Đã đóng phiếu'); dieuHuong(); }); };
      $('#p-them-dong').onclick = () => moThemDong(p);
    } else if (laQT()) {
      $('#p-mo').onclick = async (e) => { const ld = await nhapLyDo('Mở lại phiếu'); if (ld) chay(e.target, async () => { await q(sb.from('phieu_giao_viec').update({ trang_thai: 'mo', ghi_chu: [p.ghi_chu, 'Mở lại: ' + ld].filter(Boolean).join(' | ') }).eq('id', id)); S.dongMo = null; toast('Đã mở lại'); dieuHuong(); }); };
    }
  }
}

function moSuaPhieu(p) {
  moModal(`<h3>Sửa thông tin phiếu ${esc(p.so_phieu)}</h3><div class="grid2">
    <label class="f"><span>KH lệnh</span><input type="text" id="sp-lenh" value="${esc(p.so_lenh_kh || '')}"></label>
    <label class="f"><span>Tiến độ hoàn thành</span><input type="date" id="sp-han" value="${p.tien_do_hoan_thanh || ''}"></label>
    <label class="f"><span>Tác nghiệp XL nhiệt</span><input type="date" id="sp-xln" value="${p.ngay_xl_nhiet || ''}"></label>
    <label class="f"><span>Ưu tiên</span><select id="sp-ut"><option value="thuong">Thường</option><option value="khan_cap" ${p.uu_tien === 'khan_cap' ? 'selected' : ''}>Khẩn cấp</option></select></label>
    <label class="f"><span>Tuần KH</span><input type="number" id="sp-tuan" min="1" max="6" value="${p.tuan_kh || ''}"></label>
    <label class="f"><span>Thực hiện dự kiến</span><input type="text" id="sp-th" value="${esc(p.nguoi_thuc_hien_du_kien || '')}"></label></div>
    <label class="f"><span>Ghi chú</span><input type="text" id="sp-gc" value="${esc(p.ghi_chu || '')}"></label>
    <div class="actions"><button class="btn chinh" id="sp-ok">Lưu</button><button class="btn" id="sp-huy">Hủy</button></div>`, (m) => {
    $('#sp-huy', m).onclick = dongModal;
    $('#sp-ok', m).onclick = (e) => chay(e.target, async () => {
      const v = (s) => $(s, m).value.trim() || null;
      await q(sb.from('phieu_giao_viec').update({ so_lenh_kh: v('#sp-lenh'), tien_do_hoan_thanh: v('#sp-han'), ngay_xl_nhiet: v('#sp-xln'),
        uu_tien: $('#sp-ut', m).value, tuan_kh: Number($('#sp-tuan', m).value) || null, nguoi_thuc_hien_du_kien: v('#sp-th'), ghi_chu: v('#sp-gc') }).eq('id', p.id));
      S.dongMo = null; dongModal(); toast('Đã lưu'); dieuHuong();
    });
  });
}

function moThemDong(p) {
  const truoc = p.dong_cong_viec[p.dong_cong_viec.length - 1] || {};
  moModal(`<h3>Thêm dòng vào ${esc(p.so_phieu)}</h3>
    <label class="f"><span>Tên sản phẩm</span><input type="text" id="td-sp" value="${esc(truoc.ten_san_pham || '')}"></label>
    <label class="f"><span>Chi tiết</span><input type="text" id="td-ct"></label>
    <div class="grid3"><label class="f"><span>ĐVT</span><input type="text" id="td-dvt" value="Cái"></label>
      <label class="f"><span>Vật liệu</span><input type="text" id="td-vl"></label><label class="f"><span>Quy cách</span><input type="text" id="td-qc"></label></div>
    <label class="f"><span>SL giao</span><input type="number" id="td-sl" min="1"></label>
    <label class="f"><span>Nguyên công (cách nhau bằng ;)</span><input type="text" id="td-nc" list="dl-nc2" placeholder="vd: Cưa; Tiện vn mềm"></label>
    <datalist id="dl-nc2">${S.dm.nc.map((n) => `<option value="${esc(n.ten)}">`).join('')}</datalist>
    <div class="actions"><button class="btn chinh" id="td-ok">Thêm</button><button class="btn" id="td-huy">Hủy</button></div>`, (m) => {
    $('#td-huy', m).onclick = dongModal;
    $('#td-ok', m).onclick = (e) => chay(e.target, async () => {
      const sl = Number($('#td-sl', m).value);
      if (!$('#td-sp', m).value.trim() || !$('#td-ct', m).value.trim()) throw new Error('Thiếu tên sản phẩm hoặc chi tiết');
      if (!Number.isInteger(sl) || sl <= 0) throw new Error('SL phải là số nguyên dương');
      const ncs = $('#td-nc', m).value.split(';').map((x) => x.trim()).filter(Boolean).map((t) => { const n = timNC(t); if (!n) throw new Error(`Nguyên công "${t}" không có trong danh mục`); return n.id; });
      const d = await q(sb.from('dong_cong_viec').insert({ phieu_id: p.id, stt: (truoc.stt || 0) + 1, ten_san_pham: $('#td-sp', m).value.trim(), chi_tiet: $('#td-ct', m).value.trim(),
        dvt: $('#td-dvt', m).value.trim() || null, vat_lieu: $('#td-vl', m).value.trim() || null, quy_cach: $('#td-qc', m).value.trim() || null, sl_giao: sl }).select('id').single());
      if (ncs.length) await q(sb.from('dong_cv_nguyen_cong').insert([...new Set(ncs)].map((ncId, j) => ({ dong_cv_id: d.id, nguyen_cong_id: ncId, thu_tu: j + 1 }))));
      S.dongMo = null; dongModal(); toast('Đã thêm dòng'); dieuHuong();
    });
  });
}

/* =====================================================================
   QUẢN TRỊ
   ===================================================================== */
async function manHinhQuanTri(tab) {
  const tabs = [['cau-hinh', 'Cấu hình'], ['nhan-vien', 'Nhân viên'], ['nhom', 'Nhóm'], ['to', 'Tổ'], ['may', 'Máy móc'], ['ca', 'Ca làm việc'], ['nguyen-cong', 'Nguyên công'], ['loi', 'Nguyên nhân lỗi'], ['ly-do', 'Lý do dừng'], ['chot-ky', 'Chốt kỳ'], ['nhat-ky', 'Nhật ký sửa']];
  await taiDanhMuc();
  $('#main').innerHTML = `<h1>Quản trị</h1><div class="tabs">${tabs.map(([k, t]) => `<a href="#/quan-tri/${k}" class="${tab === k ? 'on' : ''}">${t}</a>`).join('')}</div><div id="qt"></div>`;
  const f = { 'nhan-vien': qtNhanVien, nhom: qtNhom, to: qtTo, loi: qtLoi, may: qtMay, ca: qtCa, 'nguyen-cong': qtNguyenCong, 'ly-do': qtLyDo, 'cau-hinh': qtCauHinh, 'chot-ky': qtChotKy, 'nhat-ky': qtNhatKy }[tab];
  if (f) await f($('#qt'));
}

const LOAI_LD = { hc: 'HC', truong_ca: 'Trưởng ca', ld: 'LĐ' };
const tenNhom = (id) => (S.dm.nhom.find((x) => x.id === id) || {}).ten || '';
const tenTo = (id) => (S.dm.to.find((x) => x.id === id) || {}).ten || '';
const optNhom = (chon) => `<option value="">—</option>${S.dm.nhom.filter((x) => x.dang_dung || x.id === chon).map((x) => `<option value="${x.id}" ${x.id === chon ? 'selected' : ''}>${esc(x.ten)}</option>`).join('')}`;
const optTo = (chon) => `<option value="">—</option>${S.dm.to.filter((x) => x.dang_dung || x.id === chon).map((x) => `<option value="${x.id}" ${x.id === chon ? 'selected' : ''}>${esc(x.ten)}${x.nhom_id ? ' · ' + esc(tenNhom(x.nhom_id)) : ''}</option>`).join('')}`;
const optLoai = (chon) => `<option value="">—</option>${Object.entries(LOAI_LD).map(([k, t]) => `<option value="${k}" ${k === chon ? 'selected' : ''}>${t}</option>`).join('')}`;
const fmtHS = (v) => Number(v).toFixed(2).replace('.', ',');
const soHS = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return v === '' || v === null || v === undefined || !(n > 0) ? null : Math.round(n * 100) / 100; };

async function qtNhanVien(el) {
  const hoSo = Object.fromEntries((await q(sb.from('nhan_vien_ho_so').select('*'))).map((h) => [h.nhan_vien_id, h]));
  el.innerHTML = `<div class="row sb"><input type="search" id="nv-tim" class="grow" placeholder="Tìm mã, tên, nhóm…">
      <div class="row"><button class="btn" id="nv-excel">Nhập từ Excel</button><button class="btn chinh" id="nv-them">+ Nhân viên</button></div></div>
    <div class="scroll" style="margin-top:10px"><table class="t" id="nv-bang"></table></div>`;
  const ve = (l = '') => {
    l = boDau(l);
    $('#nv-bang').innerHTML = '<tr><th>Mã NV</th><th>Họ tên</th><th>Loại</th><th>Nhóm</th><th>Tổ</th><th class="n">HS</th><th>Vai trò</th><th>Trạng thái</th><th></th></tr>'
      + S.dm.nv.filter((n) => !l || boDau(`${n.ma_nv} ${n.ho_ten} ${tenNhom(n.nhom_id)} ${tenTo(n.to_id)} ${n.dien_giai || ''}`).includes(l)).map((n) => `<tr>
      <td><b>${esc(n.ma_nv)}</b></td><td>${esc(n.ho_ten)}${hoSo[n.id]?.sdt ? `<div class="muted small">${esc(hoSo[n.id].sdt)}</div>` : ''}</td>
      <td class="small">${esc(LOAI_LD[n.loai_ld] || '')}</td><td class="small">${esc(tenNhom(n.nhom_id))}${n.dien_giai && n.dien_giai !== tenNhom(n.nhom_id) ? `<div class="muted small">${esc(n.dien_giai)}</div>` : ''}</td>
      <td class="small">${esc(tenTo(n.to_id))}</td><td class="n">${n.he_so ? fmtHS(n.he_so) : ''}</td>
      <td class="small">${n.vai_tro.map((v) => VAI_TRO[v]).join(', ')}</td>
      <td>${n.dang_lam ? '<span class="badge da_duyet">Đang làm</span>' : '<span class="badge dong">Đã nghỉ</span>'}${n.phai_doi_mat_khau ? ' <span class="badge">Chưa đổi MK</span>' : ''}</td>
      <td style="white-space:nowrap"><button class="btn nho" data-sua-nv="${n.id}">Sửa</button> <button class="btn nho" data-mk="${n.id}">Đặt lại MK</button></td></tr>`).join('');
  };
  ve();
  $('#nv-tim').oninput = (e) => ve(e.target.value);
  const formVaiTro = (vt = ['cong_nhan']) => Object.entries(VAI_TRO).map(([k, t]) => `<label style="display:inline-flex;gap:6px;margin-right:12px;align-items:center"><input type="checkbox" class="chk" data-vt="${k}" ${vt.includes(k) ? 'checked' : ''}>${t}</label>`).join('');
  const docVaiTro = (m) => $$('[data-vt]', m).filter((c) => c.checked).map((c) => c.dataset.vt);
  const oThongTin = (n = {}, h = {}) => `<div class="grid3">
      <label class="f"><span>Loại lao động</span><select id="f-loai">${optLoai(n.loai_ld)}</select></label>
      <label class="f"><span>Nhóm (làm lương)</span><select id="f-nhom">${optNhom(n.nhom_id)}</select></label>
      <label class="f"><span>Tổ</span><select id="f-to">${optTo(n.to_id)}</select></label>
      <label class="f"><span>Hệ số (HS)</span><input type="text" inputmode="decimal" id="f-hs" value="${n.he_so ? fmtHS(n.he_so) : ''}" placeholder="vd 1,25"></label>
      <label class="f"><span>Ngày sinh</span><input type="date" id="f-ns" value="${esc(h.ngay_sinh || '')}"></label>
      <label class="f"><span>Số điện thoại</span><input type="text" id="f-sdt" value="${esc(h.sdt || '')}"></label></div>
      <label class="f"><span>Diễn giải công việc</span><input type="text" id="f-dg" value="${esc(n.dien_giai || '')}" placeholder="vd Nhóm máy phay CNC, tiện"></label>`;
  const docThongTin = (m) => {
    const hs = $('#f-hs', m).value.trim();
    if (hs && !soHS(hs)) throw new Error('Hệ số phải là số > 0, vd 1,25');
    return {
      nv: { loai_ld: $('#f-loai', m).value || null, nhom_id: Number($('#f-nhom', m).value) || null, to_id: Number($('#f-to', m).value) || null,
        he_so: soHS(hs), dien_giai: $('#f-dg', m).value.trim() || null },
      hs: { ngay_sinh: $('#f-ns', m).value || null, sdt: $('#f-sdt', m).value.trim() || null },
    };
  };
  const luuThongTin = async (id, tt) => {
    await q(sb.from('nhan_vien').update(tt.nv).eq('id', id));
    if (tt.hs.ngay_sinh || tt.hs.sdt || hoSo[id]) await q(sb.from('nhan_vien_ho_so').upsert({ nhan_vien_id: id, ...tt.hs }));
  };
  $('#nv-them').onclick = () => moModal(`<h3>Thêm nhân viên</h3>
      <div class="grid2"><label class="f"><span>Mã NV (không dấu, không cách)</span><input type="text" id="nv-ma"></label>
      <label class="f"><span>Họ tên</span><input type="text" id="nv-ten"></label></div>
      ${oThongTin()}
      <label class="f"><span>Vai trò</span><div>${formVaiTro()}</div></label>
      <label class="f"><span>Mật khẩu ban đầu (tối thiểu 6 ký tự, nhân viên sẽ phải đổi)</span><input type="text" id="nv-mk" autocomplete="off"></label>
      <div class="actions"><button class="btn chinh" id="nv-ok">Tạo</button><button class="btn" id="nv-huy">Hủy</button></div>`, (m) => {
    $('#nv-huy', m).onclick = dongModal;
    ganTaoNhanh($('#f-nhom', m), 'nhom'); ganTaoNhanh($('#f-to', m), 'to');
    $('#nv-ok', m).onclick = (e) => chay(e.target, async () => {
      const vt = docVaiTro(m); if (!vt.length) throw new Error('Chọn ít nhất một vai trò');
      const tt = docThongTin(m);
      const id = await q(sb.rpc('tao_tai_khoan', { p_ma_nv: $('#nv-ma', m).value.trim(), p_ho_ten: $('#nv-ten', m).value.trim(), p_vai_tro: vt, p_mat_khau: $('#nv-mk', m).value }));
      await luuThongTin(id, tt);
      dongModal(); toast('Đã tạo tài khoản'); dieuHuong();
    });
  });
  $('#nv-excel').onclick = () => nhapNhanVienExcel(hoSo);
  $('#nv-bang').onclick = (e) => {
    const s = e.target.closest('[data-sua-nv]'), mk = e.target.closest('[data-mk]');
    if (s) {
      const n = S.dm.nv.find((x) => x.id === s.dataset.suaNv);
      moModal(`<h3>Sửa nhân viên ${esc(n.ma_nv)}</h3>
        <div class="grid2"><label class="f"><span>Mã NV</span><input type="text" id="sn-ma" value="${esc(n.ma_nv)}"></label>
        <label class="f"><span>Họ tên</span><input type="text" id="sn-ten" value="${esc(n.ho_ten)}"></label></div>
        ${oThongTin(n, hoSo[n.id])}
        <label class="f"><span>Vai trò</span><div>${formVaiTro(n.vai_tro)}</div></label>
        <label class="f"><span>Trạng thái</span><select id="sn-tt"><option value="1">Đang làm</option><option value="0" ${n.dang_lam ? '' : 'selected'}>Đã nghỉ (khóa đăng nhập)</option></select></label>
        <p class="muted small">Đổi nhóm, tổ hoặc hệ số có hiệu lực từ hôm nay; phiếu báo ca các tháng trước vẫn in theo giá trị cũ.</p>
        <div class="actions"><button class="btn chinh" id="sn-ok">Lưu</button><button class="btn" id="sn-huy">Hủy</button></div>`, (m) => {
        $('#sn-huy', m).onclick = dongModal;
        ganTaoNhanh($('#f-nhom', m), 'nhom'); ganTaoNhanh($('#f-to', m), 'to');
        $('#sn-ok', m).onclick = (ev) => chay(ev.target, async () => {
          const vt = docVaiTro(m); if (!vt.length) throw new Error('Chọn ít nhất một vai trò');
          if (n.id === S.me.id && !vt.includes('quan_tri')) throw new Error('Không tự bỏ quyền quản trị của chính mình');
          const tt = docThongTin(m);
          await q(sb.from('nhan_vien').update({ ma_nv: $('#sn-ma', m).value.trim(), ho_ten: $('#sn-ten', m).value.trim(), vai_tro: vt, dang_lam: $('#sn-tt', m).value === '1' }).eq('id', n.id));
          await luuThongTin(n.id, tt);
          dongModal(); toast('Đã lưu'); dieuHuong();
        });
      });
    }
    if (mk) {
      const n = S.dm.nv.find((x) => x.id === mk.dataset.mk);
      moModal(`<h3>Đặt lại mật khẩu ${esc(n.ma_nv)}</h3><label class="f"><span>Mật khẩu mới (tối thiểu 6 ký tự)</span><input type="text" id="mk-moi" autocomplete="off"></label>
        <p class="muted small">Nhân viên sẽ phải đổi lại mật khẩu khi đăng nhập.</p>
        <div class="actions"><button class="btn chinh" id="mk-ok">Đặt lại</button><button class="btn" id="mk-huy">Hủy</button></div>`, (m) => {
        $('#mk-huy', m).onclick = dongModal;
        $('#mk-ok', m).onclick = (ev) => chay(ev.target, async () => { await q(sb.rpc('dat_lai_mat_khau', { p_nhan_vien_id: n.id, p_mat_khau: $('#mk-moi', m).value })); dongModal(); toast('Đã đặt lại mật khẩu'); dieuHuong(); });
      });
    }
  };
}

/* ---------- Nhập danh sách công nhân từ file Excel đang dùng ---------- */
const COT_NV = [
  ['ma', ['ma nhan vien', 'ma nv', 'ma so', 'ma']],
  ['ten', ['ho va ten', 'ho ten', 'ten nhan vien', 'ten']],
  ['ngay_sinh', ['ngay thang nam sinh', 'ngay sinh']],
  ['sdt', ['sdt lien he', 'sdt', 'so dien thoai', 'dien thoai']],
  ['loai', ['phan nhom', 'loai lao dong', 'loai']],
  ['nhom', ['lam luong', 'nhom lam luong', 'nhom cong viec', 'nhom']],
  ['dien_giai', ['dien giai chi tiet', 'dien giai']],
  ['to', ['to', 'to san xuat']],
  ['he_so', ['hs', 'he so']],
  ['vai_tro', ['vai tro']],
  ['mat_khau', ['mat khau ban dau', 'mat khau']],
];
function docBangNhanVien(rows) {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const tren = (rows[i] || []).map((x) => boDau(x));
    if (!tren.some((h) => h.startsWith('ma')) || !tren.some((h) => h.includes('ten'))) continue;
    const duoi = (rows[i + 1] || []).map((x) => boDau(x));
    const coDuoi = duoi.some((h) => /lam luong|dien giai/.test(h));
    const so = Math.max(tren.length, duoi.length);
    const ten = Array.from({ length: so }, (_, j) => (coDuoi && duoi[j] ? duoi[j] : tren[j] || ''));
    const map = {};
    for (const chinhXac of [true, false]) {
      ten.forEach((h, j) => {
        if (!h || Object.values(map).includes(j)) return;
        const c = COT_NV.find(([k, ali]) => map[k] === undefined && ali.some((a) => (chinhXac ? h === a : h.startsWith(a + ' '))));
        if (c) map[c[0]] = j;
      });
    }
    if (map.ma === undefined || map.ten === undefined) continue;
    const lay = (r, k) => (map[k] === undefined ? '' : r[map[k]]);
    const ds = [];
    for (let r = i + (coDuoi ? 2 : 1); r < rows.length; r++) {
      const x = rows[r] || [];
      const ma = typeof lay(x, 'ma') === 'number' ? String(lay(x, 'ma')) : oChu(lay(x, 'ma'));
      if (!ma) continue;
      ds.push({ hang: r + 1, ma, ten: oChu(lay(x, 'ten')), ngay_sinh: lay(x, 'ngay_sinh'), sdt: oChu(lay(x, 'sdt')), loai: oChu(lay(x, 'loai')),
        nhom: oChu(lay(x, 'nhom')), dien_giai: oChu(lay(x, 'dien_giai')), to: oChu(lay(x, 'to')), he_so: lay(x, 'he_so'),
        vai_tro: oChu(lay(x, 'vai_tro')), mat_khau: oChu(lay(x, 'mat_khau')) });
    }
    return { ds, map };
  }
  throw new Error('Không tìm thấy dòng tiêu đề có cột "Mã nhân viên" và "Họ và tên".');
}
const LOAI_TU_CHU = { hc: 'hc', 'truong ca': 'truong_ca', ld: 'ld', 'lao dong': 'ld' };
const VAI_TRO_THEO_LOAI = { hc: ['quan_doc'], truong_ca: ['truong_ca'], ld: ['cong_nhan'] };

function nhapNhanVienExcel(hoSo) {
  let kq = null, tenFile = '';
  moModal(`<h3>Nhập danh sách nhân viên từ Excel</h3>
    <p class="small">Dùng luôn file danh sách công nhân đang có. App nhận cột theo tên tiêu đề: <b>Mã nhân viên</b>, <b>Họ và tên</b>, Ngày tháng năm sinh, SĐT liên hệ, Phân nhóm (HC / Trưởng ca / LĐ), Nhóm công việc – Làm lương, Diễn giải chi tiết, Tổ, HS. Mã đã có thì cập nhật thông tin, mã mới thì tạo tài khoản.</p>
    <label class="f"><span>Mật khẩu ban đầu chung cho tài khoản mới (tối thiểu 6 ký tự)</span><input type="text" id="ex-mk" autocomplete="off"></label>
    <div class="actions"><label class="btn chinh">Chọn file Excel<input type="file" id="ex-file" accept=".xlsx,.xls,.csv" class="hide"></label></div>
    <div id="ex-xem"></div>`, (m) => {
    m.style.maxWidth = '980px';
    $('#ex-file', m).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      e.target.value = '';
      try {
        const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true });
        kq = docBangNhanVien(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' }));
        tenFile = f.name; ve();
      } catch (err) { toast('Không đọc được file: ' + thongBaoLoi(err), true); }
    };
    function chuanHoa() {
      return kq.ds.map((r) => {
        const loi = [];
        const cu = S.dm.nv.find((n) => n.ma_nv.toLowerCase() === r.ma.toLowerCase());
        if (!/^[A-Za-z0-9._-]+$/.test(r.ma)) loi.push('mã chỉ gồm chữ không dấu, số, . _ -');
        if (!r.ten) loi.push('thiếu họ tên');
        const loai = r.loai ? LOAI_TU_CHU[boDau(r.loai)] : null;
        if (r.loai && !loai) loi.push(`phân nhóm "${r.loai}" không hiểu (HC / Trưởng ca / LĐ)`);
        const nhom = r.nhom ? S.dm.nhom.find((x) => boDau(x.ten) === boDau(r.nhom)) : null;
        const to = r.to ? S.dm.to.find((x) => boDau(x.ten) === boDau(r.to)) : null;
        if (r.to && !to) loi.push(`tổ "${r.to}" chưa có trong danh mục`);
        const hs = r.he_so === '' ? null : soHS(r.he_so);
        if (r.he_so !== '' && !hs) loi.push(`HS "${r.he_so}" không phải số`);
        const ns = oNgay(r.ngay_sinh);
        if (ns === undefined) loi.push(`ngày sinh "${oChu(r.ngay_sinh)}" không đúng dạng`);
        const ten2vt = Object.fromEntries(Object.entries(VAI_TRO).map(([k, t]) => [boDau(t), k]));
        const vt = r.vai_tro ? tachNC(r.vai_tro).map((x) => ten2vt[boDau(x)]).filter(Boolean) : (cu ? cu.vai_tro : VAI_TRO_THEO_LOAI[loai] || ['cong_nhan']);
        return { ...r, cu, loai, nhomObj: nhom, toObj: to, hs, ns: ns || null, vt, loi, thieuNhom: r.nhom && !nhom };
      });
    }
    function ve() {
      const ds = chuanHoa();
      const thieu = [...new Map(ds.filter((r) => r.thieuNhom).map((r) => [boDau(r.nhom), r.nhom])).values()];
      const moi = ds.filter((r) => !r.cu).length;
      $('#ex-xem', m).innerHTML = `<div class="the-so"><div class="o-so"><span>File</span><b>${esc(tenFile)}</b></div>
          <div class="o-so"><span>Số người</span><b>${ds.length}</b></div><div class="o-so"><span>Tạo mới</span><b>${moi}</b></div>
          <div class="o-so"><span>Cập nhật</span><b>${ds.length - moi}</b></div></div>
        ${thieu.length ? `<div class="canh-bao"><b>${thieu.length} nhóm chưa có trong danh mục:</b> ${thieu.map(esc).join(', ')}
          <div class="actions"><button class="btn nho chinh" id="ex-them-nhom">Thêm tất cả vào danh mục nhóm</button></div></div>` : ''}
        <div class="scroll" style="max-height:46vh"><table class="t"><tr><th>Hàng</th><th>Mã NV</th><th>Họ tên</th><th>Ngày sinh</th><th>SĐT</th><th>Loại</th><th>Nhóm</th><th>Diễn giải</th><th class="n">HS</th><th>Vai trò</th><th>Xử lý</th></tr>
          ${ds.map((r) => `<tr><td class="muted">${r.hang}</td><td><b>${esc(r.ma)}</b></td><td>${esc(r.ten)}</td><td class="small">${r.ns ? ngayVN(r.ns) : ''}</td><td class="small">${esc(r.sdt)}</td>
            <td class="small">${esc(LOAI_LD[r.loai] || r.loai || '')}</td><td class="small" ${r.thieuNhom ? 'style="color:var(--do)"' : ''}>${esc(r.nhom)}</td><td class="small">${esc(r.dien_giai)}</td>
            <td class="n">${r.hs ? fmtHS(r.hs) : ''}</td><td class="small">${r.vt.map((v) => VAI_TRO[v]).join(', ')}</td>
            <td class="small">${r.loi.length ? `<span style="color:var(--do)">${esc(r.loi.join('; '))}</span>` : r.cu ? 'Cập nhật' : '<b>Tạo mới</b>'}</td></tr>`).join('')}</table></div>
        <div class="actions"><button class="btn chinh" id="ex-ok" ${ds.some((r) => !r.loi.length) ? '' : 'disabled'}>Thực hiện ${ds.filter((r) => !r.loi.length).length} người</button></div>
        <div id="ex-kq" class="small"></div>`;
      const nutNhom = $('#ex-them-nhom', m);
      if (nutNhom) nutNhom.onclick = () => chay(nutNhom, async () => { await q(sb.rpc('them_nhom', { p_ten: thieu })); await taiDanhMuc(); toast(`Đã thêm ${thieu.length} nhóm`); ve(); });
      $('#ex-ok', m).onclick = (ev) => chay(ev.target, async () => {
        const lam = ds.filter((r) => !r.loi.length);
        const mk = $('#ex-mk', m).value;
        if (lam.some((r) => !r.cu && !(r.mat_khau || mk))) throw new Error('Nhập mật khẩu ban đầu chung cho tài khoản mới');
        if (lam.some((r) => r.thieuNhom) && !await hoi('Nhóm chưa có', 'Một số nhóm chưa có trong danh mục, những người đó sẽ để trống nhóm. Tiếp tục?', 'Tiếp tục')) return;
        const ketQua = [];
        for (const r of lam) {
          try {
            let id = r.cu?.id;
            if (!id) id = await q(sb.rpc('tao_tai_khoan', { p_ma_nv: r.ma, p_ho_ten: r.ten, p_vai_tro: r.vt, p_mat_khau: r.mat_khau || mk }));
            const nv = { ho_ten: r.ten, loai_ld: r.loai || r.cu?.loai_ld || null, dien_giai: r.dien_giai || null };
            if (r.nhomObj || !r.cu) nv.nhom_id = r.nhomObj?.id || null;
            if (r.toObj) nv.to_id = r.toObj.id;
            if (r.hs) nv.he_so = r.hs;
            await q(sb.from('nhan_vien').update(nv).eq('id', id));
            if (r.ns || r.sdt) await q(sb.from('nhan_vien_ho_so').upsert({ nhan_vien_id: id, ngay_sinh: r.ns || hoSo[id]?.ngay_sinh || null, sdt: r.sdt || hoSo[id]?.sdt || null }));
            ketQua.push(`${esc(r.ma)}: <span style="color:var(--luc)">${r.cu ? 'đã cập nhật' : 'đã tạo'}</span>`);
          } catch (err) { ketQua.push(`${esc(r.ma)}: <span style="color:var(--do)">${esc(thongBaoLoi(err))}</span>`); }
          $('#ex-kq', m).innerHTML = ketQua.join(' · ');
        }
        await taiDanhMuc(); toast(`Đã xử lý ${lam.length} người`);
        ev.target.textContent = 'Xong — đóng'; ev.target.onclick = () => { dongModal(); dieuHuong(); };
      });
    }
  });
}

function qtDanhMuc(el, cfg) {
  const ds = S.dm[cfg.dm];
  el.innerHTML = `<div class="row sb"><span class="muted">${ds.length} mục</span><div class="row">
      ${cfg.excel ? '<label class="btn">Nhập từ Excel<input type="file" id="dm-file" accept=".xlsx,.xls,.csv" class="hide"></label>' : ''}
      <button class="btn chinh" id="dm-them">+ Thêm</button></div></div>
    ${cfg.excel ? `<p class="muted small">File Excel: dòng đầu là tiêu đề, các cột theo thứ tự: ${cfg.cot.filter((c) => c[2] !== 'chon').map((c) => c[1]).join(', ')}.</p>` : ''}
    <div class="scroll" style="margin-top:8px"><table class="t"><tr>${cfg.cot.map((c) => `<th>${c[1]}</th>`).join('')}<th>Trạng thái</th><th></th></tr>
    ${ds.map((r) => `<tr>${cfg.cot.map((c) => `<td>${esc(c[3] ? c[3](r[c[0]]) : r[c[0]])}</td>`).join('')}
      <td>${r.dang_dung ? '<span class="badge da_duyet">Đang dùng</span>' : '<span class="badge dong">Ngừng</span>'}</td>
      <td><button class="btn nho" data-sua="${r.id}">Sửa</button></td></tr>`).join('')}</table></div>`;
  const form = (r) => moModal(`<h3>${r ? 'Sửa' : 'Thêm'} ${cfg.ten}</h3>
      ${cfg.cot.map(([k, t, kieu, , opts, tn]) => (kieu === 'chon'
    ? `<label class="f"><span>${t}</span><select data-k="${k}" ${tn ? `data-tao="${tn}"` : ''}>${opts(r ? r[k] : null)}</select></label>`
    : `<label class="f"><span>${t}</span><input type="${kieu || 'text'}" data-k="${k}" value="${esc(r ? (kieu === 'time' ? String(r[k]).slice(0, 5) : r[k] ?? '') : '')}"></label>`)).join('')}
      <label class="f"><span>Trạng thái</span><select id="dm-tt"><option value="1">Đang dùng</option><option value="0" ${r && !r.dang_dung ? 'selected' : ''}>Ngừng dùng</option></select></label>
      <div class="actions"><button class="btn chinh" id="dm-ok">Lưu</button><button class="btn" id="dm-huy">Hủy</button></div>`, (m) => {
    $('#dm-huy', m).onclick = dongModal;
    $$('select[data-tao]', m).forEach((sel) => ganTaoNhanh(sel, sel.dataset.tao));
    $('#dm-ok', m).onclick = (e) => chay(e.target, async () => {
      const v = { dang_dung: $('#dm-tt', m).value === '1' };
      $$('[data-k]', m).forEach((i) => { const kieu = cfg.cot.find((c) => c[0] === i.dataset.k)[2]; v[i.dataset.k] = kieu === 'number' || kieu === 'chon' ? (i.value === '' ? null : Number(i.value)) : i.value.trim(); });
      if (cfg.batBuoc.some((k) => !v[k])) throw new Error('Điền đủ thông tin');
      if (r) await q(sb.from(cfg.bang).update(v).eq('id', r.id)); else await q(sb.from(cfg.bang).insert(v));
      dongModal(); toast('Đã lưu'); dieuHuong();
    });
  });
  $('#dm-them').onclick = () => form(null);
  el.querySelector('table').onclick = (e) => { const s = e.target.closest('[data-sua]'); if (s) form(ds.find((x) => x.id === Number(s.dataset.sua))); };
  if (cfg.excel) $('#dm-file').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    await chay(null, async () => {
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' }).slice(1).filter((r) => String(r[0]).trim());
      const v = rows.map((r) => Object.fromEntries(cfg.cot.filter((c) => c[2] !== 'chon').map(([k], i) => [k, String(r[i] ?? '').trim()])));
      await q(sb.from(cfg.bang).upsert(v, { onConflict: cfg.khoa }));
      toast(`Đã nhập ${v.length} dòng`); dieuHuong();
    });
    e.target.value = '';
  };
}
const qtMay = (el) => qtDanhMuc(el, { dm: 'may', bang: 'may_moc', ten: 'máy', excel: true, khoa: 'ma_may', batBuoc: ['ma_may', 'ten_may'], cot: [['ma_may', 'Mã máy'], ['ten_may', 'Tên máy'], ['nhom_id', 'Nhóm (không bắt buộc)', 'chon', tenNhom, optNhom, 'nhom']] });
const qtNhom = (el) => qtDanhMuc(el, { dm: 'nhom', bang: 'nhom', ten: 'nhóm', batBuoc: ['ten'], cot: [['ten', 'Tên nhóm (theo cột Làm lương)'], ['thu_tu', 'Thứ tự hiển thị', 'number']] });
const qtTo = (el) => qtDanhMuc(el, { dm: 'to', bang: 'to_sx', ten: 'tổ', batBuoc: ['ten'], cot: [['ten', 'Tên tổ'], ['nhom_id', 'Thuộc nhóm', 'chon', tenNhom, optNhom, 'nhom']] });
const qtLoi = (el) => qtDanhMuc(el, { dm: 'loi', bang: 'nguyen_nhan_loi', ten: 'nguyên nhân lỗi', batBuoc: ['ten'], cot: [['ten', 'Nguyên nhân lỗi'], ['thu_tu', 'Thứ tự hiển thị', 'number']] });
const qtCa = (el) => qtDanhMuc(el, { dm: 'ca', bang: 'ca_lam_viec', ten: 'ca', batBuoc: ['ten', 'gio_bat_dau', 'gio_ket_thuc'], cot: [['ten', 'Tên ca'], ['gio_bat_dau', 'Giờ bắt đầu', 'time', (x) => String(x).slice(0, 5)], ['gio_ket_thuc', 'Giờ kết thúc', 'time', (x) => String(x).slice(0, 5)]] });
const qtNguyenCong = (el) => qtDanhMuc(el, { dm: 'nc', bang: 'nguyen_cong', ten: 'nguyên công', batBuoc: ['ten'], cot: [['ten', 'Tên nguyên công'], ['thu_tu', 'Thứ tự hiển thị', 'number']] });
const qtLyDo = (el) => qtDanhMuc(el, { dm: 'ld', bang: 'ly_do_dung', ten: 'lý do dừng', batBuoc: ['ten'], cot: [['ten', 'Lý do']] });

function qtCauHinh(el) {
  const ch = S.dm.ch;
  el.innerHTML = `<div class="card">
    <label class="f"><span>Số ngày công nhân được báo lùi</span><input type="number" id="ch-lui" min="0" value="${ch.so_ngay_lui ?? 2}"></label>
    <label class="f"><span>Ngưỡng giờ làm việc tối đa/ngày (phút; để trống là không áp dụng)</span><input type="number" id="ch-nguong" min="1" value="${ch.nguong_gio_cong_phut ?? ''}"></label>
    <label class="f"><span>Giới hạn phút của một máy trong một ngày</span><input type="number" id="ch-may" min="1" value="${ch.gioi_han_phut_may ?? 1440}"></label>
    <div class="actions"><button class="btn chinh" id="ch-ok">Lưu cấu hình</button></div></div>`;
  $('#ch-ok').onclick = (e) => chay(e.target, async () => {
    const v = (s) => ($(s).value === '' ? null : Number($(s).value));
    for (const [k, val] of [['so_ngay_lui', v('#ch-lui')], ['nguong_gio_cong_phut', v('#ch-nguong')], ['gioi_han_phut_may', v('#ch-may')]]) {
      await q(sb.from('cau_hinh').update({ gia_tri: val }).eq('khoa', k));
    }
    toast('Đã lưu cấu hình'); dieuHuong();
  });
}

async function qtChotKy(el) {
  const ky = await q(sb.from('ky_chot').select('*').order('thang', { ascending: false }));
  const hn = homNay();
  el.innerHTML = `<div class="card"><div class="row"><label class="f grow"><span>Tháng</span><input type="month" id="ck-thang" value="${hn.slice(0, 7)}"></label></div>
    <div class="actions"><button class="btn chinh" id="ck-chot">Chốt tháng</button><button class="btn do" id="ck-mo">Mở khóa tháng</button></div>
    <p class="muted small">Chỉ chốt được khi mọi báo ca trong tháng đã duyệt và không còn yêu cầu sửa chờ xử lý. Tháng đã chốt thì không ai sửa được số liệu cho đến khi mở khóa.</p></div>
    <h2>Các tháng đã chốt</h2>${ky.map((k) => `<div class="card row sb"><b>Tháng ${k.thang.slice(5, 7)}/${k.thang.slice(0, 4)}</b><span class="muted">${esc(tenNV(k.nguoi_chot))} · ${gioVN(k.thoi_diem)}</span></div>`).join('') || '<div class="card muted">Chưa chốt tháng nào.</div>'}`;
  const thang = () => $('#ck-thang').value + '-01';
  $('#ck-chot').onclick = async (e) => { if (await hoi('Chốt tháng', `Chốt số liệu tháng ${$('#ck-thang').value}?`, 'Chốt')) chay(e.target, async () => { await q(sb.rpc('chot_ky', { p_thang: thang() })); toast('Đã chốt'); dieuHuong(); }); };
  $('#ck-mo').onclick = async (e) => { const ld = await nhapLyDo('Mở khóa tháng ' + $('#ck-thang').value); if (ld) chay(e.target, async () => { await q(sb.rpc('mo_khoa_ky', { p_thang: thang(), p_ly_do: ld })); toast('Đã mở khóa'); dieuHuong(); }); };
}

async function qtNhatKy(el) {
  const ds = await q(sb.from('nhat_ky_sua').select('*').neq('bang', 'nhat_ky_sua').not('ly_do', 'is', null).order('id', { ascending: false }).limit(200));
  el.innerHTML = `<p class="muted small">200 thay đổi có lý do gần nhất (sửa, trả lại, hủy duyệt, yêu cầu sửa, mở khóa…).</p>
    <div class="scroll"><table class="t"><tr><th>Thời điểm</th><th>Người</th><th>Bảng</th><th>Hành động</th><th>Lý do</th></tr>
    ${ds.map((x) => `<tr><td class="small">${gioVN(x.thoi_diem)}</td><td>${esc(tenNV(x.nguoi))}</td><td class="small">${esc(x.bang)} #${esc(x.ban_ghi_id)}</td><td>${esc(x.hanh_dong)}</td><td class="small">${esc(x.ly_do)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Chưa có.</td></tr>'}</table></div>`;
}

/* =====================================================================
   BÁO CÁO
   ===================================================================== */
const BAO_CAO = [
  { k: 'phieu-thang', nhom: 'Tháng', t: 'Phiếu báo ca tháng (BM-TL02)', mo: 'In phiếu báo ca theo mẫu BM-TL02 cho từng người hoặc cả nhóm, tổ.', quyen: () => true },
  { k: 'tong-hop-cn', nhom: 'Tháng', t: 'Tổng hợp tháng theo công nhân', mo: 'Mỗi người một dòng: ngày báo ca, giờ công, giờ máy, OK, NG, dừng/chờ. Dùng để tính lương.', quyen: () => laDuyet() },
  { k: 'kiem-tra', nhom: 'Tháng', t: 'Kiểm tra trước chốt kỳ', mo: 'Ngày chưa báo ca, báo ca chưa duyệt, yêu cầu sửa còn chờ trong tháng.', quyen: () => laQD() },
  { k: 'ngay', nhom: 'Hằng ngày', t: 'Báo cáo ngày', mo: 'Ai đã báo, ai chưa báo; OK, NG theo ca; NG và dừng máy trong ngày.', quyen: () => laDuyet() },
  { k: 'tien-do', nhom: 'Hằng ngày', t: 'Tiến độ phiếu giao việc', mo: 'Phiếu đang mở: SL giao, đã làm, còn lại theo từng nguyên công; quá hạn lên đầu.', quyen: () => laDuyet() },
  { k: 'ng', nhom: 'Phân tích', t: 'NG và giao bù', mo: 'NG theo chi tiết, nguyên công, máy, người; tỷ lệ NG; NG chưa giao bù.', quyen: () => laDuyet() },
  { k: 'may', nhom: 'Phân tích', t: 'Sử dụng máy', mo: 'Giờ chạy, giờ dừng và tỷ lệ sử dụng của từng máy.', quyen: () => laDuyet() },
  { k: 'dung', nhom: 'Phân tích', t: 'Dừng máy, chờ việc theo lý do', mo: 'Thời gian mất theo lý do, xếp từ nhiều đến ít.', quyen: () => laDuyet() },
  { k: 'nhom', nhom: 'Phân tích', t: 'Tổng hợp theo nhóm, tổ', mo: 'Giờ công, giờ máy, OK, NG của từng nhóm hoặc tổ, so với kỳ trước.', quyen: () => laDuyet() },
  { k: 'nguyen-cong', nhom: 'Phân tích', t: 'Thời gian thực tế theo nguyên công', mo: 'Số phút máy cho một sản phẩm theo chi tiết và nguyên công, để đặt định mức.', quyen: () => laDuyet() },
  { k: 'tra-cuu', nhom: 'Tra cứu', t: 'Tra cứu chi tiết, sản phẩm', mo: 'Chi tiết này ai làm, máy nào, ngày nào, bao nhiêu.', quyen: () => laDuyet() },
  { k: 'nhat-ky', nhom: 'Tra cứu', t: 'Nhật ký sửa', mo: 'Ai đã sửa số liệu gì, khi nào, lý do.', quyen: () => laQT(), link: '#/quan-tri/nhat-ky' },
];

/* ---------- Tiện ích chung ---------- */
const fmtGio = (phut) => (so(phut) / 60).toLocaleString('vi-VN', { maximumFractionDigits: 1 });
const fmtPT = (x) => (x === null || x === undefined || !isFinite(x) ? '' : (x * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%');
const ngayNgan = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
function cuoiThang(ym) { const [y, m] = ym.split('-').map(Number); return iso(new Date(y, m, 0)); }
function thuHai(isoNgay) { const d = new Date(isoNgay + 'T00:00:00Z'); const t = (d.getUTCDay() + 6) % 7; return congNgay(isoNgay, -t); }
function soNgayGiua(tu, den) { return Math.round((new Date(den + 'T00:00:00Z') - new Date(tu + 'T00:00:00Z')) / 86400e3) + 1; }
function LBC() {
  if (!S.locBC) {
    let luu = null; try { luu = JSON.parse(sessionStorage.getItem('loc-bc')); } catch (e) { /* bỏ qua */ }
    const hn = homNay();
    S.locBC = { thang: hn.slice(0, 7), ngay: hn, tu: hn.slice(0, 8) + '01', den: hn, nhom: '', to: '', nv: '', ...(luu || {}) };
  }
  return S.locBC;
}
function luuLBC() { try { sessionStorage.setItem('loc-bc', JSON.stringify(S.locBC)); } catch (e) { /* bỏ qua */ } }

async function layHet(taoQuery) {
  const out = [];
  for (let i = 0; ; i += 1000) {
    const d = await q(taoQuery().range(i, i + 999));
    out.push(...d);
    if (d.length < 1000) break;
  }
  return out;
}
const layGC = (tu, den, nv) => layHet(() => { let x = sb.from('v_gia_cong').select('*').gte('ngay_bao_ca', tu).lte('ngay_bao_ca', den); if (nv) x = x.eq('nhan_vien_id', nv); return x.order('ngay_bao_ca').order('id'); });
const layDung = (tu, den, nv) => layHet(() => { let x = sb.from('v_dung').select('*').gte('ngay_bao_ca', tu).lte('ngay_bao_ca', den); if (nv) x = x.eq('nhan_vien_id', nv); return x.order('ngay_bao_ca').order('id'); });
const layBC = (tu, den) => layHet(() => sb.from('bao_ca').select('id, nhan_vien_id, ngay_bao_ca, ca_id, gio_cong_phut, trang_thai').gte('ngay_bao_ca', tu).lte('ngay_bao_ca', den).order('ngay_bao_ca').order('id'));
async function nhomTaiNgay(ngay) {
  const ds = await q(sb.rpc('nhan_vien_tai_ngay', { p_ngay: ngay }));
  return Object.fromEntries((ds || []).map((x) => [x.nhan_vien_id, x]));
}
// Lọc nhân viên theo nhóm/tổ đang chọn (dùng nhóm, tổ tại cuối kỳ)
function hopNhomTo(id, mapNV) {
  const L = LBC(), x = mapNV[id] || {};
  if (L.nhom && String(x.nhom_id || '') !== L.nhom) return false;
  if (L.to && String(x.to_id || '') !== L.to) return false;
  return true;
}
const laLD = (n) => n.dang_lam && n.vai_tro.includes('cong_nhan') && (!n.loai_ld || n.loai_ld === 'ld');

function taiExcel(tenFile, sheets) {
  const wb = XLSX.utils.book_new();
  const daDung = new Set();
  sheets.forEach(({ ten, rows, cols }) => {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    if (cols) ws['!cols'] = cols.map((w) => ({ wch: w }));
    let t = String(ten).replace(/[\\/?*[\]:]/g, '-').slice(0, 31) || 'Sheet';
    while (daDung.has(t)) t = t.slice(0, 28) + '_' + daDung.size;
    daDung.add(t);
    XLSX.utils.book_append_sheet(wb, ws, t);
  });
  XLSX.writeFile(wb, tenFile);
}

// Bảng có sắp xếp theo cột. cot: [{t, k, n (số), v: row => giá trị, h: row => html}]
function veBang(el, cot, dong, { tong = null, rong = 'Không có dữ liệu trong kỳ.', moDong = null } = {}) {
  let sx = null, giam = true;
  const gt = (c, r) => (c.v ? c.v(r) : r[c.k]);
  const ve = () => {
    const ds = [...dong];
    if (sx !== null) {
      const c = cot[sx];
      ds.sort((a, b) => { const x = gt(c, a), y = gt(c, b); const r = c.n ? so(x) - so(y) : String(x ?? '').localeCompare(String(y ?? ''), 'vi'); return giam ? -r : r; });
    }
    el.innerHTML = `<div class="scroll"><table class="t bang-bc"><tr>${cot.map((c, i) => `<th class="${c.n ? 'n' : ''}" data-sx="${i}" title="Bấm để sắp xếp">${c.t}${sx === i ? (giam ? ' ↓' : ' ↑') : ''}</th>`).join('')}</tr>
      ${ds.map((r, i) => `<tr ${moDong ? `class="dong-bam" data-i="${i}" title="Bấm để xem chi tiết"` : ''}>${cot.map((c, j) => `<td class="${c.n ? 'n' : ''}${j === 0 ? ' cot-dau' : ''}" data-nhan="${esc(c.t)}">${c.h ? c.h(r) : esc(c.n ? fmtSo(gt(c, r)) : gt(c, r))}</td>`).join('')}</tr>`).join('') || `<tr class="dong-rong"><td colspan="${cot.length}" class="muted">${rong}</td></tr>`}
      ${tong && ds.length ? `<tr class="dong-tong">${cot.map((c, i) => `<td class="${c.n ? 'n' : ''}${i === 0 ? ' cot-dau' : ''}" data-nhan="${esc(c.t)}">${i === 0 ? 'Tổng' : tong[c.k] !== undefined ? tong[c.k] : ''}</td>`).join('')}</tr>` : ''}</table></div>`;
    $$('[data-sx]', el).forEach((th) => { th.onclick = () => { const i = Number(th.dataset.sx); if (sx === i) giam = !giam; else { sx = i; giam = !!cot[i].n; } ve(); }; });
    if (moDong) $$('tr[data-i]', el).forEach((tr) => { tr.onclick = (e) => { if (!e.target.closest('a')) moDong(ds[Number(tr.dataset.i)]); }; });
  };
  ve();
}
const rowsExcel = (cot, dong) => [cot.map((c) => c.t), ...dong.map((r) => cot.map((c) => { const v = c.x ? c.x(r) : c.v ? c.v(r) : r[c.k]; return v === undefined ? '' : v; }))];
const thanh = (tyLe, mau = '') => `<div class="thanh ${mau}"><i style="width:${Math.max(0, Math.min(100, tyLe * 100))}%"></i></div>`;

/* ---------- Khung màn hình báo cáo ---------- */
async function manHinhBaoCao(k) {
  const bc = BAO_CAO.find((x) => x.k === k);
  if (!k || !bc) {
    if (!laDuyet()) { location.hash = '#/bao-cao/phieu-thang'; return; }
    return menuBaoCao();
  }
  if (!bc.quyen()) { location.hash = '#/bao-cao'; return; }
  if (bc.link) { location.hash = bc.link; return; }
  const moTa = k === 'phieu-thang' && !laDuyet() ? 'Các dòng báo ca của bạn trong tháng. Bấm vào một dòng để xem chi tiết; in theo mẫu BM-TL02 khi cần.' : bc.mo;
  $('#main').innerHTML = `<div class="dau-trang"><div><h1>${esc(k === 'phieu-thang' && !laDuyet() ? 'Phiếu báo ca tháng của tôi' : bc.t)}</h1><p class="phu-de">${esc(moTa)}</p></div>
      <div class="row khong-in">${laDuyet() ? '<a class="btn" href="#/bao-cao">← Các báo cáo</a>' : ''}<button class="btn" id="bc-excel">Tải Excel</button>
      ${k === 'phieu-thang' ? '<button class="btn" id="bc-xem-in">Xem mẫu in</button><button class="btn chinh" id="bc-in">In</button>' : ''}</div></div>
    <div class="card bo-loc khong-in" id="bc-loc"></div>
    <div id="bc-nd"><div class="loading">Đang tải…</div></div>`;
  S.xuatExcel = null; S.inPhieu = null;
  $('#bc-excel').onclick = () => { if (S.xuatExcel) S.xuatExcel(); else toast('Chưa có dữ liệu để tải', true); };
  if ($('#bc-in')) $('#bc-in').onclick = () => { if (S.inPhieu) S.inPhieu(true); else toast('Chưa có dữ liệu để in', true); };
  if ($('#bc-xem-in')) $('#bc-xem-in').onclick = () => { if (S.inPhieu) S.inPhieu(false); else toast('Chưa có dữ liệu để in', true); };
  const f = { 'phieu-thang': bcPhieuThang, 'tong-hop-cn': bcTongHopCN, 'kiem-tra': bcKiemTra, ngay: bcNgay, 'tien-do': bcTienDo, ng: bcNG,
    may: bcMay, dung: bcDung, nhom: bcNhom, 'nguyen-cong': bcNguyenCong, 'tra-cuu': bcTraCuu }[k];
  await f();
}

function menuBaoCao() {
  const nhom = [...new Set(BAO_CAO.map((b) => b.nhom))];
  $('#main').innerHTML = `<div class="dau-trang"><div><h1>Báo cáo</h1>
      <p class="phu-de">Số liệu lấy từ báo ca và phiếu giao việc. Chỉ tính báo ca đã duyệt, trừ báo cáo ngày và phiếu báo ca tháng (có ghi rõ dòng chưa duyệt).</p></div></div>
    ${nhom.map((g) => `<h2>${esc(g)}</h2><div class="luoi-bc">${BAO_CAO.filter((b) => b.nhom === g && b.quyen()).map((b, i) => `
      <a class="card click the-bc" href="${b.link || '#/bao-cao/' + b.k}"><span class="so-bc">${BAO_CAO.indexOf(b) + 1}</span>
        <b>${esc(b.t)}</b><span class="muted small">${esc(b.mo)}</span></a>`).join('')}</div>`).join('')}`;
}

// Bộ lọc: kieu = 'thang' | 'ngay' | 'khoang'; them = HTML thêm; nhomTo = có lọc nhóm/tổ
function veBoLoc(kieu, nap, { nhomTo = true, them = '', ganThem = null } = {}) {
  const L = LBC(), hn = homNay();
  const nut = (k, t) => `<button class="btn nho" data-nhanh="${k}">${t}</button>`;
  $('#bc-loc').innerHTML = `<div class="hang-loc">
    ${kieu === 'thang' ? `<label class="f"><span>Tháng</span><input type="month" id="l-thang" value="${L.thang}" max="${hn.slice(0, 7)}"></label>` : ''}
    ${kieu === 'ngay' ? `<label class="f"><span>Ngày</span><input type="date" id="l-ngay" value="${L.ngay}" max="${hn}"></label>
      <div class="nhanh">${nut('hom-nay', 'Hôm nay')}${nut('hom-qua', 'Hôm qua')}</div>` : ''}
    ${kieu === 'khoang' ? `<label class="f"><span>Từ ngày</span><input type="date" id="l-tu" value="${L.tu}"></label>
      <label class="f"><span>Đến ngày</span><input type="date" id="l-den" value="${L.den}"></label>
      <div class="nhanh">${nut('tuan-nay', 'Tuần này')}${nut('tuan-truoc', 'Tuần trước')}${nut('thang-nay', 'Tháng này')}${nut('thang-truoc', 'Tháng trước')}</div>` : ''}
    ${nhomTo ? `<label class="f"><span>Nhóm</span><select id="l-nhom"><option value="">Tất cả nhóm</option>${S.dm.nhom.map((x) => `<option value="${x.id}" ${String(x.id) === L.nhom ? 'selected' : ''}>${esc(x.ten)}</option>`).join('')}</select></label>
      ${S.dm.to.length ? `<label class="f"><span>Tổ</span><select id="l-to"><option value="">Tất cả tổ</option>${S.dm.to.map((x) => `<option value="${x.id}" ${String(x.id) === L.to ? 'selected' : ''}>${esc(x.ten)}</option>`).join('')}</select></label>` : ''}` : ''}
    ${them}</div>`;
  const doi = () => { luuLBC(); nap(); };
  const gan = (id, k) => { const el = $(id); if (el) el.onchange = () => { if (el.value) { L[k] = el.value; doi(); } }; };
  gan('#l-thang', 'thang'); gan('#l-ngay', 'ngay');
  if ($('#l-tu')) {
    $('#l-tu').onchange = $('#l-den').onchange = () => {
      const a = $('#l-tu').value, b = $('#l-den').value;
      if (!a || !b) return;
      if (a > b) { toast('Từ ngày phải trước đến ngày', true); return; }
      L.tu = a; L.den = b; doi();
    };
  }
  if ($('#l-nhom')) $('#l-nhom').onchange = () => { L.nhom = $('#l-nhom').value; doi(); };
  if ($('#l-to')) $('#l-to').onchange = () => { L.to = $('#l-to').value; doi(); };
  $$('[data-nhanh]').forEach((b) => {
    b.onclick = () => {
      const k = b.dataset.nhanh;
      if (k === 'hom-nay') L.ngay = hn;
      if (k === 'hom-qua') L.ngay = congNgay(hn, -1);
      if (k === 'tuan-nay') { L.tu = thuHai(hn); L.den = hn; }
      if (k === 'tuan-truoc') { L.tu = congNgay(thuHai(hn), -7); L.den = congNgay(thuHai(hn), -1); }
      if (k === 'thang-nay') { L.tu = hn.slice(0, 8) + '01'; L.den = hn; }
      if (k === 'thang-truoc') { const d = congNgay(hn.slice(0, 8) + '01', -1); L.tu = d.slice(0, 8) + '01'; L.den = d; }
      veBoLoc(kieu, nap, { nhomTo, them, ganThem }); doi();
    };
  });
  if (ganThem) ganThem(doi);
}
const kyChu = () => { const L = LBC(); return L.tu === L.den ? ngayVN(L.tu) : `${ngayVN(L.tu)} – ${ngayVN(L.den)}`; };
const tenFileKy = () => { const L = LBC(); return `${L.tu}_${L.den}`; };

/* ---------- Vùng in: xem trước mẫu in rồi in, chỉ in đúng phần phiếu ---------- */
function moVungIn(html, tieuDe, inLuon) {
  let v = $('#vung-in');
  if (!v) { v = document.createElement('div'); v.id = 'vung-in'; document.body.appendChild(v); }
  v.innerHTML = `<div class="thanh-in khong-in"><b>${esc(tieuDe)}</b><div class="row"><button class="btn chinh" id="vi-in">In</button><button class="btn" id="vi-dong">Đóng</button></div></div>
    <div class="trang-in">${html}</div>`;
  document.body.classList.add('dang-xem-in');
  const dong = () => { document.body.classList.remove('dang-xem-in'); v.remove(); };
  $('#vi-dong', v).onclick = dong;
  $('#vi-in', v).onclick = () => window.print();
  if (inLuon) { const sau = () => { window.removeEventListener('afterprint', sau); dong(); }; window.addEventListener('afterprint', sau); setTimeout(() => window.print(), 50); }
}

/* ---------- 1. Phiếu báo ca tháng (BM-TL02) ---------- */
const GHI_CHU_BM_TL02 = ['Ghi báo ca rõ ràng, chính xác số lượng, thời gian… không tẩy xóa. (Nếu kiểm tra thấy gian lận sẽ khiển trách theo quy định công ty). Nếu một ngày làm nhiều sản phẩm, nhiều công việc thì ghi từng nội dung công việc điền đầy đủ thông tin các mục để được thanh toán. Sản phẩm được giao, làm xong ngày nào ghi báo ca ngày đó và được trưởng ca xác nhận theo ngày vào cuối ca (ca1 cuối ca, ca2 sáng ngày hôm sau).',
  'Tất cả các chi tiết xử lý khuôn/sửa chữa: NLĐ ghi thời gian gia công vào báo ca và có xác nhận của trưởng ca',
  'Tất cả các nội dung không thực hiện đúng xí nghiệp sẽ không thanh toán.'];
const xacNhanTC = (r) => (r.trang_thai === 'da_duyet' ? `${tenNV(r.nguoi_duyet)} ${gioVN(r.thoi_diem_duyet)}` : 'Chưa duyệt');

async function bcPhieuThang() {
  const L = LBC();
  const duyet = laDuyet();
  const chonNV = duyet ? `<label class="f"><span>Công nhân</span><select id="l-nv"><option value="">Tất cả (theo nhóm, tổ đang chọn)</option>
      ${S.dm.nv.filter((n) => n.vai_tro.includes('cong_nhan')).map((n) => `<option value="${n.id}" ${n.id === L.nv ? 'selected' : ''}>${esc(n.ma_nv)} · ${esc(n.ho_ten)}</option>`).join('')}</select></label>` : '';
  veBoLoc('thang', nap, { nhomTo: duyet, them: chonNV, ganThem: (doi) => { if ($('#l-nv')) $('#l-nv').onchange = () => { L.nv = $('#l-nv').value; doi(); }; } });
  async function nap() {
    $('#bc-nd').innerHTML = '<div class="loading">Đang tải…</div>';
    const tu = L.thang + '-01', den = cuoiThang(L.thang);
    const nv = duyet ? L.nv || null : S.me.id;
    const [gc, dung, mapNV] = await Promise.all([layGC(tu, den, nv), layDung(tu, den, nv), nhomTaiNgay(den)]);
    const ids = [...new Set([...gc, ...dung].map((x) => x.nhan_vien_id))].filter((id) => nv || hopNhomTo(id, mapNV));
    const nguoi = ids.map((id) => S.dm.nv.find((n) => n.id === id) || { id, ma_nv: '', ho_ten: '' }).sort((a, b) => a.ma_nv.localeCompare(b.ma_nv));
    if (!nguoi.length) { $('#bc-nd').innerHTML = '<div class="card muted">Không có báo ca nào trong tháng này.</div>'; S.xuatExcel = null; return; }
    const [y, m] = L.thang.split('-');
    const dongCua = (id) => [
      ...gc.filter((g) => g.nhan_vien_id === id).map((g) => ({ ngay: g.ngay_bao_ca, th: 0, sp: g.ten_san_pham, nd: `${g.chi_tiet} – ${g.ten_nguyen_cong}`, may: g.ma_may,
        sl: g.sl_giao, ngayPhieu: g.ngay_lap, soPhieu: g.so_phieu, dm: g.tg_dinh_muc_phut, ok: g.sl_ok, ng: g.sl_ng, bb: g.so_bien_ban, loi: g.sl_ng ? fmtNgCT(g.ng_chi_tiet) : '', tg: g.phut_may, xn: xacNhanTC(g), bc: g.bao_ca_id, tt: g.trang_thai, nv: id })),
      ...dung.filter((d) => d.nhan_vien_id === id).map((d) => ({ ngay: d.ngay_bao_ca, th: 1, sp: '', nd: `${d.loai === 'dung_may' ? 'Dừng máy' : 'Chờ việc'}: ${d.ly_do}${d.ghi_chu ? ' (' + d.ghi_chu + ')' : ''} – ${d.phut} phút`,
        may: d.ma_may || '', xn: xacNhanTC(d), bc: d.bao_ca_id, tt: d.trang_thai, nv: id })),
    ].sort((a, b) => a.ngay.localeCompare(b.ngay) || a.th - b.th);
    const trang = (n) => {
      const ds = dongCua(n.id);
      const x = mapNV[n.id] || {};
      const trong = Math.max(0, 10 - ds.length);
      return `<section class="phieu-in"><table>
        <colgroup><col style="width:5%"><col style="width:16%"><col style="width:19%"><col style="width:7%"><col style="width:5%"><col style="width:6%"><col style="width:9%"><col style="width:6%"><col style="width:5%"><col style="width:5%"><col style="width:7%"><col style="width:10%"></colgroup>
        <thead><tr class="td-lon"><td colspan="3" class="giua">PHIẾU BÁO CA</td><td colspan="8" class="giua">THÁNG ${m} NĂM ${y}</td><td class="giua">BM-TL02</td></tr>
        <tr class="td-dau"><td colspan="3">Họ và tên: <b>${esc(n.ho_ten)}</b> (${esc(n.ma_nv)})</td><td colspan="4">Nhóm: <b>${esc(tenNhom(x.nhom_id))}</b></td><td colspan="4">Tổ: <b>${esc(tenTo(x.to_id))}</b></td><td class="giua"><b>XNKG</b></td></tr>
        <tr><th rowspan="2">Ngày</th><th rowspan="2">Tên sản phẩm</th><th rowspan="2">Nội dung công việc</th><th rowspan="2">Máy/TB</th><th colspan="3">Phiếu giao việc</th>
          <th rowspan="2">Định mức<br>(Phút)</th><th colspan="2">Số lượng SP<br>(pcs)</th><th rowspan="2">Thời gian<br>SP (phút)</th><th rowspan="2">Xác nhận<br>trưởng ca</th></tr>
        <tr><th>SL</th><th>Ngày</th><th>Số phiếu</th><th>Ok</th><th>NG</th></tr></thead><tbody>
        ${ds.map((r) => `<tr><td class="giua">${ngayNgan(r.ngay)}</td><td>${esc(r.sp)}</td><td>${esc(r.nd)}</td><td class="giua">${esc(r.may)}</td>
          <td class="giua">${r.sl ?? ''}</td><td class="giua">${r.ngayPhieu ? ngayVN(r.ngayPhieu).replace(/\/(\d{2})(\d{2})$/, '/$2') : ''}</td><td class="giua">${esc(r.soPhieu || '')}</td>
          <td class="giua">${r.dm ? fmtSo(r.dm) : ''}</td><td class="giua">${r.th ? '' : fmtSo(r.ok)}</td><td class="giua">${r.th ? '' : fmtSo(r.ng)}${r.bb ? `<div class="bb">BB ${esc(r.bb)}</div>` : ''}${r.loi ? `<div class="bb">${esc(r.loi)}</div>` : ''}</td>
          <td class="giua">${r.tg ? fmtSo(r.tg) : ''}</td><td class="xn ${r.xn === 'Chưa duyệt' ? 'chua' : ''}">${esc(r.xn)}</td></tr>`).join('')}
        ${'<tr class="trong"><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>'.repeat(trong)}
        <tr><td colspan="2" class="giua"><b>Tổng công thực tế/tháng</b></td><td colspan="2"><b>Tổng thời gian SP:</b></td><td colspan="8"></td></tr>
        <tr><td colspan="2"></td><td colspan="2"><b>Hệ số năng suất:</b></td><td colspan="8"></td></tr>
        <tr><td colspan="12" class="ghi-chu">${GHI_CHU_BM_TL02.map(esc).join('<br>')}</td></tr>
        <tr class="ky"><td colspan="3" class="giua"><b>Người lao động</b></td><td colspan="6" class="giua"><b>Kế toán</b></td><td colspan="3" class="giua"><b>Quản đốc xí nghiệp</b></td></tr>
        <tr class="cho-ky"><td colspan="3"></td><td colspan="6"></td><td colspan="3"></td></tr>
      </tbody></table></section>`;
    };
    const chuaDuyet = [...gc, ...dung].filter((x) => x.trang_thai !== 'da_duyet').length;
    const tatCa = nguoi.flatMap((n) => dongCua(n.id));
    const nhieuNguoi = nguoi.length > 1;
    const cot = [
      { t: 'Ngày', k: 'ngay', h: (r) => ngayVN(r.ngay) },
      ...(nhieuNguoi ? [{ t: 'Công nhân', k: 'nv', v: (r) => `${maNV(r.nv)} · ${tenNV(r.nv)}`, h: (r) => `<b>${esc(maNV(r.nv))}</b> ${esc(tenNV(r.nv))}` }] : []),
      { t: 'Tên sản phẩm', k: 'sp' }, { t: 'Nội dung công việc', k: 'nd' }, { t: 'Máy', k: 'may' },
      { t: 'Số phiếu', k: 'soPhieu', h: (r) => (r.soPhieu ? `${esc(r.soPhieu)}<div class="muted small">SL ${r.sl ?? ''} · ${r.ngayPhieu ? ngayVN(r.ngayPhieu) : ''}</div>` : '') },
      { t: 'Định mức', k: 'dm', n: true, h: (r) => (r.dm ? fmtSo(r.dm) : '') },
      { t: 'OK', k: 'ok', n: true, h: (r) => (r.th ? '' : fmtSo(r.ok)) },
      { t: 'NG', k: 'ng', n: true, h: (r) => (r.th || !r.ng ? (r.th ? '' : '0') : `<b style="color:var(--do)">${r.ng}</b>${r.loi ? `<div class="muted small" style="white-space:normal">${esc(r.loi)}</div>` : ''}`) },
      { t: 'Thời gian SP (phút)', k: 'tg', n: true, h: (r) => (r.tg ? fmtSo(r.tg) : '') },
      { t: 'Trạng thái', k: 'tt', v: (r) => TRANG_THAI[r.tt], h: (r) => badge(r.tt) },
    ];
    const t = (k) => tatCa.filter((r) => !r.th).reduce((s, r) => s + so(r[k]), 0);
    $('#bc-nd').innerHTML = `<div class="the-so">${duyet ? `<div class="o-so"><span>Số người</span><b>${nguoi.length}</b></div>` : ''}<div class="o-so"><span>Dòng gia công</span><b>${fmtSo(gc.length)}</b></div>
        <div class="o-so"><span>OK / NG</span><b>${fmtSo(t('ok'))} / <span style="color:var(--do)">${fmtSo(t('ng'))}</span></b></div><div class="o-so"><span>Thời gian SP</span><b>${fmtGio(t('tg'))} giờ</b></div>
        <div class="o-so ${chuaDuyet ? 'xau' : 'tot'}"><span>Dòng chưa duyệt</span><b>${chuaDuyet}</b></div></div>
      <p class="muted small">Bấm vào một dòng để xem báo ca ngày đó. Bấm "Xem mẫu in" để xem phiếu theo mẫu BM-TL02${duyet ? ' (mỗi người một trang A4 ngang)' : ''}, hoặc "In" để in luôn.</p>
      <div id="bc-bang"></div>`;
    veBang($('#bc-bang'), cot, tatCa, { moDong: (r) => { location.hash = '#/bao-ca/' + r.bc; } });
    S.inPhieu = (inLuon) => moVungIn(nguoi.map(trang).join(''), `Phiếu báo ca tháng ${m}/${y} · ${nguoi.length} phiếu`, inLuon);
    S.xuatExcel = () => taiExcel(`Phieu_bao_ca_${L.thang}.xlsx`, nguoi.map((n) => {
      const x = mapNV[n.id] || {};
      return { ten: n.ma_nv || n.ho_ten, cols: [7, 28, 34, 10, 6, 11, 14, 9, 6, 6, 10, 28],
        rows: [['PHIẾU BÁO CA', '', '', `THÁNG ${m} NĂM ${y}`, '', '', '', '', '', '', '', 'BM-TL02'],
          [`Họ và tên: ${n.ho_ten} (${n.ma_nv})`, '', '', `Nhóm: ${tenNhom(x.nhom_id)}`, '', '', '', `Tổ: ${tenTo(x.to_id)}`, '', '', '', 'XNKG'],
          ['Ngày', 'Tên sản phẩm', 'Nội dung công việc', 'Máy/TB', 'PGV - SL', 'PGV - Ngày', 'PGV - Số phiếu', 'Định mức (Phút)', 'Ok', 'NG', 'Thời gian SP (phút)', 'Xác nhận trưởng ca'],
          ...dongCua(n.id).map((r) => [ngayVN(r.ngay), r.sp, r.nd, r.may, r.sl ?? '', r.ngayPhieu ? ngayVN(r.ngayPhieu) : '', r.soPhieu || '', r.dm ?? '', r.th ? '' : r.ok, r.th ? '' : r.ng, r.tg ?? '', r.xn]),
          [], ['Tổng công thực tế/tháng', '', 'Tổng thời gian SP:'], ['', '', 'Hệ số năng suất:'], [], ['Người lao động', '', '', 'Kế toán', '', '', '', '', '', 'Quản đốc xí nghiệp']] };
    }));
  }
  await nap();
}

/* ---------- 2. Tổng hợp tháng theo công nhân ---------- */
async function bcTongHopCN() {
  const L = LBC();
  veBoLoc('thang', nap);
  async function nap() {
    $('#bc-nd').innerHTML = '<div class="loading">Đang tải…</div>';
    const tu = L.thang + '-01', den = cuoiThang(L.thang);
    const [bc, gc, dung, mapNV] = await Promise.all([layBC(tu, den), layGC(tu, den), layDung(tu, den), nhomTaiNgay(den)]);
    const ids = new Set([...bc.map((b) => b.nhan_vien_id), ...S.dm.nv.filter(laLD).map((n) => n.id)]);
    const dong = [...ids].filter((id) => hopNhomTo(id, mapNV)).map((id) => {
      const n = S.dm.nv.find((x) => x.id === id) || { ma_nv: '', ho_ten: '' }, x = mapNV[id] || {};
      const b = bc.filter((r) => r.nhan_vien_id === id), bd = b.filter((r) => r.trang_thai === 'da_duyet');
      const g = gc.filter((r) => r.nhan_vien_id === id && r.trang_thai === 'da_duyet');
      const d = dung.filter((r) => r.nhan_vien_id === id && r.trang_thai === 'da_duyet');
      return { ma: n.ma_nv, ten: n.ho_ten, nhom: tenNhom(x.nhom_id), to: tenTo(x.to_id), hs: x.he_so ? Number(x.he_so) : null,
        ngay: bd.length, cong: bd.reduce((s, r) => s + r.gio_cong_phut, 0), may: g.reduce((s, r) => s + r.phut_may, 0),
        ok: g.reduce((s, r) => s + r.sl_ok, 0), ng: g.reduce((s, r) => s + r.sl_ng, 0), dung: d.reduce((s, r) => s + r.phut, 0), cho: b.length - bd.length };
    }).sort((a, b) => a.ma.localeCompare(b.ma));
    const cot = [
      { t: 'Mã NV', k: 'ma' }, { t: 'Họ tên', k: 'ten' }, { t: 'Nhóm', k: 'nhom' }, { t: 'Tổ', k: 'to' },
      { t: 'HS', k: 'hs', n: true, h: (r) => (r.hs ? fmtHS(r.hs) : '') },
      { t: 'Ngày báo ca', k: 'ngay', n: true }, { t: 'Giờ công', k: 'cong', n: true, h: (r) => fmtGio(r.cong), x: (r) => r.cong / 60 },
      { t: 'Giờ máy', k: 'may', n: true, h: (r) => fmtGio(r.may), x: (r) => r.may / 60 }, { t: 'OK', k: 'ok', n: true }, { t: 'NG', k: 'ng', n: true },
      { t: 'Dừng/chờ (giờ)', k: 'dung', n: true, h: (r) => fmtGio(r.dung), x: (r) => r.dung / 60 },
      { t: 'Chưa duyệt', k: 'cho', n: true, h: (r) => (r.cho ? `<span class="badge cho_duyet">${r.cho}</span>` : '') },
    ];
    const t = (k) => dong.reduce((s, r) => s + so(r[k]), 0);
    $('#bc-nd').innerHTML = `${t('cho') ? `<div class="canh-bao small">Còn ${t('cho')} báo ca chưa duyệt trong tháng; số liệu bên dưới chưa tính các báo ca này.</div>` : ''}<div id="bc-bang"></div>`;
    veBang($('#bc-bang'), cot, dong, { tong: { ngay: fmtSo(t('ngay')), cong: fmtGio(t('cong')), may: fmtGio(t('may')), ok: fmtSo(t('ok')), ng: fmtSo(t('ng')), dung: fmtGio(t('dung')), cho: fmtSo(t('cho')) } });
    S.xuatExcel = () => taiExcel(`Tong_hop_thang_${L.thang}.xlsx`, [{ ten: 'Tong hop ' + L.thang, rows: rowsExcel(cot, dong), cols: [8, 24, 22, 16, 6, 10, 10, 10, 8, 8, 12, 10] }]);
  }
  await nap();
}

/* ---------- 3. Báo cáo ngày ---------- */
async function bcNgay() {
  const L = LBC();
  veBoLoc('ngay', nap);
  async function nap() {
    $('#bc-nd').innerHTML = '<div class="loading">Đang tải…</div>';
    const ngay = L.ngay;
    const [bc, gc, dung, mapNV] = await Promise.all([layBC(ngay, ngay), layGC(ngay, ngay), layDung(ngay, ngay), nhomTaiNgay(ngay)]);
    const loc = (id) => hopNhomTo(id, mapNV);
    const bcL = bc.filter((b) => loc(b.nhan_vien_id)), gcL = gc.filter((g) => loc(g.nhan_vien_id)), dL = dung.filter((d) => loc(d.nhan_vien_id));
    const ld = S.dm.nv.filter((n) => laLD(n) && loc(n.id));
    const daBao = new Set(bcL.map((b) => b.nhan_vien_id));
    const chuaBao = ld.filter((n) => !daBao.has(n.id));
    const dem = (tt) => bcL.filter((b) => b.trang_thai === tt).length;
    const tong = (ds, k) => ds.reduce((s, r) => s + so(r[k]), 0);
    const theoCa = S.dm.ca.map((c) => {
      const b = bcL.filter((x) => x.ca_id === c.id), ids = new Set(b.map((x) => x.id));
      const g = gcL.filter((x) => ids.has(x.bao_ca_id)), d = dL.filter((x) => ids.has(x.bao_ca_id));
      return { ca: c.ten, nguoi: b.length, ok: tong(g, 'sl_ok'), ng: tong(g, 'sl_ng'), may: tong(g, 'phut_may'), dung: tong(d, 'phut') };
    }).filter((r) => r.nguoi);
    const ngDs = gcL.filter((g) => g.sl_ng > 0);
    $('#bc-nd').innerHTML = `<div class="the-so">
        <div class="o-so"><span>LĐ đã báo ca</span><b>${daBao.size}/${ld.length || daBao.size}</b></div>
        <div class="o-so ${chuaBao.length ? 'xau' : 'tot'}"><span>Chưa báo ca</span><b>${chuaBao.length}</b></div>
        <div class="o-so"><span>Chờ duyệt</span><b>${dem('cho_duyet')}</b></div>
        <div class="o-so"><span>Bị trả lại / nháp</span><b>${dem('tra_lai')} / ${dem('nhap')}</b></div>
        <div class="o-so"><span>OK / NG</span><b>${fmtSo(tong(gcL, 'sl_ok'))} / <span style="color:var(--do)">${fmtSo(tong(gcL, 'sl_ng'))}</span></b></div>
        <div class="o-so"><span>Giờ máy</span><b>${fmtGio(tong(gcL, 'phut_may'))}</b></div>
        <div class="o-so"><span>Dừng/chờ (giờ)</span><b>${fmtGio(tong(dL, 'phut'))}</b></div></div>
      <p class="muted small">Ngày ${ngayVN(ngay)} · tính cả báo ca chưa duyệt.</p>
      <h2>Theo ca</h2><div id="b-ca"></div>
      <h2>Chưa báo ca (${chuaBao.length})</h2>
      <div class="card">${chuaBao.map((n) => `<span class="the-ten">${esc(n.ma_nv)} · ${esc(n.ho_ten)}</span>`).join('') || '<span class="muted">Tất cả LĐ đã báo ca.</span>'}</div>
      <h2>NG trong ngày (${ngDs.length})</h2><div id="b-ng"></div>
      <h2>Dừng máy, chờ việc (${dL.length})</h2><div id="b-dung"></div>`;
    const cotCa = [{ t: 'Ca', k: 'ca' }, { t: 'Số người', k: 'nguoi', n: true }, { t: 'OK', k: 'ok', n: true }, { t: 'NG', k: 'ng', n: true },
      { t: 'Giờ máy', k: 'may', n: true, h: (r) => fmtGio(r.may), x: (r) => r.may / 60 }, { t: 'Dừng/chờ (giờ)', k: 'dung', n: true, h: (r) => fmtGio(r.dung), x: (r) => r.dung / 60 }];
    veBang($('#b-ca'), cotCa, theoCa, { rong: 'Chưa có báo ca nào.' });
    const cotNG = [{ t: 'Công nhân', k: 'nhan_vien_id', v: (r) => tenNV(r.nhan_vien_id) }, { t: 'Sản phẩm', k: 'ten_san_pham' }, { t: 'Chi tiết', k: 'chi_tiet' },
      { t: 'Nguyên công', k: 'ten_nguyen_cong' }, { t: 'Máy', k: 'ma_may' }, { t: 'OK', k: 'sl_ok', n: true }, { t: 'NG', k: 'sl_ng', n: true },
      { t: 'Nguyên nhân lỗi', k: 'ng_chi_tiet', v: (r) => fmtNgCT(r.ng_chi_tiet) }, { t: 'Số biên bản', k: 'so_bien_ban' },
      { t: 'Trạng thái', k: 'trang_thai', v: (r) => TRANG_THAI[r.trang_thai], h: (r) => badge(r.trang_thai) }];
    veBang($('#b-ng'), cotNG, ngDs, { rong: 'Không có NG.' });
    const cotD = [{ t: 'Công nhân', k: 'nhan_vien_id', v: (r) => tenNV(r.nhan_vien_id) }, { t: 'Loại', k: 'loai', v: (r) => (r.loai === 'dung_may' ? 'Dừng máy' : 'Chờ việc') },
      { t: 'Máy', k: 'ma_may' }, { t: 'Lý do', k: 'ly_do' }, { t: 'Ghi chú', k: 'ghi_chu' }, { t: 'Phút', k: 'phut', n: true }];
    veBang($('#b-dung'), cotD, dL, { rong: 'Không có.' });
    S.xuatExcel = () => taiExcel(`Bao_cao_ngay_${ngay}.xlsx`, [{ ten: 'Theo ca', rows: rowsExcel(cotCa, theoCa) },
      { ten: 'Chua bao ca', rows: [['Mã NV', 'Họ tên', 'Nhóm'], ...chuaBao.map((n) => [n.ma_nv, n.ho_ten, tenNhom((mapNV[n.id] || {}).nhom_id)])] },
      { ten: 'NG', rows: rowsExcel(cotNG, ngDs) }, { ten: 'Dung may cho viec', rows: rowsExcel(cotD, dL) }]);
  }
  await nap();
}

/* ---------- 4. Tiến độ phiếu giao việc ---------- */
async function bcTienDo() {
  const st = { chiTre: false, anXong: true, tim: '' };
  $('#bc-loc').innerHTML = `<div class="hang-loc"><label class="f grow"><span>Tìm</span><input type="search" id="l-tim" placeholder="Số phiếu, KH lệnh, sản phẩm, chi tiết…"></label>
    <label class="o-chon"><input type="checkbox" class="chk" id="l-tre"> Chỉ việc quá hạn hoặc còn ≤ 7 ngày</label>
    <label class="o-chon"><input type="checkbox" class="chk" id="l-xong" checked> Ẩn nguyên công đã đủ số</label></div>`;
  const ds = await q(sb.from('phieu_giao_viec').select('id, so_phieu, so_lenh_kh, tien_do_hoan_thanh, uu_tien, dong_cong_viec(id, stt, ten_san_pham, chi_tiet, sl_giao, trang_thai, dong_cv_nguyen_cong(nguyen_cong_id, thu_tu))').eq('trang_thai', 'mo'));
  const dongs = ds.flatMap((p) => p.dong_cong_viec.map((d) => ({ ...d, p })));
  const td = [];
  for (let i = 0; i < dongs.length; i += 300) td.push(...await q(sb.rpc('tien_do_dong', { p_dong_ids: dongs.slice(i, i + 300).map((d) => d.id) })));
  const hn = homNay();
  const tatCa = dongs.flatMap((d) => {
    const r = td.filter((x) => x.dong_cv_id === d.id);
    const thuTu = (ncId) => (d.dong_cv_nguyen_cong.find((x) => x.nguyen_cong_id === ncId) || {}).thu_tu ?? 99;
    const base = { phieu: d.p.so_phieu, lenh: d.p.so_lenh_kh || '', han: d.p.tien_do_hoan_thanh, khan: d.p.uu_tien === 'khan_cap', sp: d.ten_san_pham, ct: d.chi_tiet, pid: d.p.id };
    if (!r.length) return [{ ...base, nc: 'Chưa có báo ca', tt: 0, sl: d.sl_giao, ok: 0, ng: 0, cho: 0, con: d.sl_giao }];
    return r.sort((a, b) => thuTu(a.nguyen_cong_id) - thuTu(b.nguyen_cong_id)).map((x) => ({ ...base, nc: tenNC(x.nguyen_cong_id), tt: thuTu(x.nguyen_cong_id),
      sl: x.sl_giao, ok: so(x.ok_duyet), ng: so(x.ng_duyet), cho: so(x.dang_cho), con: so(x.con_lai) }));
  }).sort((a, b) => b.khan - a.khan || (a.han || '9').localeCompare(b.han || '9') || a.phieu.localeCompare(b.phieu) || a.tt - b.tt);
  const cot = [
    { t: 'Phiếu', k: 'phieu', h: (r) => `<a href="#/phieu/${r.pid}">${esc(r.phieu)}</a>${r.lenh ? `<div class="muted small">KH ${esc(r.lenh)}</div>` : ''}${r.khan ? ' <span class="badge khan_cap">Khẩn</span>' : ''}` },
    { t: 'Hạn', k: 'han', h: (r) => (r.han ? `<span style="${r.han < hn ? 'color:var(--do);font-weight:700' : ''}">${ngayVN(r.han)}</span>` : ''), x: (r) => (r.han ? ngayVN(r.han) : '') },
    { t: 'Sản phẩm – chi tiết', k: 'ct', v: (r) => `${r.sp} – ${r.ct}`, h: (r) => `${esc(r.ct)}<div class="muted small">${esc(r.sp)}</div>` },
    { t: 'Nguyên công', k: 'nc' }, { t: 'SL giao', k: 'sl', n: true }, { t: 'OK', k: 'ok', n: true }, { t: 'NG', k: 'ng', n: true }, { t: 'Chờ duyệt', k: 'cho', n: true },
    { t: 'Còn lại', k: 'con', n: true, h: (r) => `<b>${fmtSo(r.con)}</b>` },
    { t: 'Xong', k: 'xong', n: true, v: (r) => (r.sl ? (r.ok + r.ng) / r.sl : 0), h: (r) => `${fmtPT(r.sl ? (r.ok + r.ng) / r.sl : 0)}${thanh(r.sl ? (r.ok + r.ng) / r.sl : 0)}`, x: (r) => (r.sl ? (r.ok + r.ng) / r.sl : 0) },
  ];
  const ve = () => {
    const l = boDau(st.tim);
    const dong = tatCa.filter((r) => (!st.anXong || r.con > 0) && (!st.chiTre || (r.han && r.han <= congNgay(hn, 7)))
      && (!l || boDau(`${r.phieu} ${r.lenh} ${r.sp} ${r.ct} ${r.nc}`).includes(l)));
    const soPhieu = new Set(dong.map((r) => r.phieu)).size, tre = new Set(dong.filter((r) => r.han && r.han < hn).map((r) => r.phieu)).size;
    $('#bc-nd').innerHTML = `<div class="the-so"><div class="o-so"><span>Phiếu đang mở</span><b>${ds.length}</b></div>
        <div class="o-so"><span>Phiếu đang hiện</span><b>${soPhieu}</b></div><div class="o-so ${tre ? 'xau' : ''}"><span>Phiếu quá hạn</span><b>${tre}</b></div>
        <div class="o-so"><span>Còn lại (tổng SL)</span><b>${fmtSo(dong.reduce((s, r) => s + r.con, 0))}</b></div></div><div id="bc-bang"></div>`;
    veBang($('#bc-bang'), cot, dong, { rong: 'Không có việc phù hợp.' });
    S.xuatExcel = () => taiExcel(`Tien_do_phieu_${hn}.xlsx`, [{ ten: 'Tien do', rows: rowsExcel(cot, dong), cols: [14, 11, 40, 18, 8, 8, 8, 9, 8, 8] }]);
  };
  $('#l-tim').oninput = (e) => { st.tim = e.target.value; ve(); };
  $('#l-tre').onchange = (e) => { st.chiTre = e.target.checked; ve(); };
  $('#l-xong').onchange = (e) => { st.anXong = e.target.checked; ve(); };
  ve();
}

/* ---------- 5. NG và giao bù ---------- */
const THEO_NG = { nguyen_nhan: 'Nguyên nhân lỗi', chi_tiet: 'Chi tiết', nguyen_cong: 'Nguyên công', may: 'Máy', cong_nhan: 'Công nhân', ngay: 'Ngày' };
// Các phần NG của một dòng gia công theo nguyên nhân (dòng cũ chưa ghi nguyên nhân: loi_id = null)
const loiCua = (g) => (g.ng_chi_tiet && g.ng_chi_tiet.length ? g.ng_chi_tiet : g.sl_ng ? [{ loi_id: null, sl: g.sl_ng }] : []);
async function bcNG() {
  const L = LBC();
  L.theoNG ||= 'chi_tiet';
  const them = `<label class="f"><span>Gộp theo</span><select id="l-theo">${Object.entries(THEO_NG).map(([k, t]) => `<option value="${k}" ${k === L.theoNG ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="f"><span>Chỉ xem lỗi</span><select id="l-loi"><option value="">Tất cả nguyên nhân</option>${S.dm.loi.map((l) => `<option value="${l.id}" ${String(l.id) === L.loiNG ? 'selected' : ''}>${esc(l.ten)}</option>`).join('')}
      <option value="chua" ${L.loiNG === 'chua' ? 'selected' : ''}>Chưa ghi nguyên nhân</option></select></label>`;
  veBoLoc('khoang', nap, { them, ganThem: (doi) => { $('#l-theo').onchange = () => { L.theoNG = $('#l-theo').value; doi(); }; $('#l-loi').onchange = () => { L.loiNG = $('#l-loi').value; doi(); }; } });
  async function nap() {
    $('#bc-nd').innerHTML = '<div class="loading">Đang tải…</div>';
    const [gcAll, mapNV, bu] = await Promise.all([layGC(L.tu, L.den), nhomTaiNgay(L.den), q(sb.rpc('ng_chua_giao_bu'))]);
    L.loiNG ||= '';
    const khopLoi = (x) => !L.loiNG || (L.loiNG === 'chua' ? !x.loi_id : String(x.loi_id) === L.loiNG);
    // Khi chỉ xem một nguyên nhân: mỗi dòng chỉ tính phần NG của nguyên nhân đó
    const gc = gcAll.filter((g) => g.trang_thai === 'da_duyet' && hopNhomTo(g.nhan_vien_id, mapNV))
      .filter((g) => !L.loiNG || loiCua(g).some(khopLoi))
      .map((g) => (L.loiNG ? { ...g, ng_chi_tiet: loiCua(g).filter(khopLoi), sl_ng: loiCua(g).filter(khopLoi).reduce((s2, x) => s2 + x.sl, 0) } : g));
    const khoa = { chi_tiet: (g) => `${g.ten_san_pham} – ${g.chi_tiet}`, nguyen_cong: (g) => g.ten_nguyen_cong, may: (g) => `${g.ma_may} · ${g.ten_may}`,
      cong_nhan: (g) => `${maNV(g.nhan_vien_id)} · ${tenNV(g.nhan_vien_id)}`, ngay: (g) => g.ngay_bao_ca }[L.theoNG];
    const m = new Map();
    if (L.theoNG !== 'nguyen_nhan') gc.forEach((g) => {
      const k = khoa(g); const x = m.get(k) || { ten: k, ok: 0, ng: 0, bb: new Set(), loi: new Map() };
      x.ok += g.sl_ok; x.ng += g.sl_ng; if (g.so_bien_ban) x.bb.add(g.so_bien_ban);
      loiCua(g).forEach((l) => { const t = l.loi_id ? tenLoi(l.loi_id) : 'Chưa ghi'; x.loi.set(t, (x.loi.get(t) || 0) + l.sl); });
      m.set(k, x);
    });
    const dong = [...m.values()].filter((x) => x.ng > 0).map((x) => ({ ...x, tl: x.ok + x.ng ? x.ng / (x.ok + x.ng) : 0, bbs: [...x.bb].join(', '),
      loiTxt: [...x.loi].sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join('; ') })).sort((a, b) => b.ng - a.ng);
    const tOk = gc.reduce((s, g) => s + g.sl_ok, 0), tNg = gc.reduce((s, g) => s + g.sl_ng, 0);
    const mL = new Map();
    gc.filter((g) => g.sl_ng > 0).forEach((g) => {
      (g.ng_chi_tiet && g.ng_chi_tiet.length ? g.ng_chi_tiet : [{ loi_id: null, sl: g.sl_ng }]).forEach((x) => {
        const k = x.loi_id ? tenLoi(x.loi_id) : 'Chưa ghi nguyên nhân';
        const o = mL.get(k) || { ten: k, lan: 0, ng: 0, ct: new Map(), nc: new Map() };
        o.lan++; o.ng += x.sl;
        o.ct.set(g.chi_tiet, (o.ct.get(g.chi_tiet) || 0) + x.sl); o.nc.set(g.ten_nguyen_cong, (o.nc.get(g.ten_nguyen_cong) || 0) + x.sl);
        mL.set(k, o);
      });
    });
    const dau = (mp) => { const t = [...mp].sort((a, b) => b[1] - a[1])[0]; return t ? `${t[0]} (${t[1]})` : ''; };
    const theoLoi = [...mL.values()].map((o) => ({ ...o, tl: tNg ? o.ng / tNg : 0, ctNhieu: dau(o.ct), ncNhieu: dau(o.nc) })).sort((a, b) => b.ng - a.ng);
    const cotLoi = [{ t: 'Nguyên nhân lỗi', k: 'ten' }, { t: 'Số lần', k: 'lan', n: true }, { t: 'NG', k: 'ng', n: true },
      { t: 'Tỷ trọng', k: 'tl', n: true, h: (r) => `${fmtPT(r.tl)}${thanh(r.tl, 'do')}`, x: (r) => r.tl },
      { t: 'Chi tiết bị nhiều nhất', k: 'ctNhieu' }, { t: 'Nguyên công bị nhiều nhất', k: 'ncNhieu' }];
    const cot = L.theoNG === 'nguyen_nhan' ? cotLoi : [{ t: THEO_NG[L.theoNG], k: 'ten', h: (r) => esc(L.theoNG === 'ngay' ? ngayVN(r.ten) : r.ten) }, { t: 'OK', k: 'ok', n: true }, { t: 'NG', k: 'ng', n: true },
      { t: 'Tỷ lệ NG', k: 'tl', n: true, h: (r) => `${fmtPT(r.tl)}${thanh(r.tl * 5, 'do')}`, x: (r) => r.tl }, { t: 'Nguyên nhân lỗi', k: 'loiTxt' }, { t: 'Số biên bản', k: 'bbs' }];
    const dongBang = L.theoNG === 'nguyen_nhan' ? theoLoi : dong;
    const dongs = bu.length ? await taiDong(bu.map((x) => x.dong_cv_id)) : [];
    const buDs = bu.map((x) => { const d = dongs.find((z) => z.id === x.dong_cv_id) || {}; return { ct: d.chi_tiet, sp: d.ten_san_pham, phieu: d.phieu_giao_viec?.so_phieu || '', ...x }; });
    $('#bc-nd').innerHTML = `<div class="the-so"><div class="o-so"><span>OK (đã duyệt)</span><b>${fmtSo(tOk)}</b></div><div class="o-so xau"><span>NG</span><b>${fmtSo(tNg)}</b></div>
        <div class="o-so"><span>Tỷ lệ NG</span><b>${fmtPT(tOk + tNg ? tNg / (tOk + tNg) : 0)}</b></div><div class="o-so ${buDs.length ? 'xau' : 'tot'}"><span>Dòng NG chưa giao bù</span><b>${buDs.length}</b></div></div>
      <p class="muted small">${kyChu()} · chỉ tính báo ca đã duyệt${L.loiNG ? ` · chỉ lỗi "${esc(L.loiNG === 'chua' ? 'Chưa ghi nguyên nhân' : tenLoi(Number(L.loiNG)))}"` : ''}.</p>
      ${L.theoNG === 'nguyen_nhan' ? '' : '<h2>NG theo nguyên nhân lỗi</h2><div id="b0"></div>'}
      <h2>NG theo ${THEO_NG[L.theoNG].toLowerCase()}</h2><div id="b1"></div>
      <h2>NG chưa giao bù (mọi thời điểm)</h2><div id="b2"></div>`;
    if ($('#b0')) veBang($('#b0'), cotLoi, theoLoi, { rong: 'Không có NG trong kỳ.' });
    veBang($('#b1'), cot, dongBang, { rong: 'Không có NG trong kỳ.' });
    const cotBu = [{ t: 'Chi tiết', k: 'ct', h: (r) => `${esc(r.ct)}<div class="muted small">${esc(r.sp)}</div>` }, { t: 'Phiếu', k: 'phieu' }, { t: 'NG đã duyệt', k: 'ng_duyet', n: true },
      { t: 'Đã giao bù', k: 'da_giao_bu', n: true }, { t: 'Còn phải bù', k: 'con_phai_bu', n: true, h: (r) => `<b>${fmtSo(r.con_phai_bu)}</b>` }];
    veBang($('#b2'), cotBu, buDs, { rong: 'Không còn NG nào chưa giao bù.' });
    S.xuatExcel = () => taiExcel(`NG_${tenFileKy()}.xlsx`, [{ ten: 'Theo nguyen nhan loi', rows: rowsExcel(cotLoi, theoLoi) }, ...(L.theoNG === 'nguyen_nhan' ? [] : [{ ten: 'NG theo ' + THEO_NG[L.theoNG], rows: rowsExcel(cot, dong) }]),
      { ten: 'NG chua giao bu', rows: rowsExcel(cotBu, buDs) },
      { ten: 'Chi tiet NG', rows: [['Ngày', 'Công nhân', 'Sản phẩm', 'Chi tiết', 'Nguyên công', 'Máy', 'OK', 'NG', 'Nguyên nhân lỗi', 'Số lượng', 'Số biên bản', 'Số phiếu'],
        ...gc.filter((g) => g.sl_ng > 0).flatMap((g) => (g.ng_chi_tiet && g.ng_chi_tiet.length ? g.ng_chi_tiet : [{ loi_id: null, sl: g.sl_ng }]).map((x) => [ngayVN(g.ngay_bao_ca), tenNV(g.nhan_vien_id),
          g.ten_san_pham, g.chi_tiet, g.ten_nguyen_cong, g.ma_may, g.sl_ok, g.sl_ng, x.loi_id ? tenLoi(x.loi_id) : 'Chưa ghi nguyên nhân', x.sl, g.so_bien_ban, g.so_phieu]))] }]);
  }
  await nap();
}

/* ---------- 6. Sử dụng máy ---------- */
async function bcMay() {
  const L = LBC();
  veBoLoc('khoang', nap);
  async function nap() {
    $('#bc-nd').innerHTML = '<div class="loading">Đang tải…</div>';
    const [gcAll, dAll] = await Promise.all([layGC(L.tu, L.den), layDung(L.tu, L.den)]);
    const gc = gcAll.filter((g) => g.trang_thai === 'da_duyet'), dung = dAll.filter((d) => d.trang_thai === 'da_duyet' && d.loai === 'dung_may');
    const den = L.den > homNay() ? homNay() : L.den;
    const soNgay = Math.max(1, soNgayGiua(L.tu, den));
    const nguong = so(S.dm.ch.nguong_gio_cong_phut) || 480;
    const dong = S.dm.may.filter((m) => (m.dang_dung || gc.some((g) => g.may_id === m.id)) && (!L.nhom || String(m.nhom_id || '') === L.nhom)).map((m) => {
      const g = gc.filter((x) => x.may_id === m.id), d = dung.filter((x) => x.may_id === m.id);
      const chay = g.reduce((s, x) => s + x.phut_may, 0);
      return { ma: m.ma_may, ten: m.ten_may, nhom: tenNhom(m.nhom_id), ngay: new Set(g.map((x) => x.ngay_bao_ca)).size, chay, dung: d.reduce((s, x) => s + x.phut, 0),
        ok: g.reduce((s, x) => s + x.sl_ok, 0), tl: chay / (soNgay * nguong) };
    }).sort((a, b) => b.tl - a.tl);
    const khongChay = dong.filter((r) => !r.chay).length;
    const cot = [{ t: 'Mã máy', k: 'ma' }, { t: 'Tên máy', k: 'ten' }, { t: 'Nhóm', k: 'nhom' }, { t: 'Ngày có báo ca', k: 'ngay', n: true },
      { t: 'Giờ chạy', k: 'chay', n: true, h: (r) => fmtGio(r.chay), x: (r) => r.chay / 60 }, { t: 'Giờ dừng', k: 'dung', n: true, h: (r) => fmtGio(r.dung), x: (r) => r.dung / 60 },
      { t: 'OK', k: 'ok', n: true }, { t: 'Tỷ lệ sử dụng', k: 'tl', n: true, h: (r) => `${fmtPT(r.tl)}${thanh(r.tl)}`, x: (r) => r.tl }];
    $('#bc-nd').innerHTML = `<div class="the-so"><div class="o-so"><span>Số máy</span><b>${dong.length}</b></div><div class="o-so ${khongChay ? 'xau' : ''}"><span>Máy không chạy trong kỳ</span><b>${khongChay}</b></div>
        <div class="o-so"><span>Tổng giờ chạy</span><b>${fmtGio(dong.reduce((s, r) => s + r.chay, 0))}</b></div><div class="o-so"><span>Tổng giờ dừng</span><b>${fmtGio(dong.reduce((s, r) => s + r.dung, 0))}</b></div></div>
      <p class="muted small">${kyChu()} · ${soNgay} ngày × ${fmtSo(nguong)} phút (ngưỡng giờ làm việc/ngày) = 100%. Chỉ tính báo ca đã duyệt. Lọc nhóm theo nhóm gắn với máy.</p><div id="bc-bang"></div>`;
    veBang($('#bc-bang'), cot, dong);
    S.xuatExcel = () => taiExcel(`Su_dung_may_${tenFileKy()}.xlsx`, [{ ten: 'Su dung may', rows: rowsExcel(cot, dong), cols: [12, 28, 20, 10, 10, 10, 8, 12] }]);
  }
  await nap();
}

/* ---------- 7. Dừng máy, chờ việc theo lý do ---------- */
async function bcDung() {
  const L = LBC();
  veBoLoc('khoang', nap);
  async function nap() {
    $('#bc-nd').innerHTML = '<div class="loading">Đang tải…</div>';
    const [dAll, mapNV] = await Promise.all([layDung(L.tu, L.den), nhomTaiNgay(L.den)]);
    const ds = dAll.filter((d) => d.trang_thai === 'da_duyet' && hopNhomTo(d.nhan_vien_id, mapNV));
    const tong = ds.reduce((s, d) => s + d.phut, 0);
    const m = new Map();
    ds.forEach((d) => { const x = m.get(d.ly_do) || { ly: d.ly_do, lan: 0, may: 0, cho: 0 }; x.lan++; if (d.loai === 'dung_may') x.may += d.phut; else x.cho += d.phut; m.set(d.ly_do, x); });
    const dong = [...m.values()].map((x) => ({ ...x, tong: x.may + x.cho, tl: tong ? (x.may + x.cho) / tong : 0 })).sort((a, b) => b.tong - a.tong);
    const cot = [{ t: 'Lý do', k: 'ly' }, { t: 'Số lần', k: 'lan', n: true }, { t: 'Dừng máy (phút)', k: 'may', n: true }, { t: 'Chờ việc (phút)', k: 'cho', n: true },
      { t: 'Tổng (giờ)', k: 'tong', n: true, h: (r) => `<b>${fmtGio(r.tong)}</b>`, x: (r) => r.tong / 60 }, { t: 'Tỷ trọng', k: 'tl', n: true, h: (r) => `${fmtPT(r.tl)}${thanh(r.tl, 'vang')}`, x: (r) => r.tl }];
    const cotCT = [{ t: 'Ngày', k: 'ngay_bao_ca', h: (r) => ngayVN(r.ngay_bao_ca) }, { t: 'Công nhân', k: 'nhan_vien_id', v: (r) => tenNV(r.nhan_vien_id) },
      { t: 'Loại', k: 'loai', v: (r) => (r.loai === 'dung_may' ? 'Dừng máy' : 'Chờ việc') }, { t: 'Máy', k: 'ma_may' }, { t: 'Lý do', k: 'ly_do' }, { t: 'Ghi chú', k: 'ghi_chu' }, { t: 'Phút', k: 'phut', n: true }];
    $('#bc-nd').innerHTML = `<div class="the-so"><div class="o-so"><span>Tổng thời gian mất</span><b>${fmtGio(tong)} giờ</b></div><div class="o-so"><span>Số lần</span><b>${ds.length}</b></div>
        <div class="o-so"><span>Lý do nhiều nhất</span><b>${esc(dong[0]?.ly || '—')}</b></div></div>
      <p class="muted small">${kyChu()} · chỉ tính báo ca đã duyệt.</p><h2>Theo lý do</h2><div id="b1"></div><h2>Chi tiết</h2><div id="b2"></div>`;
    veBang($('#b1'), cot, dong);
    veBang($('#b2'), cotCT, ds);
    S.xuatExcel = () => taiExcel(`Dung_may_${tenFileKy()}.xlsx`, [{ ten: 'Theo ly do', rows: rowsExcel(cot, dong) }, { ten: 'Chi tiet', rows: rowsExcel(cotCT, ds) }]);
  }
  await nap();
}

/* ---------- 8. Tổng hợp theo nhóm, tổ ---------- */
async function bcNhom() {
  const L = LBC();
  L.mucNhom ||= 'nhom';
  const them = `<label class="f"><span>Gộp theo</span><select id="l-muc"><option value="nhom">Nhóm</option><option value="to" ${L.mucNhom === 'to' ? 'selected' : ''}>Tổ</option></select></label>`;
  veBoLoc('khoang', nap, { nhomTo: false, them, ganThem: (doi) => { $('#l-muc').onchange = () => { L.mucNhom = $('#l-muc').value; doi(); }; } });
  async function nap() {
    $('#bc-nd').innerHTML = '<div class="loading">Đang tải…</div>';
    const n = soNgayGiua(L.tu, L.den), tuTr = congNgay(L.tu, -n), denTr = congNgay(L.tu, -1);
    const [bc, gc, dung, gcTr, mapNV] = await Promise.all([layBC(L.tu, L.den), layGC(L.tu, L.den), layDung(L.tu, L.den), layGC(tuTr, denTr), nhomTaiNgay(L.den)]);
    const ten = (id) => { const x = mapNV[id] || {}; return L.mucNhom === 'to' ? tenTo(x.to_id) || 'Chưa xếp tổ' : tenNhom(x.nhom_id) || 'Chưa xếp nhóm'; };
    const m = new Map();
    const lay = (k) => { if (!m.has(k)) m.set(k, { ten: k, nguoi: new Set(), cong: 0, may: 0, ok: 0, ng: 0, dung: 0, mayTr: 0 }); return m.get(k); };
    bc.filter((b) => b.trang_thai === 'da_duyet').forEach((b) => { const x = lay(ten(b.nhan_vien_id)); x.nguoi.add(b.nhan_vien_id); x.cong += b.gio_cong_phut; });
    gc.filter((g) => g.trang_thai === 'da_duyet').forEach((g) => { const x = lay(ten(g.nhan_vien_id)); x.may += g.phut_may; x.ok += g.sl_ok; x.ng += g.sl_ng; });
    dung.filter((d) => d.trang_thai === 'da_duyet').forEach((d) => { lay(ten(d.nhan_vien_id)).dung += d.phut; });
    gcTr.filter((g) => g.trang_thai === 'da_duyet').forEach((g) => { lay(ten(g.nhan_vien_id)).mayTr += g.phut_may; });
    const dong = [...m.values()].map((x) => ({ ...x, nguoi: x.nguoi.size, tl: x.ok + x.ng ? x.ng / (x.ok + x.ng) : 0, doi: x.mayTr ? (x.may - x.mayTr) / x.mayTr : null })).sort((a, b) => b.may - a.may);
    const cot = [{ t: L.mucNhom === 'to' ? 'Tổ' : 'Nhóm', k: 'ten' }, { t: 'Số người', k: 'nguoi', n: true },
      { t: 'Giờ công', k: 'cong', n: true, h: (r) => fmtGio(r.cong), x: (r) => r.cong / 60 }, { t: 'Giờ máy', k: 'may', n: true, h: (r) => fmtGio(r.may), x: (r) => r.may / 60 },
      { t: 'OK', k: 'ok', n: true }, { t: 'NG', k: 'ng', n: true }, { t: 'Tỷ lệ NG', k: 'tl', n: true, h: (r) => fmtPT(r.tl), x: (r) => r.tl },
      { t: 'Dừng/chờ (giờ)', k: 'dung', n: true, h: (r) => fmtGio(r.dung), x: (r) => r.dung / 60 },
      { t: 'Giờ máy kỳ trước', k: 'mayTr', n: true, h: (r) => fmtGio(r.mayTr), x: (r) => r.mayTr / 60 },
      { t: 'Thay đổi', k: 'doi', n: true, h: (r) => (r.doi === null ? '' : `<span style="color:var(--${r.doi < 0 ? 'do' : 'luc'})">${r.doi > 0 ? '+' : ''}${fmtPT(r.doi)}</span>`), x: (r) => r.doi ?? '' }];
    $('#bc-nd').innerHTML = `<p class="muted small">${kyChu()}, so với ${ngayVN(tuTr)} – ${ngayVN(denTr)}. Nhóm, tổ lấy theo hồ sơ công nhân tại ${ngayVN(L.den)}. Chỉ tính báo ca đã duyệt.</p><div id="bc-bang"></div>`;
    const t = (k) => dong.reduce((s, r) => s + so(r[k]), 0);
    veBang($('#bc-bang'), cot, dong, { tong: { nguoi: fmtSo(t('nguoi')), cong: fmtGio(t('cong')), may: fmtGio(t('may')), ok: fmtSo(t('ok')), ng: fmtSo(t('ng')), dung: fmtGio(t('dung')), mayTr: fmtGio(t('mayTr')) } });
    S.xuatExcel = () => taiExcel(`Tong_hop_${L.mucNhom}_${tenFileKy()}.xlsx`, [{ ten: L.mucNhom === 'to' ? 'Theo to' : 'Theo nhom', rows: rowsExcel(cot, dong) }]);
  }
  await nap();
}

/* ---------- 9. Thời gian thực tế theo nguyên công ---------- */
async function bcNguyenCong() {
  const L = LBC();
  L.mucNC ||= 'chi_tiet';
  const them = `<label class="f"><span>Gộp theo</span><select id="l-muc"><option value="chi_tiet">Chi tiết + nguyên công</option><option value="nguyen_cong" ${L.mucNC === 'nguyen_cong' ? 'selected' : ''}>Chỉ nguyên công</option></select></label>`;
  veBoLoc('khoang', nap, { nhomTo: false, them, ganThem: (doi) => { $('#l-muc').onchange = () => { L.mucNC = $('#l-muc').value; doi(); }; } });
  async function nap() {
    $('#bc-nd').innerHTML = '<div class="loading">Đang tải…</div>';
    const gc = (await layGC(L.tu, L.den)).filter((g) => g.trang_thai === 'da_duyet');
    const ct = L.mucNC === 'chi_tiet';
    const m = new Map();
    gc.forEach((g) => {
      const k = ct ? `${g.ten_san_pham}|${g.chi_tiet}|${g.ten_nguyen_cong}` : g.ten_nguyen_cong;
      const x = m.get(k) || { sp: g.ten_san_pham, ct: g.chi_tiet, nc: g.ten_nguyen_cong, lan: 0, sl: 0, phut: 0, dmT: 0, dmN: 0 };
      x.lan++; x.sl += g.sl_ok + g.sl_ng; x.phut += g.phut_may;
      if (g.tg_dinh_muc_phut) { x.dmT += Number(g.tg_dinh_muc_phut); x.dmN++; }
      m.set(k, x);
    });
    const dong = [...m.values()].map((x) => { const tt = x.sl ? x.phut / x.sl : null, dm = x.dmN ? x.dmT / x.dmN : null; return { ...x, tt, dm, lech: tt && dm ? (tt - dm) / dm : null }; })
      .sort((a, b) => b.phut - a.phut);
    const cot = [...(ct ? [{ t: 'Sản phẩm', k: 'sp' }, { t: 'Chi tiết', k: 'ct' }] : []), { t: 'Nguyên công', k: 'nc' }, { t: 'Số dòng báo ca', k: 'lan', n: true },
      { t: 'SL (OK+NG)', k: 'sl', n: true }, { t: 'Phút máy', k: 'phut', n: true },
      { t: 'Phút/SP thực tế', k: 'tt', n: true, h: (r) => (r.tt === null ? '' : `<b>${r.tt.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}</b>`), x: (r) => (r.tt === null ? '' : Math.round(r.tt * 10) / 10) },
      { t: 'Định mức (phút)', k: 'dm', n: true, h: (r) => (r.dm === null ? '' : r.dm.toLocaleString('vi-VN', { maximumFractionDigits: 1 })), x: (r) => r.dm ?? '' },
      { t: 'Chênh lệch', k: 'lech', n: true, h: (r) => (r.lech === null ? '' : `<span style="color:var(--${r.lech > 0 ? 'do' : 'luc'})">${r.lech > 0 ? '+' : ''}${fmtPT(r.lech)}</span>`), x: (r) => r.lech ?? '' }];
    $('#bc-nd').innerHTML = `<p class="muted small">${kyChu()} · Phút/SP = tổng phút máy ÷ tổng SL (OK + NG); phút của các dòng gia công dở cũng được cộng vào. Chỉ tính báo ca đã duyệt.</p><div id="bc-bang"></div>`;
    veBang($('#bc-bang'), cot, dong);
    S.xuatExcel = () => taiExcel(`Thoi_gian_nguyen_cong_${tenFileKy()}.xlsx`, [{ ten: 'Thoi gian thuc te', rows: rowsExcel(cot, dong) }]);
  }
  await nap();
}

/* ---------- 10. Tra cứu ---------- */
async function bcTraCuu() {
  const L = LBC();
  $('#bc-loc').innerHTML = `<div class="hang-loc"><label class="f grow"><span>Tên sản phẩm, chi tiết, KH lệnh hoặc số phiếu</span><input type="search" id="l-tim" value="${esc(L.traCuu || '')}" placeholder="vd Lõi cối, 26-0304, GV-2612-0001"></label>
    <button class="btn chinh" id="l-tim-ok">Tìm</button></div>`;
  const tim = async () => {
    const t = $('#l-tim').value.replace(/[,()*%\\]/g, ' ').trim();
    L.traCuu = t; luuLBC();
    if (t.length < 2) { $('#bc-nd').innerHTML = '<div class="card muted">Gõ ít nhất 2 ký tự rồi bấm Tìm.</div>'; S.xuatExcel = null; return; }
    $('#bc-nd').innerHTML = '<div class="loading">Đang tìm…</div>';
    const ds = await q(sb.from('v_gia_cong').select('*').or(['ten_san_pham', 'chi_tiet', 'so_lenh_kh', 'so_phieu'].map((c) => `${c}.ilike.*${t}*`).join(','))
      .order('ngay_bao_ca', { ascending: false }).order('id', { ascending: false }).limit(500));
    const cot = [{ t: 'Ngày', k: 'ngay_bao_ca', h: (r) => `<a href="#/bao-ca/${r.bao_ca_id}">${ngayVN(r.ngay_bao_ca)}</a>`, x: (r) => ngayVN(r.ngay_bao_ca) },
      { t: 'Công nhân', k: 'nhan_vien_id', v: (r) => tenNV(r.nhan_vien_id) }, { t: 'Sản phẩm', k: 'ten_san_pham' }, { t: 'Chi tiết', k: 'chi_tiet' }, { t: 'Nguyên công', k: 'ten_nguyen_cong' },
      { t: 'Máy', k: 'ma_may' }, { t: 'OK', k: 'sl_ok', n: true }, { t: 'NG', k: 'sl_ng', n: true }, { t: 'Phút', k: 'phut_may', n: true },
      { t: 'Phiếu', k: 'so_phieu', h: (r) => `<a href="#/phieu/${r.phieu_id}">${esc(r.so_phieu)}</a>${r.so_lenh_kh ? `<div class="muted small">KH ${esc(r.so_lenh_kh)}</div>` : ''}`, x: (r) => r.so_phieu },
      { t: 'Trạng thái', k: 'trang_thai', v: (r) => TRANG_THAI[r.trang_thai], h: (r) => badge(r.trang_thai) }];
    const tg = (k) => ds.reduce((s, r) => s + so(r[k]), 0);
    $('#bc-nd').innerHTML = `<p class="muted small">${ds.length}${ds.length === 500 ? '+ (chỉ hiện 500 dòng mới nhất)' : ''} dòng gia công · OK ${fmtSo(tg('sl_ok'))} · NG ${fmtSo(tg('sl_ng'))} · ${fmtGio(tg('phut_may'))} giờ máy</p><div id="bc-bang"></div>`;
    veBang($('#bc-bang'), cot, ds, { rong: 'Không tìm thấy.' });
    S.xuatExcel = () => taiExcel(`Tra_cuu_${t.replace(/[^\w-]+/g, '_')}.xlsx`, [{ ten: 'Tra cuu', rows: rowsExcel(cot, ds) }]);
  };
  $('#l-tim-ok').onclick = tim;
  $('#l-tim').onkeydown = (e) => { if (e.key === 'Enter') tim(); };
  await tim();
}

/* ---------- 11. Kiểm tra trước chốt kỳ ---------- */
async function bcKiemTra() {
  const L = LBC();
  veBoLoc('thang', nap);
  async function nap() {
    $('#bc-nd').innerHTML = '<div class="loading">Đang tải…</div>';
    const tu = L.thang + '-01', den = cuoiThang(L.thang);
    const [bc, yc, ky, mapNV] = await Promise.all([layBC(tu, den),
      q(sb.from('yeu_cau_sua').select('id, bao_ca_id, bao_ca!inner(ngay_bao_ca, nhan_vien_id)').eq('trang_thai', 'cho').gte('bao_ca.ngay_bao_ca', tu).lte('bao_ca.ngay_bao_ca', den)),
      q(sb.from('ky_chot').select('*').eq('thang', tu)), nhomTaiNgay(den)]);
    const hn = homNay(), denXet = den < hn ? den : congNgay(hn, -1);
    const ngayLam = [];
    for (let d = tu; d <= denXet; d = congNgay(d, 1)) if (new Date(d + 'T00:00:00Z').getUTCDay() !== 0) ngayLam.push(d);
    const ids = new Set([...S.dm.nv.filter(laLD).map((n) => n.id), ...bc.map((b) => b.nhan_vien_id)]);
    const dong = [...ids].filter((id) => hopNhomTo(id, mapNV)).map((id) => {
      const b = bc.filter((x) => x.nhan_vien_id === id), co = new Set(b.map((x) => x.ngay_bao_ca));
      const thieu = ngayLam.filter((d) => !co.has(d));
      const c = (tt) => b.filter((x) => x.trang_thai === tt).length;
      return { id, ma: maNV(id), ten: tenNV(id), nhom: tenNhom((mapNV[id] || {}).nhom_id), duyet: c('da_duyet'), cho: c('cho_duyet'), nhap: c('nhap'), tra: c('tra_lai'),
        yc: yc.filter((x) => (x.bao_ca || {}).nhan_vien_id === id).length, thieu: thieu.length, ngayThieu: thieu.map(ngayNgan).join(', ') };
    }).sort((a, b) => (b.cho + b.nhap + b.tra + b.yc) - (a.cho + a.nhap + a.tra + a.yc) || b.thieu - a.thieu || a.ma.localeCompare(b.ma));
    const t = (k) => dong.reduce((s, r) => s + r[k], 0);
    const conViec = t('cho') + t('nhap') + t('tra') + yc.length;
    const cot = [{ t: 'Mã NV', k: 'ma' }, { t: 'Họ tên', k: 'ten' }, { t: 'Nhóm', k: 'nhom' }, { t: 'Đã duyệt', k: 'duyet', n: true },
      { t: 'Chờ duyệt', k: 'cho', n: true, h: (r) => (r.cho ? `<span class="badge cho_duyet">${r.cho}</span>` : '') }, { t: 'Nháp', k: 'nhap', n: true, h: (r) => (r.nhap ? `<span class="badge">${r.nhap}</span>` : '') },
      { t: 'Bị trả lại', k: 'tra', n: true, h: (r) => (r.tra ? `<span class="badge tra_lai">${r.tra}</span>` : '') }, { t: 'Yêu cầu sửa chờ', k: 'yc', n: true, h: (r) => (r.yc ? `<span class="badge cho_duyet">${r.yc}</span>` : '') },
      { t: 'Ngày chưa có báo ca', k: 'thieu', n: true, h: (r) => (r.thieu ? `<b>${r.thieu}</b><div class="muted small" style="white-space:normal;max-width:260px">${esc(r.ngayThieu)}</div>` : '') }];
    $('#bc-nd').innerHTML = `${ky.length ? `<div class="tin">Tháng ${L.thang.slice(5)}/${L.thang.slice(0, 4)} đã chốt lúc ${gioVN(ky[0].thoi_diem)}.</div>`
      : conViec ? `<div class="canh-bao">Chưa chốt được: còn ${t('cho')} báo ca chờ duyệt, ${t('nhap')} nháp, ${t('tra')} bị trả lại, ${yc.length} yêu cầu sửa chờ xử lý. <a href="#/duyet">Mở màn hình duyệt</a></div>`
        : `<div class="tin">Mọi báo ca trong tháng đã duyệt. ${laQT() ? '<a href="#/quan-tri/chot-ky">Chốt kỳ</a>' : 'Báo quản trị chốt kỳ.'}</div>`}
      <p class="muted small">"Ngày chưa có báo ca" tính các ngày từ thứ Hai đến thứ Bảy, đến hôm qua; ngày nghỉ, nghỉ phép vẫn hiện ở đây, quản đốc tự đối chiếu.</p><div id="bc-bang"></div>`;
    veBang($('#bc-bang'), cot, dong);
    S.xuatExcel = () => taiExcel(`Kiem_tra_${L.thang}.xlsx`, [{ ten: 'Kiem tra ' + L.thang, rows: rowsExcel(cot, dong) }]);
  }
  await nap();
}

/* =====================================================================
   TÀI KHOẢN
   ===================================================================== */
function manHinhTaiKhoan() {
  $('#main').innerHTML = `<h1>Tài khoản</h1><div class="card"><dl class="kv">
    <dt>Mã NV</dt><dd>${esc(S.me.ma_nv)}</dd><dt>Họ tên</dt><dd>${esc(S.me.ho_ten)}</dd><dt>Vai trò</dt><dd>${S.me.vai_tro.map((v) => VAI_TRO[v]).join(', ')}</dd></dl>
    <div class="actions"><button class="btn" id="tk-mk">Đổi mật khẩu</button><button class="btn do" id="tk-out">Đăng xuất</button></div></div>
    <p class="muted small">Cài app lên màn hình điện thoại: mở trang này bằng Chrome (Android) hoặc Safari (iPhone), chọn "Thêm vào màn hình chính".</p>`;
  $('#tk-mk').onclick = () => manHinhDoiMatKhau(false);
  $('#tk-out').onclick = async () => { await sb.auth.signOut(); location.hash = ''; manHinhDangNhap(); };
}

// Tự nạp bản mới khi app vừa được cập nhật (trình duyệt hay giữ bản cũ trong bộ nhớ đệm)
async function kiemTraBanMoi() {
  try {
    const cur = ((document.querySelector('script[src*="app.js"]') || {}).src || '').match(/v=(\w+)/)?.[1];
    const t = await fetch('index.html?kt=' + Date.now(), { cache: 'no-store' }).then((r) => r.text());
    const moi = t.match(/app\.js\?v=(\w+)/)?.[1];
    if (!cur || !moi || moi === cur || sessionStorage.getItem('da-nap-' + moi)) return;
    sessionStorage.setItem('da-nap-' + moi, '1');
    await Promise.all(['./', 'index.html', 'app.js?v=' + moi, 'app.css?v=' + moi].map((u) => fetch(u, { cache: 'reload' }).catch(() => null)));
    location.reload();
  } catch (e) { /* mất mạng thì thôi */ }
}
// Chẩn đoán tràn ngang trên máy thật: mở app với ?kiemtra=1
function chanDoanTran() {
  const W = document.documentElement.clientWidth;
  const ds = [...document.querySelectorAll('body *')].map((e) => [e, e.getBoundingClientRect()])
    .filter(([e, r]) => r.width > 0 && r.right > W + 1).map(([e, r]) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${String(e.className || '').split(' ').join('.')} phải=${Math.round(r.right)} rộng=${Math.round(r.width)}`);
  let el = $('#chan-doan'); if (!el) { el = document.createElement('div'); el.id = 'chan-doan'; document.body.appendChild(el); }
  el.textContent = `màn hình ${window.innerWidth} · trang ${W} · cuộn ${document.documentElement.scrollWidth} · ${navigator.userAgent.slice(0, 80)}\n` + (ds.slice(0, 12).join('\n') || 'Không có phần tử nào tràn');
}
if (/[?&]kiemtra=1/.test(location.search)) { setInterval(chanDoanTran, 1500); }
if (!window.__SB_TEST__) { kiemTraBanMoi(); setInterval(kiemTraBanMoi, 10 * 60 * 1000); }

khoiDong();
