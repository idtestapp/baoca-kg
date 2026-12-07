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
  const [nv, may, nc, ca, ld, ch] = await Promise.all([
    q(sb.from('nhan_vien').select('id, ma_nv, ho_ten, vai_tro, dang_lam, phai_doi_mat_khau').order('ma_nv')),
    q(sb.from('may_moc').select('*').order('ma_may')),
    q(sb.from('nguyen_cong').select('*').order('thu_tu', { nullsFirst: false })),
    q(sb.from('ca_lam_viec').select('*').order('gio_bat_dau')),
    q(sb.from('ly_do_dung').select('*').order('id')),
    q(sb.from('cau_hinh').select('*')),
  ]);
  S.dm = { nv, may, nc, ca, ld, ch: Object.fromEntries(ch.map((r) => [r.khoa, r.gia_tri])) };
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
  taiKhoan: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  mat: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  trang: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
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
$('#doi-giao-dien').onclick = () => datGiaoDien(document.documentElement.dataset.theme === 'toi' ? 'sang' : 'toi');

function veNguoiDung(me) {
  const vai = me.vai_tro.map((v) => VAI_TRO[v]).join(', ');
  const chu = (me.ho_ten.trim().split(/\s+/).pop() || me.ma_nv).charAt(0).toUpperCase();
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
  if (laDuyet()) muc.push(['#/phieu', 'phieu', 'Phiếu giao việc']);
  if (laQT()) muc.push(['#/quan-tri', 'quanTri', 'Quản trị']);
  muc.push(['#/tai-khoan', 'taiKhoan', 'Tài khoản']);
  $('#nav').innerHTML = muc.map(([h, i, t]) => `<a href="${h}" data-h="${h}">${svg(i)}<span>${t}</span><span class="dem hide"></span></a>`).join('');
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
  } catch (e) { /* bỏ qua */ }
}
window.addEventListener('hashchange', () => { if (S.me && !S.me.phai_doi_mat_khau) dieuHuong(); });

