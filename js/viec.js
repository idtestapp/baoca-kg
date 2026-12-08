/* App Báo ca – XN Khuôn gá · Việc được giao: các nguyên công đã phân việc cho người đang đăng nhập */
'use strict';

async function manHinhViecDuocGiao() {
  const rows = (await q(sb.rpc('viec_duoc_giao'))) || [];
  let anXong = sessionStorage.getItem('viec-an-xong') !== '0';
  const hn = homNay();
  const ds = rows.map((r) => {
    const da = so(r.ok) + so(r.ng);
    return { ...r, da, con: Math.max(0, so(r.giao) - da), choDuyet: so(r.cho), nhap: so(r.nhap) };
  });
  // Gộp theo dòng công việc (chi tiết), giữ thứ tự máy chủ trả về: khẩn cấp, hạn gần trước
  const nhom = [];
  ds.forEach((r) => {
    let g = nhom.find((x) => x.did === r.dong_cv_id);
    if (!g) { g = { did: r.dong_cv_id, r, nc: [] }; nhom.push(g); }
    g.nc.push(r);
  });
  const tongGiao = ds.reduce((s, r) => s + so(r.giao), 0), tongCon = ds.reduce((s, r) => s + r.con, 0);
  const soViecCon = ds.filter((r) => r.con > 0).length;
  const ve = () => {
    const hien = nhom.map((g) => ({ ...g, nc: g.nc.filter((r) => !anXong || r.con > 0) })).filter((g) => g.nc.length);
    $('#vg-ds').innerHTML = hien.map((g) => {
      const r = g.r, quaHan = r.han && r.han < hn;
      return `<div class="card the-viec ${r.khan ? 'line ng' : ''}">
        <div class="row sb"><div><b>${esc(r.chi_tiet)}</b> ${r.khan ? '<span class="badge khan_cap">Khẩn cấp</span>' : ''}
          <div class="muted small">${esc(r.ten_san_pham)}</div></div>
          <div class="right small"><b>${esc(r.so_phieu)}</b>${r.so_lenh_kh ? `<div class="muted">KH ${esc(r.so_lenh_kh)}</div>` : ''}</div></div>
        <div class="muted small" style="margin:4px 0 8px">SL của dòng ${fmtSo(r.sl_dong)}${r.han ? ` · hạn <span style="${quaHan ? 'color:var(--do);font-weight:700' : ''}">${ngayVN(r.han)}${quaHan ? ' (quá hạn)' : ''}</span>` : ''}</div>
        ${g.nc.map((x) => `<div class="viec-nc ${x.con ? '' : 'xong'}">
          <div class="vn-ten"><b>${esc(tenNC(x.nguyen_cong_id))}</b>${x.tg_dinh_muc_phut ? ` <span class="muted small">· ĐM ${x.tg_dinh_muc_phut}′</span>` : ''}</div>
          <div class="vn-so"><span>Giao <b>${fmtSo(x.giao)}</b></span><span>Đã duyệt <b>${fmtSo(x.da)}</b>${so(x.ng) ? ` <span class="muted">(NG ${fmtSo(x.ng)})</span>` : ''}</span>
            ${x.choDuyet ? `<span>Chờ duyệt <b>${fmtSo(x.choDuyet)}</b></span>` : ''}${x.nhap ? `<span>Nháp <b>${fmtSo(x.nhap)}</b></span>` : ''}
            <span class="${x.con ? 'vn-con' : 'vn-du'}">${x.con ? `Còn <b>${fmtSo(x.con)}</b>` : 'Đã đủ'}</span></div>
          <div class="prog"><i style="width:${Math.min(100, Math.round(x.da / Math.max(1, so(x.giao)) * 100))}%"></i></div>
          ${x.con ? `<button class="btn nho chinh nut-bao-viec" data-bao="${x.dong_cv_id}|${x.nguyen_cong_id}">+ Báo ca việc này</button>` : ''}</div>`).join('')}
      </div>`;
    }).join('') || `<div class="card muted">${ds.length ? 'Các việc được giao đều đã đủ số. Bỏ tick "Ẩn việc đã đủ" để xem lại.' : 'Chưa có việc nào được giao đích danh cho bạn. Bạn vẫn báo ca được mọi nguyên công chưa giao cho ai.'}</div>`;
  };
  $('#main').innerHTML = `<div class="dau-trang"><div><h1>Việc được giao</h1>
      <p class="phu-de">Các nguyên công trên phiếu giao việc đang mở đã giao đích danh cho bạn, kèm số lượng của bạn. Khi báo ca, việc được giao hiện lên đầu danh sách.</p></div>
      <a class="btn chinh" href="#/bao-ca">Đến báo ca</a></div>
    <div class="the-so so-lon"><div class="o-so"><span>Việc còn phải làm</span><b>${fmtSo(soViecCon)}</b></div>
      <div class="o-so"><span>Tổng số được giao</span><b>${fmtSo(tongGiao)}</b></div>
      <div class="o-so ${tongCon ? 'xau' : 'tot'}"><span>Còn thiếu</span><b>${fmtSo(tongCon)}</b></div></div>
    <label class="o-chon"><input type="checkbox" class="chk" id="vg-an" ${anXong ? 'checked' : ''}> Ẩn việc đã đủ</label>
    <p class="muted small">"Đã duyệt" gồm OK và NG của báo ca đã duyệt. "Còn" = giao − đã duyệt; phần chờ duyệt, nháp chưa được trừ.</p>
    <div id="vg-ds" class="luoi-the"></div>`;
  $('#vg-ds').onclick = (e) => {
    const n = e.target.closest('[data-bao]'); if (!n) return;
    const [dong, nc] = n.dataset.bao.split('|').map(Number);
    const r = ds.find((x) => x.dong_cv_id === dong && x.nguyen_cong_id === nc);
    baoCaViec({ dong, nc, ten: `${r.chi_tiet} · ${tenNC(nc)}` }, n);
  };
  $('#vg-an').onchange = (e) => { anXong = e.target.checked; try { sessionStorage.setItem('viec-an-xong', anXong ? '1' : '0'); } catch (err) { /* bỏ qua */ } ve(); };
  ve();
}

