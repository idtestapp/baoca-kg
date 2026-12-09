/* App Báo ca – XN Khuôn gá · Phiếu giao việc: danh sách, chi tiết, nhập Excel, tạo phiếu */
'use strict';

/* =====================================================================
   PHIẾU GIAO VIỆC
   ===================================================================== */
async function danhSachPhieu() {
  const loc = sessionStorage.getItem('loc-phieu') || 'mo';
  // Tìm và phân trang trên máy chủ (mỗi tháng hàng nghìn phiếu): mỗi lần 50 phiếu, bấm "Tải thêm" để xem tiếp
  let tim = S.timPhieu || '';
  const taiTrang = (boQua) => q(sb.rpc('tim_phieu', { p_tu: tim, p_trang_thai: loc, p_gioi_han: 50, p_bo_qua: boQua })).then((r) => r || []);
  // Số nguyên công chưa giao đủ người (trưởng ca, quản đốc): lỗi thì bỏ qua dòng nhắc, không chặn danh sách phiếu
  let [ds, ngBu, soChuaGiao] = await Promise.all([taiTrang(0), laQD() ? q(sb.rpc('ng_chua_giao_bu')) : Promise.resolve([]),
    laDuyet() ? sb.rpc('dem_viec_chua_giao').then((r) => (r.error ? 0 : so(r.data))) : Promise.resolve(0)]);
  let tong = ds.length ? Number(ds[0].tong) : 0;
  let ngHtml = '';
  if (ngBu.length) {
    const dongs = await taiDong(ngBu.map((x) => x.dong_cv_id));
    const tongBu = ngBu.reduce((s, x) => s + Number(x.con_phai_bu), 0);
    ngHtml = `<div class="row sb ng-dau"><h2>NG chưa giao bù <span class="muted small">${ngBu.length} dòng · ${fmtSo(tongBu)} cái</span></h2>
      <div class="row ng-nut"><label class="chon-nhan"><input type="checkbox" id="bu-tat-ca"> Chọn tất cả</label>
        <button class="btn nho" id="bu-chon" disabled>Tạo phiếu bù cho 0 dòng đã chọn</button>
        <button class="btn nho chinh" id="bu-het">Tạo phiếu bù toàn bộ (${ngBu.length} dòng)</button></div></div>
      <p class="muted small">Mỗi dòng được tạo một phiếu bù riêng với số lượng còn phải bù. Tạo nhiều dòng một lần: nếu một dòng lỗi thì không phiếu nào được tạo.</p>
      <div class="luoi-the">${ngBu.map((x) => { const d = dongs.find((z) => z.id === x.dong_cv_id) || {};
      return `<div class="card line ng"><div class="row sb"><div class="row" style="align-items:flex-start;gap:10px"><input type="checkbox" class="chon-bu" value="${x.dong_cv_id}" aria-label="Chọn dòng này"><div><b>${esc(d.chi_tiet)}</b> <span class="muted">${esc(d.phieu_giao_viec?.so_phieu || '')}</span><div class="muted small">${esc(d.ten_san_pham)}</div></div></div>
        <div class="right">NG đã duyệt ${x.ng_duyet} · đã bù ${x.da_giao_bu}<br><b>Còn phải bù ${x.con_phai_bu}</b></div></div>
        <div class="actions"><button class="btn nho chinh" data-bu="${x.dong_cv_id}">Tạo phiếu bù ${x.con_phai_bu} cái</button></div></div>`; }).join('')}</div>`;
  }
  const hn = homNay();
  $('#main').innerHTML = `<div class="row sb"><h1>Phiếu giao việc</h1>
      ${laQD() ? '<div class="row"><a class="btn" href="#/phieu/nhap">Nhập từ Excel</a><a class="btn chinh" href="#/phieu/moi">+ Phiếu mới</a></div>' : ''}</div>
    ${soChuaGiao ? `<div class="card row sb nhac-chua-giao"><span>Còn <b>${fmtSo(soChuaGiao)}</b> nguyên công chưa giao đủ người trên các phiếu đang mở</span>
      <a class="btn nho" href="#/bao-cao/giao-viec" id="xem-chua-giao">Xem và giao việc →</a></div>` : ''}
    ${ngHtml}
    <div class="tabs" style="margin-top:12px">${[['mo', 'Đang mở'], ['dong', 'Đã đóng'], ['tat_ca', 'Tất cả']].map(([k, t]) => `<a href="javascript:void 0" data-loc="${k}" class="${loc === k ? 'on' : ''}">${t}</a>`).join('')}</div>
    <input type="search" id="tim-phieu" placeholder="Tìm số phiếu, KH lệnh, sản phẩm, chi tiết, ghi chú… (không cần dấu)" style="margin-bottom:6px" value="${esc(tim)}">
    <p class="muted small" id="tt-phieu"></p>
    <div id="ds-phieu" class="luoi-the"></div>`;
  const the = (p) => {
    const n = p.so_dong, xong = p.so_xong;
    const quaHan = p.trang_thai === 'mo' && p.tien_do_hoan_thanh && p.tien_do_hoan_thanh < hn;
    return `<div class="card click" data-p="${p.id}"><div class="row sb"><b>${esc(p.so_phieu)}${p.so_lenh_kh ? ' · KH ' + esc(p.so_lenh_kh) : ''}</b>
      <span>${p.uu_tien === 'khan_cap' ? '<span class="badge khan_cap">Khẩn cấp</span> ' : ''}${p.trang_thai === 'dong' ? '<span class="badge dong">Đã đóng</span>' : ''}</span></div>
      <div class="muted small">Lập ${ngayVN(p.ngay_lap)}${p.tien_do_hoan_thanh ? ` · hạn <span style="${quaHan ? 'color:var(--do);font-weight:700' : ''}">${ngayVN(p.tien_do_hoan_thanh)}${quaHan ? ' (quá hạn)' : ''}</span>` : ''} · ${n} dòng, xong ${xong}</div>
      <div class="prog"><i style="width:${n ? Math.round(xong / n * 100) : 0}%"></i></div>${p.ghi_chu ? `<div class="muted small">${esc(p.ghi_chu)}</div>` : ''}</div>`;
  };
  const ve = () => {
    $('#tt-phieu').textContent = tong ? `${fmtSo(tong)} phiếu${tim ? ' phù hợp' : ''} · đang hiện ${fmtSo(ds.length)}` : '';
    $('#ds-phieu').innerHTML = ds.map(the).join('') || '<div class="card muted">Không có phiếu.</div>';
    if (tong > ds.length) $('#ds-phieu').insertAdjacentHTML('beforeend', `<div class="row" style="justify-content:center"><button class="btn" id="tai-them-phieu">Tải thêm (còn ${fmtSo(tong - ds.length)} phiếu)</button></div>`);
    const t = $('#tai-them-phieu');
    if (t) t.onclick = () => chay(t, async () => { const them = await taiTrang(ds.length); ds.push(...them); ve(); });
  };
  ve();
  // Gõ xong 300 ms thì tìm lại trên máy chủ
  let hen = null, lan = 0;
  if ($('#xem-chua-giao')) $('#xem-chua-giao').onclick = () => { S.locGV = { tim: '', nv: '', to: '', chiThieu: true, ...(S.locGV || {}), theo: 'chua', locCG: '' }; };
  $('#tim-phieu').oninput = (e) => {
    clearTimeout(hen);
    hen = setTimeout(async () => {
      const l = ++lan; tim = S.timPhieu = e.target.value.trim();
      $('#ds-phieu').classList.add('dang-tim');
      try { const kq = await taiTrang(0); if (l !== lan) return; ds = kq; tong = kq.length ? Number(kq[0].tong) : 0; ve(); }
      catch (err) { if (!err.daRoi) toast(thongBaoLoi(err), true); }
      finally { if (l === lan) $('#ds-phieu').classList.remove('dang-tim'); }
    }, 300);
  };
  $('#ds-phieu').onclick = (e) => { const c = e.target.closest('[data-p]'); if (c) location.hash = '#/phieu/' + c.dataset.p; };
  $$('[data-loc]').forEach((a) => { a.onclick = () => { sessionStorage.setItem('loc-phieu', a.dataset.loc); dieuHuong(); }; });
  $$('[data-bu]').forEach((b) => { b.onclick = () => chay(b, async () => {
    const id = await q(sb.rpc('tao_phieu_bu', { p_dong_id: Number(b.dataset.bu) }));
    S.dongMo = null; toast('Đã tạo phiếu bù'); location.hash = '#/phieu/' + id;
  }); });
  if (ngBu.length) {
    const hop = () => $$('.chon-bu');
    const capNhat = () => {
      const n = hop().filter((c) => c.checked).length;
      $('#bu-chon').disabled = !n; $('#bu-chon').textContent = `Tạo phiếu bù cho ${n} dòng đã chọn`;
      $('#bu-tat-ca').checked = n === hop().length; $('#bu-tat-ca').indeterminate = n > 0 && n < hop().length;
    };
    hop().forEach((c) => { c.onchange = capNhat; });
    $('#bu-tat-ca').onchange = (e) => { hop().forEach((c) => { c.checked = e.target.checked; }); capNhat(); };
    const taoNhieu = (nut, ids) => chay(nut, async () => {
      let kq;
      try { kq = await q(sb.rpc('tao_phieu_bu_nhieu', { p_dong_ids: ids })); }
      catch (err) {
        // Máy chủ chưa nâng cấp (chưa có hàm tạo nhiều): tạo lần lượt từng phiếu
        if (!/tao_phieu_bu_nhieu|PGRST202|42883/.test(`${err.code} ${err.message}`)) throw err;
        kq = [];
        for (const id of ids) { nut.textContent = `Đang tạo ${kq.length + 1}/${ids.length}…`; kq.push(await q(sb.rpc('tao_phieu_bu', { p_dong_id: id }))); }
      }
      S.dongMo = null; toast(`Đã tạo ${kq.length} phiếu bù`);
      if (kq.length === 1) location.hash = '#/phieu/' + kq[0]; else dieuHuong();
    });
    $('#bu-chon').onclick = () => taoNhieu($('#bu-chon'), hop().filter((c) => c.checked).map((c) => Number(c.value)));
    // Toàn bộ: bấm hai lần để chắc chắn
    $('#bu-het').onclick = () => {
      const b = $('#bu-het');
      if (!b.dataset.xacNhan) { b.dataset.xacNhan = '1'; b.textContent = `Bấm lần nữa để tạo ${ngBu.length} phiếu bù`; setTimeout(() => { if (b.isConnected) { delete b.dataset.xacNhan; b.textContent = `Tạo phiếu bù toàn bộ (${ngBu.length} dòng)`; } }, 5000); return; }
      taoNhieu(b, ngBu.map((x) => x.dong_cv_id));
    };
  }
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
  ['nguoi', 'Người làm (mã NV:SL, theo thứ tự nguyên công, cách nhau bằng ;)', ['nguoi lam', 'phan viec', 'nguoi thuc hien nc', 'giao cho'], 'd', 26],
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
/* Chọn nguyên công bằng cách bấm, thay cho gõ "Cưa; Tiện vn mềm" và T/G "15; 30":
   tick theo thứ tự làm, ghi phút định mức ngay cạnh từng nguyên công. Kết quả vẫn trả về 2 chuỗi cách nhau bằng ";"
   như cột trong file Excel, nên phần kiểm tra, lưu và nhập Excel không đổi. */
/* ---------- Người làm của từng nguyên công (phân việc) ----------
   Dạng chữ dùng chung cho ô ẩn và cột Excel: nhóm theo đúng thứ tự nguyên công, cách nhau bằng ";",
   trong nhóm mỗi người "mã NV:SL" cách nhau bằng ",". Vd nguyên công "Cưa; Tiện; Phay" → "CN01:6, CN02:4; ; CN05"
   (Cưa: CN01 làm 6, CN02 làm 4; Tiện: ai cũng làm được; Phay: CN05 làm cả). Một người không ghi SL = làm cả SL giao. */
const dsCN = () => S.dm.nv.filter((n) => n.dang_lam && n.vai_tro.includes('cong_nhan'));
const tenNgan = (n) => { const w = String(n?.ho_ten || '').replace(/\(.*?\)/g, '').trim().split(/\s+/); return w.slice(-2).join(' '); };
function timNVLam(chu) {
  const k = boDau(chu).toLowerCase().replace(/\s+/g, ' ').trim();
  if (!k) return null;
  const theoMa = S.dm.nv.find((n) => boDau(n.ma_nv).toLowerCase() === k);
  if (theoMa) return theoMa;
  const theoTen = S.dm.nv.filter((n) => boDau(n.ho_ten).toLowerCase().replace(/\s+/g, ' ') === k);
  return theoTen.length === 1 ? theoTen[0] : null;
}
// "CN01:6, CN02:4; ; CN05" → [[{chu:'CN01', sl:'6'}, …], [], [{chu:'CN05', sl:''}]]
const tachNguoi = (s) => (String(s ?? '').trim() ? String(s).split(';') : []).map((g) => g.split(/[,\n]/).map((x) => x.trim()).filter(Boolean)
  .map((x) => { const m = x.match(/^(.*?)\s*[:=]\s*([^:=]*)$/); return m ? { chu: m[1].trim(), sl: m[2].trim() } : { chu: x, sl: '' }; }));
// [[{nv, sl}], …] → chữ
const ghepNguoi = (nhom) => (nhom.some((g) => g.length) ? nhom.map((g) => g.map((x) => { const n = S.dm.nv.find((z) => z.id === x.nv); return `${n ? n.ma_nv : x.nv}${x.sl ? ':' + x.sl : ''}`; }).join(', ')).join('; ') : '');
// chữ → [[{nv, sl}]] (bỏ qua người không tìm thấy; phần kiểm tra báo lỗi riêng)
const docNguoi = (s) => tachNguoi(s).map((g) => g.map((x) => ({ nv: (timNVLam(x.chu) || {}).id, sl: x.sl })).filter((x) => x.nv));
const nhanNguoi = (ds) => ds.map((x) => { const n = S.dm.nv.find((z) => z.id === x.nv); return `${esc(tenNgan(n))}${x.sl ? ' ' + esc(x.sl) : ''}`; }).join(', ');
function nhanNC(ncStr, tgStr, nguoiStr = '') {
  const ten = tachNC(ncStr), tg = String(tgStr ?? '').split(/[;,\n]/).map((x) => x.trim()), ng = docNguoi(nguoiStr);
  return ten.map((t, j) => `<span class="nhan-nc"><b>${j + 1}</b> ${esc(t)}${tg[j] ? ` · ${esc(tg[j])}′` : ''}${ng[j] && ng[j].length ? ` <span class="nl-nhan" title="Người làm">· ${nhanNguoi(ng[j])}</span>` : ''}</span>`).join('');
}
/* Khối chọn người làm cho một nguyên công. ds: [{nv, sl}] (sửa trực tiếp), slDong: SL giao của dòng.
   Trả HTML; gắn sự kiện bằng ganNguoiLam(vung, layDs, ve). */
function oNguoiLam(khoa, ds, slDong) {
  const da = new Set(ds.map((x) => x.nv));
  const tong = ds.reduce((s, x) => s + (Number(x.sl) || 0), 0);
  return `<div class="nguoi-lam" data-nl="${esc(khoa)}">
    ${ds.map((x, i) => { const n = S.dm.nv.find((z) => z.id === x.nv) || {};
      return `<span class="chip nl-chip"><span title="${esc(n.ho_ten || '')}">${esc(tenNgan(n))} <span class="muted">${esc(n.ma_nv || '')}</span></span>
        <input type="number" min="1" step="1" inputmode="numeric" class="nl-sl" data-nl-sl="${i}" value="${esc(x.sl ?? '')}" placeholder="SL" aria-label="Số lượng giao cho ${esc(n.ho_ten || '')}">
        <button type="button" data-nl-xoa="${i}" aria-label="Bỏ ${esc(n.ho_ten || '')}">×</button></span>`; }).join('')}
    <select class="tim nl-chon" data-nl-them aria-label="Thêm người làm"><option value="">${ds.length ? '+ Thêm người' : '+ Giao cho người làm'}</option>
      ${dsCN().filter((n) => !da.has(n.id)).map((n) => `<option value="${n.id}">${esc(n.ma_nv)} · ${esc(n.ho_ten)}</option>`).join('')}</select>
    ${ds.length ? `<span class="small ${slDong && tong > slDong ? 'nl-vuot' : 'muted'}">Đã chia ${tong}${slDong ? '/' + slDong : ''}</span>` : ''}
  </div>`;
}
// Gắn sự kiện cho mọi khối người làm trong vung. layDs(khoa) trả mảng [{nv, sl}] để sửa; slCua(khoa) trả SL giao; ve() vẽ lại
function ganNguoiLam(vung, layDs, slCua, ve) {
  vung.addEventListener('change', (e) => {
    const k = e.target.closest('[data-nl]'); if (!k) return;
    if (e.target.matches('[data-nl-them]') && e.target.value) {
      const ds = layDs(k.dataset.nl), con = (Number(slCua(k.dataset.nl)) || 0) - ds.reduce((s, x) => s + (Number(x.sl) || 0), 0);
      ds.push({ nv: e.target.value, sl: con > 0 ? String(con) : '' }); ve();
    }
  });
  vung.addEventListener('input', (e) => {
    const k = e.target.closest('[data-nl]'); if (!k || !e.target.matches('[data-nl-sl]')) return;
    layDs(k.dataset.nl)[Number(e.target.dataset.nlSl)].sl = e.target.value;
  });
  vung.addEventListener('click', (e) => {
    const b = e.target.closest('[data-nl-xoa]'); if (!b) return;
    const k = b.closest('[data-nl]'); layDs(k.dataset.nl).splice(Number(b.dataset.nlXoa), 1); ve();
  });
}
function moChonNC(ncStr, tgStr, tieu, xong, { nguoi = '', sl = 0 } = {}) {
  const tgs = String(tgStr ?? '').split(/[;,\n]/).map((x) => x.trim());
  const ngs = docNguoi(nguoi);
  let chon = tachNC(ncStr).map((ten, j) => ({ ten, tg: tgs[j] || '', nguoi: ngs[j] || [] }));
  const khoa = (t) => boDau(t);
  const ds = () => { const tat = S.dm.nc.filter((n) => n.dang_dung).map((n) => n.ten);
    return [...chon.map((c) => c.ten).filter((t) => !tat.some((x) => khoa(x) === khoa(t))), ...tat]; };
  const el = hopChong(`<h3>Chọn nguyên công</h3><p class="muted small" style="margin-top:-8px">${esc(tieu)} · tick theo thứ tự làm, ghi phút định mức nếu có. Giao cho người làm thì chọn người và số lượng ngay dưới nguyên công.</p>
    <input type="search" class="nc-tim" placeholder="Tìm nguyên công (không cần dấu)…" aria-label="Tìm nguyên công">
    <div class="ds-chon-nc"></div><div class="nc-moi"></div>
    <div class="actions"><button class="btn chinh" data-ok>Xong</button><button class="btn" data-huy>Hủy</button><span class="muted small nc-dem"></span></div>`);
  const ve = () => {
    const tim = boDau($('.nc-tim', el).value.trim());
    $('.ds-chon-nc', el).innerHTML = ds().filter((t) => !tim || boDau(t).includes(tim)).map((t) => {
      const i = chon.findIndex((c) => khoa(c.ten) === khoa(t)), c = chon[i];
      return `<div class="muc-nc ${c ? 'on' : ''}"><label class="hang-nc ${c ? 'on' : ''}"><input type="checkbox" class="chk" data-ten="${esc(t)}" ${c ? 'checked' : ''}>
        <span class="so-nc">${c ? i + 1 : ''}</span><span class="ten-nc">${esc(t)}</span>
        <input type="number" min="1" inputmode="numeric" class="tg-nc" data-tg="${esc(t)}" placeholder="phút" value="${esc(c ? c.tg : '')}" ${c ? '' : 'disabled'} aria-label="Phút định mức ${esc(t)}"></label>
        ${c ? oNguoiLam(khoa(t), c.nguoi, sl) : ''}</div>`;
    }).join('') || '<div class="muted small">Không có nguyên công phù hợp.</div>';
    const raw = $('.nc-tim', el).value.trim();
    $('.nc-moi', el).innerHTML = raw && !ds().some((t) => khoa(t) === khoa(raw)) ? `<button type="button" class="btn nho" data-moi>+ Dùng nguyên công mới “${esc(raw)}”</button>` : '';
    $('.nc-dem', el).textContent = chon.length ? `Đã chọn ${chon.length}: ${chon.map((c) => c.ten).join(' → ')}` : '';
  };
  ganNguoiLam(el, (k) => chon.find((c) => khoa(c.ten) === k).nguoi, () => sl, () => ve());
  el.addEventListener('change', (e) => {
    const t = e.target.dataset.ten; if (t === undefined) return;
    if (e.target.checked) chon.push({ ten: t, tg: '', nguoi: [] }); else chon = chon.filter((c) => khoa(c.ten) !== khoa(t));
    ve(); if (e.target.checked) { const o = $(`.tg-nc[data-tg="${CSS.escape(t)}"]`, el); if (o) o.focus(); }
  });
  el.addEventListener('input', (e) => {
    if (e.target.classList.contains('nc-tim')) { ve(); return; }
    const t = e.target.dataset.tg; if (t === undefined) return;
    const c = chon.find((x) => khoa(x.ten) === khoa(t)); if (c) c.tg = e.target.value;
  });
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-moi]')) { chon.push({ ten: $('.nc-tim', el).value.trim(), tg: '', nguoi: [] }); $('.nc-tim', el).value = ''; ve(); }
    if (e.target.closest('[data-huy]')) el.remove();
    if (e.target.closest('[data-ok]')) {
      const tg = chon.some((c) => String(c.tg).trim()) ? chon.map((c) => String(c.tg).trim()).join('; ') : '';
      // Kiểm tra phần chia người làm trước khi đóng
      for (const c of chon) {
        const ds = c.nguoi.filter((x) => x.nv);
        if (ds.length > 1 && ds.some((x) => !(Number(x.sl) > 0))) { toast(`${c.ten}: nhiều người làm thì ghi số lượng cho từng người`, true); return; }
        if (ds.some((x) => x.sl !== '' && x.sl != null && !(Number.isInteger(Number(x.sl)) && Number(x.sl) > 0))) { toast(`${c.ten}: số lượng phải là số nguyên dương`, true); return; }
        const tong = ds.reduce((s, x) => s + (Number(x.sl) || 0), 0);
        if (sl && tong > sl) { toast(`${c.ten}: chia ${tong} cho người làm, vượt SL giao ${sl}`, true); return; }
      }
      el.remove(); xong(chon.map((c) => c.ten).join('; '), tg, ghepNguoi(chon.map((c) => c.nguoi)));
    }
  });
  ve(); $('.nc-tim', el).focus();
}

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
    const ngs = tachNguoi(d.nguoi);
    const ncTen = tachNC(d.nguyen_cong);
    if (ngs.slice(ncTen.length).some((g) => g.length)) loi.push(`${vt(d, i)}: có người làm nhưng không có nguyên công tương ứng (người làm ghi theo thứ tự nguyên công, cách nhau bằng ;)`);
    const nc = [];
    ncTen.forEach((ten, j) => {
      const n = timNC(ten);
      if (!n) {
        const k = boDau(ten);
        const x = thieu.get(k) || { ten, so: 0 };
        x.so++; thieu.set(k, x);
      } else if (nc.some((z) => z.id === n.id)) loi.push(`${vt(d, i)}: nguyên công "${ten}" bị lặp`);
      else {
        const tg = tgs[j] ? Number(tgs[j].replace(',', '.')) : null;
        if (tgs[j] && !(tg > 0)) loi.push(`${vt(d, i)}: T/G "${tgs[j]}" phải là số phút > 0`);
        const nguoi = [];
        const g = ngs[j] || [];
        g.forEach((x) => {
          const nv = timNVLam(x.chu);
          if (!nv || !nv.dang_lam || !nv.vai_tro.includes('cong_nhan')) { loi.push(`${vt(d, i)}: người làm "${x.chu}" (nguyên công ${n.ten}) không phải công nhân đang làm việc`); return; }
          if (nguoi.some((z) => z.nv === nv.id)) { loi.push(`${vt(d, i)}: ${nv.ho_ten} bị ghi hai lần ở nguyên công ${n.ten}`); return; }
          let s = x.sl === '' ? (g.length === 1 && Number.isInteger(sl) ? sl : null) : Number(x.sl);
          if (s === null) { loi.push(`${vt(d, i)}: nguyên công ${n.ten} có nhiều người làm, ghi SL cho từng người (vd CN01:6, CN02:4)`); return; }
          if (!(Number.isInteger(s) && s > 0)) { loi.push(`${vt(d, i)}: SL "${x.sl}" của ${nv.ho_ten} phải là số nguyên dương`); return; }
          nguoi.push({ nv: nv.id, sl: s });
        });
        const tong = nguoi.reduce((s, x) => s + x.sl, 0);
        if (Number.isInteger(sl) && tong > sl) loi.push(`${vt(d, i)}: nguyên công ${n.ten} chia ${tong} cho người làm, vượt SL ${sl}`);
        nc.push({ id: n.id, tg: tg > 0 ? tg : null, nguoi });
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
      stt: 1, ten_san_pham: 'Kdsp CAS-1365-002 máy dập 500T', chi_tiet: 'Vỏ cối dập hình', dvt: 'Cái', vat_lieu: 'C45', quy_cach: 'F145x105', dang_vt: 'pc', noi_cap: 'xn', sl_giao: 10, nguyen_cong: 'Cưa; Tiện vn mềm; Phay vn', nguoi: 'CN01; CN02:6, CN03:4' }),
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
    ['• Người làm (không bắt buộc): ghi mã NV theo đúng thứ tự nguyên công, cách nhau bằng ;. Nhiều người một nguyên công thì cách nhau bằng dấu phẩy và ghi số lượng sau dấu hai chấm.'],
    ['   Vd nguyên công "Cưa; Tiện vn mềm; Phay vn", người làm "CN01; CN02:6, CN03:4": CN01 cưa cả 10; CN02 tiện 6, CN03 tiện 4; Phay để trống = ai cũng làm được.'],
    ['   Nguyên công đã giao cho người nào thì chỉ người đó báo ca được.'],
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
              <td>${tachNC(x.p.dong[j].nguyen_cong).map((t, k) => (timNC(t) ? esc(timNC(t).ten) : `<span style="color:var(--do);font-weight:600">${esc(t)}</span>`)
                + (d.nc && d.nc[k] && d.nc[k].nguoi && d.nc[k].nguoi.length ? ` <span class="nl-nhan">(${nhanNguoi(d.nc[k].nguoi)})</span>` : '')).join('; ')}</td></tr>`).join('')}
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
    <p class="muted small">Bấm vào ô Nguyên công để tick các nguyên công theo thứ tự làm, ghi phút định mức và chọn người làm cho từng nguyên công. Để trống nếu chưa xác định; nguyên công không giao cho ai thì ai cũng báo ca được.</p>
    <datalist id="dl-nc">${S.dm.nc.map((n) => `<option value="${esc(n.ten)}">`).join('')}</datalist>
    <div class="scroll"><table class="t" id="p-bang"></table></div>
    <div class="actions"><button class="btn" id="p-them">+ Thêm dòng</button></div>
    <div id="p-thieu"></div><div id="p-loi"></div>
    <div class="actions"><button class="btn chinh" id="p-luu">Tạo phiếu</button><a class="btn" href="#/phieu">Hủy</a></div>`;
  // Cột thứ 3 là tỉ lệ bề rộng (%): ô dữ liệu ngắn (ĐVT, dạng VT, nơi cấp, SL: 2–3 ký tự) co lại, nhường cho Quy cách, Tên sản phẩm, Nguyên công
  const truong = [['ten_san_pham', 'Tên sản phẩm', 17], ['chi_tiet', 'Chi tiết', 10], ['dvt', 'ĐVT', 4], ['vat_lieu', 'Vật liệu', 6], ['quy_cach', 'Quy cách', 15],
    ['dang_vt', 'Dạng VT', 4], ['noi_cap', 'Nơi cấp', 4], ['ngay_cap', 'Ngày cấp', 7], ['sl_giao', 'SL', 4], ['nguyen_cong', 'Nguyên công · phút · người làm', 29]];
  const docBang = () => {
    dong = $$('#p-bang tr[data-i]').map((tr, i) => {
      const o = { stt: i + 1 };
      $$('[data-k]', tr).forEach((inp) => { o[inp.dataset.k] = inp.value; });
      return o;
    });
  };
  const ve = () => {
    $('#p-bang').innerHTML = `<colgroup><col style="width:40px">${truong.map(([, , w]) => `<col style="width:${w}%">`).join('')}<col style="width:48px"></colgroup>
      <tr><th>STT</th>${truong.map(([, t]) => `<th>${t}</th>`).join('')}<th></th></tr>` + dong.map((d, i) => `<tr data-i="${i}"><td>${i + 1}</td>
      ${truong.map(([k]) => (k === 'nguyen_cong'
    ? `<td><input type="hidden" data-k="nguyen_cong" value="${esc(d.nguyen_cong ?? '')}"><input type="hidden" data-k="tg" value="${esc(d.tg ?? '')}"><input type="hidden" data-k="nguoi" value="${esc(d.nguoi ?? '')}">
        <button type="button" class="nut-nc" data-nc="${i}" aria-label="Chọn nguyên công dòng ${i + 1}">${nhanNC(d.nguyen_cong, d.tg, d.nguoi) || '<span class="muted">+ Chọn nguyên công, người làm</span>'}</button></td>`
    : `<td><input type="${k === 'sl_giao' ? 'number' : 'text'}" data-k="${k}" value="${esc(d[k] ?? '')}" title="${esc(d[k] ?? '')}"></td>`)).join('')}
      <td><button class="btn nho do" data-xoa="${i}">✕</button></td></tr>`).join('');
  };
  ve();
  $('#p-them').onclick = () => { docBang(); dong.push({ stt: dong.length + 1, ten_san_pham: dong.length ? dong[dong.length - 1].ten_san_pham : '' }); ve(); };
  $('#p-bang').onclick = (e) => {
    const x = e.target.closest('[data-xoa]'); if (x) { docBang(); dong.splice(Number(x.dataset.xoa), 1); ve(); }
    const n = e.target.closest('[data-nc]');
    if (n) {
      docBang(); const i = Number(n.dataset.nc), d = dong[i];
      moChonNC(d.nguyen_cong, d.tg, `Dòng ${i + 1}${d.chi_tiet ? ': ' + d.chi_tiet : ''}${d.sl_giao ? ' · SL ' + d.sl_giao : ''}`, (nc, tg, ng) => { d.nguyen_cong = nc; d.tg = tg; d.nguoi = ng; ve(); if ($('#p-loi').innerHTML || $('#p-thieu').innerHTML) kiemTra(); },
        { nguoi: d.nguoi, sl: Number(d.sl_giao) || 0 });
    }
  };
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
  const dongIds = p.dong_cong_viec.map((d) => d.id);
  const [td, pvs] = await Promise.all([q(sb.rpc('tien_do_dong', { p_dong_ids: dongIds })),
    dongIds.length ? layHet(() => sb.from('phan_viec').select('id, dong_cv_id, nguyen_cong_id, nhan_vien_id, sl_giao').in('dong_cv_id', dongIds)) : []]);
  const pvCua = (did, ncId) => pvs.filter((x) => x.dong_cv_id === did && x.nguyen_cong_id === ncId);
  const mo = p.trang_thai === 'mo';
  $('#main').innerHTML = `<div class="row sb"><h1>${esc(p.so_phieu)}</h1><span>${p.uu_tien === 'khan_cap' ? '<span class="badge khan_cap">Khẩn cấp</span> ' : ''}${mo ? '<span class="badge cho_duyet">Đang mở</span>' : '<span class="badge dong">Đã đóng</span>'}</span></div>
    <div class="card"><dl class="kv kv-ngang">
      <dt>KH lệnh</dt><dd>${esc(p.so_lenh_kh || '—')}</dd><dt>Ngày lập</dt><dd>${ngayVN(p.ngay_lap)}</dd>
      <dt>Tiến độ hoàn thành</dt><dd>${ngayVN(p.tien_do_hoan_thanh) || '—'}</dd><dt>Tác nghiệp XL nhiệt</dt><dd>${ngayVN(p.ngay_xl_nhiet) || '—'}</dd>
      <dt>Tháng/tuần KH</dt><dd>${p.thang_kh ? `T${p.thang_kh}/${p.nam_kh || ''}` : '—'}${p.tuan_kh ? ` · tuần ${p.tuan_kh}` : ''}</dd>
      <dt>Người giao</dt><dd>${esc(tenNV(p.nguoi_giao))}</dd><dt>Thực hiện dự kiến</dt><dd>${esc(p.nguoi_thuc_hien_du_kien || '—')}</dd>
      <dt>Ghi chú</dt><dd>${esc(p.ghi_chu || '—')}</dd></dl>
      ${laQD() || mo ? `<div class="actions">${mo ? '<button class="btn nho" id="p-in-viec">In cho người làm</button>' : ''}${laQD() ? `<button class="btn nho" id="p-sua">Sửa thông tin phiếu</button>
        ${mo ? '<button class="btn nho" id="p-them-dong">+ Thêm dòng</button><button class="btn nho do" id="p-dong">Đóng phiếu</button>' : (laQT() ? '<button class="btn nho" id="p-mo">Mở lại phiếu</button>' : '')}` : ''}</div>` : ''}
    </div>
    ${p.dong_cong_viec.map((d) => {
      const ds = td.filter((x) => x.dong_cv_id === d.id);
      const coDs = d.dong_cv_nguyen_cong.length > 0;
      const tgMap = Object.fromEntries(d.dong_cv_nguyen_cong.map((x) => [x.nguyen_cong_id, x.tg_dinh_muc_phut]));
      ds.sort((a, b) => ((d.dong_cv_nguyen_cong.find((x) => x.nguyen_cong_id === a.nguyen_cong_id) || {}).thu_tu ?? 99) - ((d.dong_cv_nguyen_cong.find((x) => x.nguyen_cong_id === b.nguyen_cong_id) || {}).thu_tu ?? 99));
      return `<div class="card"><div class="row sb"><div><b>${d.stt}. ${esc(d.chi_tiet)}</b> ${badge(d.trang_thai)}${d.dong_goc_id ? ' <span class="badge">Bù NG</span>' : ''}
        <div class="muted small">${esc(d.ten_san_pham)} · ${esc([d.dvt, d.vat_lieu, d.quy_cach, d.dang_vt, d.noi_cap, d.ngay_cap].filter(Boolean).join(' · '))}</div></div>
        <div class="right"><b>Giao ${d.sl_giao}</b></div></div>
        ${ds.length ? `<div class="scroll" style="margin-top:8px"><table class="t"><tr><th>Nguyên công</th><th>Người làm</th><th class="n">OK</th><th class="n">NG</th><th class="n">Chờ duyệt</th><th class="n">Còn</th><th class="n">Phút TT</th><th class="n">T/G ĐM</th><th>Tiến độ</th></tr>
          ${ds.map((x) => `<tr><td>${esc(tenNC(x.nguyen_cong_id))}</td>
          <td>${pvCua(d.id, x.nguyen_cong_id).length ? `<span class="nl-nhan">${nhanNguoi(pvCua(d.id, x.nguyen_cong_id).map((z) => ({ nv: z.nhan_vien_id, sl: z.sl_giao })))}</span>` : '<span class="muted small">Ai cũng làm được</span>'}</td>
          <td class="n">${x.ok_duyet}</td><td class="n">${x.ng_duyet}</td><td class="n">${x.dang_cho}</td>
          <td class="n">${x.con_lai}</td><td class="n">${x.phut_thuc_te}</td><td class="n">${tgMap[x.nguyen_cong_id] ?? '—'}</td>
          <td><div class="prog"><i style="width:${Math.min(100, Math.round((x.ok_duyet + x.ng_duyet) / x.sl_giao * 100))}%"></i></div></td></tr>`).join('')}</table></div>`
          : '<div class="muted small" style="margin-top:6px">Chưa có nguyên công và chưa có báo ca.</div>'}
        ${!coDs ? '<div class="muted small">Dòng không có danh sách nguyên công: công nhân chọn từ danh mục chung, quản đốc bấm Hoàn tất khi xong.</div>' : ''}
        ${mo && d.trang_thai !== 'dong' ? `<div class="actions">
          <button class="btn nho" data-them-nc="${d.id}">+ Nguyên công</button>
          ${coDs ? `<button class="btn nho" data-pv="${d.id}">Phân việc</button>` : ''}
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
      <label class="f"><span>Nguyên công</span><select id="nc-chon" class="tim">${S.dm.nc.filter((n) => n.dang_dung && !da.includes(n.id)).map((n) => `<option value="${n.id}">${esc(n.ten)}</option>`).join('')}</select></label>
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
  $$('[data-pv]').forEach((b) => { b.onclick = () => moPhanViec(p.dong_cong_viec.find((x) => x.id === Number(b.dataset.pv)), pvs); });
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
  if ($('#p-in-viec')) $('#p-in-viec').onclick = (e) => chay(e.target, () => moInPhieuViec(p));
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

/* Phân việc một dòng đang mở: chọn người làm và số lượng cho từng nguyên công (trưởng ca, quản đốc) */
function moPhanViec(d, pvs) {
  const ncs = d.dong_cv_nguyen_cong.slice().sort((a, b) => (a.thu_tu ?? 99) - (b.thu_tu ?? 99));
  const st = Object.fromEntries(ncs.map((x) => [String(x.nguyen_cong_id),
    pvs.filter((z) => z.dong_cv_id === d.id && z.nguyen_cong_id === x.nguyen_cong_id).map((z) => ({ nv: z.nhan_vien_id, sl: String(z.sl_giao) }))]));
  moModal(`<h3>Phân việc: ${esc(d.chi_tiet)}</h3>
    <p class="muted small" style="margin-top:-6px">${esc(d.ten_san_pham)} · SL giao ${d.sl_giao}. Nguyên công giao cho ai thì chỉ người đó báo ca được (kể cả khi nhập hộ). Để trống: ai cũng làm được.</p>
    <div id="pv-ds" class="pv-ds"></div>
    <div class="actions"><button class="btn chinh" id="pv-ok">Lưu phân việc</button><button class="btn" id="pv-huy">Hủy</button></div>`, (m) => {
    const ve = () => {
      $('#pv-ds', m).innerHTML = ncs.map((x, j) => `<div class="pv-nc"><div class="pv-ten"><b>${j + 1}. ${esc(tenNC(x.nguyen_cong_id))}</b>${x.tg_dinh_muc_phut ? ` <span class="muted small">· ${x.tg_dinh_muc_phut}′</span>` : ''}</div>
        ${oNguoiLam(String(x.nguyen_cong_id), st[x.nguyen_cong_id], d.sl_giao)}</div>`).join('');
    };
    ganNguoiLam($('#pv-ds', m), (k) => st[k], () => d.sl_giao, ve);
    ve();
    $('#pv-huy', m).onclick = dongModal;
    $('#pv-ok', m).onclick = (e) => chay(e.target, async () => {
      const ds = [];
      for (const x of ncs) {
        const nguoi = st[x.nguyen_cong_id];
        if (nguoi.length === 1 && !String(nguoi[0].sl).trim()) nguoi[0].sl = String(d.sl_giao);
        for (const z of nguoi) {
          const sl = Number(z.sl);
          if (!(Number.isInteger(sl) && sl > 0)) throw new Error(`${tenNC(x.nguyen_cong_id)}: ghi số lượng (số nguyên dương) cho ${(S.dm.nv.find((n) => n.id === z.nv) || {}).ho_ten || 'người làm'}`);
          ds.push({ nc: x.nguyen_cong_id, nv: z.nv, sl });
        }
      }
      await q(sb.rpc('luu_phan_viec', { p_dong_id: d.id, p_ds: ds }));
      S.dongMo = null; dongModal(); toast('Đã lưu phân việc'); dieuHuong();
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
    <div class="f"><span>Nguyên công · phút định mức · người làm</span><input type="hidden" id="td-nc"><input type="hidden" id="td-tg"><input type="hidden" id="td-nguoi">
      <button type="button" class="nut-nc" id="td-chon-nc"><span class="muted">+ Chọn nguyên công, người làm</span></button></div>
    <div class="actions"><button class="btn chinh" id="td-ok">Thêm</button><button class="btn" id="td-huy">Hủy</button></div>`, (m) => {
    $('#td-huy', m).onclick = dongModal;
    $('#td-chon-nc', m).onclick = () => moChonNC($('#td-nc', m).value, $('#td-tg', m).value, $('#td-ct', m).value.trim() || 'Dòng mới', (nc, tg, ng) => {
      $('#td-nc', m).value = nc; $('#td-tg', m).value = tg; $('#td-nguoi', m).value = ng;
      $('#td-chon-nc', m).innerHTML = nhanNC(nc, tg, ng) || '<span class="muted">+ Chọn nguyên công, người làm</span>'; }, { nguoi: $('#td-nguoi', m).value, sl: Number($('#td-sl', m).value) || 0 });
    $('#td-ok', m).onclick = (e) => chay(e.target, async () => {
      const sl = Number($('#td-sl', m).value);
      if (!$('#td-sp', m).value.trim() || !$('#td-ct', m).value.trim()) throw new Error('Thiếu tên sản phẩm hoặc chi tiết');
      if (!Number.isInteger(sl) || sl <= 0) throw new Error('SL phải là số nguyên dương');
      const ncs = $('#td-nc', m).value.split(';').map((x) => x.trim()).filter(Boolean).map((t) => { const n = timNC(t); if (!n) throw new Error(`Nguyên công "${t}" không có trong danh mục`); return n.id; });
      const d = await q(sb.from('dong_cong_viec').insert({ phieu_id: p.id, stt: (truoc.stt || 0) + 1, ten_san_pham: $('#td-sp', m).value.trim(), chi_tiet: $('#td-ct', m).value.trim(),
        dvt: $('#td-dvt', m).value.trim() || null, vat_lieu: $('#td-vl', m).value.trim() || null, quy_cach: $('#td-qc', m).value.trim() || null, sl_giao: sl }).select('id').single());
      const tgs = $('#td-tg', m).value.split(';').map((x) => Number(x.trim().replace(',', '.')));
      if (ncs.length) await q(sb.from('dong_cv_nguyen_cong').insert([...new Set(ncs)].map((ncId, j) => ({ dong_cv_id: d.id, nguyen_cong_id: ncId, thu_tu: j + 1, tg_dinh_muc_phut: tgs[ncs.indexOf(ncId)] > 0 ? tgs[ncs.indexOf(ncId)] : null }))));
      // Người làm: một người không ghi SL = làm cả SL giao
      const pv = docNguoi($('#td-nguoi', m).value).flatMap((g, j) => (ncs[j] ? g.map((x) => ({ nc: ncs[j], nv: x.nv, sl: Number(x.sl) || (g.length === 1 ? sl : 0) })) : []));
      if (pv.length) {
        try { await q(sb.rpc('luu_phan_viec', { p_dong_id: d.id, p_ds: pv })); }
        catch (err) { S.dongMo = null; dongModal(); dieuHuong(); throw new Error('Đã thêm dòng nhưng chưa lưu được người làm: ' + thongBaoLoi(err) + '. Bấm "Phân việc" ở dòng mới để giao lại.'); }
      }
      S.dongMo = null; dongModal(); toast('Đã thêm dòng'); dieuHuong();
    });
  });
}
