/* App Báo ca – XN Khuôn gá · Ngăn chi tiết: bấm vào một dòng báo cáo để xem toàn bộ dòng gia công,
   dừng máy/chờ việc và báo ca tạo nên con số đó; gộp lại theo nhiều chiều và bấm tiếp để lọc sâu hơn. */
'use strict';

// Các chiều gộp. gc/dung: lấy khóa từ dòng gia công / dòng dừng (không có = chiều đó không áp dụng)
const CHIEU_CT = {
  ngay: { t: 'Ngày', gc: (r) => r.ngay_bao_ca, dung: (r) => r.ngay_bao_ca, bc: (r) => r.ngay_bao_ca, hien: (v) => ngayVN(v) },
  cong_nhan: { t: 'Công nhân', gc: (r) => r.nhan_vien_id, dung: (r) => r.nhan_vien_id, bc: (r) => r.nhan_vien_id, hien: (v) => `${maNV(v)} · ${tenNV(v)}` },
  ca: { t: 'Ca', gc: (r) => r.ca_id, dung: (r) => r.ca_id, bc: (r) => r.ca_id, hien: (v) => tenCa(v) },
  may: { t: 'Máy', gc: (r) => r.may_id, dung: (r) => r.may_id || null, hien: (v) => (v ? tenMay(v) : 'Không có máy (chờ việc)') },
  phieu: { t: 'Phiếu giao việc', gc: (r) => r.so_phieu, hien: (v) => v },
  chi_tiet: { t: 'Chi tiết', gc: (r) => `${r.ten_san_pham} – ${r.chi_tiet}`, hien: (v) => v },
  nguyen_cong: { t: 'Nguyên công', gc: (r) => r.nguyen_cong_id, hien: (v) => tenNC(v) },
  loi: { t: 'Nguyên nhân NG', gc: null, hien: (v) => (v ? tenLoi(v) : 'Chưa ghi nguyên nhân') }, // xử lý riêng: một dòng có thể nhiều lỗi
  ly_do: { t: 'Lý do dừng/chờ', dung: (r) => r.ly_do, hien: (v) => v },
  trang_thai: { t: 'Trạng thái', gc: (r) => r.trang_thai, dung: (r) => r.trang_thai, bc: (r) => r.trang_thai, hien: (v) => TRANG_THAI[v] || v },
};

