/* App Báo ca – XN Khuôn gá · Báo cáo: 12 báo cáo, Excel, mẫu in BM-TL02 */
'use strict';

/* =====================================================================
   BÁO CÁO
   ===================================================================== */
const BAO_CAO = [
  { k: 'phieu-thang', nhom: 'Tháng', t: 'Phiếu báo ca tháng (BM-TL02)', mo: 'In phiếu báo ca theo mẫu BM-TL02 cho từng người, cả nhóm, tổ, hoặc lọc theo một máy.', quyen: () => true },
  { k: 'tong-hop-cn', nhom: 'Tháng', t: 'Tổng hợp tháng theo công nhân', mo: 'Mỗi người một dòng: ngày báo ca, giờ công, giờ máy, OK, NG, dừng/chờ. Dùng để tính lương.', quyen: () => laDuyet() },
  { k: 'kiem-tra', nhom: 'Tháng', t: 'Kiểm tra trước chốt kỳ', mo: 'Ngày chưa báo ca, báo ca chưa duyệt, yêu cầu sửa còn chờ trong tháng.', quyen: () => laQD() },
  { k: 'ngay', nhom: 'Hằng ngày', t: 'Báo cáo ngày', mo: 'Ai đã báo, ai chưa báo; OK, NG theo ca; NG và dừng máy trong ngày.', quyen: () => laDuyet() },
  { k: 'tien-do', nhom: 'Hằng ngày', t: 'Tiến độ phiếu giao việc', mo: 'Phiếu đang mở: SL giao, đã làm, còn lại theo từng nguyên công; quá hạn lên đầu.', quyen: () => laDuyet() },
  { k: 'giao-viec', nhom: 'Hằng ngày', t: 'Theo dõi giao việc', mo: 'Nguyên công đã giao cho ai, mỗi người đã làm bao nhiêu, còn thiếu bao nhiêu; xem theo việc, theo người, hoặc việc chưa giao người.', quyen: () => laDuyet() },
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

// Lọc theo một công nhân hoặc một máy: ít dòng, tải một lượt. Cả xí nghiệp: chia theo ngày, tải song song.
// soDoan: bảng nhỏ (báo ca, dừng máy) chia ít đoạn hơn để chỉ mất một lượt chờ
const layKhoang = (bang, cot, tu, den, nv, may = null, soDoan = 24) => {
  const loc = (x) => { if (nv) x = x.eq('nhan_vien_id', nv); if (may) x = x.eq('may_id', may); return x; };
  return nv || may
    ? layHet(() => loc(sb.from(bang).select(cot).gte('ngay_bao_ca', tu).lte('ngay_bao_ca', den)), { sapXep: theoNgayId })
    : layTheoNgay((a, b) => sb.from(bang).select(cot).gte('ngay_bao_ca', a).lte('ngay_bao_ca', b), tu, den, { soDoan });
};
const layGC = (tu, den, nv, may) => layKhoang('v_gia_cong', '*', tu, den, nv, may);
const layDung = (tu, den, nv, may) => layKhoang('v_dung', '*', tu, den, nv, may, 6);
const layBC = (tu, den) => layKhoang('bao_ca', 'id, nhan_vien_id, ngay_bao_ca, ca_id, gio_cong_phut, trang_thai', tu, den, null, null, 6);
// Bảng tổng cộng sẵn trên máy chủ (17_bao_cao_tong_may_chu.sql): chỉ báo ca đã duyệt, theo một chiều
const tongGC = async (tu, den, theo, nv = null) => ((await q(sb.rpc('bc_tong_gc', { p_tu: tu, p_den: den, p_theo: theo, p_nv: nv }))) || [])
  .map(([k1, k2, k3, lan, ok, ng, phut, soNgay, dmT, dmN]) => ({ k1, k2, k3, lan: so(lan), ok: so(ok), ng: so(ng), phut: so(phut), soNgay: so(soNgay), dmT: so(dmT), dmN: so(dmN) }));
// Danh sách nhân viên thuộc nhóm/tổ đang lọc (null = không lọc)
const nvTheoLoc = (mapNV) => { const L = LBC(); if (!L.nhom && !L.to) return null; return [...new Set([...S.dm.nv.map((n) => n.id), ...Object.keys(mapNV)])].filter((id) => hopNhomTo(id, mapNV)); };
// Chi tiết của một hàng báo cáo: chỉ tải khi bấm vào hàng đó
const layGCDuyet = (tu, den, loc) => layHet(() => loc(sb.from('v_gia_cong').select('*').gte('ngay_bao_ca', tu).lte('ngay_bao_ca', den).eq('trang_thai', 'da_duyet')), { sapXep: theoNgayId });
const layGCNhieuNV = async (tu, den, ids) => {
  const phan = []; for (let i = 0; i < ids.length; i += 60) phan.push(ids.slice(i, i + 60));
  return (await Promise.all(phan.map((x) => layGCDuyet(tu, den, (y) => y.in('nhan_vien_id', x))))).flat().sort(theoNgayId);
};
const layGCTheoBaoCa = async (ids) => {
  const phan = []; for (let i = 0; i < ids.length; i += 150) phan.push(ids.slice(i, i + 150));
  return (await Promise.all(phan.map((x) => layHet(() => sb.from('v_gia_cong').select('*').in('bao_ca_id', x))))).flat().sort(theoNgayId);
};
// Bấm một hàng: báo đang tải nếu chờ quá 0,3 giây, rồi mở ngăn chi tiết
async function moChiTietTai(tai) {
  const hen = setTimeout(() => toast('Đang tải chi tiết…'), 300);
  try { const o = await tai(); if (o) moChiTiet(o); } catch (e) { if (!e.daRoi) toast(thongBaoLoi(e), true); } finally { clearTimeout(hen); }
}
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

async function taiExcel(tenFile, sheets) {
  const XLSX = await napXLSX();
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
// Bảng dài chỉ vẽ trước BUOC_BANG hàng; sắp xếp, tổng, Excel và bản in vẫn tính trên toàn bộ dữ liệu.
// Khi hiện nhiều hơn, phần sau được chia thành từng khối 1.000 hàng (mỗi khối một bảng cùng độ rộng cột)
// với content-visibility: trình duyệt chỉ dàn trang khối đang nhìn thấy, nên hiện hàng chục nghìn hàng vẫn nhanh.
const BUOC_BANG = 500, KHOI_BANG = 1000;
const SO_SANH_CHU = new Intl.Collator('vi');
// chon: { khoa: (r) => khóa, da: Set các khóa đã chọn, doi: () => {} } → thêm cột ô chọn đầu bảng (các hàng cùng khóa chọn cùng nhau)
function veBang(el, cot, dong, { tong = null, rong = 'Không có dữ liệu trong kỳ.', moDong = null, chon = null } = {}) {
  let sx = null, giam = true, hien = BUOC_BANG, ds = [];
  if (chon) {
    cot = [{ t: 'Chọn', k: '__chon', chon: true, v: (r) => (chon.da.has(chon.khoa(r)) ? 1 : 0), x: () => '',
      h: (r) => `<input type="checkbox" class="chon-hang" data-k="${esc(chon.khoa(r))}" ${chon.da.has(chon.khoa(r)) ? 'checked' : ''} aria-label="Chọn">` }, ...cot];
  }
  const gt = (c, r) => (c.v ? c.v(r) : r[c.k]);
  const nhanCot = cot.map((c) => esc(c.t));
  // Cột mã, số phiếu, ngày, máy, nút: không xuống dòng (trên máy tính), nhường chỗ gãy cho cột tên sản phẩm, nội dung
  const khongGay = (c) => c.nw || ['ngay', 'han', 'phieu', 'so_phieu', 'soPhieu', 'may', 'ma_may', 'dongNhanh'].includes(c.k);
  const hang = (r, i) => `<tr ${moDong ? `class="dong-bam" data-i="${i}" title="Bấm để xem chi tiết"` : ''}>${cot.map((c, j) => `<td class="${c.n ? 'n' : ''}${j === 0 ? ' cot-dau' : ''}${khongGay(c) ? ' nw' : ''}" data-nhan="${nhanCot[j]}">${c.h ? c.h(r) : esc(c.n ? fmtSo(gt(c, r)) : gt(c, r))}</td>`).join('')}</tr>`;
  const hangTong = () => (tong && ds.length ? `<tr class="dong-tong">${cot.map((c, i) => `<td class="${c.n ? 'n' : ''}${i === 0 ? ' cot-dau' : ''}" data-nhan="${nhanCot[i]}">${i === 0 ? 'Tổng' : tong[c.k] !== undefined ? tong[c.k] : ''}</td>`).join('')}</tr>` : '');
  const ve = () => {
    ds = [...dong];
    if (sx !== null) {
      const c = cot[sx];
      ds.sort((a, b) => { const x = gt(c, a), y = gt(c, b); const r = c.n ? so(x) - so(y) : SO_SANH_CHU.compare(String(x ?? ''), String(y ?? '')); return giam ? -r : r; });
    }
    let n = Math.min(hien, ds.length); const dau = Math.min(n, BUOC_BANG);
    el.innerHTML = `<div class="scroll"><table class="t bang-bc${n > dau ? ' noi-tiep' : ''}"><tr>${cot.map((c, i) => (c.chon ? `<th class="o-chon-cot"><input type="checkbox" class="chon-tat" aria-label="Chọn tất cả" title="Chọn tất cả ${fmtSo(ds.length)} hàng đang lọc"></th>`
      : `<th class="${c.n ? 'n' : ''}" data-sx="${i}" title="Bấm để sắp xếp">${c.t}${sx === i ? (giam ? ' ↓' : ' ↑') : ''}</th>`)).join('')}</tr>
      ${ds.slice(0, dau).map(hang).join('') || `<tr class="dong-rong"><td colspan="${cot.length}" class="muted">${rong}</td></tr>`}
      ${n > dau ? '' : hangTong()}</table>${n > dau ? '<div class="khoi-sau"></div>' : ''}</div>
      ${ds.length > n ? `<div class="row bang-them"><span class="muted small">Đang hiện ${fmtSo(n)}/${fmtSo(ds.length)} hàng</span>
        <button class="btn nho" data-them="${n + BUOC_BANG * 4}">Hiện thêm ${fmtSo(Math.min(BUOC_BANG * 4, ds.length - n))} hàng</button>
        <button class="btn nho" data-them="${ds.length}">Hiện hết</button></div>` : ''}`;
    // Bảng rộng hơn khung thì thành dạng thẻ ngay (không chờ lượt xét chung), để các khối sau dựng đúng dạng
    vuaBang($('.scroll', el));
    const dangThe = !!$('table.dang-the', el);
    if (n > dau) {
      // Cố định độ rộng cột theo bảng đầu để các khối sau thẳng hàng (màn hình hẹp hiện dạng thẻ thì không cần)
      const bang = $('table', el);
      let kieu = '', cg = '';
      if (!matchMedia('(max-width: 640px)').matches && !dangThe) {
        const w = [...bang.rows[0].cells].map((o) => o.getBoundingClientRect().width);
        cg = `<colgroup>${w.map((x) => `<col style="width:${x}px">`).join('')}</colgroup>`;
        kieu = `table-layout:fixed;width:${bang.getBoundingClientRect().width}px`;
        bang.insertAdjacentHTML('afterbegin', cg); bang.style.cssText = kieu;
      }
      let cao = Math.max(20, (bang.getBoundingClientRect().height - bang.rows[0].getBoundingClientRect().height) / dau);
      // Trình duyệt không dàn được trang cao quá ~30 triệu điểm ảnh: màn hình hẹp (mỗi hàng là một thẻ cao) thì giới hạn số hàng
      const toiDa = Math.max(dau + KHOI_BANG, Math.floor(15e6 / cao / KHOI_BANG) * KHOI_BANG);
      const hetSo = n;
      if (n > toiDa) n = toiDa;
      // Mỗi khối chỉ dựng hàng khi sắp cuộn tới (trước đó là ô trống đúng chiều cao ước tính)
      const khoi = [];
      for (let i = dau; i < n; i += KHOI_BANG) {
        const j = Math.min(n, i + KHOI_BANG);
        khoi.push(`<div class="khoi-bang" data-tu="${i}" data-den="${j}" style="height:${Math.round(cao * (j - i))}px"></div>`);
      }
      const sau = $('.khoi-sau', el);
      sau.innerHTML = khoi.join('');
      if (hetSo > n) sau.insertAdjacentHTML('afterend', `<p class="muted small" style="padding:10px 12px">Màn hình này hiện tối đa ${fmtSo(n)}/${fmtSo(hetSo)} hàng. Dùng ô tìm, bộ lọc hoặc Tải Excel để xem phần còn lại.</p>`);
      const dung = (o) => {
        const i = Number(o.dataset.tu), j = Number(o.dataset.den);
        o.innerHTML = `<table class="t bang-bc${j < n ? ' noi-tiep' : ''}${bang.classList.contains('dang-the') ? ' dang-the' : ''}" style="${kieu}">${cg}${ds.slice(i, j).map((r, k) => hang(r, i + k)).join('')}${j < n ? '' : hangTong()}</table>`;
        const uoc = Math.round(cao * (j - i));
        // Khối ngoài vùng nhìn được trình duyệt bỏ qua dàn trang (content-visibility) và giữ chiều cao ước tính
        o.style.containIntrinsicSize = `auto ${uoc}px`; o.style.height = ''; o.classList.add('da-dung');
        if (chon) $$('.chon-hang', o).forEach((x) => { x.checked = chon.da.has(x.dataset.k); });
        // Khối đã dàn trang thật: lấy chiều cao thật để ước lượng lại các khối chưa dựng (cuộn không bị nhảy)
        const h = o.getBoundingClientRect().height;
        if (h > 0 && Math.abs(h - uoc) > 2 && Math.abs(h / (j - i) - cao) > 1) { cao = h / (j - i); $$('.khoi-bang:not(.da-dung)', sau).forEach((x) => { x.style.height = Math.round(cao * (x.dataset.den - x.dataset.tu)) + 'px'; }); }
      };
      dung($('.khoi-bang', sau));
      // Theo dõi cuộn: khối nào vào gần vùng nhìn thấy (±2.000 điểm ảnh) thì dựng
      let cho = false;
      const xet = () => {
        cho = false;
        if (!sau.isConnected) { removeEventListener('scroll', khiCuon, true); removeEventListener('resize', khiCuon); return; }
        const tren = -2000, duoi = innerHeight + 2000;
        $$('.khoi-bang:not(.da-dung)', sau).forEach((o) => { const r = o.getBoundingClientRect(); if (r.bottom > tren && r.top < duoi) dung(o); });
      };
      const khiCuon = () => { if (!cho) { cho = true; requestAnimationFrame(xet); } };
      addEventListener('scroll', khiCuon, { capture: true, passive: true }); addEventListener('resize', khiCuon);
      khiCuon();
    }
    $$('[data-them]', el).forEach((b) => { b.onclick = () => { hien = Number(b.dataset.them); ve(); }; });
    if (chon) capNhatTat();
    $$('[data-sx]', el).forEach((th) => { th.onclick = () => { const i = Number(th.dataset.sx); if (sx === i) giam = !giam; else { sx = i; giam = !!cot[i].n; } ve(); }; });
  };
  const capNhatTat = () => {
    const t = $('.chon-tat', el); if (!t) return;
    const khoa = new Set(ds.map(chon.khoa)); let n = 0; khoa.forEach((k) => { if (chon.da.has(k)) n++; });
    t.checked = n > 0 && n === khoa.size; t.indeterminate = n > 0 && n < khoa.size;
  };
  if (chon) el.onchange = (e) => {
    if (e.target.classList.contains('chon-tat')) { ds.forEach((r) => (e.target.checked ? chon.da.add(chon.khoa(r)) : chon.da.delete(chon.khoa(r)))); }
    else if (e.target.classList.contains('chon-hang')) { const k = e.target.dataset.k; if (e.target.checked) chon.da.add(String(k)); else chon.da.delete(String(k)); }
    else return;
    $$('.chon-hang', el).forEach((o) => { o.checked = chon.da.has(o.dataset.k); });
    capNhatTat(); if (chon.doi) chon.doi();
  };
  // Một bộ bắt sự kiện cho cả bảng thay vì gắn vào từng hàng; bấm vào ô chọn, nút hay liên kết thì không mở chi tiết
  if (moDong) el.onclick = (e) => { const tr = e.target.closest('tr[data-i]'); if (tr && el.contains(tr) && !e.target.closest('a, button, input, label')) moDong(ds[Number(tr.dataset.i)]); };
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
  // Tạo file Excel lớn mất vài giây: cho nút hiện đang chạy rồi mới tạo (để trình duyệt kịp vẽ vòng quay)
  $('#bc-excel').onclick = (e) => chay(e.currentTarget, async () => {
    if (!S.xuatExcel) { toast('Chưa có dữ liệu để tải', true); return; }
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
    await S.xuatExcel();
  });
  if ($('#bc-in')) $('#bc-in').onclick = () => { if (S.inPhieu) S.inPhieu(true); else toast('Chưa có dữ liệu để in', true); };
  if ($('#bc-xem-in')) $('#bc-xem-in').onclick = () => { if (S.inPhieu) S.inPhieu(false); else toast('Chưa có dữ liệu để in', true); };
  const f = { 'phieu-thang': bcPhieuThang, 'tong-hop-cn': bcTongHopCN, 'kiem-tra': bcKiemTra, ngay: bcNgay, 'tien-do': bcTienDo, 'giao-viec': bcGiaoViec, ng: bcNG,
    may: bcMay, dung: bcDung, nhom: bcNhom, 'nguyen-cong': bcNguyenCong, 'tra-cuu': bcTraCuu }[k];
  await f();
  // Quay lại từ báo ca/phiếu đã mở trong ngăn chi tiết: mở lại ngăn ở đúng trạng thái cũ
  const cu = S.nctCu;
  S.nctCu = null;
  if (cu && cu.hash === location.hash && Date.now() - cu.luc < 15 * 60e3) moChiTiet({ ...cu.o, _st: cu.st });
}

function menuBaoCao() {
  const nhom = [...new Set(BAO_CAO.map((b) => b.nhom))];
  $('#main').innerHTML = `<div class="dau-trang"><div><h1>Báo cáo</h1>
      <p class="phu-de">Số liệu lấy từ báo ca và phiếu giao việc. Chỉ tính báo ca đã duyệt, trừ báo cáo ngày và phiếu báo ca tháng (có ghi rõ dòng chưa duyệt).</p></div></div>
    <div class="cac-nhom-bc">${nhom.map((g) => `<section><h2>${esc(g)}</h2><div class="luoi-bc">${BAO_CAO.filter((b) => b.nhom === g && b.quyen()).map((b, i) => `
      <a class="card click the-bc" href="${b.link || '#/bao-cao/' + b.k}"><span class="so-bc">${BAO_CAO.indexOf(b) + 1}</span>
        <b>${esc(b.t)}</b><span class="muted small">${esc(b.mo)}</span></a>`).join('')}</div></section>`).join('')}</div>`;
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
  // Đổi bộ lọc: lần tải trước (nếu chưa xong) tự dừng, chỉ lần tải mới nhất được hiện; lỗi thì báo ngay trong vùng báo cáo
  const doi = () => {
    luuLBC(); S.luot = (S.luot || 0) + 1;
    Promise.resolve(nap()).catch((e) => { if (e && e.daRoi) return; console.error(e); const nd = $('#bc-nd'); if (nd) nd.innerHTML = `<div class="loi">${esc(thongBaoLoi(e))}</div>`; });
  };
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
  const chonNV = duyet ? `<label class="f"><span>Công nhân</span><select id="l-nv" class="tim"><option value="">Tất cả (theo nhóm, tổ đang chọn)</option>
      ${S.dm.nv.filter((n) => n.vai_tro.includes('cong_nhan')).map((n) => `<option value="${n.id}" ${n.id === L.nv ? 'selected' : ''}>${esc(n.ma_nv)} · ${esc(n.ho_ten)}</option>`).join('')}</select></label>` : '';
  const chonMay = `<label class="f"><span>Máy</span><select id="l-may" class="tim"><option value="">Tất cả máy</option>
      ${S.dm.may.map((m) => `<option value="${m.id}" ${String(m.id) === String(L.may || '') ? 'selected' : ''}>${esc(m.ma_may)} · ${esc(m.ten_may)}</option>`).join('')}</select></label>`;
  veBoLoc('thang', nap, { nhomTo: duyet, them: chonNV + chonMay, ganThem: (doi) => {
    if ($('#l-nv')) $('#l-nv').onchange = () => { L.nv = $('#l-nv').value; doi(); };
    $('#l-may').onchange = () => { L.may = $('#l-may').value; doi(); };
  } });
  async function nap() {
    $('#bc-nd').innerHTML = '<div class="loading">Đang tải…</div>';
    const tu = L.thang + '-01', den = cuoiThang(L.thang);
    const nv = duyet ? L.nv || null : S.me.id;
    const may = L.may ? Number(L.may) : null;
    const [gc, dung, mapNV] = await Promise.all([layGC(tu, den, nv, may), layDung(tu, den, nv, may), nhomTaiNgay(den)]);
    const ids = [...new Set([...gc, ...dung].map((x) => x.nhan_vien_id))].filter((id) => nv || hopNhomTo(id, mapNV));
    const nguoi = ids.map((id) => S.dm.nv.find((n) => n.id === id) || { id, ma_nv: '', ho_ten: '' }).sort((a, b) => a.ma_nv.localeCompare(b.ma_nv));
    if (!nguoi.length) { $('#bc-nd').innerHTML = `<div class="card muted">Không có báo ca nào${may ? ' trên máy ' + esc(maMay(may)) : ''} trong tháng này.</div>`; S.xuatExcel = null; return; }
    const [y, m] = L.thang.split('-');
    const theoNV = (ds) => { const m = new Map(); for (const x of ds) { if (!m.has(x.nhan_vien_id)) m.set(x.nhan_vien_id, []); m.get(x.nhan_vien_id).push(x); } return m; };
    const gcNV = theoNV(gc), dungNV = theoNV(dung), daCo = new Map();
    const dongCua = (id) => daCo.get(id) || daCo.set(id, [
      ...(gcNV.get(id) || []).map((g) => ({ ngay: g.ngay_bao_ca, th: 0, sp: g.ten_san_pham, nd: `${g.chi_tiet} – ${g.ten_nguyen_cong}`, may: g.ma_may,
        sl: g.sl_giao, ngayPhieu: g.ngay_lap, soPhieu: g.so_phieu, dm: g.tg_dinh_muc_phut, ok: g.sl_ok, ng: g.sl_ng, bb: g.so_bien_ban, loi: g.sl_ng ? fmtNgCT(g.ng_chi_tiet) : '', tg: g.phut_may, xn: xacNhanTC(g), bc: g.bao_ca_id, tt: g.trang_thai, nv: id })),
      ...(dungNV.get(id) || []).map((d) => ({ ngay: d.ngay_bao_ca, th: 1, sp: '', nd: `${d.loai === 'dung_may' ? 'Dừng máy' : 'Chờ việc'}: ${d.ly_do}${d.ghi_chu ? ' (' + d.ghi_chu + ')' : ''} – ${d.phut} phút`,
        may: d.ma_may || '', xn: xacNhanTC(d), bc: d.bao_ca_id, tt: d.trang_thai, nv: id })),
    ].sort((a, b) => (a.ngay < b.ngay ? -1 : a.ngay > b.ngay ? 1 : a.th - b.th))).get(id);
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
    S.inPhieu = (inLuon) => moVungIn(nguoi.map(trang).join(''), `Phiếu báo ca tháng ${m}/${y}${may ? ' · máy ' + maMay(may) : ''} · ${nguoi.length} phiếu`, inLuon);
    S.xuatExcel = () => taiExcel(`Phieu_bao_ca_${L.thang}${may ? '_' + maMay(may).replace(/[^\w-]+/g, '_') : ''}.xlsx`, nguoi.map((n) => {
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
    const [bc, tongNV, dung, mapNV] = await Promise.all([layBC(tu, den), tongGC(tu, den, 'nv'), layDung(tu, den), nhomTaiNgay(den)]);
    const gcNV = new Map(tongNV.map((x) => [x.k1, x]));
    const ids = new Set([...bc.map((b) => b.nhan_vien_id), ...S.dm.nv.filter(laLD).map((n) => n.id)]);
    const dong = [...ids].filter((id) => hopNhomTo(id, mapNV)).map((id) => {
      const n = S.dm.nv.find((x) => x.id === id) || { ma_nv: '', ho_ten: '' }, x = mapNV[id] || {};
      const b = bc.filter((r) => r.nhan_vien_id === id), bd = b.filter((r) => r.trang_thai === 'da_duyet');
      const g = gcNV.get(String(id)) || { phut: 0, ok: 0, ng: 0 };
      const d = dung.filter((r) => r.nhan_vien_id === id && r.trang_thai === 'da_duyet');
      return { id, ma: n.ma_nv, ten: n.ho_ten, nhom: tenNhom(x.nhom_id), to: tenTo(x.to_id), hs: x.he_so ? Number(x.he_so) : null,
        ngay: bd.length, cong: bd.reduce((s, r) => s + r.gio_cong_phut, 0), may: g.phut,
        ok: g.ok, ng: g.ng, dung: d.reduce((s, r) => s + r.phut, 0), cho: b.length - bd.length };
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
    const coMat = new Set(dong.map((r) => r.id));
    const demTT = (tt) => bc.filter((b) => b.trang_thai === tt && coMat.has(b.nhan_vien_id)).length;
    const chiTiet = [['cho_duyet', 'chờ duyệt'], ['nhap', 'còn nháp (công nhân chưa gửi)'], ['tra_lai', 'bị trả lại chưa gửi lại']]
      .map(([tt, ten]) => [demTT(tt), tt, ten]).filter(([n]) => n)
      .map(([n, tt, ten]) => `<a href="javascript:void 0" class="lien-ket" data-xem-tt="${tt}" title="Bấm để xem danh sách">${fmtSo(n)} ${ten}</a>`).join(', ');
    $('#bc-nd').innerHTML = `${t('cho') ? `<div class="canh-bao small">Còn ${t('cho')} báo ca chưa duyệt trong tháng: ${chiTiet}. Số liệu bên dưới chưa tính các báo ca này.
      Số ở mục Duyệt chỉ đếm báo ca đã gửi lên đang chờ duyệt (mọi tháng) cộng yêu cầu sửa.</div>` : ''}<p class="muted small goi-y-bam">Bấm vào một dòng để xem chi tiết.</p><div id="bc-bang"></div>`;
    // Bấm vào từng loại chưa duyệt: mở danh sách đúng các báo ca đó (bấm tiếp để mở từng báo ca)
    $$('[data-xem-tt]').forEach((a) => { a.onclick = () => moChiTietTai(async () => {
      const tt = a.dataset.xemTt, bcs = bc.filter((b) => b.trang_thai === tt && coMat.has(b.nhan_vien_id)), ids = new Set(bcs.map((b) => b.id));
      return { tieu: `Báo ca ${TRANG_THAI[tt].toLowerCase()} · tháng ${L.thang.slice(5)}/${L.thang.slice(0, 4)}`, phu: `${fmtSo(bcs.length)} báo ca · bấm một dòng để mở báo ca đó`,
        gop: '', tab: 'bc', bc: bcs, gc: await layGCTheoBaoCa([...ids]), dung: dung.filter((d) => ids.has(d.bao_ca_id)) };
    }); });
    veBang($('#bc-bang'), cot, dong, { tong: { ngay: fmtSo(t('ngay')), cong: fmtGio(t('cong')), may: fmtGio(t('may')), ok: fmtSo(t('ok')), ng: fmtSo(t('ng')), dung: fmtGio(t('dung')), cho: fmtSo(t('cho')) },
      moDong: (r) => moChiTietTai(async () => ({ tieu: `${r.ma} · ${r.ten}`, phu: `Tháng ${L.thang.slice(5)}/${L.thang.slice(0, 4)} · gia công, dừng/chờ: báo ca đã duyệt; tab Báo ca: mọi trạng thái`, gop: 'ngay',
        gc: await layGCDuyet(tu, den, (x) => x.eq('nhan_vien_id', r.id)), dung: dung.filter((d) => d.nhan_vien_id === r.id && d.trang_thai === 'da_duyet'), bc: bc.filter((b) => b.nhan_vien_id === r.id) })) });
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
      return { caId: c.id, ca: c.ten, nguoi: b.length, ok: tong(g, 'sl_ok'), ng: tong(g, 'sl_ng'), may: tong(g, 'phut_may'), dung: tong(d, 'phut') };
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
      <div class="luoi-khoi"><section><div class="row" style="justify-content:space-between;align-items:flex-end"><h2>Theo ca</h2><button class="btn nho" id="b-tat-ca">Xem toàn bộ chi tiết trong ngày</button></div><div id="b-ca"></div></section>
      <section><h2>Chưa báo ca (${chuaBao.length})</h2>
      <div class="card">${chuaBao.map((n) => `<span class="the-ten">${esc(n.ma_nv)} · ${esc(n.ho_ten)}</span>`).join('') || '<span class="muted">Tất cả LĐ đã báo ca.</span>'}</div></section>
      <section class="rong"><h2>NG trong ngày (${ngDs.length})</h2><div id="b-ng"></div></section>
      <section class="rong"><h2>Dừng máy, chờ việc (${dL.length})</h2><div id="b-dung"></div></section></div>`;
    const cotCa = [{ t: 'Ca', k: 'ca' }, { t: 'Số người', k: 'nguoi', n: true }, { t: 'OK', k: 'ok', n: true }, { t: 'NG', k: 'ng', n: true },
      { t: 'Giờ máy', k: 'may', n: true, h: (r) => fmtGio(r.may), x: (r) => r.may / 60 }, { t: 'Dừng/chờ (giờ)', k: 'dung', n: true, h: (r) => fmtGio(r.dung), x: (r) => r.dung / 60 }];
    const ctNgay = (tieu, locCa) => moChiTiet({ tieu, phu: `Ngày ${ngayVN(ngay)} · mọi trạng thái báo ca`, gop: 'cong_nhan',
      gc: gcL.filter((g) => !locCa || g.ca_id === locCa), dung: dL.filter((d) => !locCa || d.ca_id === locCa), bc: bcL.filter((b) => !locCa || b.ca_id === locCa) });
    veBang($('#b-ca'), cotCa, theoCa, { rong: 'Chưa có báo ca nào.', moDong: (r) => ctNgay(`Ca ${r.ca}`, r.caId) });
    $('#b-tat-ca').onclick = () => ctNgay('Toàn bộ ngày ' + ngayVN(ngay));
    const cotNG = [{ t: 'Công nhân', k: 'nhan_vien_id', v: (r) => tenNV(r.nhan_vien_id) }, { t: 'Sản phẩm', k: 'ten_san_pham' }, { t: 'Chi tiết', k: 'chi_tiet' },
      { t: 'Nguyên công', k: 'ten_nguyen_cong' }, { t: 'Máy', k: 'ma_may' }, { t: 'OK', k: 'sl_ok', n: true }, { t: 'NG', k: 'sl_ng', n: true },
      { t: 'Nguyên nhân lỗi', k: 'ng_chi_tiet', v: (r) => fmtNgCT(r.ng_chi_tiet) }, { t: 'Số biên bản', k: 'so_bien_ban' },
      { t: 'Trạng thái', k: 'trang_thai', v: (r) => TRANG_THAI[r.trang_thai], h: (r) => badge(r.trang_thai) }];
    veBang($('#b-ng'), cotNG, ngDs, { rong: 'Không có NG.', moDong: (r) => { location.hash = '#/bao-ca/' + r.bao_ca_id; } });
    const cotD = [{ t: 'Công nhân', k: 'nhan_vien_id', v: (r) => tenNV(r.nhan_vien_id) }, { t: 'Loại', k: 'loai', v: (r) => (r.loai === 'dung_may' ? 'Dừng máy' : 'Chờ việc') },
      { t: 'Máy', k: 'ma_may' }, { t: 'Lý do', k: 'ly_do' }, { t: 'Ghi chú', k: 'ghi_chu' }, { t: 'Phút', k: 'phut', n: true }];
    veBang($('#b-dung'), cotD, dL, { rong: 'Không có.', moDong: (r) => { location.hash = '#/bao-ca/' + r.bao_ca_id; } });
    S.xuatExcel = () => taiExcel(`Bao_cao_ngay_${ngay}.xlsx`, [{ ten: 'Theo ca', rows: rowsExcel(cotCa, theoCa) },
      { ten: 'Chua bao ca', rows: [['Mã NV', 'Họ tên', 'Nhóm'], ...chuaBao.map((n) => [n.ma_nv, n.ho_ten, tenNhom((mapNV[n.id] || {}).nhom_id)])] },
      { ten: 'NG', rows: rowsExcel(cotNG, ngDs) }, { ten: 'Dung may cho viec', rows: rowsExcel(cotD, dL) }]);
  }
  await nap();
}

/* ---------- 4. Tiến độ phiếu giao việc ---------- */
async function bcTienDo() {
  // Lấy toàn bộ việc đang mở một lần (gọn nhẹ, chia 4 phần gọi song song), rồi lọc, tìm, sắp xếp, tính tổng ngay trên máy
  const st = { chiTre: false, anXong: true, tim: '', tat: [], phieuMo: 0, chon: new Set() };
  const qd = laQD();
  $('#bc-loc').innerHTML = `<div class="hang-loc"><label class="f grow"><span>Tìm</span><input type="search" id="l-tim" placeholder="Số phiếu, KH lệnh, sản phẩm, chi tiết, nguyên công… (không cần dấu)"></label>
    <label class="o-chon"><input type="checkbox" class="chk" id="l-tre"> Chỉ việc quá hạn hoặc còn ≤ 7 ngày</label>
    <label class="o-chon"><input type="checkbox" class="chk" id="l-xong" checked> Ẩn nguyên công đã đủ số</label></div>`;
  const hn = homNay(), han7 = congNgay(hn, 7);
  const tenNCMap = new Map(S.dm.nc.map((n) => [n.id, n.ten]));
  const SO_PHAN = 4;
  const tai = async () => {
    const phan = await Promise.all(Array.from({ length: SO_PHAN }, (_, k) => q(sb.rpc('tien_do_tat_ca', { p_phan: k, p_so_phan: SO_PHAN }))));
    const dm = new Map(); const hang = [];
    phan.forEach((x) => { if (!x) return; if (x.phieu_mo != null) st.phieuMo = x.phieu_mo; x.d.forEach((d) => dm.set(d[0], d)); });
    phan.forEach((x) => { if (!x) return; x.h.forEach(([did, ncId, tt, ok, ng, cho]) => {
      const [, pid, phieu, lenh, han, khan, sp, ct, sl, gc] = dm.get(did);
      const nc = ncId ? tenNCMap.get(ncId) || '—' : 'Chưa có báo ca';
      hang.push({ did, pid, phieu, lenh: lenh || '', han, khan, sp, ct, ncId, nc, tt, sl: so(sl), ok: so(ok), ng: so(ng), cho: so(cho),
        con: so(sl) - so(ok) - so(ng) - so(cho), tim: boDau(`${phieu} ${lenh || ''} ${gc || ''} ${sp} ${ct} ${nc}`) });
    }); });
    hang.sort((a, b) => (b.khan - a.khan) || (a.han == null) - (b.han == null) || (a.han < b.han ? -1 : a.han > b.han ? 1 : 0)
      || (a.phieu < b.phieu ? -1 : a.phieu > b.phieu ? 1 : 0) || a.did - b.did || a.tt - b.tt);
    st.tat = hang;
  };
  const loc = () => {
    const tu = boDau(st.tim).split(' ').filter(Boolean);
    return st.tat.filter((r) => (!st.anXong || r.con > 0) && (!st.chiTre || (r.han && r.han <= han7)) && tu.every((w) => r.tim.includes(w)));
  };
  const cot = [
    { t: 'Phiếu', k: 'phieu', h: (r) => `<a href="#/phieu/${r.pid}">${esc(r.phieu)}</a>${r.lenh || r.khan ? `<div class="muted small">${r.lenh ? `KH ${esc(r.lenh)}` : ''}${r.khan ? ' <span class="badge khan_cap">Khẩn</span>' : ''}</div>` : ''}` },
    { t: 'Hạn', k: 'han', h: (r) => (r.han ? `<span style="${r.han < hn ? 'color:var(--do);font-weight:700' : ''}">${ngayVN(r.han)}</span>` : ''), x: (r) => (r.han ? ngayVN(r.han) : '') },
    { t: 'Sản phẩm – chi tiết', k: 'ct', v: (r) => `${r.sp} – ${r.ct}`, h: (r) => `${esc(r.ct)}<div class="muted small">${esc(r.sp)}</div>` },
    { t: 'Nguyên công', k: 'nc' }, { t: 'SL giao', k: 'sl', n: true }, { t: 'OK', k: 'ok', n: true }, { t: 'NG', k: 'ng', n: true }, { t: 'Chờ duyệt', k: 'cho', n: true },
    { t: 'Còn lại', k: 'con', n: true, h: (r) => `<b>${fmtSo(r.con)}</b>` },
    { t: 'Xong', k: 'xong', n: true, v: (r) => (r.sl ? (r.ok + r.ng) / r.sl : 0), h: (r) => `${fmtPT(r.sl ? (r.ok + r.ng) / r.sl : 0)}${thanh(r.sl ? (r.ok + r.ng) / r.sl : 0)}`, x: (r) => (r.sl ? (r.ok + r.ng) / r.sl : 0) },
    ...(qd ? [{ t: '', k: 'dongNhanh', x: () => '', v: () => '', h: (r) => `<button class="btn nho do" data-dong-nhanh="${r.did}" title="Đóng dòng công việc này (mọi nguyên công)" aria-label="Đóng dòng công việc này">Đóng</button>` }] : []),
  ];
  const thanhChon = () => {
    const el = $('#td-chon'); if (!el) return;
    const n = st.chon.size;
    el.classList.toggle('hide', !n);
    el.innerHTML = n ? `<span>Đã chọn <b>${fmtSo(n)}</b> dòng công việc</span><button class="btn nho do" id="td-dong-chon">Đóng ${fmtSo(n)} dòng đã chọn</button><button class="btn nho" id="td-bo-chon">Bỏ chọn</button>` : '';
    if (n) { $('#td-dong-chon').onclick = (e) => dongDong([...st.chon].map(Number), e.target); $('#td-bo-chon').onclick = () => { st.chon.clear(); ve(); }; }
  };
  // Đóng dòng: công nhân không báo ca vào dòng đó được nữa (mở lại trong màn hình phiếu nếu cần)
  async function dongDong(ids, nut) {
    if (nut && (nut.dataset.dangHoi || nut.dataset.dangChay)) return; // bấm liên tiếp: chỉ mở một hộp hỏi
    if (nut) nut.dataset.dangHoi = '1';
    try { await dongDongThat(ids, nut); } finally { if (nut) delete nut.dataset.dangHoi; }
  }
  async function dongDongThat(ids, nut) {
    const ten = ids.length === 1 ? (() => { const r = st.tat.find((x) => x.did === ids[0]); return r ? `<b>${esc(r.phieu)} · ${esc(r.ct)}</b>` : 'dòng này'; })() : `<b>${fmtSo(ids.length)} dòng</b> công việc đã chọn`;
    if (!(await hoi('Đóng dòng', `Đóng ${ten}? Công nhân sẽ không báo ca vào ${ids.length === 1 ? 'dòng này' : 'các dòng này'} được nữa. Có thể mở lại trong màn hình phiếu.`, 'Đóng dòng', true))) return;
    await chay(nut, async () => {
      for (let i = 0; i < ids.length; i += 200) await q(sb.from('dong_cong_viec').update({ trang_thai: 'dong' }).in('id', ids.slice(i, i + 200)));
      const bo = new Set(ids); st.tat = st.tat.filter((r) => !bo.has(r.did)); ids.forEach((d) => st.chon.delete(String(d)));
      S.dongMo = null; toast(`Đã đóng ${fmtSo(ids.length)} dòng`); ve();
    });
  }
  const ve = () => {
    const ds = loc();
    const phieu = new Set(ds.map((r) => r.pid)), tre = new Set(ds.filter((r) => r.han && r.han < hn).map((r) => r.pid));
    $('#bc-nd').innerHTML = `<div class="the-so"><div class="o-so"><span>Phiếu đang mở</span><b>${fmtSo(st.phieuMo)}</b></div>
        <div class="o-so"><span>Phiếu đang hiện</span><b>${fmtSo(phieu.size)}</b></div><div class="o-so ${tre.size ? 'xau' : ''}"><span>Phiếu quá hạn</span><b>${fmtSo(tre.size)}</b></div>
        <div class="o-so"><span>Còn lại (tổng SL)</span><b>${fmtSo(ds.reduce((s, r) => s + r.con, 0))}</b></div></div>
      <p class="muted small goi-y-bam">${fmtSo(ds.length)} hàng phù hợp. Bấm vào một hàng để xem từng lần báo ca của việc đó.${qd ? ' Tích ô đầu hàng để chọn nhiều dòng rồi đóng một lần.' : ''}</p>
      ${qd ? '<div class="row thanh-chon hide" id="td-chon"></div>' : ''}<div id="bc-bang"></div>`;
    veBang($('#bc-bang'), cot, ds, { rong: 'Không có việc phù hợp.',
      chon: qd ? { khoa: (r) => String(r.did), da: st.chon, doi: thanhChon } : null,
      moDong: async (r) => {
        let x = sb.from('v_gia_cong').select('*').eq('dong_cv_id', r.did);
        if (r.ncId) x = x.eq('nguyen_cong_id', r.ncId);
        const gc = await q(x.order('ngay_bao_ca').order('id'));
        if (!gc.length) { toast('Chưa có báo ca nào cho việc này'); return; }
        moChiTiet({ tieu: `${r.phieu} · ${r.ct}${r.ncId ? ' · ' + r.nc : ''}`, phu: `${r.sp} · SL giao ${fmtSo(r.sl)} · mọi trạng thái báo ca, từ trước đến nay`, gop: '', gc });
      } });
    if (qd) $('#bc-bang').addEventListener('click', (e) => { const b = e.target.closest('[data-dong-nhanh]'); if (b) dongDong([Number(b.dataset.dongNhanh)], b); });
    thanhChon();
    S.xuatExcel = () => taiExcel(`Tien_do_phieu_${hn}.xlsx`, [{ ten: 'Tien do', rows: rowsExcel(cot.filter((c) => c.k !== 'dongNhanh'), ds), cols: [14, 11, 40, 18, 8, 8, 8, 9, 8, 8] }]);
  };
  let hen = null;
  $('#l-tim').oninput = (e) => { clearTimeout(hen); hen = setTimeout(() => { st.tim = e.target.value.trim(); ve(); }, 250); };
  $('#l-tre').onchange = (e) => { st.chiTre = e.target.checked; ve(); };
  $('#l-xong').onchange = (e) => { st.anXong = e.target.checked; ve(); };
  $('#bc-nd').innerHTML = '<div class="loading">Đang tải toàn bộ việc đang mở…</div>';
  await tai();
  ve();
}

/* ---------- Theo dõi giao việc ---------- */
// Mọi phân việc trên phiếu đang mở (theo_doi_giao_viec, chia 4 phần gọi song song); lọc, tìm, cộng ngay trên máy.
// Đã làm = OK + NG của báo ca đã duyệt; Chờ duyệt tách riêng; Thiếu = giao − đã làm (không âm).
async function bcGiaoViec() {
  const st = S.locGV || (S.locGV = { tim: '', nv: '', to: '', chiThieu: true, theo: 'viec' });
  if (st.theo === 'chua') return bcChuaGiao(st);
  const tenNCMap = new Map(S.dm.nc.map((n) => [n.id, n.ten]));
  const hn = homNay();
  $('#bc-loc').innerHTML = `<div class="hang-loc">
    <label class="f grow"><span>Tìm</span><input type="search" id="l-tim" value="${esc(st.tim)}" placeholder="Số phiếu, KH lệnh, sản phẩm, chi tiết, nguyên công, người làm… (không cần dấu)"></label>
    <label class="f"><span>Người làm</span><select id="l-gv-nv" class="tim"><option value="">Tất cả</option>${dsCN().map((n) => `<option value="${n.id}" ${n.id === st.nv ? 'selected' : ''}>${esc(n.ma_nv)} · ${esc(n.ho_ten)}</option>`).join('')}</select></label>
    ${S.dm.to.length ? `<label class="f"><span>Tổ</span><select id="l-gv-to"><option value="">Tất cả tổ</option>${S.dm.to.map((x) => `<option value="${x.id}" ${String(x.id) === st.to ? 'selected' : ''}>${esc(x.ten)}</option>`).join('')}</select></label>` : ''}
    <label class="f"><span>Xem theo</span><select id="l-gv-theo"><option value="viec">Từng việc</option><option value="nguoi" ${st.theo === 'nguoi' ? 'selected' : ''}>Từng người</option><option value="chua">Việc chưa giao người</option></select></label>
    <label class="o-chon"><input type="checkbox" class="chk" id="l-gv-thieu" ${st.chiThieu ? 'checked' : ''}> Chỉ việc còn thiếu</label></div>
    <div class="nhac-in"><span id="gv-in-chu" class="muted small">Phiếu việc in cho công nhân: mỗi người một phiếu, cuối ca quét mã QR để báo ca.</span>
      <button class="btn" id="gv-in-nut">In phiếu việc</button></div>`;
  $('#gv-in-nut').onclick = (e) => chay(e.target, () => moInPhieuViec());
  // Nhắc in lại: người có việc mới/đổi số lượng chưa in, hoặc việc đã thôi giao sau lần in (không chặn bảng chính)
  sb.rpc('nhac_in_lai').then(({ data: nh }) => {
    const el = $('#gv-in-chu'); if (!el || !nh || !nh.nguoi) return;
    el.className = 'small chu-vang';
    el.innerHTML = `<b>${fmtSo(nh.nguoi)} người</b> có việc mới hoặc thay đổi chưa in${nh.bo ? ` (trong đó ${fmtSo(nh.bo)} người có việc đã thôi giao, tờ cũ còn ghi)` : ''} — nên in lại phiếu việc.`;
  });
  const SO_PHAN = 4;
  $('#bc-nd').innerHTML = '<div class="loading">Đang tải phân việc trên các phiếu đang mở…</div>';
  const phan = await Promise.all(Array.from({ length: SO_PHAN }, (_, k) => q(sb.rpc('theo_doi_giao_viec', { p_phan: k, p_so_phan: SO_PHAN }))));
  const dm = new Map(); const tat = [];
  phan.forEach((x) => { if (x) x.d.forEach((d) => dm.set(d[0], d)); });
  phan.forEach((x) => { if (!x) return; x.h.forEach(([did, ncId, nv, giao, ok, ng, cho]) => {
    const [, pid, phieu, lenh, han, khan, sp, ct, sl] = dm.get(did) || [];
    const n = S.dm.nv.find((z) => z.id === nv) || { ma_nv: '', ho_ten: '—' };
    const da = so(ok) + so(ng);
    tat.push({ did, pid, phieu, lenh: lenh || '', han, khan, sp, ct, sl: so(sl), ncId, nc: tenNCMap.get(ncId) || '—', nv, ma: n.ma_nv, ten: n.ho_ten, toId: n.to_id,
      giao: so(giao), ok: so(ok), ng: so(ng), cho: so(cho), da, thieu: Math.max(0, so(giao) - da), ngoai: !so(giao),
      tim: boDau(`${phieu} ${lenh || ''} ${sp} ${ct} ${tenNCMap.get(ncId) || ''} ${n.ma_nv} ${n.ho_ten}`).toLowerCase() });
  }); });
  tat.sort((a, b) => (b.khan - a.khan) || (a.han == null) - (b.han == null) || (a.han < b.han ? -1 : a.han > b.han ? 1 : 0)
    || (a.phieu < b.phieu ? -1 : a.phieu > b.phieu ? 1 : 0) || a.did - b.did || a.ncId - b.ncId || b.giao - a.giao);
  const loc = () => {
    const tu = boDau(st.tim).toLowerCase().split(/\s+/).filter(Boolean);
    return tat.filter((r) => (!st.nv || r.nv === st.nv) && (!st.to || String(r.toId || '') === st.to)
      && (!st.chiThieu || r.thieu > 0) && tu.every((w) => r.tim.includes(w)));
  };
  const cotViec = [
    { t: 'Phiếu', k: 'phieu', h: (r) => `<a href="#/phieu/${r.pid}">${esc(r.phieu)}</a>${r.lenh || r.khan ? `<div class="muted small">${r.lenh ? `KH ${esc(r.lenh)}` : ''}${r.khan ? ' <span class="badge khan_cap">Khẩn</span>' : ''}</div>` : ''}` },
    { t: 'Hạn', k: 'han', h: (r) => (r.han ? `<span style="${r.han < hn ? 'color:var(--do);font-weight:700' : ''}">${ngayVN(r.han)}</span>` : ''), x: (r) => (r.han ? ngayVN(r.han) : '') },
    { t: 'Sản phẩm – chi tiết', k: 'ct', v: (r) => `${r.sp} – ${r.ct}`, h: (r) => `${esc(r.ct)}<div class="muted small">${esc(r.sp)} · SL dòng ${fmtSo(r.sl)}</div>` },
    { t: 'Nguyên công', k: 'nc' },
    { t: 'Người làm', k: 'ten', v: (r) => `${r.ten} (${r.ma})`, h: (r) => `${esc(r.ten)} <span class="muted small">${esc(r.ma)}</span>${r.ngoai ? '<div class="small" style="color:var(--vang)">Làm ngoài phân việc</div>' : ''}` },
    { t: 'Giao', k: 'giao', n: true }, { t: 'OK', k: 'ok', n: true }, { t: 'NG', k: 'ng', n: true }, { t: 'Chờ duyệt', k: 'cho', n: true },
    { t: 'Thiếu', k: 'thieu', n: true, h: (r) => (r.thieu ? `<b style="color:var(--do)">${fmtSo(r.thieu)}</b>` : '<span class="muted">0</span>') },
    { t: 'Xong', k: 'xong', n: true, v: (r) => (r.giao ? r.da / r.giao : 0), h: (r) => (r.giao ? `${fmtPT(r.da / r.giao)}${thanh(r.da / r.giao)}` : ''), x: (r) => (r.giao ? r.da / r.giao : '') },
  ];
  const cotNguoi = [
    { t: 'Mã NV', k: 'ma', nw: true }, { t: 'Họ tên', k: 'ten' }, { t: 'Tổ', k: 'to' },
    { t: 'Số việc', k: 'soViec', n: true }, { t: 'Giao', k: 'giao', n: true }, { t: 'OK', k: 'ok', n: true }, { t: 'NG', k: 'ng', n: true },
    { t: 'Chờ duyệt', k: 'cho', n: true }, { t: 'Thiếu', k: 'thieu', n: true, h: (r) => (r.thieu ? `<b style="color:var(--do)">${fmtSo(r.thieu)}</b>` : '<span class="muted">0</span>') },
    { t: 'Việc quá hạn còn thiếu', k: 'treHan', n: true, h: (r) => (r.treHan ? `<b style="color:var(--do)">${fmtSo(r.treHan)}</b>` : '<span class="muted">0</span>') },
    { t: 'Xong', k: 'xong', n: true, v: (r) => (r.giao ? (r.ok + r.ng) / r.giao : 0), h: (r) => (r.giao ? `${fmtPT((r.ok + r.ng) / r.giao)}${thanh((r.ok + r.ng) / r.giao)}` : ''), x: (r) => (r.giao ? (r.ok + r.ng) / r.giao : '') },
  ];
  const tenTo2 = (id) => (S.dm.to.find((x) => x.id === id) || {}).ten || '';
  const ve = () => {
    const ds = loc();
    const tong = { giao: 0, ok: 0, ng: 0, cho: 0, thieu: 0 };
    ds.forEach((r) => { tong.giao += r.giao; tong.ok += r.ok; tong.ng += r.ng; tong.cho += r.cho; tong.thieu += r.thieu; });
    const soNguoi = new Set(ds.filter((r) => r.giao).map((r) => r.nv)).size;
    const tre = ds.filter((r) => r.thieu && r.han && r.han < hn).length;
    $('#bc-nd').innerHTML = `<div class="the-so so-lon"><div class="o-so"><span>Việc đang hiện</span><b>${fmtSo(ds.length)}</b></div>
        <div class="o-so"><span>Người được giao</span><b>${fmtSo(soNguoi)}</b></div>
        <div class="o-so"><span>Tổng giao</span><b>${fmtSo(tong.giao)}</b></div>
        <div class="o-so"><span>Đã làm (duyệt)</span><b>${fmtSo(tong.ok + tong.ng)}</b></div>
        <div class="o-so ${tong.thieu ? 'xau' : 'tot'}"><span>Còn thiếu</span><b>${fmtSo(tong.thieu)}</b></div>
        <div class="o-so ${tre ? 'xau' : ''}"><span>Việc quá hạn còn thiếu</span><b>${fmtSo(tre)}</b></div></div>
      <p class="muted small goi-y-bam">${tat.length ? (st.theo === 'nguoi' ? 'Bấm vào một người để xem từng việc của người đó.' : 'Bấm vào một hàng để xem từng lần báo ca của người đó ở việc này.') : 'Chưa có nguyên công nào được giao đích danh trên các phiếu đang mở. Giao việc ở màn hình chi tiết phiếu (nút "Phân việc") hoặc khi tạo phiếu.'}</p>
      <div id="bc-bang"></div>`;
    if (st.theo === 'nguoi') {
      const m = new Map();
      ds.forEach((r) => {
        const x = m.get(r.nv) || m.set(r.nv, { nv: r.nv, ma: r.ma, ten: r.ten, to: tenTo2(r.toId), soViec: 0, giao: 0, ok: 0, ng: 0, cho: 0, thieu: 0, treHan: 0 }).get(r.nv);
        if (r.giao) x.soViec++;
        x.giao += r.giao; x.ok += r.ok; x.ng += r.ng; x.cho += r.cho; x.thieu += r.thieu;
        if (r.thieu && r.han && r.han < hn) x.treHan++;
      });
      const dsN = [...m.values()].sort((a, b) => b.thieu - a.thieu || a.ma.localeCompare(b.ma));
      veBang($('#bc-bang'), cotNguoi, dsN, { rong: 'Không có phân việc phù hợp.', tong: { giao: fmtSo(tong.giao), ok: fmtSo(tong.ok), ng: fmtSo(tong.ng), cho: fmtSo(tong.cho), thieu: fmtSo(tong.thieu) },
        moDong: (r) => { st.nv = r.nv; st.theo = 'viec'; bcGiaoViec(); } });
      S.xuatExcel = () => taiExcel(`Giao_viec_theo_nguoi_${hn}.xlsx`, [{ ten: 'Theo nguoi', rows: rowsExcel(cotNguoi, dsN), cols: [9, 24, 14, 8, 8, 8, 8, 9, 8, 10, 8] }]);
    } else {
      veBang($('#bc-bang'), cotViec, ds, { rong: 'Không có phân việc phù hợp.', tong: { giao: fmtSo(tong.giao), ok: fmtSo(tong.ok), ng: fmtSo(tong.ng), cho: fmtSo(tong.cho), thieu: fmtSo(tong.thieu) },
        moDong: async (r) => {
          const gc = await q(sb.from('v_gia_cong').select('*').eq('dong_cv_id', r.did).eq('nguyen_cong_id', r.ncId).eq('nhan_vien_id', r.nv).order('ngay_bao_ca').order('id'));
          if (!gc.length) { toast('Người này chưa báo ca việc này'); return; }
          moChiTiet({ tieu: `${r.phieu} · ${r.ct} · ${r.nc}`, phu: `${r.ten} (${r.ma}) · giao ${fmtSo(r.giao)} · mọi trạng thái báo ca`, gop: '', gc });
        } });
      S.xuatExcel = () => taiExcel(`Giao_viec_${hn}.xlsx`, [{ ten: 'Giao viec', rows: rowsExcel(cotViec, ds), cols: [14, 11, 40, 18, 24, 8, 8, 8, 9, 8, 8] }]);
    }
  };
  let hen = null;
  $('#l-tim').oninput = (e) => { clearTimeout(hen); hen = setTimeout(() => { st.tim = e.target.value.trim(); ve(); }, 250); };
  $('#l-gv-nv').onchange = (e) => { st.nv = e.target.value; ve(); };
  if ($('#l-gv-to')) $('#l-gv-to').onchange = (e) => { st.to = e.target.value; ve(); };
  $('#l-gv-theo').onchange = (e) => { st.theo = e.target.value; if (st.theo === 'chua') bcGiaoViec(); else ve(); };
  $('#l-gv-thieu').onchange = (e) => { st.chiThieu = e.target.checked; ve(); };
  ve();
}

/* ---------- Việc chưa giao người ----------
   Nguyên công còn phải làm trên phiếu đang mở mà chưa giao cho ai, hoặc tổng số chia cho người < SL giao (giao thiếu).
   Còn lại = SL giao − đã duyệt − đang chờ duyệt. Bấm một hàng mở thẳng hộp Phân việc của dòng; lưu xong danh sách tải lại.
   Dòng không có danh sách nguyên công (không phân việc được) tách riêng ở cuối, bấm để mở phiếu bổ sung nguyên công. */
async function bcChuaGiao(st) {
  st.locCG ??= '';
  const tenNCMap = new Map(S.dm.nc.map((n) => [n.id, n.ten]));
  const hn = homNay(), han3 = congNgay(hn, 3);
  const LOC = [['', 'Tất cả', () => true], ['khan', 'Khẩn cấp', (r) => r.khan], ['qua', 'Quá hạn', (r) => r.han && r.han < hn],
    ['sap', 'Sắp đến hạn', (r) => r.han && r.han >= hn && r.han <= han3], ['chua', 'Chưa giao ai', (r) => !r.chia], ['thieu', 'Giao thiếu', (r) => r.chia > 0]];
  $('#bc-loc').innerHTML = `<div class="hang-loc">
    <label class="f grow"><span>Tìm</span><input type="search" id="l-tim" value="${esc(st.tim)}" placeholder="Số phiếu, KH lệnh, sản phẩm, chi tiết, nguyên công… (không cần dấu)"></label>
    <label class="f"><span>Xem theo</span><select id="l-gv-theo"><option value="viec">Từng việc</option><option value="nguoi">Từng người</option><option value="chua" selected>Việc chưa giao người</option></select></label></div>
    <div class="nhanh-loc loc-cg">${LOC.map(([k]) => `<button class="btn nho" data-loc-cg="${k}"></button>`).join('')}</div>`;
  const SO_PHAN = 4;
  $('#bc-nd').innerHTML = '<div class="loading">Đang tìm việc chưa giao người trên các phiếu đang mở…</div>';
  const phan = await Promise.all(Array.from({ length: SO_PHAN }, (_, k) => q(sb.rpc('viec_chua_giao', { p_phan: k, p_so_phan: SO_PHAN }))));
  const dm = new Map(); const tat = []; const khongDs = [];
  phan.forEach((x) => { if (x) x.d.forEach((d) => dm.set(d[0], d)); });
  const thongTin = ([did, pid, phieu, lenh, han, khan, sp, ct, sl]) => ({ did, pid, phieu, lenh: lenh || '', han, khan, sp, ct, sl: so(sl) });
  dm.forEach((d) => { if (!d[9]) { const r = thongTin(d); r.tim = boDau(`${r.phieu} ${r.lenh} ${r.sp} ${r.ct}`).toLowerCase(); khongDs.push(r); } });
  phan.forEach((x) => { if (!x) return; x.h.forEach(([did, ncId, tt, chia, soNguoi, da, cho]) => {
    const r = thongTin(dm.get(did) || []);
    const nc = tenNCMap.get(ncId) || '—';
    Object.assign(r, { ncId, tt: so(tt), nc, chia: so(chia), soNguoi: so(soNguoi), chuaChia: r.sl - so(chia), da: so(da), cho: so(cho),
      con: Math.max(0, r.sl - so(da) - so(cho)), tim: boDau(`${r.phieu} ${r.lenh} ${r.sp} ${r.ct} ${nc}`).toLowerCase() });
    tat.push(r);
  }); });
  const thuTu = (a, b) => (b.khan - a.khan) || (a.han == null) - (b.han == null) || (a.han < b.han ? -1 : a.han > b.han ? 1 : 0)
    || (a.phieu < b.phieu ? -1 : a.phieu > b.phieu ? 1 : 0) || a.did - b.did || (a.tt ?? 0) - (b.tt ?? 0);
  tat.sort(thuTu); khongDs.sort(thuTu);
  const hopTim = (r) => boDau(st.tim).toLowerCase().split(/\s+/).filter(Boolean).every((w) => r.tim.includes(w));
  const loc = () => { const f = LOC.find((l) => l[0] === st.locCG) || LOC[0]; return tat.filter((r) => f[2](r) && hopTim(r)); };
  const oPhieu = (r) => `<a href="#/phieu/${r.pid}">${esc(r.phieu)}</a>${r.lenh || r.khan ? `<div class="muted small">${r.lenh ? `KH ${esc(r.lenh)}` : ''}${r.khan ? ' <span class="badge khan_cap">Khẩn</span>' : ''}</div>` : ''}`;
  const oHan = (r) => (r.han ? `<span style="${r.han < hn ? 'color:var(--do);font-weight:700' : ''}">${ngayVN(r.han)}</span>` : '');
  const cot = [
    { t: 'Phiếu', k: 'phieu', h: oPhieu },
    { t: 'Hạn', k: 'han', h: oHan, x: (r) => (r.han ? ngayVN(r.han) : '') },
    { t: 'Sản phẩm – chi tiết', k: 'ct', v: (r) => `${r.sp} – ${r.ct}`, h: (r) => `${esc(r.ct)}<div class="muted small">${esc(r.sp)}</div>` },
    { t: 'Nguyên công', k: 'nc', h: (r) => `${r.tt}. ${esc(r.nc)}` },
    { t: 'SL giao', k: 'sl', n: true },
    { t: 'Đã chia cho người', k: 'chia', n: true, h: (r) => (r.chia ? `${fmtSo(r.chia)}<div class="muted small">${r.soNguoi} người</div>` : '<span class="muted">0</span>') },
    { t: 'Chưa chia', k: 'chuaChia', n: true, h: (r) => `<b style="color:var(--do)">${fmtSo(r.chuaChia)}</b><div class="small" style="color:var(--${r.chia ? 'vang' : 'do'})">${r.chia ? 'giao thiếu' : 'chưa giao ai'}</div>` },
    { t: 'Đã làm (duyệt)', k: 'da', n: true }, { t: 'Chờ duyệt', k: 'cho', n: true }, { t: 'Còn lại', k: 'con', n: true },
    { t: '', k: 'nut', x: () => '', h: () => '<span class="btn nho">Phân việc</span>' },
  ];
  const cotKhongDs = [
    { t: 'Phiếu', k: 'phieu', h: oPhieu }, { t: 'Hạn', k: 'han', h: oHan, x: (r) => (r.han ? ngayVN(r.han) : '') },
    { t: 'Sản phẩm – chi tiết', k: 'ct', v: (r) => `${r.sp} – ${r.ct}`, h: (r) => `${esc(r.ct)}<div class="muted small">${esc(r.sp)}</div>` },
    { t: 'SL giao', k: 'sl', n: true }, { t: '', k: 'nut', x: () => '', h: () => '<span class="btn nho">Mở phiếu</span>' },
  ];
  const moPV = async (r) => {
    const [d, pvs] = await Promise.all([
      q(sb.from('dong_cong_viec').select('id, chi_tiet, ten_san_pham, sl_giao, dong_cv_nguyen_cong(nguyen_cong_id, thu_tu, tg_dinh_muc_phut)').eq('id', r.did).single()),
      q(sb.from('phan_viec').select('id, dong_cv_id, nguyen_cong_id, nhan_vien_id, sl_giao').eq('dong_cv_id', r.did))]);
    moPhanViec(d, pvs);
  };
  const ve = () => {
    const ds = loc(), kd = khongDs.filter(hopTim);
    $$('[data-loc-cg]').forEach((b) => {
      const l = LOC.find((z) => z[0] === b.dataset.locCg);
      b.classList.toggle('on', l[0] === st.locCG);
      b.textContent = `${l[1]} (${fmtSo(tat.filter((r) => l[2](r) && hopTim(r)).length)})`;
    });
    const tre = ds.filter((r) => r.han && r.han < hn).length;
    $('#bc-nd').innerHTML = `<div class="the-so so-lon"><div class="o-so ${ds.length ? 'xau' : 'tot'}"><span>Nguyên công chưa giao đủ</span><b>${fmtSo(ds.length)}</b></div>
        <div class="o-so"><span>Chưa giao ai</span><b>${fmtSo(ds.filter((r) => !r.chia).length)}</b></div>
        <div class="o-so"><span>Giao thiếu</span><b>${fmtSo(ds.filter((r) => r.chia).length)}</b></div>
        <div class="o-so"><span>Số cái chưa chia</span><b>${fmtSo(ds.reduce((s, r) => s + r.chuaChia, 0))}</b></div>
        <div class="o-so ${tre ? 'xau' : ''}"><span>Trong đó quá hạn</span><b>${fmtSo(tre)}</b></div></div>
      <p class="muted small goi-y-bam">${tat.length ? 'Bấm vào một hàng để phân việc cho cả dòng đó. Giao đủ số thì hàng tự biến mất. Khẩn cấp và quá hạn ở trên cùng.' : 'Mọi nguyên công còn phải làm trên các phiếu đang mở đều đã giao đủ người.'}</p>
      <div id="bc-bang"></div>
      ${kd.length ? `<h2 style="margin-top:18px">Dòng chưa có danh sách nguyên công <span class="muted small">${fmtSo(kd.length)} dòng · không phân việc được, bấm để mở phiếu và bổ sung nguyên công</span></h2><div id="bc-bang-2"></div>` : ''}`;
    veBang($('#bc-bang'), cot, ds, { rong: tat.length ? 'Không có việc nào khớp tìm kiếm hoặc bộ lọc.' : 'Không còn việc nào chưa giao.', moDong: (r) => chay(null, () => moPV(r)) });
    if (kd.length) veBang($('#bc-bang-2'), cotKhongDs, kd, { moDong: (r) => { location.hash = `#/phieu/${r.pid}`; } });
    S.xuatExcel = () => taiExcel(`Viec_chua_giao_${hn}.xlsx`, [{ ten: 'Chua giao nguoi', rows: rowsExcel(cot.filter((c) => c.k !== 'nut'), ds), cols: [14, 11, 40, 18, 8, 10, 10, 10, 9, 8] },
      ...(kd.length ? [{ ten: 'Dong chua co NC', rows: rowsExcel(cotKhongDs.filter((c) => c.k !== 'nut'), kd), cols: [14, 11, 40, 8] }] : [])]);
  };
  let hen = null;
  $('#l-tim').oninput = (e) => { clearTimeout(hen); hen = setTimeout(() => { st.tim = e.target.value.trim(); ve(); }, 250); };
  $('#l-gv-theo').onchange = (e) => { st.theo = e.target.value; bcGiaoViec(); };
  $$('[data-loc-cg]').forEach((b) => { b.onclick = () => { st.locCG = b.dataset.locCg; ve(); }; });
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
    // Chỉ tải các dòng có NG (ít); số OK theo từng nhóm và tổng OK lấy từ bảng tổng cộng sẵn trên máy chủ
    const [mapNV, bu] = await Promise.all([nhomTaiNgay(L.den), q(sb.rpc('ng_chua_giao_bu'))]);
    const nvLoc = nvTheoLoc(mapNV);
    const theoSrv = { chi_tiet: 'chi_tiet', nguyen_cong: 'nguyen_cong', may: 'may', cong_nhan: 'nv', ngay: 'ngay', nguyen_nhan: 'ngay' }[L.theoNG];
    const [ngAll, tongSrv] = await Promise.all([
      layTheoNgay((a, b) => sb.from('v_gia_cong').select('*').gte('ngay_bao_ca', a).lte('ngay_bao_ca', b).eq('trang_thai', 'da_duyet').gt('sl_ng', 0), L.tu, L.den, { soDoan: 4 }),
      L.loiNG ? Promise.resolve([]) : tongGC(L.tu, L.den, theoSrv, nvLoc)]);
    L.loiNG ||= '';
    const khopLoi = (x) => !L.loiNG || (L.loiNG === 'chua' ? !x.loi_id : String(x.loi_id) === L.loiNG);
    // Khi chỉ xem một nguyên nhân: mỗi dòng chỉ tính phần NG của nguyên nhân đó
    const gc = ngAll.filter((g) => hopNhomTo(g.nhan_vien_id, mapNV))
      .filter((g) => !L.loiNG || loiCua(g).some(khopLoi))
      .map((g) => (L.loiNG ? { ...g, ng_chi_tiet: loiCua(g).filter(khopLoi), sl_ng: loiCua(g).filter(khopLoi).reduce((s2, x) => s2 + x.sl, 0) } : g));
    // Khóa nhóm của một dòng chi tiết và của một hàng bảng tổng phải giống nhau
    const KHOA = {
      chi_tiet: { dong: (g) => `${g.ten_san_pham}\u0001${g.chi_tiet}`, tong: (x) => `${x.k1}\u0001${x.k2}`, ten: (g) => `${g.ten_san_pham} – ${g.chi_tiet}`,
        loc: (g) => (y) => y.eq('ten_san_pham', g.ten_san_pham).eq('chi_tiet', g.chi_tiet) },
      nguyen_cong: { dong: (g) => g.ten_nguyen_cong, tong: (x) => x.k1, ten: (g) => g.ten_nguyen_cong, loc: (g) => (y) => y.eq('ten_nguyen_cong', g.ten_nguyen_cong) },
      may: { dong: (g) => String(g.may_id), tong: (x) => x.k1, ten: (g) => `${g.ma_may} · ${g.ten_may}`, loc: (g) => (y) => y.eq('may_id', g.may_id) },
      cong_nhan: { dong: (g) => String(g.nhan_vien_id), tong: (x) => x.k1, ten: (g) => `${maNV(g.nhan_vien_id)} · ${tenNV(g.nhan_vien_id)}`, loc: (g) => (y) => y.eq('nhan_vien_id', g.nhan_vien_id) },
      ngay: { dong: (g) => g.ngay_bao_ca, tong: (x) => x.k1, ten: (g) => g.ngay_bao_ca, loc: (g) => (y) => y.eq('ngay_bao_ca', g.ngay_bao_ca) },
    }[L.theoNG];
    const okTong = new Map(KHOA ? tongSrv.map((x) => [KHOA.tong(x), x.ok]) : []);
    const m = new Map();
    if (KHOA) gc.forEach((g) => {
      const k = KHOA.dong(g); const x = m.get(k) || { ten: KHOA.ten(g), mau: g, ok: 0, ng: 0, bb: new Set(), loi: new Map(), rows: [] };
      x.rows.push(g);
      x.ok += g.sl_ok; x.ng += g.sl_ng; if (g.so_bien_ban) x.bb.add(g.so_bien_ban);
      loiCua(g).forEach((l) => { const t = l.loi_id ? tenLoi(l.loi_id) : 'Chưa ghi'; x.loi.set(t, (x.loi.get(t) || 0) + l.sl); });
      m.set(k, x);
    });
    // Không lọc nguyên nhân: OK của nhóm gồm cả các dòng chỉ có OK (lấy từ máy chủ)
    if (!L.loiNG) m.forEach((x, k) => { if (okTong.has(k)) x.ok = okTong.get(k); });
    const dong = [...m.values()].filter((x) => x.ng > 0).map((x) => ({ ...x, tl: x.ok + x.ng ? x.ng / (x.ok + x.ng) : 0, bbs: [...x.bb].join(', '),
      loiTxt: [...x.loi].sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join('; ') })).sort((a, b) => b.ng - a.ng || SO_SANH_CHU.compare(a.ten, b.ten));
    const tOk = L.loiNG ? gc.reduce((s, g) => s + g.sl_ok, 0) : tongSrv.reduce((s, x) => s + x.ok, 0);
    const tNg = gc.reduce((s, g) => s + g.sl_ng, 0);
    const mL = new Map();
    gc.filter((g) => g.sl_ng > 0).forEach((g) => {
      (g.ng_chi_tiet && g.ng_chi_tiet.length ? g.ng_chi_tiet : [{ loi_id: null, sl: g.sl_ng }]).forEach((x) => {
        const k = x.loi_id ? tenLoi(x.loi_id) : 'Chưa ghi nguyên nhân';
        const o = mL.get(k) || { ten: k, loiId: x.loi_id ?? null, lan: 0, ng: 0, ct: new Map(), nc: new Map(), rows: [] };
        o.rows.push(g);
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
      <div class="luoi-khoi">${L.theoNG === 'nguyen_nhan' ? '' : '<section><h2>NG theo nguyên nhân lỗi</h2><div id="b0"></div></section>'}
      <section class="rong cuoi"><h2>NG theo ${THEO_NG[L.theoNG].toLowerCase()}</h2><div id="b1"></div></section>
      <section class="${L.theoNG === 'nguyen_nhan' ? 'rong' : ''}"><h2>NG chưa giao bù (mọi thời điểm)</h2><div id="b2"></div></section></div>`;
    const ctLoi = (r) => moChiTiet({ tieu: `NG: ${r.ten}`, phu: `${kyChu()} · báo ca đã duyệt`, gop: 'chi_tiet', gc: r.rows });
    const ctNhom = (r) => moChiTietTai(async () => ({ tieu: `${THEO_NG[L.theoNG]}: ${L.theoNG === 'ngay' ? ngayVN(r.ten) : r.ten}`,
      phu: `${kyChu()} · báo ca đã duyệt${L.loiNG ? '' : ' · gồm cả dòng chỉ có OK'}`, gop: 'loi',
      gc: L.loiNG ? r.rows : (await layGCDuyet(L.tu, L.den, KHOA.loc(r.mau))).filter((g) => hopNhomTo(g.nhan_vien_id, mapNV)) }));
    if ($('#b0')) veBang($('#b0'), cotLoi, theoLoi, { rong: 'Không có NG trong kỳ.', moDong: ctLoi });
    veBang($('#b1'), cot, dongBang, { rong: 'Không có NG trong kỳ.', moDong: L.theoNG === 'nguyen_nhan' ? ctLoi : ctNhom });
    const cotBu = [{ t: 'Chi tiết', k: 'ct', h: (r) => `${esc(r.ct)}<div class="muted small">${esc(r.sp)}</div>` }, { t: 'Phiếu', k: 'phieu' }, { t: 'NG đã duyệt', k: 'ng_duyet', n: true },
      { t: 'Đã giao bù', k: 'da_giao_bu', n: true }, { t: 'Còn phải bù', k: 'con_phai_bu', n: true, h: (r) => `<b>${fmtSo(r.con_phai_bu)}</b>` }];
    veBang($('#b2'), cotBu, buDs, { rong: 'Không còn NG nào chưa giao bù.', moDong: async (r) => {
      const gcBu = (await q(sb.from('v_gia_cong').select('*').eq('dong_cv_id', r.dong_cv_id).gt('sl_ng', 0).order('ngay_bao_ca'))).filter((g) => g.trang_thai === 'da_duyet');
      moChiTiet({ tieu: `NG chưa giao bù: ${r.ct}`, phu: `${r.sp} · phiếu ${r.phieu} · còn phải bù ${fmtSo(r.con_phai_bu)}`, gop: '', gc: gcBu });
    } });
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
    const [tongMay, dAll] = await Promise.all([tongGC(L.tu, L.den, 'may'), layDung(L.tu, L.den)]);
    const gcMay = new Map(tongMay.map((x) => [Number(x.k1), x]));
    const dung = dAll.filter((d) => d.trang_thai === 'da_duyet' && d.loai === 'dung_may');
    const den = L.den > homNay() ? homNay() : L.den;
    const soNgay = Math.max(1, soNgayGiua(L.tu, den));
    const nguong = so(S.dm.ch.nguong_gio_cong_phut) || 480;
    const dong = S.dm.may.filter((m) => (m.dang_dung || gcMay.has(m.id)) && (!L.nhom || String(m.nhom_id || '') === L.nhom)).map((m) => {
      const g = gcMay.get(m.id) || { soNgay: 0, phut: 0, ok: 0 }, d = dung.filter((x) => x.may_id === m.id);
      const chay = g.phut;
      return { id: m.id, ma: m.ma_may, ten: m.ten_may, nhom: tenNhom(m.nhom_id), ngay: g.soNgay, chay, dung: d.reduce((s, x) => s + x.phut, 0),
        ok: g.ok, tl: chay / (soNgay * nguong) };
    }).sort((a, b) => b.tl - a.tl);
    const khongChay = dong.filter((r) => !r.chay).length;
    const cot = [{ t: 'Mã máy', k: 'ma' }, { t: 'Tên máy', k: 'ten' }, { t: 'Nhóm', k: 'nhom' }, { t: 'Ngày có báo ca', k: 'ngay', n: true },
      { t: 'Giờ chạy', k: 'chay', n: true, h: (r) => fmtGio(r.chay), x: (r) => r.chay / 60 }, { t: 'Giờ dừng', k: 'dung', n: true, h: (r) => fmtGio(r.dung), x: (r) => r.dung / 60 },
      { t: 'OK', k: 'ok', n: true }, { t: 'Tỷ lệ sử dụng', k: 'tl', n: true, h: (r) => `${fmtPT(r.tl)}${thanh(r.tl)}`, x: (r) => r.tl }];
    $('#bc-nd').innerHTML = `<div class="the-so"><div class="o-so"><span>Số máy</span><b>${dong.length}</b></div><div class="o-so ${khongChay ? 'xau' : ''}"><span>Máy không chạy trong kỳ</span><b>${khongChay}</b></div>
        <div class="o-so"><span>Tổng giờ chạy</span><b>${fmtGio(dong.reduce((s, r) => s + r.chay, 0))}</b></div><div class="o-so"><span>Tổng giờ dừng</span><b>${fmtGio(dong.reduce((s, r) => s + r.dung, 0))}</b></div></div>
      <p class="muted small">${kyChu()} · ${soNgay} ngày × ${fmtSo(nguong)} phút (ngưỡng giờ làm việc/ngày) = 100%. Chỉ tính báo ca đã duyệt. Lọc nhóm theo nhóm gắn với máy. Bấm một máy để xem mọi việc đã làm trên máy đó.</p><div id="bc-bang"></div>`;
    veBang($('#bc-bang'), cot, dong, { moDong: (r) => moChiTietTai(async () => ({ tieu: `Máy ${r.ma} · ${r.ten}`, phu: `${kyChu()} · báo ca đã duyệt`, gop: 'ngay',
      gc: await layGCDuyet(L.tu, L.den, (x) => x.eq('may_id', r.id)), dung: dung.filter((d) => d.may_id === r.id) })) });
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
    ds.forEach((d) => { const x = m.get(d.ly_do) || { ly: d.ly_do, lan: 0, may: 0, cho: 0, rows: [] }; x.rows.push(d); x.lan++; if (d.loai === 'dung_may') x.may += d.phut; else x.cho += d.phut; m.set(d.ly_do, x); });
    const dong = [...m.values()].map((x) => ({ ...x, tong: x.may + x.cho, tl: tong ? (x.may + x.cho) / tong : 0 })).sort((a, b) => b.tong - a.tong);
    const cot = [{ t: 'Lý do', k: 'ly' }, { t: 'Số lần', k: 'lan', n: true }, { t: 'Dừng máy (phút)', k: 'may', n: true }, { t: 'Chờ việc (phút)', k: 'cho', n: true },
      { t: 'Tổng (giờ)', k: 'tong', n: true, h: (r) => `<b>${fmtGio(r.tong)}</b>`, x: (r) => r.tong / 60 }, { t: 'Tỷ trọng', k: 'tl', n: true, h: (r) => `${fmtPT(r.tl)}${thanh(r.tl, 'vang')}`, x: (r) => r.tl }];
    const cotCT = [{ t: 'Ngày', k: 'ngay_bao_ca', h: (r) => ngayVN(r.ngay_bao_ca) }, { t: 'Công nhân', k: 'nhan_vien_id', v: (r) => tenNV(r.nhan_vien_id) },
      { t: 'Loại', k: 'loai', v: (r) => (r.loai === 'dung_may' ? 'Dừng máy' : 'Chờ việc') }, { t: 'Máy', k: 'ma_may' }, { t: 'Lý do', k: 'ly_do' }, { t: 'Ghi chú', k: 'ghi_chu' }, { t: 'Phút', k: 'phut', n: true }];
    $('#bc-nd').innerHTML = `<div class="the-so"><div class="o-so"><span>Tổng thời gian mất</span><b>${fmtGio(tong)} giờ</b></div><div class="o-so"><span>Số lần</span><b>${ds.length}</b></div>
        <div class="o-so"><span>Lý do nhiều nhất</span><b>${esc(dong[0]?.ly || '—')}</b></div></div>
      <p class="muted small">${kyChu()} · chỉ tính báo ca đã duyệt.</p><div class="luoi-khoi"><section><h2>Theo lý do</h2><div id="b1"></div></section><section><h2>Chi tiết</h2><div id="b2"></div></section></div>`;
    veBang($('#b1'), cot, dong, { moDong: (r) => moChiTiet({ tieu: `Lý do: ${r.ly}`, phu: `${kyChu()} · báo ca đã duyệt`, gop: 'cong_nhan', dung: r.rows }) });
    veBang($('#b2'), cotCT, ds, { moDong: (r) => { location.hash = '#/bao-ca/' + r.bao_ca_id; } });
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
    const [bc, gc, dung, gcTr, mapNV] = await Promise.all([layBC(L.tu, L.den), tongGC(L.tu, L.den, 'nv'), layDung(L.tu, L.den), tongGC(tuTr, denTr, 'nv'), nhomTaiNgay(L.den)]);
    const ten = (id) => { const x = mapNV[id] || {}; return L.mucNhom === 'to' ? tenTo(x.to_id) || 'Chưa xếp tổ' : tenNhom(x.nhom_id) || 'Chưa xếp nhóm'; };
    const m = new Map();
    const lay = (k) => { if (!m.has(k)) m.set(k, { ten: k, nguoi: new Set(), cong: 0, may: 0, ok: 0, ng: 0, dung: 0, mayTr: 0, nvGc: [], rDung: [], rBc: [] }); return m.get(k); };
    bc.filter((b) => b.trang_thai === 'da_duyet').forEach((b) => { const x = lay(ten(b.nhan_vien_id)); x.nguoi.add(b.nhan_vien_id); x.cong += b.gio_cong_phut; x.rBc.push(b); });
    gc.forEach((g) => { const x = lay(ten(g.k1)); x.may += g.phut; x.ok += g.ok; x.ng += g.ng; x.nvGc.push(g.k1); });
    dung.filter((d) => d.trang_thai === 'da_duyet').forEach((d) => { const x = lay(ten(d.nhan_vien_id)); x.dung += d.phut; x.rDung.push(d); });
    gcTr.forEach((g) => { lay(ten(g.k1)).mayTr += g.phut; });
    const dong = [...m.values()].map((x) => ({ ...x, nguoi: x.nguoi.size, tl: x.ok + x.ng ? x.ng / (x.ok + x.ng) : 0, doi: x.mayTr ? (x.may - x.mayTr) / x.mayTr : null })).sort((a, b) => b.may - a.may);
    const cot = [{ t: L.mucNhom === 'to' ? 'Tổ' : 'Nhóm', k: 'ten' }, { t: 'Số người', k: 'nguoi', n: true },
      { t: 'Giờ công', k: 'cong', n: true, h: (r) => fmtGio(r.cong), x: (r) => r.cong / 60 }, { t: 'Giờ máy', k: 'may', n: true, h: (r) => fmtGio(r.may), x: (r) => r.may / 60 },
      { t: 'OK', k: 'ok', n: true }, { t: 'NG', k: 'ng', n: true }, { t: 'Tỷ lệ NG', k: 'tl', n: true, h: (r) => fmtPT(r.tl), x: (r) => r.tl },
      { t: 'Dừng/chờ (giờ)', k: 'dung', n: true, h: (r) => fmtGio(r.dung), x: (r) => r.dung / 60 },
      { t: 'Giờ máy kỳ trước', k: 'mayTr', n: true, h: (r) => fmtGio(r.mayTr), x: (r) => r.mayTr / 60 },
      { t: 'Thay đổi', k: 'doi', n: true, h: (r) => (r.doi === null ? '' : `<span style="color:var(--${r.doi < 0 ? 'do' : 'luc'})">${r.doi > 0 ? '+' : ''}${fmtPT(r.doi)}</span>`), x: (r) => r.doi ?? '' }];
    $('#bc-nd').innerHTML = `<p class="muted small">${kyChu()}, so với ${ngayVN(tuTr)} – ${ngayVN(denTr)}. Nhóm, tổ lấy theo hồ sơ công nhân tại ${ngayVN(L.den)}. Chỉ tính báo ca đã duyệt.</p><div id="bc-bang"></div>`;
    const t = (k) => dong.reduce((s, r) => s + so(r[k]), 0);
    veBang($('#bc-bang'), cot, dong, { tong: { nguoi: fmtSo(t('nguoi')), cong: fmtGio(t('cong')), may: fmtGio(t('may')), ok: fmtSo(t('ok')), ng: fmtSo(t('ng')), dung: fmtGio(t('dung')), mayTr: fmtGio(t('mayTr')) },
      moDong: (r) => moChiTietTai(async () => ({ tieu: `${L.mucNhom === 'to' ? 'Tổ' : 'Nhóm'}: ${r.ten}`, phu: `${kyChu()} · báo ca đã duyệt`, gop: 'cong_nhan',
        gc: r.nvGc.length ? await layGCNhieuNV(L.tu, L.den, r.nvGc) : [], dung: r.rDung, bc: r.rBc })) });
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
    const ct = L.mucNC === 'chi_tiet';
    const tong = await tongGC(L.tu, L.den, ct ? 'sp_ct_nc' : 'nguyen_cong');
    const dong = tong.map((g) => ({ sp: ct ? g.k1 : '', ct: ct ? g.k2 : '', nc: ct ? g.k3 : g.k1, lan: g.lan, sl: g.ok + g.ng, phut: g.phut, dmT: g.dmT, dmN: g.dmN })).map((x) => { const tt = x.sl ? x.phut / x.sl : null, dm = x.dmN ? x.dmT / x.dmN : null; return { ...x, tt, dm, lech: tt && dm ? (tt - dm) / dm : null }; })
      .sort((a, b) => b.phut - a.phut);
    const cot = [...(ct ? [{ t: 'Sản phẩm', k: 'sp' }, { t: 'Chi tiết', k: 'ct' }] : []), { t: 'Nguyên công', k: 'nc' }, { t: 'Số dòng báo ca', k: 'lan', n: true },
      { t: 'SL (OK+NG)', k: 'sl', n: true }, { t: 'Phút máy', k: 'phut', n: true },
      { t: 'Phút/SP thực tế', k: 'tt', n: true, h: (r) => (r.tt === null ? '' : `<b>${r.tt.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}</b>`), x: (r) => (r.tt === null ? '' : Math.round(r.tt * 10) / 10) },
      { t: 'Định mức (phút)', k: 'dm', n: true, h: (r) => (r.dm === null ? '' : r.dm.toLocaleString('vi-VN', { maximumFractionDigits: 1 })), x: (r) => r.dm ?? '' },
      { t: 'Chênh lệch', k: 'lech', n: true, h: (r) => (r.lech === null ? '' : `<span style="color:var(--${r.lech > 0 ? 'do' : 'luc'})">${r.lech > 0 ? '+' : ''}${fmtPT(r.lech)}</span>`), x: (r) => r.lech ?? '' }];
    $('#bc-nd').innerHTML = `<p class="muted small">${kyChu()} · Phút/SP = tổng phút máy ÷ tổng SL (OK + NG); phút của các dòng gia công dở cũng được cộng vào. Chỉ tính báo ca đã duyệt. Bấm một dòng để xem từng lần làm.</p><div id="bc-bang"></div>`;
    veBang($('#bc-bang'), cot, dong, { moDong: (r) => moChiTietTai(async () => ({ tieu: ct ? `${r.ct} · ${r.nc}` : `Nguyên công ${r.nc}`, phu: `${ct ? r.sp + ' · ' : ''}${kyChu()} · báo ca đã duyệt`, gop: ct ? 'cong_nhan' : 'chi_tiet',
      gc: await layGCDuyet(L.tu, L.den, (x) => (ct ? x.eq('ten_san_pham', r.sp).eq('chi_tiet', r.ct) : x).eq('ten_nguyen_cong', r.nc)) })) });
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
    // Tìm không cần dấu: so khớp trên cột "tim" (đã bỏ dấu sẵn) của dòng công việc và của phiếu, rồi lấy các lần báo ca của các dòng đó
    const tu = boDau(t).split(' ').filter(Boolean);
    const theoTu = (x) => tu.reduce((y, w) => y.ilike('tim', `*${w}*`), x);
    const [dongKhop, phieuKhop] = await Promise.all([q(theoTu(sb.from('dong_cong_viec').select('id')).order('id', { ascending: false }).limit(1000)),
      q(theoTu(sb.from('phieu_giao_viec').select('id')).order('id', { ascending: false }).limit(200))]);
    let ids = dongKhop.map((d) => d.id);
    if (phieuKhop.length) ids = ids.concat((await q(sb.from('dong_cong_viec').select('id').in('phieu_id', phieuKhop.map((p) => p.id)).limit(1000))).map((d) => d.id));
    ids = [...new Set(ids)].slice(0, 1000);
    let ds = [];
    for (let i = 0; i < ids.length; i += 150) {
      ds = ds.concat(await q(sb.from('v_gia_cong').select('*').in('dong_cv_id', ids.slice(i, i + 150)).order('ngay_bao_ca', { ascending: false }).order('id', { ascending: false }).limit(500)));
    }
    ds = ds.sort((a, b) => -theoNgayId(a, b)).slice(0, 500);
    const cot = [{ t: 'Ngày', k: 'ngay_bao_ca', h: (r) => `<a href="#/bao-ca/${r.bao_ca_id}">${ngayVN(r.ngay_bao_ca)}</a>`, x: (r) => ngayVN(r.ngay_bao_ca) },
      { t: 'Công nhân', k: 'nhan_vien_id', v: (r) => tenNV(r.nhan_vien_id) }, { t: 'Sản phẩm', k: 'ten_san_pham' }, { t: 'Chi tiết', k: 'chi_tiet' }, { t: 'Nguyên công', k: 'ten_nguyen_cong' },
      { t: 'Máy', k: 'ma_may' }, { t: 'OK', k: 'sl_ok', n: true }, { t: 'NG', k: 'sl_ng', n: true }, { t: 'Phút', k: 'phut_may', n: true },
      { t: 'Phiếu', k: 'so_phieu', h: (r) => `<a href="#/phieu/${r.phieu_id}">${esc(r.so_phieu)}</a>${r.so_lenh_kh ? `<div class="muted small">KH ${esc(r.so_lenh_kh)}</div>` : ''}`, x: (r) => r.so_phieu },
      { t: 'Trạng thái', k: 'trang_thai', v: (r) => TRANG_THAI[r.trang_thai], h: (r) => badge(r.trang_thai) }];
    const tg = (k) => ds.reduce((s, r) => s + so(r[k]), 0);
    $('#bc-nd').innerHTML = `<p class="muted small">${ds.length}${ds.length === 500 ? '+ (chỉ hiện 500 dòng mới nhất)' : ''} dòng gia công · OK ${fmtSo(tg('sl_ok'))} · NG ${fmtSo(tg('sl_ng'))} · ${fmtGio(tg('phut_may'))} giờ máy ${ds.length ? '<button class="btn nho" id="tc-pt">Phân tích kết quả</button>' : ''}</p><div id="bc-bang"></div>`;
    veBang($('#bc-bang'), cot, ds, { rong: 'Không tìm thấy.', moDong: (r) => { location.hash = '#/bao-ca/' + r.bao_ca_id; } });
    if ($('#tc-pt')) $('#tc-pt').onclick = () => moChiTiet({ tieu: `Tra cứu "${t}"`, phu: 'Mọi trạng thái báo ca · tối đa 500 dòng mới nhất', gop: 'chi_tiet', gc: ds });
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
    veBang($('#bc-bang'), cot, dong, { moDong: (r) => moChiTiet({ tieu: `${r.ma} · ${r.ten}`, phu: `Báo ca tháng ${L.thang.slice(5)}/${L.thang.slice(0, 4)}${r.thieu ? ` · chưa có báo ca: ${r.ngayThieu}` : ''}`,
      tab: 'bc', gop: 'trang_thai', bc: bc.filter((b) => b.nhan_vien_id === r.id) }) });
    S.xuatExcel = () => taiExcel(`Kiem_tra_${L.thang}.xlsx`, [{ ten: 'Kiem tra ' + L.thang, rows: rowsExcel(cot, dong) }]);
  }
  await nap();
}