async function dieuHuong() {
  const h = location.hash || '#/bao-ca';
  const p = h.slice(2).split('/');
  $$('#nav a').forEach((a) => a.classList.toggle('on', h.startsWith(a.dataset.h)));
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
    if (p[0] === 'quan-tri' && laQT()) return await manHinhQuanTri(p[1] || 'nhan-vien');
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
      <a class="btn chinh" href="#/bao-ca/moi">${duyet ? '+ Nhập hộ' : '+ Báo ca mới'}</a></div>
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
      await q(sb.rpc('duyet', { p_ids: [id] })); toast('Đã duyệt'); capNhatSoChoDuyet(); dieuHuong();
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
    $('#sd-ok', m).onclick = (e) => chay(e.target, async () => {
      await q(sb.from('bao_ca').update({ ngay_bao_ca: $('#sd-ngay', m).value, ca_id: Number($('#sd-ca', m).value), gio_cong_phut: Number($('#sd-gc', m).value) }).eq('id', b.id));
      dongModal(); toast('Đã lưu'); dieuHuong();
    });
  });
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
      $('#gc-nc', m).innerHTML = (ds.length > 1 ? '<option value="">— Chọn nguyên công —</option>' : '') + ds.map((ncId) => {
        const td = tienDo.find((x) => x.nguyen_cong_id === ncId);
        const con = td ? td.con_lai : dongChon.sl_giao;
        return `<option value="${ncId}" ${g && g.nguyen_cong_id === ncId ? 'selected' : ''}>${esc(tenNC(ncId))} — còn ${con}</option>`;
      }).join('');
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
      $$('#gc-may option', m).forEach((o) => { o.hidden = l && !o.textContent.toLowerCase().includes(l); });
    };
    $('#gc-ng', m).oninput = (e) => $('#gc-bb-wrap', m).classList.toggle('hide', !(Number(e.target.value) > 0));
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
    <div class="scroll"><table class="t"><tr><th>Chi tiết / nguyên công / máy</th><th class="n">OK</th><th class="n">NG</th><th>Số BB</th><th class="n">Phút</th><th>Xóa</th></tr>
    ${ds.map((g) => `<tr data-g="${g.id}"><td class="small">${esc(dongMap[g.dong_cv_id]?.chi_tiet || '')}<br><span class="muted">${esc(tenNC(g.nguyen_cong_id))} · ${esc(maMay(g.may_id))}</span></td>
      <td><input type="number" min="0" data-k="sl_ok" value="${g.sl_ok}" style="width:64px"></td>
      <td><input type="number" min="0" data-k="sl_ng" value="${g.sl_ng}" style="width:64px"></td>
      <td><input type="text" data-k="so_bien_ban" value="${esc(g.so_bien_ban || '')}" style="width:90px"></td>
      <td><input type="number" min="1" data-k="phut_may" value="${g.phut_may}" style="width:70px"></td>
      <td><input type="checkbox" class="chk" data-xoa></td></tr>`).join('')}
    </table></div>
    <label class="f" style="margin-top:10px"><span>Lý do</span><textarea id="ss-ld" rows="2"></textarea></label>
    <div class="actions"><button class="btn chinh" id="ss-ok">${yeuCau ? 'Gửi yêu cầu' : 'Lưu thay đổi'}</button><button class="btn" id="ss-huy">Hủy</button></div>`, (m) => {
    $('#ss-huy', m).onclick = dongModal;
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
        if (doi) {
          if (('sl_ng' in moi ? moi.sl_ng : g.sl_ng) > 0 && !('so_bien_ban' in moi ? moi.so_bien_ban : g.so_bien_ban)) throw new Error('Dòng có NG phải ghi số biên bản');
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
  const TEN = { sl_ok: 'OK', sl_ng: 'NG', so_bien_ban: 'BB', phut_may: 'Phút', may_id: 'Máy' };
  const chiTiet = [
    'gio_cong_phut' in nd ? `<li>Giờ công: <del>${b.gio_cong_phut}</del> → <ins>${nd.gio_cong_phut}</ins></li>` : '',
    ...(nd.sua || []).map((s) => { const g = dong(s.id); return `<li>${nhan(g)}: ${Object.keys(s).filter((k) => k !== 'id').map((k) => `${TEN[k] || k} <del>${esc(g ? g[k] ?? '' : '?')}</del> → <ins>${esc(s[k] ?? '')}</ins>`).join(', ')}</li>`; }),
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
  const [ds, yc] = await Promise.all([
    q(sb.from('bao_ca').select('*, bao_ca_gia_cong(*), bao_ca_dung(*)').eq('trang_thai', 'cho_duyet').order('ngay_bao_ca').order('id')),
    q(sb.from('yeu_cau_sua').select('*').eq('trang_thai', 'cho').order('id')),
  ]);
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
        toast(`Đã duyệt ${n} báo ca`); capNhatSoChoDuyet(); dieuHuong();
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
  const tabs = [['nhan-vien', 'Nhân viên'], ['may', 'Máy móc'], ['ca', 'Ca làm việc'], ['nguyen-cong', 'Nguyên công'], ['ly-do', 'Lý do dừng'], ['cau-hinh', 'Cấu hình'], ['chot-ky', 'Chốt kỳ'], ['nhat-ky', 'Nhật ký sửa']];
  await taiDanhMuc();
  $('#main').innerHTML = `<h1>Quản trị</h1><div class="tabs">${tabs.map(([k, t]) => `<a href="#/quan-tri/${k}" class="${tab === k ? 'on' : ''}">${t}</a>`).join('')}</div><div id="qt"></div>`;
  const f = { 'nhan-vien': qtNhanVien, may: qtMay, ca: qtCa, 'nguyen-cong': qtNguyenCong, 'ly-do': qtLyDo, 'cau-hinh': qtCauHinh, 'chot-ky': qtChotKy, 'nhat-ky': qtNhatKy }[tab];
  if (f) await f($('#qt'));
}

function qtNhanVien(el) {
  el.innerHTML = `<div class="row sb"><input type="search" id="nv-tim" class="grow" placeholder="Tìm mã, tên…">
      <div class="row"><button class="btn" id="nv-excel">Nhập từ Excel</button><button class="btn chinh" id="nv-them">+ Nhân viên</button></div></div>
    <div class="scroll" style="margin-top:10px"><table class="t" id="nv-bang"></table></div>`;
  const ve = (l = '') => {
    l = l.toLowerCase();
    $('#nv-bang').innerHTML = '<tr><th>Mã NV</th><th>Họ tên</th><th>Vai trò</th><th>Trạng thái</th><th></th></tr>' + S.dm.nv.filter((n) => !l || `${n.ma_nv} ${n.ho_ten}`.toLowerCase().includes(l)).map((n) => `<tr>
      <td><b>${esc(n.ma_nv)}</b></td><td>${esc(n.ho_ten)}</td><td class="small">${n.vai_tro.map((v) => VAI_TRO[v]).join(', ')}</td>
      <td>${n.dang_lam ? '<span class="badge da_duyet">Đang làm</span>' : '<span class="badge dong">Đã nghỉ</span>'}${n.phai_doi_mat_khau ? ' <span class="badge">Chưa đổi MK</span>' : ''}</td>
      <td><button class="btn nho" data-sua-nv="${n.id}">Sửa</button> <button class="btn nho" data-mk="${n.id}">Đặt lại MK</button></td></tr>`).join('');
  };
  ve();
  $('#nv-tim').oninput = (e) => ve(e.target.value);
  const formVaiTro = (vt = ['cong_nhan']) => Object.entries(VAI_TRO).map(([k, t]) => `<label style="display:inline-flex;gap:6px;margin-right:12px;align-items:center"><input type="checkbox" class="chk" data-vt="${k}" ${vt.includes(k) ? 'checked' : ''}>${t}</label>`).join('');
  const docVaiTro = (m) => $$('[data-vt]', m).filter((c) => c.checked).map((c) => c.dataset.vt);
  $('#nv-them').onclick = () => moModal(`<h3>Thêm nhân viên</h3>
      <div class="grid2"><label class="f"><span>Mã NV (không dấu, không cách)</span><input type="text" id="nv-ma"></label>
      <label class="f"><span>Họ tên</span><input type="text" id="nv-ten"></label></div>
      <label class="f"><span>Vai trò</span><div>${formVaiTro()}</div></label>
      <label class="f"><span>Mật khẩu ban đầu (tối thiểu 6 ký tự, nhân viên sẽ phải đổi)</span><input type="text" id="nv-mk" autocomplete="off"></label>
      <div class="actions"><button class="btn chinh" id="nv-ok">Tạo</button><button class="btn" id="nv-huy">Hủy</button></div>`, (m) => {
    $('#nv-huy', m).onclick = dongModal;
    $('#nv-ok', m).onclick = (e) => chay(e.target, async () => {
      const vt = docVaiTro(m); if (!vt.length) throw new Error('Chọn ít nhất một vai trò');
      await q(sb.rpc('tao_tai_khoan', { p_ma_nv: $('#nv-ma', m).value.trim(), p_ho_ten: $('#nv-ten', m).value.trim(), p_vai_tro: vt, p_mat_khau: $('#nv-mk', m).value }));
      dongModal(); toast('Đã tạo tài khoản'); dieuHuong();
    });
  });
  $('#nv-excel').onclick = () => moModal(`<h3>Nhập nhân viên từ Excel</h3>
      <p class="small">File gồm các cột: <b>Mã NV</b>, <b>Họ tên</b>, <b>Vai trò</b> (Công nhân / Trưởng ca / Quản đốc / Quản trị, nhiều vai trò cách nhau bằng ;), <b>Mật khẩu ban đầu</b> (để trống thì dùng mật khẩu chung bên dưới). Dòng đầu là tiêu đề.</p>
      <label class="f"><span>Mật khẩu ban đầu chung</span><input type="text" id="ex-mk" autocomplete="off"></label>
      <div class="actions"><button class="btn" id="ex-mau">Tải file mẫu</button><label class="btn chinh">Chọn file Excel<input type="file" id="ex-file" accept=".xlsx,.xls,.csv" class="hide"></label></div>
      <div id="ex-kq" class="small"></div>`, (m) => {
    $('#ex-mau', m).onclick = () => {
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Mã NV', 'Họ tên', 'Vai trò', 'Mật khẩu ban đầu'], ['KG001', 'Nguyễn Văn A', 'Công nhân', ''], ['KG002', 'Trần Văn B', 'Trưởng ca', '']]), 'Nhan vien');
      XLSX.writeFile(wb, 'Mau_nhan_vien.xlsx');
    };
    $('#ex-file', m).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const mkChung = $('#ex-mk', m).value;
      const ten2vt = Object.fromEntries(Object.entries(VAI_TRO).map(([k, t]) => [t.toLowerCase(), k]));
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' }).slice(1).filter((r) => String(r[0]).trim());
      const kq = [];
      for (const r of rows) {
        const vt = String(r[2] || 'Công nhân').split(';').map((x) => ten2vt[x.trim().toLowerCase()] || x.trim()).filter(Boolean);
        const { error } = await sb.rpc('tao_tai_khoan', { p_ma_nv: String(r[0]).trim(), p_ho_ten: String(r[1]).trim(), p_vai_tro: vt, p_mat_khau: String(r[3] || mkChung) });
        kq.push(`${esc(r[0])}: ${error ? `<span style="color:var(--do)">${esc(thongBaoLoi(error))}</span>` : '<span style="color:var(--luc)">đã tạo</span>'}`);
        $('#ex-kq', m).innerHTML = kq.join('<br>');
      }
      await taiDanhMuc(); toast(`Đã xử lý ${rows.length} dòng`);
    };
  });
  $('#nv-bang').onclick = (e) => {
    const s = e.target.closest('[data-sua-nv]'), mk = e.target.closest('[data-mk]');
    if (s) {
      const n = S.dm.nv.find((x) => x.id === s.dataset.suaNv);
      moModal(`<h3>Sửa nhân viên ${esc(n.ma_nv)}</h3>
        <div class="grid2"><label class="f"><span>Mã NV</span><input type="text" id="sn-ma" value="${esc(n.ma_nv)}"></label>
        <label class="f"><span>Họ tên</span><input type="text" id="sn-ten" value="${esc(n.ho_ten)}"></label></div>
        <label class="f"><span>Vai trò</span><div>${formVaiTro(n.vai_tro)}</div></label>
        <label class="f"><span>Trạng thái</span><select id="sn-tt"><option value="1">Đang làm</option><option value="0" ${n.dang_lam ? '' : 'selected'}>Đã nghỉ (khóa đăng nhập)</option></select></label>
        <div class="actions"><button class="btn chinh" id="sn-ok">Lưu</button><button class="btn" id="sn-huy">Hủy</button></div>`, (m) => {
        $('#sn-huy', m).onclick = dongModal;
        $('#sn-ok', m).onclick = (ev) => chay(ev.target, async () => {
          const vt = docVaiTro(m); if (!vt.length) throw new Error('Chọn ít nhất một vai trò');
          if (n.id === S.me.id && !vt.includes('quan_tri')) throw new Error('Không tự bỏ quyền quản trị của chính mình');
          await q(sb.from('nhan_vien').update({ ma_nv: $('#sn-ma', m).value.trim(), ho_ten: $('#sn-ten', m).value.trim(), vai_tro: vt, dang_lam: $('#sn-tt', m).value === '1' }).eq('id', n.id));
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

function qtDanhMuc(el, cfg) {
  const ds = S.dm[cfg.dm];
  el.innerHTML = `<div class="row sb"><span class="muted">${ds.length} mục</span><div class="row">
      ${cfg.excel ? '<label class="btn">Nhập từ Excel<input type="file" id="dm-file" accept=".xlsx,.xls,.csv" class="hide"></label>' : ''}
      <button class="btn chinh" id="dm-them">+ Thêm</button></div></div>
    ${cfg.excel ? `<p class="muted small">File Excel: dòng đầu là tiêu đề, các cột theo thứ tự: ${cfg.cot.map((c) => c[1]).join(', ')}.</p>` : ''}
    <div class="scroll" style="margin-top:8px"><table class="t"><tr>${cfg.cot.map((c) => `<th>${c[1]}</th>`).join('')}<th>Trạng thái</th><th></th></tr>
    ${ds.map((r) => `<tr>${cfg.cot.map((c) => `<td>${esc(c[3] ? c[3](r[c[0]]) : r[c[0]])}</td>`).join('')}
      <td>${r.dang_dung ? '<span class="badge da_duyet">Đang dùng</span>' : '<span class="badge dong">Ngừng</span>'}</td>
      <td><button class="btn nho" data-sua="${r.id}">Sửa</button></td></tr>`).join('')}</table></div>`;
  const form = (r) => moModal(`<h3>${r ? 'Sửa' : 'Thêm'} ${cfg.ten}</h3>
      ${cfg.cot.map(([k, t, kieu]) => `<label class="f"><span>${t}</span><input type="${kieu || 'text'}" data-k="${k}" value="${esc(r ? (kieu === 'time' ? String(r[k]).slice(0, 5) : r[k] ?? '') : '')}"></label>`).join('')}
      <label class="f"><span>Trạng thái</span><select id="dm-tt"><option value="1">Đang dùng</option><option value="0" ${r && !r.dang_dung ? 'selected' : ''}>Ngừng dùng</option></select></label>
      <div class="actions"><button class="btn chinh" id="dm-ok">Lưu</button><button class="btn" id="dm-huy">Hủy</button></div>`, (m) => {
    $('#dm-huy', m).onclick = dongModal;
    $('#dm-ok', m).onclick = (e) => chay(e.target, async () => {
      const v = { dang_dung: $('#dm-tt', m).value === '1' };
      $$('[data-k]', m).forEach((i) => { const kieu = cfg.cot.find((c) => c[0] === i.dataset.k)[2]; v[i.dataset.k] = kieu === 'number' ? (i.value === '' ? null : Number(i.value)) : i.value.trim(); });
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
      const v = rows.map((r) => Object.fromEntries(cfg.cot.map(([k], i) => [k, String(r[i] ?? '').trim()])));
      await q(sb.from(cfg.bang).upsert(v, { onConflict: cfg.khoa }));
      toast(`Đã nhập ${v.length} dòng`); dieuHuong();
    });
    e.target.value = '';
  };
}
const qtMay = (el) => qtDanhMuc(el, { dm: 'may', bang: 'may_moc', ten: 'máy', excel: true, khoa: 'ma_may', batBuoc: ['ma_may', 'ten_may'], cot: [['ma_may', 'Mã máy'], ['ten_may', 'Tên máy']] });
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

khoiDong();