const COT_CT_GC = [
  { t: 'Ngày', k: 'ngay_bao_ca', h: (r) => `<a href="#/bao-ca/${r.bao_ca_id}">${ngayVN(r.ngay_bao_ca)}</a>`, x: (r) => ngayVN(r.ngay_bao_ca) },
  { t: 'Ca', k: 'ca_id', v: (r) => tenCa(r.ca_id) },
  { t: 'Công nhân', k: 'nhan_vien_id', v: (r) => `${maNV(r.nhan_vien_id)} · ${tenNV(r.nhan_vien_id)}` },
  { t: 'Phiếu', k: 'so_phieu', h: (r) => `<a href="#/phieu/${r.phieu_id}">${esc(r.so_phieu)}</a>${r.so_lenh_kh ? `<div class="muted small">KH ${esc(r.so_lenh_kh)}</div>` : ''}`, x: (r) => r.so_phieu },
  { t: 'Sản phẩm – chi tiết', k: 'chi_tiet', v: (r) => `${r.ten_san_pham} – ${r.chi_tiet}`, h: (r) => `${esc(r.chi_tiet)}<div class="muted small">${esc(r.ten_san_pham)}</div>` },
  { t: 'Nguyên công', k: 'ten_nguyen_cong' },
  { t: 'Máy', k: 'ma_may', v: (r) => `${r.ma_may} · ${r.ten_may}`, h: (r) => `${esc(r.ma_may)}<div class="muted small">${esc(r.ten_may)}</div>` },
  { t: 'Phút máy', k: 'phut_may', n: true },
  { t: 'OK', k: 'sl_ok', n: true },
  { t: 'NG', k: 'sl_ng', n: true, h: (r) => (r.sl_ng ? `<b style="color:var(--do)">${fmtSo(r.sl_ng)}</b>` : '0') },
  { t: 'Nguyên nhân NG', k: 'ng_chi_tiet', v: (r) => (r.sl_ng ? fmtNgCT(r.ng_chi_tiet) || 'Chưa ghi' : '') },
  { t: 'Biên bản', k: 'so_bien_ban' },
  { t: 'Trạng thái', k: 'trang_thai', v: (r) => TRANG_THAI[r.trang_thai], h: (r) => badge(r.trang_thai) },
];
const COT_CT_DUNG = [
  { t: 'Ngày', k: 'ngay_bao_ca', h: (r) => `<a href="#/bao-ca/${r.bao_ca_id}">${ngayVN(r.ngay_bao_ca)}</a>`, x: (r) => ngayVN(r.ngay_bao_ca) },
  { t: 'Ca', k: 'ca_id', v: (r) => tenCa(r.ca_id) },
  { t: 'Công nhân', k: 'nhan_vien_id', v: (r) => `${maNV(r.nhan_vien_id)} · ${tenNV(r.nhan_vien_id)}` },
  { t: 'Loại', k: 'loai', v: (r) => (r.loai === 'dung_may' ? 'Dừng máy' : 'Chờ việc') },
  { t: 'Máy', k: 'ma_may', v: (r) => (r.ma_may ? `${r.ma_may} · ${r.ten_may}` : '') },
  { t: 'Lý do', k: 'ly_do' }, { t: 'Ghi chú', k: 'ghi_chu' },
  { t: 'Phút', k: 'phut', n: true },
  { t: 'Trạng thái', k: 'trang_thai', v: (r) => TRANG_THAI[r.trang_thai], h: (r) => badge(r.trang_thai) },
];
const COT_CT_BC = [
  { t: 'Ngày', k: 'ngay_bao_ca', h: (r) => `<a href="#/bao-ca/${r.id}">${ngayVN(r.ngay_bao_ca)}</a>`, x: (r) => ngayVN(r.ngay_bao_ca) },
  { t: 'Ca', k: 'ca_id', v: (r) => tenCa(r.ca_id) },
  { t: 'Công nhân', k: 'nhan_vien_id', v: (r) => `${maNV(r.nhan_vien_id)} · ${tenNV(r.nhan_vien_id)}` },
  { t: 'Giờ công', k: 'gio_cong_phut', n: true, h: (r) => fmtGio(r.gio_cong_phut), x: (r) => r.gio_cong_phut / 60 },
  { t: 'Trạng thái', k: 'trang_thai', v: (r) => TRANG_THAI[r.trang_thai], h: (r) => badge(r.trang_thai) },
];

/**
 * Mở ngăn chi tiết.
 * o = { tieu, phu, gc: dòng v_gia_cong, dung: dòng v_dung, bc: dòng bao_ca, gop: chiều gộp ban đầu ('' = từng dòng),
 *       tab: 'gc' | 'dung' | 'bc' }
 * Bấm một nhóm → lọc theo nhóm đó (hiện ở thanh lọc phía trên, bấm × để bỏ). Bấm một dòng → mở báo ca.
 */
