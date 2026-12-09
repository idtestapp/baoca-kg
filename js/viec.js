/* App Báo ca – XN Khuôn gá · Việc được giao: các nguyên công đã phân việc cho người đang đăng nhập */
'use strict';

async function manHinhViecDuocGiao() {
  const rows = (await q(sb.rpc('viec_duoc_giao'))) || [];
  let anXong = sessionStorage.getItem('viec-an-xong') !== '0';
  const hn = homNay();
  const ds = rows.map((r) => {
    const da = so(r.ok) + so(r.ng);
    const con = Math.max(0, so(r.giao) - da);
    return { ...r, da, con, choDuyet: so(r.cho), nhap: so(r.nhap),
      // Đang làm dở: đã báo một phần (kể cả chờ duyệt, nháp) mà còn thiếu
      dangLam: con > 0 && da + so(r.cho) + so(r.nhap) > 0,
      tim: ocChu(`${r.so_phieu} ${r.so_lenh_kh || ''} ${r.ten_san_pham} ${r.chi_tiet} ${tenNC(r.nguyen_cong_id)}`) };
  });
  // Gộp theo dòng công việc (chi tiết). Dòng có việc đang làm dở lên đầu, sau đó giữ thứ tự máy chủ: khẩn cấp, hạn gần trước
  const nhom = [];
  ds.forEach((r) => {
    let g = nhom.find((x) => x.did === r.dong_cv_id);
    if (!g) { g = { did: r.dong_cv_id, r, nc: [] }; nhom.push(g); }
    g.nc.push(r);
  });
  nhom.forEach((g, k) => { g.k = k; g.dangLam = g.nc.some((x) => x.dangLam); });
  nhom.sort((a, c) => (c.dangLam - a.dangLam) || (a.k - c.k));
  const han3 = congNgay(hn, 3);
  // Bộ lọc nhanh, nhớ trong phiên
  let L = { tim: '', loc: '' };
  try { L = { ...L, ...JSON.parse(sessionStorage.getItem('loc-viec') || '{}') }; } catch (e) { /* bỏ qua */ }
  const luuL = () => { try { sessionStorage.setItem('loc-viec', JSON.stringify(L)); } catch (e) { /* bỏ qua */ } };
  const LOC = [['', 'Tất cả', () => true], ['dang-lam', 'Đang làm dở', (x) => x.dangLam],
    ['khan', 'Khẩn, quá hạn', (x) => x.khan || (x.han && x.han < hn)], ['sap-han', 'Sắp đến hạn', (x) => x.han && x.han >= hn && x.han <= han3]];
  const hop = (x) => {
    if (anXong && !x.con) return false;
    const f = LOC.find((l) => l[0] === L.loc); if (f && !f[2](x)) return false;
    return ocChu(L.tim).split(/\s+/).filter(Boolean).every((w) => x.tim.includes(w));
  };
  const tongGiao = ds.reduce((s, r) => s + so(r.giao), 0), tongCon = ds.reduce((s, r) => s + r.con, 0);
  const soViecCon = ds.filter((r) => r.con > 0).length;
  const chon = new Set();
  const capThanh = () => {
    const n = chon.size, el = $('#vg-thanh');
    el.classList.toggle('hide', !n);
    el.innerHTML = n ? `<span>Đã chọn <b>${n}</b> việc</span><button class="btn nho" id="vg-bo-chon">Bỏ chọn</button><button class="btn chinh" id="vg-bao-chon">Báo ca ${n} việc đã chọn</button>` : '';
  };
  const ve = () => {
    const hien = nhom.map((g) => ({ ...g, nc: g.nc.filter(hop) })).filter((g) => g.nc.length);
    const soHien = hien.reduce((s, g) => s + g.nc.length, 0), soCo = ds.filter((x) => !anXong || x.con).length;
    $('#vg-dem').textContent = L.tim || L.loc ? `Đang hiện ${soHien}/${soCo} việc` : '';
    $('#vg-xoa').classList.toggle('hide', !(L.tim || L.loc));
    $$('[data-loc-viec]').forEach((b) => {
      const l = LOC.find((z) => z[0] === b.dataset.locViec);
      b.classList.toggle('on', l[0] === L.loc);
      b.textContent = `${l[1]} (${ds.filter((x) => (!anXong || x.con) && l[2](x)).length})`;
    });
    $('#vg-ds').innerHTML = hien.map((g) => {
      const r = g.r, quaHan = r.han && r.han < hn;
      return `<div class="card the-viec ${r.khan ? 'line ng' : ''}">
        <div class="row sb"><div><b>${esc(r.chi_tiet)}</b> ${r.khan ? '<span class="badge khan_cap">Khẩn cấp</span>' : ''}${g.dangLam ? ' <span class="badge nhap">đang làm dở</span>' : ''}
          <div class="muted small">${esc(r.ten_san_pham)}</div></div>
          <div class="right small"><b>${esc(r.so_phieu)}</b>${r.so_lenh_kh ? `<div class="muted">KH ${esc(r.so_lenh_kh)}</div>` : ''}</div></div>
        <div class="muted small" style="margin:4px 0 8px">SL của dòng ${fmtSo(r.sl_dong)}${r.han ? ` · hạn <span style="${quaHan ? 'color:var(--do);font-weight:700' : ''}">${ngayVN(r.han)}${quaHan ? ' (quá hạn)' : ''}</span>` : ''}</div>
        ${g.nc.map((x) => `<div class="viec-nc ${x.con ? '' : 'xong'}">
          <div class="vn-ten"><b>${esc(tenNC(x.nguyen_cong_id))}</b>${x.tg_dinh_muc_phut ? ` <span class="muted small">· ĐM ${x.tg_dinh_muc_phut}′</span>` : ''}</div>
          <div class="vn-so"><span>Giao <b>${fmtSo(x.giao)}</b></span><span>Đã duyệt <b>${fmtSo(x.da)}</b>${so(x.ng) ? ` <span class="muted">(NG ${fmtSo(x.ng)})</span>` : ''}</span>
            ${x.choDuyet ? `<span>Chờ duyệt <b>${fmtSo(x.choDuyet)}</b></span>` : ''}${x.nhap ? `<span>Nháp <b>${fmtSo(x.nhap)}</b></span>` : ''}
            <span class="${x.con ? 'vn-con' : 'vn-du'}">${x.con ? `Còn <b>${fmtSo(x.con)}</b>` : 'Đã đủ'}</span></div>
          <div class="prog"><i style="width:${Math.min(100, Math.round(x.da / Math.max(1, so(x.giao)) * 100))}%"></i></div>
          ${x.con ? `<div class="row vn-nut"><label class="o-chon vn-chon"><input type="checkbox" class="chk" data-chon-viec="${x.dong_cv_id}|${x.nguyen_cong_id}" ${chon.has(`${x.dong_cv_id}|${x.nguyen_cong_id}`) ? 'checked' : ''}> Chọn</label>
            <button class="btn nho chinh nut-bao-viec" data-bao="${x.dong_cv_id}|${x.nguyen_cong_id}">+ Báo ca việc này</button></div>` : ''}</div>`).join('')}
      </div>`;
    }).join('') || `<div class="card muted">${L.tim || L.loc ? 'Không có việc nào khớp tìm kiếm hoặc bộ lọc.' : ds.length ? 'Các việc được giao đều đã đủ số. Bỏ tick "Ẩn việc đã đủ" để xem lại.' : 'Chưa có việc nào được giao đích danh cho bạn. Bạn vẫn báo ca được mọi nguyên công chưa giao cho ai.'}</div>`;
  };
  $('#main').innerHTML = `<div class="dau-trang"><div><h1>Việc được giao</h1>
      <p class="phu-de">Các nguyên công trên phiếu giao việc đang mở đã giao đích danh cho bạn, kèm số lượng của bạn. Khi báo ca, việc được giao hiện lên đầu danh sách.</p></div>
      <a class="btn chinh" href="#/bao-ca">Đến báo ca</a></div>
    <div class="the-so so-lon"><div class="o-so"><span>Việc còn phải làm</span><b>${fmtSo(soViecCon)}</b></div>
      <div class="o-so"><span>Tổng số được giao</span><b>${fmtSo(tongGiao)}</b></div>
      <div class="o-so ${tongCon ? 'xau' : 'tot'}"><span>Còn thiếu</span><b>${fmtSo(tongCon)}</b></div></div>
    ${ds.length ? `<div class="card bo-loc loc-viec"><input type="search" id="vg-tim" value="${esc(L.tim)}" placeholder="Tìm số phiếu, KH lệnh, sản phẩm, chi tiết, nguyên công…" autocomplete="off" aria-label="Tìm việc">
      <div class="nhanh-loc">${LOC.map(([k]) => `<button class="btn nho" data-loc-viec="${k}"></button>`).join('')}</div>
      <div class="row sb"><label class="o-chon"><input type="checkbox" class="chk" id="vg-an" ${anXong ? 'checked' : ''}> Ẩn việc đã đủ</label>
        <span class="row"><span class="muted small" id="vg-dem"></span><button class="btn nho hide" id="vg-xoa">Xóa lọc</button></span></div></div>` : ''}
    <p class="muted small">Làm nhiều việc: tick "Chọn" rồi bấm "Báo ca … việc đã chọn" để ghi lần lượt. "Còn" = giao − đã duyệt (OK + NG).</p>
    <div id="vg-ds" class="luoi-the"></div>
    <div class="thanh-duoi hide" id="vg-thanh"></div>`;
  const viecCua = (k) => { const [dong, nc] = k.split('|').map(Number); const r = ds.find((x) => x.dong_cv_id === dong && x.nguyen_cong_id === nc); return { dong, nc, ten: `${r.chi_tiet} · ${tenNC(nc)}` }; };
  $('#vg-ds').onclick = (e) => {
    const n = e.target.closest('[data-bao]'); if (!n) return;
    baoCaViec([viecCua(n.dataset.bao)], n);
  };
  $('#vg-ds').onchange = (e) => {
    const c = e.target.closest('[data-chon-viec]'); if (!c) return;
    if (c.checked) chon.add(c.dataset.chonViec); else chon.delete(c.dataset.chonViec);
    capThanh();
  };
  $('#vg-thanh').onclick = (e) => {
    if (e.target.closest('#vg-bo-chon')) { chon.clear(); ve(); capThanh(); }
    const b = e.target.closest('#vg-bao-chon');
    // Giữ đúng thứ tự trên màn hình (đang làm dở, khẩn, gần hạn trước)
    if (b) baoCaViec(nhom.flatMap((g) => g.nc).filter((x) => chon.has(`${x.dong_cv_id}|${x.nguyen_cong_id}`)).map((x) => viecCua(`${x.dong_cv_id}|${x.nguyen_cong_id}`)), b);
  };
  if (ds.length) {
    $('#vg-an').onchange = (e) => { anXong = e.target.checked; try { sessionStorage.setItem('viec-an-xong', anXong ? '1' : '0'); } catch (err) { /* bỏ qua */ } ve(); };
    let hen;
    $('#vg-tim').oninput = (e) => { clearTimeout(hen); hen = setTimeout(() => { L.tim = e.target.value; luuL(); ve(); }, 150); };
    $$('[data-loc-viec]').forEach((b) => { b.onclick = () => { L.loc = b.dataset.locViec; luuL(); ve(); }; });
    $('#vg-xoa').onclick = () => { L = { tim: '', loc: '' }; luuL(); $('#vg-tim').value = ''; ve(); };
    ve();
  } else $('#vg-ds').innerHTML = '<div class="card muted">Chưa có việc nào được giao đích danh cho bạn. Bạn vẫn báo ca được mọi nguyên công chưa giao cho ai.</div>';
}

/* Bấm "Báo ca việc này": nhớ việc cần báo, rồi đến báo ca còn sửa được (nháp / bị trả lại) trong số ngày được báo lùi.
   Chỉ có báo ca hôm nay → mở thẳng; không có báo ca nào sửa được → tạo báo ca mới; có nhiều → hỏi chọn.
   Màn hình báo ca tự mở hộp Thêm dòng gia công đã chọn sẵn dòng công việc và nguyên công. */
async function baoCaViec(dsViec, nut, nv = S.me.id) {
  datHangViec(dsViec, 0, nv === S.me.id ? null : nv);
  const viec = { ten: dsViec.length > 1 ? `${dsViec.length} việc đã chọn` : dsViec[0].ten };
  const hn = homNay(), lui = so(S.dm.ch.so_ngay_lui || 2);
  let truyVan = sb.from('bao_ca').select('id, ngay_bao_ca, ca_id, trang_thai').eq('nhan_vien_id', nv);
  if (nv !== S.me.id) truyVan = truyVan.eq('nguoi_nhap_ho', S.me.id);
  const ds = (await chay(nut, () => q(truyVan.gte('ngay_bao_ca', congNgay(hn, -lui)).order('ngay_bao_ca', { ascending: false })))) || [];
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
