/* App Báo ca – XN Khuôn gá · Đăng nhập, giao diện sáng/tối */
'use strict';

/* ---------- Đăng nhập ---------- */
let hetGioTimer = null;
function datLaiHetGio() {
  clearTimeout(hetGioTimer);
  hetGioTimer = setTimeout(tuDangXuat, CAU_HINH.phutTuDangXuat * 60 * 1000);
}
// Tự đăng xuất khi lâu không thao tác: phần nhập dở vẫn giữ trên máy; đăng nhập lại đúng người thì quay về màn hình đang làm
async function tuDangXuat() {
  if (!S.me) return;
  const coNhapDo = Object.keys(nhapDoDoc()).length > 0;
  try { sessionStorage.setItem('ve-lai', JSON.stringify({ uid: S.me.id, hash: location.hash })); } catch (e) { /* bỏ qua */ }
  await sb.auth.signOut();
  toast(coNhapDo ? 'Đã tự đăng xuất do lâu không thao tác. Phần đang nhập dở vẫn được giữ, đăng nhập lại để làm tiếp.' : 'Đã tự đăng xuất do lâu không thao tác');
  location.hash = ''; khoiDong();
}
// Bấm Đăng xuất: còn phần nhập dở thì hỏi trước, đồng ý thì xóa (máy dùng chung không để lại số liệu của mình)
async function dangXuat() {
  const n = Object.keys(nhapDoDoc()).length;
  if (n && !(await hoi('Còn phần nhập dở chưa lưu', `Bạn còn ${n} phần nhập dở chưa lưu trên máy này. Đăng xuất sẽ xóa phần đó.`, 'Vẫn đăng xuất', true))) return;
  if (n) nhapDoLuu({});
  try { sessionStorage.removeItem('ve-lai'); } catch (e) { /* bỏ qua */ }
  await sb.auth.signOut(); location.hash = ''; manHinhDangNhap();
}
// Sau khi đăng nhập: nếu vừa bị tự đăng xuất và đúng người đó đăng nhập lại thì về lại màn hình cũ
function veLaiManHinhCu() {
  try {
    const v = JSON.parse(sessionStorage.getItem('ve-lai') || 'null');
    sessionStorage.removeItem('ve-lai');
    if (v && v.uid === S.me.id && v.hash && v.hash.startsWith('#/')) history.replaceState(null, '', v.hash);
  } catch (e) { /* bỏ qua */ }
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
      const { data: dn, error } = await sb.auth.signInWithPassword({ email: ma + CAU_HINH.duoiEmail, password: $('#dn-mk').value });
      if (error) throw error;
      // Vẫn đang dùng mật khẩu mặc định thì bắt đổi, kể cả khi cờ "phải đổi" đã tắt
      // localStorage (không phải sessionStorage): tắt hẳn app rồi mở lại vẫn nhớ, vẫn bắt đổi
      try { if ($('#dn-mk').value === MK_MAC_DINH && dn?.user?.id) localStorage.setItem('mk-mac-dinh', dn.user.id); else localStorage.removeItem('mk-mac-dinh'); } catch (e2) { /* bỏ qua */ }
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
    // Còn dùng mật khẩu mặc định thì bắt đổi: dấu trên máy này, hoặc máy chủ kiểm (SQL 27, tự bật cờ phải đổi)
    let macDinh = false;
    try { macDinh = localStorage.getItem('mk-mac-dinh') === uid; } catch (e2) { /* bỏ qua */ }
    if (!me.phai_doi_mat_khau && !macDinh) {
      try { const { data: md, error: lmd } = await sb.rpc('kiem_mat_khau_mac_dinh'); if (!lmd && md === true) macDinh = true; } catch (e2) { /* bỏ qua: máy chủ chưa có hàm */ }
    }
    if (macDinh) me.phai_doi_mat_khau = true;
    if (me.phai_doi_mat_khau) return manHinhDoiMatKhau(true);
    veLaiManHinhCu();
    veNav();
    dieuHuong();
  } catch (e) {
    console.error(e);
    $('#main').innerHTML = `<div class="loi">${esc(thongBaoLoi(e))}</div><button class="btn" onclick="location.reload()">Tải lại</button>`;
  }
}