function moChiTiet(o) {
  const st = o._st || { loc: [], gop: o.gop || '', tab: o.tab || (o.gc && o.gc.length ? 'gc' : o.dung && o.dung.length ? 'dung' : 'bc'), tim: '' };
  const hashMo = location.hash;
  const goc = { gc: o.gc || [], dung: o.dung || [], bc: o.bc || [] };
  let el = $('#ngan-ct');
  if (el) el.remove();
  el = document.createElement('div');
  el.id = 'ngan-ct';
  el.className = 'nct-nen';
  document.body.appendChild(el);
  document.body.classList.add('dang-mo-nct');
  const dong = () => { el.remove(); document.body.classList.remove('dang-mo-nct'); window.removeEventListener('hashchange', roiDi); document.removeEventListener('keydown', phim); };
  // Rời đi (mở báo ca, mở phiếu…) thì nhớ trạng thái; quay lại báo cáo này sẽ mở lại đúng chỗ đang xem
  const roiDi = () => { S.nctCu = { hash: hashMo, o, st, luc: Date.now() }; dong(); };
  const phim = (e) => { if (e.key === 'Escape' && !$('#modal-root .modal-bg')) dong(); };
  window.addEventListener('hashchange', roiDi);
  document.addEventListener('keydown', phim);

  // Dòng lỗi NG: tách một dòng gia công thành từng phần theo nguyên nhân
  const tachLoi = (ds) => ds.flatMap((g) => loiCua(g).map((l) => ({ ...g, _loi: l.loi_id, _slLoi: l.sl })));
  const qua = (loai) => (r) => st.loc.every((f) => f.fn(r, loai));
  const timKhop = (loai) => {
    const l = boDau(st.tim.trim());
    if (!l) return () => true;
    const cot = { gc: COT_CT_GC, dung: COT_CT_DUNG, bc: COT_CT_BC }[loai];
    return (r) => boDau(cot.map((c) => (c.v ? c.v(r) : r[c.k]) ?? '').join(' ')).includes(l);
  };
  const lay = (loai) => goc[loai].filter(qua(loai)).filter(timKhop(loai));

  function tomTat(gc, dung, bc) {
    const t = (ds, k) => ds.reduce((s, r) => s + so(r[k]), 0);
    const ok = t(gc, 'sl_ok'), ng = t(gc, 'sl_ng');
    const nguoi = new Set([...gc, ...dung, ...bc].map((r) => r.nhan_vien_id)).size;
    const ngay = new Set([...gc, ...dung, ...bc].map((r) => r.ngay_bao_ca)).size;
    return `<div class="the-so nho">
      <div class="o-so"><span>Dòng gia công</span><b>${fmtSo(gc.length)}</b></div>
      <div class="o-so"><span>Người · ngày</span><b>${nguoi} · ${ngay}</b></div>
      <div class="o-so"><span>Giờ máy</span><b>${fmtGio(t(gc, 'phut_may'))}</b></div>
      <div class="o-so"><span>OK</span><b>${fmtSo(ok)}</b></div>
      <div class="o-so ${ng ? 'xau' : ''}"><span>NG · tỷ lệ</span><b>${fmtSo(ng)} · ${fmtPT(ok + ng ? ng / (ok + ng) : 0)}</b></div>
      <div class="o-so"><span>Dừng/chờ</span><b>${fmtGio(t(dung, 'phut'))} giờ</b></div>
      ${goc.bc.length ? `<div class="o-so"><span>Giờ công</span><b>${fmtGio(t(bc, 'gio_cong_phut'))}</b></div>` : ''}</div>`;
  }

  // Gộp theo chiều đang chọn cho tab đang xem
  function gopNhom(loai, ds) {
    const ch = CHIEU_CT[st.gop];
    const m = new Map();
    const them = (k, r, sl) => {
      const x = m.get(k) || { k, ten: ch.hien(k), dong: 0, nguoi: new Set(), ngay: new Set(), phut: 0, ok: 0, ng: 0, may: 0, cho: 0, cong: 0 };
      x.dong++; x.nguoi.add(r.nhan_vien_id); x.ngay.add(r.ngay_bao_ca);
      if (loai === 'gc') { x.phut += so(r.phut_may); x.ok += so(r.sl_ok); x.ng += sl ?? so(r.sl_ng); }
      if (loai === 'dung') { if (r.loai === 'dung_may') x.may += so(r.phut); else x.cho += so(r.phut); }
      if (loai === 'bc') x.cong += so(r.gio_cong_phut);
      m.set(k, x);
    };
    if (st.gop === 'loi') tachLoi(ds.filter((g) => g.sl_ng > 0)).forEach((r) => them(r._loi, r, r._slLoi));
    else ds.forEach((r) => them(ch[loai](r), r));
    return [...m.values()].map((x) => ({ ...x, nguoi: x.nguoi.size, ngay: x.ngay.size, tl: x.ok + x.ng ? x.ng / (x.ok + x.ng) : 0 }));
  }
  const cotNhom = (loai) => {
    const dau = [{ t: CHIEU_CT[st.gop].t, k: 'ten', h: (r) => `<b>${esc(r.ten)}</b>` }, { t: 'Số dòng', k: 'dong', n: true },
      { t: 'Số người', k: 'nguoi', n: true }, { t: 'Số ngày', k: 'ngay', n: true }];
    if (loai === 'gc') return [...dau, { t: 'Giờ máy', k: 'phut', n: true, h: (r) => fmtGio(r.phut), x: (r) => r.phut / 60 },
      { t: 'OK', k: 'ok', n: true }, { t: 'NG', k: 'ng', n: true }, { t: 'Tỷ lệ NG', k: 'tl', n: true, h: (r) => fmtPT(r.tl), x: (r) => r.tl }];
    if (loai === 'dung') return [...dau, { t: 'Dừng máy (phút)', k: 'may', n: true }, { t: 'Chờ việc (phút)', k: 'cho', n: true },
      { t: 'Tổng (giờ)', k: 'tong', n: true, v: (r) => r.may + r.cho, h: (r) => fmtGio(r.may + r.cho), x: (r) => (r.may + r.cho) / 60 }];
    return [...dau, { t: 'Giờ công', k: 'cong', n: true, h: (r) => fmtGio(r.cong), x: (r) => r.cong / 60 }];
  };
  // Chiều gộp dùng được cho tab đang xem
  const chieuCua = (loai) => Object.entries(CHIEU_CT).filter(([k, c]) => (k === 'loi' ? loai === 'gc' : c[loai]));

  function locTheo(k, v) {
    const ch = CHIEU_CT[k];
    const fn = k === 'loi'
      ? (r, loai) => loai === 'gc' && loiCua(r).some((l) => (l.loi_id ?? null) === (v ?? null))
      : (r, loai) => (ch[loai] ? ch[loai](r) === v : false);
    st.loc.push({ nhan: `${ch.t}: ${ch.hien(v)}`, fn });
    // Sau khi lọc, gộp tiếp theo chiều hợp lý tiếp theo, hoặc hiện từng dòng
    const tiep = { cong_nhan: 'ngay', may: 'cong_nhan', chi_tiet: 'nguyen_cong', nguyen_cong: 'cong_nhan', phieu: 'chi_tiet', loi: 'chi_tiet', ly_do: 'cong_nhan', ca: 'cong_nhan', trang_thai: '' }[k];
    st.gop = tiep && !st.loc.some((f) => f.nhan.startsWith(CHIEU_CT[tiep].t + ':')) ? tiep : '';
    if (!lay(st.tab).length) st.tab = ['gc', 'dung', 'bc'].find((t) => lay(t).length) || st.tab;
    if (st.gop && !chieuCua(st.tab).some(([x]) => x === st.gop)) st.gop = '';
    ve();
  }

  function ve() {
    const gc = lay('gc'), dung = lay('dung'), bc = lay('bc');
    const so3 = { gc: gc.length, dung: dung.length, bc: bc.length };
    const tabs = [['gc', 'Gia công'], ['dung', 'Dừng / chờ'], ['bc', 'Báo ca']].filter(([t]) => goc[t].length);
    if (st.gop && !chieuCua(st.tab).some(([x]) => x === st.gop)) st.gop = '';
    el.innerHTML = `<aside class="nct" role="dialog" aria-label="${esc(o.tieu)}">
      <div class="nct-dau">
        <div class="nct-tieu"><h3>${esc(o.tieu)}</h3>${o.phu ? `<p class="muted small">${esc(o.phu)}</p>` : ''}</div>
        <div class="row"><button class="btn nho" id="nct-excel">Tải Excel</button><button class="btn nho" id="nct-dong" title="Đóng (Esc)">✕</button></div>
      </div>
      ${st.loc.length ? `<div class="nct-loc">${st.loc.map((f, i) => `<span class="chip">${esc(f.nhan)}<button data-bo="${i}" title="Bỏ lọc này">×</button></span>`).join('')}
        <button class="btn nho" data-bo="all">Bỏ hết lọc</button></div>` : ''}
      ${tomTat(gc, dung, bc)}
      <div class="nct-dk hang-loc">
        ${tabs.length > 1 ? `<div class="tabs nho">${tabs.map(([t, n]) => `<button class="${st.tab === t ? 'on' : ''}" data-tab="${t}">${n} <span class="muted">${fmtSo(so3[t])}</span></button>`).join('')}</div>` : ''}
        <label class="f"><span>Gộp theo</span><select id="nct-gop"><option value="">Từng dòng</option>
          ${chieuCua(st.tab).map(([k, c]) => `<option value="${k}" ${st.gop === k ? 'selected' : ''}>${c.t}</option>`).join('')}</select></label>
        <label class="f grow"><span>Tìm trong danh sách</span><input type="search" id="nct-tim" value="${esc(st.tim)}" placeholder="Tên, mã, chi tiết, máy…"></label>
      </div>
      <p class="muted small nct-goi-y">${st.gop ? 'Bấm một nhóm để xem các dòng bên trong.' : 'Bấm một dòng để mở báo ca của dòng đó.'}</p>
      <div id="nct-bang"></div></aside>`;
    const ds = { gc, dung, bc }[st.tab];
    if (st.gop) {
      const doLon = (r) => (st.tab === 'gc' ? (st.gop === 'loi' ? r.ng : r.phut) : st.tab === 'dung' ? r.may + r.cho : r.cong);
      const nhom = gopNhom(st.tab, ds).sort((a, b) => (st.gop === 'ngay' ? String(a.k).localeCompare(String(b.k)) : doLon(b) - doLon(a) || b.dong - a.dong));
      veBang($('#nct-bang', el), cotNhom(st.tab), nhom, { rong: 'Không có dòng nào.', moDong: (r) => locTheo(st.gop, r.k) });
    } else {
      const cot = { gc: COT_CT_GC, dung: COT_CT_DUNG, bc: COT_CT_BC }[st.tab];
      veBang($('#nct-bang', el), cot, ds, { rong: 'Không có dòng nào.', moDong: (r) => { location.hash = '#/bao-ca/' + (st.tab === 'bc' ? r.id : r.bao_ca_id); } });
    }
    $('#nct-dong', el).onclick = dong;
    $$('[data-bo]', el).forEach((b) => { b.onclick = () => { if (b.dataset.bo === 'all') st.loc = []; else st.loc.splice(Number(b.dataset.bo), 1); ve(); }; });
    $$('[data-tab]', el).forEach((b) => { b.onclick = () => { st.tab = b.dataset.tab; ve(); }; });
    $('#nct-gop', el).onchange = (e) => { st.gop = e.target.value; ve(); };
    const tim = $('#nct-tim', el);
    tim.oninput = () => { st.tim = tim.value; const vt = tim.selectionStart; ve(); const t2 = $('#nct-tim', el); t2.focus(); t2.setSelectionRange(vt, vt); };
    $('#nct-excel', el).onclick = (e) => chay(e.currentTarget, async () => {
      const sheets = [];
      if (goc.gc.length) sheets.push({ ten: 'Gia cong', rows: rowsExcel(COT_CT_GC, gc) });
      if (goc.dung.length) sheets.push({ ten: 'Dung cho', rows: rowsExcel(COT_CT_DUNG, dung) });
      if (goc.bc.length) sheets.push({ ten: 'Bao ca', rows: rowsExcel(COT_CT_BC, bc) });
      if (st.gop) sheets.unshift({ ten: 'Theo ' + CHIEU_CT[st.gop].t, rows: rowsExcel(cotNhom(st.tab), gopNhom(st.tab, ds)) });
      await taiExcel(`Chi_tiet_${boDau(o.tieu).replace(/[^\w]+/g, '_').slice(0, 40)}.xlsx`, sheets);
    });
  }
  el.onclick = (e) => { if (e.target === el) dong(); };
  ve();
}