/* Bấm "Báo ca việc này": nhớ việc cần báo, rồi đến báo ca còn sửa được (nháp / bị trả lại) trong số ngày được báo lùi.
   Chỉ có báo ca hôm nay → mở thẳng; không có báo ca nào sửa được → tạo báo ca mới; có nhiều → hỏi chọn.
   Màn hình báo ca tự mở hộp Thêm dòng gia công đã chọn sẵn dòng công việc và nguyên công. */
async function baoCaViec(viec, nut) {
  try { sessionStorage.setItem('viec-cho-bao', JSON.stringify({ ...viec, luc: Date.now() })); } catch (e) { /* bỏ qua */ }
  const hn = homNay(), lui = so(S.dm.ch.so_ngay_lui || 2);
  const ds = (await chay(nut, () => q(sb.from('bao_ca').select('id, ngay_bao_ca, ca_id, trang_thai').eq('nhan_vien_id', S.me.id)
    .gte('ngay_bao_ca', congNgay(hn, -lui)).order('ngay_bao_ca', { ascending: false })))) || [];
  const suaDuoc = ds.filter((b) => ['nhap', 'tra_lai'].includes(b.trang_thai));
  const homNayBC = ds.find((b) => b.ngay_bao_ca === hn);
  if (homNayBC && suaDuoc.includes(homNayBC) && suaDuoc.length === 1) { location.hash = '#/bao-ca/' + homNayBC.id; return; }
  if (!suaDuoc.length && !homNayBC) { location.hash = '#/bao-ca/moi'; return; }
  const ten = { nhap: 'Nháp', tra_lai: 'Bị trả lại' };
  const el = hopChong(`<h3>Báo ca việc này vào báo ca nào?</h3>
    <p class="muted small" style="margin-top:-6px">${esc(viec.ten)}</p>
    <div class="chon-bc">${suaDuoc.map((b) => `<button class="btn full" data-bc="${b.id}">${ngayVN(b.ngay_bao_ca)} · ${esc(tenCa(b.ca_id))} · ${ten[b.trang_thai]}${b.ngay_bao_ca === hn ? ' (hôm nay)' : ''}</button>`).join('')}
      ${homNayBC ? '' : '<button class="btn full chinh" data-moi>+ Tạo báo ca mới</button>'}</div>
    ${homNayBC && !suaDuoc.includes(homNayBC) ? `<p class="muted small">Báo ca hôm nay đã gửi duyệt nên không thêm dòng được.</p>` : ''}
    <div class="actions"><button class="btn" data-huy>Hủy</button></div>`);
  el.onclick = (e) => {
    const b = e.target.closest('[data-bc]');
    if (b) { el.remove(); location.hash = '#/bao-ca/' + b.dataset.bc; }
    if (e.target.closest('[data-moi]')) { el.remove(); location.hash = '#/bao-ca/moi'; }
    if (e.target.closest('[data-huy]')) { el.remove(); xoaViecChoBao(); }
  };
}
