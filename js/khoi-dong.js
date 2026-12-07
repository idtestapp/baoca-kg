/* App Báo ca – XN Khuôn gá · Tài khoản, tự cập nhật bản mới, khởi động app */
'use strict';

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
    const cur = ((document.querySelector('script[src*="?v="]') || {}).src || '').match(/v=(\w+)/)?.[1];
    const t = await fetch('index.html?kt=' + Date.now(), { cache: 'no-store' }).then((r) => r.text());
    const moi = t.match(/\?v=(\w+)/)?.[1];
    if (!cur || !moi || moi === cur || sessionStorage.getItem('da-nap-' + moi)) return;
    sessionStorage.setItem('da-nap-' + moi, '1');
    // Nạp trước mọi file có đánh số phiên bản trong index.html mới, rồi tải lại trang
    const tep = [...t.matchAll(/(?:src|href)="([^"]+\?v=\w+)"/g)].map((m) => m[1]);
    await Promise.all(['./', 'index.html', ...tep].map((u) => fetch(u, { cache: 'reload' }).catch(() => null)));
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