// Quy tắc mật khẩu khi tự đổi (giống loi_mat_khau ở máy chủ, SQL 28): báo ngay, máy chủ kiểm lại
const MK_DE_DOAN = ['123456', '1234567', '12345678', '123456789', '1234567890', '654321', '987654321', '123123', '123321', '112233',
  '121212', '147258', '147258369', '159753', '123654', 'abc123', 'abc12345', '123abc', 'a123456', 'a12345678', '1q2w3e4r', '1qaz2wsx',
  'qwerty', 'qwerty123', 'password', 'password1', 'matkhau', 'matkhau1', 'matkhau123', 'iloveyou', 'anhyeuem', 'emyeuanh', 'baoca',
  'baoca123', 'khuonga', 'khuonga123', 'admin123'];
const canMkManh = () => !!S.me && ['truong_ca', 'quan_doc', 'quan_tri'].some((v) => S.me.vai_tro.includes(v));
const goMk = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
function loiMatKhau(v) {
  if (canMkManh()) { if (v.length < 8 || !/[^\d\s\p{P}\p{S}]/u.test(v) || !/\d/.test(v)) return 'Mật khẩu của trưởng ca, quản đốc, quản trị phải có ít nhất 8 ký tự, gồm cả chữ và số'; }
  else if (v.length < 6) return 'Mật khẩu tối thiểu 6 ký tự';
  const gon = goMk(v).replace(/[^a-z0-9]/g, '');
  if (MK_DE_DOAN.includes(v.toLowerCase()) || MK_DE_DOAN.includes(gon) || /^(.)\1*$/.test(v)
    || (/^\d+$/.test(v) && ('01234567890123456789'.includes(v) || '98765432109876543210'.includes(v)))) return 'Mật khẩu này quá dễ đoán, hãy chọn mật khẩu khác';
  const ma = String(S.me?.ma_nv || '').replace(/[^A-Za-z0-9]/g, '').toLowerCase();
  const tu = goMk(String(S.me?.ho_ten || '').replace(/\(.*?\)/g, ' ')).replace(/[^a-z0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean);
  const ten = tu.join(''), cuoi = tu[tu.length - 1] || '', chu = gon.replace(/\d/g, '');
  if ((ma.length >= 2 && gon.includes(ma)) || (ten.length >= 2 && gon.includes(ten)) || (chu.length >= 2 && (chu === ten || chu === cuoi))) return 'Mật khẩu không được chứa mã nhân viên hoặc họ tên của bạn';
  return '';
}

function manHinhDoiMatKhau(batBuoc) {
  if (batBuoc) $('#nav').innerHTML = '';
  $('#main').innerHTML = `<div class="login card"><h1>Đổi mật khẩu</h1>
    ${batBuoc ? '<div class="tin">Lần đầu đăng nhập, bạn cần đặt mật khẩu mới.</div>' : ''}
    <form id="f-mk">
      <label class="f"><span>Mật khẩu mới</span><input type="password" id="mk1" autocomplete="new-password" required minlength="${canMkManh() ? 8 : 6}"></label>
      <p class="muted small" style="margin:-6px 0 12px">${canMkManh() ? 'Ít nhất 8 ký tự, có cả chữ và số.' : 'Ít nhất 6 ký tự.'} Không dùng mật khẩu dễ đoán (${MK_MAC_DINH}, 123456…), không chứa mã nhân viên hay họ tên.</p>
      <label class="f"><span>Nhập lại mật khẩu mới</span><input type="password" id="mk2" autocomplete="new-password" required minlength="6"></label>
      <button class="btn chinh full" type="submit">Lưu mật khẩu</button>
    </form></div>`;
  $('#f-mk').onsubmit = async (e) => {
    e.preventDefault();
    const a = $('#mk1').value, b = $('#mk2').value;
    if (a !== b) return toast('Hai mật khẩu không khớp', true);
    const loi = loiMatKhau(a);
    if (loi) return toast(loi, true);
    await chay($('button', e.target), async () => {
      // Máy chủ kiểm quy tắc rồi mới lưu (SQL 28). Máy chủ chưa có hàm thì dùng cách cũ.
      const { error: le } = await sb.rpc('doi_mat_khau', { p_moi: a });
      if (le && (le.code === 'PGRST202' || /could not find the function/i.test(le.message || ''))) {
        const { error } = await sb.auth.updateUser({ password: a });
        if (error) throw error;
        await q(sb.rpc('da_doi_mat_khau'));
      } else if (le) throw le;
      S.me.phai_doi_mat_khau = false;
      try { localStorage.removeItem('mk-mac-dinh'); } catch (e2) { /* bỏ qua */ }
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
  viec: '<path d="M4 6h3M4 12h3M4 18h3"/><path d="M10 6h10M10 12h10M10 18h6"/><path d="M17 17l1.5 1.5L21 16"/>',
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
  $('#who-out').onclick = () => dangXuat();
}
