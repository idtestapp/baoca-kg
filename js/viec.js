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
          <div class="prog"><i style="width:${Math.min(100, Math.round(x.da / Math.max(1, so(x.giao)) * 100))}%"></i></div></div>`).join('')}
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
  $('#vg-an').onchange = (e) => { anXong = e.target.checked; try { sessionStorage.setItem('viec-an-xong', anXong ? '1' : '0'); } catch (err) { /* bỏ qua */ } ve(); };
  ve();
}
