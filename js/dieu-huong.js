/* App Báo ca – XN Khuôn gá · Điều hướng giữa các màn hình, làm mới, số chờ duyệt */
'use strict';

/* ---------- Điều hướng ---------- */
const PHU_DE = {
  'bao-ca': 'Báo ca của bạn theo từng ngày. Bản nháp sửa được; gửi duyệt rồi thì chờ trưởng ca hoặc quản đốc duyệt.',
  duyet: 'Báo ca và yêu cầu sửa đang chờ duyệt. Người tự nhập hoặc nhập hộ không tự duyệt được.',
  phieu: 'Phiếu giao việc của xí nghiệp. Phiếu khẩn cấp và sắp đến hạn hiện lên trước.',
  'quan-tri': 'Tài khoản, danh mục, cấu hình, chốt kỳ, nhật ký sửa và lỗi app.',
  'tai-khoan': 'Thông tin đăng nhập và đổi mật khẩu.',
};
function veNav() {
  const muc = [['#/bao-ca', 'baoCa', 'Báo ca']];
  if (coVai('cong_nhan')) muc.push(['#/viec', 'viec', 'Việc được giao', 'Việc']);
  if (laDuyet()) muc.push(['#/duyet', 'duyet', 'Duyệt']);
  if (laDuyet()) muc.push(['#/phieu', 'phieu', 'Phiếu giao việc', 'Phiếu']);
  muc.push(laDuyet() ? ['#/bao-cao', 'baoCao', 'Báo cáo'] : ['#/bao-cao/phieu-thang', 'baoCao', 'Phiếu tháng']);
  if (laQT()) muc.push(['#/quan-tri', 'quanTri', 'Quản trị']);
  muc.push(['#/tai-khoan', 'taiKhoan', 'Tài khoản']);
  $('#nav').innerHTML = muc.map(([h, i, t, ngan]) => `<a href="${h}" data-h="${h}">${svg(i)}<span class="nhan-dai">${t}</span><span class="nhan-ngan">${ngan || t}</span><span class="dem hide"></span></a>`).join('');
  capNhatSoChoDuyet();
  capNhatSoLoiApp();
}
// Quản trị: số lỗi app mới kể từ lần xem gần nhất, hiện trên mục Quản trị
async function capNhatSoLoiApp() {
  if (!laQT()) return;
  try {
    let tu = null;
    try { tu = localStorage.getItem('loi-app-da-xem'); } catch (e) { /* bỏ qua */ }
    const { count } = await sb.from('loi_giao_dien').select('id', { count: 'exact', head: true }).gt('lan_cuoi', tu || new Date(Date.now() - 7 * 864e5).toISOString());
    const el = $('#nav a[data-h="#/quan-tri"] .dem');
    if (el) { el.textContent = count || ''; el.classList.toggle('hide', !count); el.title = count ? `${count} lỗi app mới` : ''; }
  } catch (e) { /* bỏ qua */ }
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
  const luot = S.luot = (S.luot || 0) + 1; // mỗi lần chuyển màn hình một lượt mới; việc của lượt cũ tự dừng
  const h = location.hash || '#/bao-ca';
  const p = h.slice(2).split('/');
  $$('#nav a').forEach((a) => a.classList.toggle('on', h === a.dataset.h || h.startsWith(a.dataset.h + '/')));
  $('#main').dataset.man = p[0] + (p[1] ? '/' + p[1] : '');
  if (p[0] !== 'bao-ca' && p[0] !== 'viec' && typeof xoaViecChoBao === 'function') xoaViecChoBao(); // rời khỏi luồng "Báo ca việc này" thì bỏ việc đang chờ // để CSS chọn bề rộng theo màn hình (app.css: màn hình rộng)
  $('#main').innerHTML = '<div class="loading">Đang tải…</div>';
  $('#main').onclick = null;
  dongModal();
  capNhatSoChoDuyet();
  try {
    await veManHinh(p);
    themPhuDe(p);
  } catch (e) {
    if ((e && e.daRoi) || luot !== S.luot) return; // màn hình này đã bị bỏ, lỗi (nếu có) không còn ý nghĩa
    console.error(e);
    ghiLoi('man-hinh', e);
    $('#main').innerHTML = `<div class="loi">${esc(thongBaoLoi(e))}</div>`;
  }
}
async function veManHinh(p) {
  {
    if (p[0] === 'bao-ca' && p[1]) return await manHinhBaoCa(p[1]);
    if (p[0] === 'bao-ca') return await danhSachBaoCa();
    if (p[0] === 'viec') return await manHinhViecDuocGiao();
    if (p[0] === 'in' && p[1]) return await manHinhQuetIn(p[1]);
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
