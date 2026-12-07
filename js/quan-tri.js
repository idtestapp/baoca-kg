/* App Báo ca – XN Khuôn gá · Quản trị: cấu hình, nhân viên, danh mục, chốt kỳ, nhật ký */
'use strict';

/* =====================================================================
   QUẢN TRỊ
   ===================================================================== */
async function manHinhQuanTri(tab) {
  const tabs = [['cau-hinh', 'Cấu hình'], ['nhan-vien', 'Nhân viên'], ['nhom', 'Nhóm'], ['to', 'Tổ'], ['may', 'Máy móc'], ['ca', 'Ca làm việc'], ['nguyen-cong', 'Nguyên công'], ['loi', 'Nguyên nhân lỗi'], ['ly-do', 'Lý do dừng'], ['chot-ky', 'Chốt kỳ'], ['nhat-ky', 'Nhật ký sửa']];
  await taiDanhMuc();
  $('#main').innerHTML = `<h1>Quản trị</h1><div class="tabs">${tabs.map(([k, t]) => `<a href="#/quan-tri/${k}" class="${tab === k ? 'on' : ''}">${t}</a>`).join('')}</div><div id="qt"></div>`;
  const f = { 'nhan-vien': qtNhanVien, nhom: qtNhom, to: qtTo, loi: qtLoi, may: qtMay, ca: qtCa, 'nguyen-cong': qtNguyenCong, 'ly-do': qtLyDo, 'cau-hinh': qtCauHinh, 'chot-ky': qtChotKy, 'nhat-ky': qtNhatKy }[tab];
  if (f) await f($('#qt'));
}

const LOAI_LD = { hc: 'HC', truong_ca: 'Trưởng ca', ld: 'LĐ' };
const tenNhom = (id) => (S.dm.nhom.find((x) => x.id === id) || {}).ten || '';
const tenTo = (id) => (S.dm.to.find((x) => x.id === id) || {}).ten || '';
const optNhom = (chon) => `<option value="">—</option>${S.dm.nhom.filter((x) => x.dang_dung || x.id === chon).map((x) => `<option value="${x.id}" ${x.id === chon ? 'selected' : ''}>${esc(x.ten)}</option>`).join('')}`;
const optTo = (chon) => `<option value="">—</option>${S.dm.to.filter((x) => x.dang_dung || x.id === chon).map((x) => `<option value="${x.id}" ${x.id === chon ? 'selected' : ''}>${esc(x.ten)}${x.nhom_id ? ' · ' + esc(tenNhom(x.nhom_id)) : ''}</option>`).join('')}`;
const optLoai = (chon) => `<option value="">—</option>${Object.entries(LOAI_LD).map(([k, t]) => `<option value="${k}" ${k === chon ? 'selected' : ''}>${t}</option>`).join('')}`;
const fmtHS = (v) => Number(v).toFixed(2).replace('.', ',');
const soHS = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return v === '' || v === null || v === undefined || !(n > 0) ? null : Math.round(n * 100) / 100; };

async function qtNhanVien(el) {
  const hoSo = Object.fromEntries((await q(sb.from('nhan_vien_ho_so').select('*'))).map((h) => [h.nhan_vien_id, h]));
  el.innerHTML = `<div class="row sb"><input type="search" id="nv-tim" class="grow" placeholder="Tìm mã, tên, nhóm…">
      <div class="row"><button class="btn" id="nv-excel">Nhập từ Excel</button><button class="btn chinh" id="nv-them">+ Nhân viên</button></div></div>
    <div class="scroll" style="margin-top:10px"><table class="t" id="nv-bang"></table></div>`;
  const ve = (l = '') => {
    l = boDau(l);
    $('#nv-bang').innerHTML = '<tr><th>Mã NV</th><th>Họ tên</th><th>Loại</th><th>Nhóm</th><th>Tổ</th><th class="n">HS</th><th>Vai trò</th><th>Trạng thái</th><th></th></tr>'
      + S.dm.nv.filter((n) => !l || boDau(`${n.ma_nv} ${n.ho_ten} ${tenNhom(n.nhom_id)} ${tenTo(n.to_id)} ${n.dien_giai || ''}`).includes(l)).map((n) => `<tr>
      <td><b>${esc(n.ma_nv)}</b></td><td>${esc(n.ho_ten)}${hoSo[n.id]?.sdt ? `<div class="muted small">${esc(hoSo[n.id].sdt)}</div>` : ''}</td>
      <td class="small">${esc(LOAI_LD[n.loai_ld] || '')}</td><td class="small">${esc(tenNhom(n.nhom_id))}${n.dien_giai && n.dien_giai !== tenNhom(n.nhom_id) ? `<div class="muted small">${esc(n.dien_giai)}</div>` : ''}</td>
      <td class="small">${esc(tenTo(n.to_id))}</td><td class="n">${n.he_so ? fmtHS(n.he_so) : ''}</td>
      <td class="small">${n.vai_tro.map((v) => VAI_TRO[v]).join(', ')}</td>
      <td>${n.dang_lam ? '<span class="badge da_duyet">Đang làm</span>' : '<span class="badge dong">Đã nghỉ</span>'}${n.phai_doi_mat_khau ? ' <span class="badge">Chưa đổi MK</span>' : ''}</td>
      <td style="white-space:nowrap"><button class="btn nho" data-sua-nv="${n.id}">Sửa</button> <button class="btn nho" data-mk="${n.id}">Đặt lại MK</button></td></tr>`).join('');
  };
  ve();
  $('#nv-tim').oninput = (e) => ve(e.target.value);
  const formVaiTro = (vt = ['cong_nhan']) => Object.entries(VAI_TRO).map(([k, t]) => `<label style="display:inline-flex;gap:6px;margin-right:12px;align-items:center"><input type="checkbox" class="chk" data-vt="${k}" ${vt.includes(k) ? 'checked' : ''}>${t}</label>`).join('');
  const docVaiTro = (m) => $$('[data-vt]', m).filter((c) => c.checked).map((c) => c.dataset.vt);
  const oThongTin = (n = {}, h = {}) => `<div class="grid3">
      <label class="f"><span>Loại lao động</span><select id="f-loai">${optLoai(n.loai_ld)}</select></label>
      <label class="f"><span>Nhóm (làm lương)</span><select id="f-nhom">${optNhom(n.nhom_id)}</select></label>
      <label class="f"><span>Tổ</span><select id="f-to">${optTo(n.to_id)}</select></label>
      <label class="f"><span>Hệ số (HS)</span><input type="text" inputmode="decimal" id="f-hs" value="${n.he_so ? fmtHS(n.he_so) : ''}" placeholder="vd 1,25"></label>
      <label class="f"><span>Ngày sinh</span><input type="date" id="f-ns" value="${esc(h.ngay_sinh || '')}"></label>
      <label class="f"><span>Số điện thoại</span><input type="text" id="f-sdt" value="${esc(h.sdt || '')}"></label></div>
      <label class="f"><span>Diễn giải công việc</span><input type="text" id="f-dg" value="${esc(n.dien_giai || '')}" placeholder="vd Nhóm máy phay CNC, tiện"></label>`;
  const docThongTin = (m) => {
    const hs = $('#f-hs', m).value.trim();
    if (hs && !soHS(hs)) throw new Error('Hệ số phải là số > 0, vd 1,25');
    return {
      nv: { loai_ld: $('#f-loai', m).value || null, nhom_id: Number($('#f-nhom', m).value) || null, to_id: Number($('#f-to', m).value) || null,
        he_so: soHS(hs), dien_giai: $('#f-dg', m).value.trim() || null },
      hs: { ngay_sinh: $('#f-ns', m).value || null, sdt: $('#f-sdt', m).value.trim() || null },
    };
  };
  const luuThongTin = async (id, tt) => {
    await q(sb.from('nhan_vien').update(tt.nv).eq('id', id));
    if (tt.hs.ngay_sinh || tt.hs.sdt || hoSo[id]) await q(sb.from('nhan_vien_ho_so').upsert({ nhan_vien_id: id, ...tt.hs }));
  };
  $('#nv-them').onclick = () => moModal(`<h3>Thêm nhân viên</h3>
      <div class="grid2"><label class="f"><span>Mã NV (không dấu, không cách)</span><input type="text" id="nv-ma"></label>
      <label class="f"><span>Họ tên</span><input type="text" id="nv-ten"></label></div>
      ${oThongTin()}
      <label class="f"><span>Vai trò</span><div>${formVaiTro()}</div></label>
      <label class="f"><span>Mật khẩu ban đầu (tối thiểu 6 ký tự, nhân viên sẽ phải đổi)</span><input type="text" id="nv-mk" autocomplete="off"></label>
      <div class="actions"><button class="btn chinh" id="nv-ok">Tạo</button><button class="btn" id="nv-huy">Hủy</button></div>`, (m) => {
    $('#nv-huy', m).onclick = dongModal;
    ganTaoNhanh($('#f-nhom', m), 'nhom'); ganTaoNhanh($('#f-to', m), 'to');
    $('#nv-ok', m).onclick = (e) => chay(e.target, async () => {
      const vt = docVaiTro(m); if (!vt.length) throw new Error('Chọn ít nhất một vai trò');
      const tt = docThongTin(m);
      const id = await q(sb.rpc('tao_tai_khoan', { p_ma_nv: $('#nv-ma', m).value.trim(), p_ho_ten: $('#nv-ten', m).value.trim(), p_vai_tro: vt, p_mat_khau: $('#nv-mk', m).value }));
      await luuThongTin(id, tt);
      dongModal(); toast('Đã tạo tài khoản'); dieuHuong();
    });
  });
  $('#nv-excel').onclick = () => nhapNhanVienExcel(hoSo);
  $('#nv-bang').onclick = (e) => {
    const s = e.target.closest('[data-sua-nv]'), mk = e.target.closest('[data-mk]');
    if (s) {
      const n = S.dm.nv.find((x) => x.id === s.dataset.suaNv);
      moModal(`<h3>Sửa nhân viên ${esc(n.ma_nv)}</h3>
        <div class="grid2"><label class="f"><span>Mã NV</span><input type="text" id="sn-ma" value="${esc(n.ma_nv)}"></label>
        <label class="f"><span>Họ tên</span><input type="text" id="sn-ten" value="${esc(n.ho_ten)}"></label></div>
        ${oThongTin(n, hoSo[n.id])}
        <label class="f"><span>Vai trò</span><div>${formVaiTro(n.vai_tro)}</div></label>
        <label class="f"><span>Trạng thái</span><select id="sn-tt"><option value="1">Đang làm</option><option value="0" ${n.dang_lam ? '' : 'selected'}>Đã nghỉ (khóa đăng nhập)</option></select></label>
        <p class="muted small">Đổi nhóm, tổ hoặc hệ số có hiệu lực từ hôm nay; phiếu báo ca các tháng trước vẫn in theo giá trị cũ.</p>
        <div class="actions"><button class="btn chinh" id="sn-ok">Lưu</button><button class="btn" id="sn-huy">Hủy</button></div>`, (m) => {
        $('#sn-huy', m).onclick = dongModal;
        ganTaoNhanh($('#f-nhom', m), 'nhom'); ganTaoNhanh($('#f-to', m), 'to');
        $('#sn-ok', m).onclick = (ev) => chay(ev.target, async () => {
          const vt = docVaiTro(m); if (!vt.length) throw new Error('Chọn ít nhất một vai trò');
          if (n.id === S.me.id && !vt.includes('quan_tri')) throw new Error('Không tự bỏ quyền quản trị của chính mình');
          const tt = docThongTin(m);
          await q(sb.from('nhan_vien').update({ ma_nv: $('#sn-ma', m).value.trim(), ho_ten: $('#sn-ten', m).value.trim(), vai_tro: vt, dang_lam: $('#sn-tt', m).value === '1' }).eq('id', n.id));
          await luuThongTin(n.id, tt);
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

/* ---------- Nhập danh sách công nhân từ file Excel đang dùng ---------- */
const COT_NV = [
  ['ma', ['ma nhan vien', 'ma nv', 'ma so', 'ma']],
  ['ten', ['ho va ten', 'ho ten', 'ten nhan vien', 'ten']],
  ['ngay_sinh', ['ngay thang nam sinh', 'ngay sinh']],
  ['sdt', ['sdt lien he', 'sdt', 'so dien thoai', 'dien thoai']],
  ['loai', ['phan nhom', 'loai lao dong', 'loai']],
  ['nhom', ['lam luong', 'nhom lam luong', 'nhom cong viec', 'nhom']],
  ['dien_giai', ['dien giai chi tiet', 'dien giai']],
  ['to', ['to', 'to san xuat']],
  ['he_so', ['hs', 'he so']],
  ['vai_tro', ['vai tro']],
  ['mat_khau', ['mat khau ban dau', 'mat khau']],
];
function docBangNhanVien(rows) {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const tren = (rows[i] || []).map((x) => boDau(x));
    if (!tren.some((h) => h.startsWith('ma')) || !tren.some((h) => h.includes('ten'))) continue;
    const duoi = (rows[i + 1] || []).map((x) => boDau(x));
    const coDuoi = duoi.some((h) => /lam luong|dien giai/.test(h));
    const so = Math.max(tren.length, duoi.length);
    const ten = Array.from({ length: so }, (_, j) => (coDuoi && duoi[j] ? duoi[j] : tren[j] || ''));
    const map = {};
    for (const chinhXac of [true, false]) {
      ten.forEach((h, j) => {
        if (!h || Object.values(map).includes(j)) return;
        const c = COT_NV.find(([k, ali]) => map[k] === undefined && ali.some((a) => (chinhXac ? h === a : h.startsWith(a + ' '))));
        if (c) map[c[0]] = j;
      });
    }
    if (map.ma === undefined || map.ten === undefined) continue;
    const lay = (r, k) => (map[k] === undefined ? '' : r[map[k]]);
    const ds = [];
    for (let r = i + (coDuoi ? 2 : 1); r < rows.length; r++) {
      const x = rows[r] || [];
      const ma = typeof lay(x, 'ma') === 'number' ? String(lay(x, 'ma')) : oChu(lay(x, 'ma'));
      if (!ma) continue;
      ds.push({ hang: r + 1, ma, ten: oChu(lay(x, 'ten')), ngay_sinh: lay(x, 'ngay_sinh'), sdt: oChu(lay(x, 'sdt')), loai: oChu(lay(x, 'loai')),
        nhom: oChu(lay(x, 'nhom')), dien_giai: oChu(lay(x, 'dien_giai')), to: oChu(lay(x, 'to')), he_so: lay(x, 'he_so'),
        vai_tro: oChu(lay(x, 'vai_tro')), mat_khau: oChu(lay(x, 'mat_khau')) });
    }
    return { ds, map };
  }
  throw new Error('Không tìm thấy dòng tiêu đề có cột "Mã nhân viên" và "Họ và tên".');
}
const LOAI_TU_CHU = { hc: 'hc', 'truong ca': 'truong_ca', ld: 'ld', 'lao dong': 'ld' };
const VAI_TRO_THEO_LOAI = { hc: ['quan_doc'], truong_ca: ['truong_ca'], ld: ['cong_nhan'] };

function nhapNhanVienExcel(hoSo) {
  let kq = null, tenFile = '';
  moModal(`<h3>Nhập danh sách nhân viên từ Excel</h3>
    <p class="small">Dùng luôn file danh sách công nhân đang có. App nhận cột theo tên tiêu đề: <b>Mã nhân viên</b>, <b>Họ và tên</b>, Ngày tháng năm sinh, SĐT liên hệ, Phân nhóm (HC / Trưởng ca / LĐ), Nhóm công việc – Làm lương, Diễn giải chi tiết, Tổ, HS. Mã đã có thì cập nhật thông tin, mã mới thì tạo tài khoản.</p>
    <label class="f"><span>Mật khẩu ban đầu chung cho tài khoản mới (tối thiểu 6 ký tự)</span><input type="text" id="ex-mk" autocomplete="off"></label>
    <div class="actions"><label class="btn chinh">Chọn file Excel<input type="file" id="ex-file" accept=".xlsx,.xls,.csv" class="hide"></label></div>
    <div id="ex-xem"></div>`, (m) => {
    m.style.maxWidth = '980px';
    $('#ex-file', m).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      e.target.value = '';
      try {
        const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true });
        kq = docBangNhanVien(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' }));
        tenFile = f.name; ve();
      } catch (err) { toast('Không đọc được file: ' + thongBaoLoi(err), true); }
    };
    function chuanHoa() {
      return kq.ds.map((r) => {
        const loi = [];
        const cu = S.dm.nv.find((n) => n.ma_nv.toLowerCase() === r.ma.toLowerCase());
        if (!/^[A-Za-z0-9._-]+$/.test(r.ma)) loi.push('mã chỉ gồm chữ không dấu, số, . _ -');
        if (!r.ten) loi.push('thiếu họ tên');
        const loai = r.loai ? LOAI_TU_CHU[boDau(r.loai)] : null;
        if (r.loai && !loai) loi.push(`phân nhóm "${r.loai}" không hiểu (HC / Trưởng ca / LĐ)`);
        const nhom = r.nhom ? S.dm.nhom.find((x) => boDau(x.ten) === boDau(r.nhom)) : null;
        const to = r.to ? S.dm.to.find((x) => boDau(x.ten) === boDau(r.to)) : null;
        if (r.to && !to) loi.push(`tổ "${r.to}" chưa có trong danh mục`);
        const hs = r.he_so === '' ? null : soHS(r.he_so);
        if (r.he_so !== '' && !hs) loi.push(`HS "${r.he_so}" không phải số`);
        const ns = oNgay(r.ngay_sinh);
        if (ns === undefined) loi.push(`ngày sinh "${oChu(r.ngay_sinh)}" không đúng dạng`);
        const ten2vt = Object.fromEntries(Object.entries(VAI_TRO).map(([k, t]) => [boDau(t), k]));
        const vt = r.vai_tro ? tachNC(r.vai_tro).map((x) => ten2vt[boDau(x)]).filter(Boolean) : (cu ? cu.vai_tro : VAI_TRO_THEO_LOAI[loai] || ['cong_nhan']);
        return { ...r, cu, loai, nhomObj: nhom, toObj: to, hs, ns: ns || null, vt, loi, thieuNhom: r.nhom && !nhom };
      });
    }
    function ve() {
      const ds = chuanHoa();
      const thieu = [...new Map(ds.filter((r) => r.thieuNhom).map((r) => [boDau(r.nhom), r.nhom])).values()];
      const moi = ds.filter((r) => !r.cu).length;
      $('#ex-xem', m).innerHTML = `<div class="the-so"><div class="o-so"><span>File</span><b>${esc(tenFile)}</b></div>
          <div class="o-so"><span>Số người</span><b>${ds.length}</b></div><div class="o-so"><span>Tạo mới</span><b>${moi}</b></div>
          <div class="o-so"><span>Cập nhật</span><b>${ds.length - moi}</b></div></div>
        ${thieu.length ? `<div class="canh-bao"><b>${thieu.length} nhóm chưa có trong danh mục:</b> ${thieu.map(esc).join(', ')}
          <div class="actions"><button class="btn nho chinh" id="ex-them-nhom">Thêm tất cả vào danh mục nhóm</button></div></div>` : ''}
        <div class="scroll" style="max-height:46vh"><table class="t"><tr><th>Hàng</th><th>Mã NV</th><th>Họ tên</th><th>Ngày sinh</th><th>SĐT</th><th>Loại</th><th>Nhóm</th><th>Diễn giải</th><th class="n">HS</th><th>Vai trò</th><th>Xử lý</th></tr>
          ${ds.map((r) => `<tr><td class="muted">${r.hang}</td><td><b>${esc(r.ma)}</b></td><td>${esc(r.ten)}</td><td class="small">${r.ns ? ngayVN(r.ns) : ''}</td><td class="small">${esc(r.sdt)}</td>
            <td class="small">${esc(LOAI_LD[r.loai] || r.loai || '')}</td><td class="small" ${r.thieuNhom ? 'style="color:var(--do)"' : ''}>${esc(r.nhom)}</td><td class="small">${esc(r.dien_giai)}</td>
            <td class="n">${r.hs ? fmtHS(r.hs) : ''}</td><td class="small">${r.vt.map((v) => VAI_TRO[v]).join(', ')}</td>
            <td class="small">${r.loi.length ? `<span style="color:var(--do)">${esc(r.loi.join('; '))}</span>` : r.cu ? 'Cập nhật' : '<b>Tạo mới</b>'}</td></tr>`).join('')}</table></div>
        <div class="actions"><button class="btn chinh" id="ex-ok" ${ds.some((r) => !r.loi.length) ? '' : 'disabled'}>Thực hiện ${ds.filter((r) => !r.loi.length).length} người</button></div>
        <div id="ex-kq" class="small"></div>`;
      const nutNhom = $('#ex-them-nhom', m);
      if (nutNhom) nutNhom.onclick = () => chay(nutNhom, async () => { await q(sb.rpc('them_nhom', { p_ten: thieu })); await taiDanhMuc(); toast(`Đã thêm ${thieu.length} nhóm`); ve(); });
      $('#ex-ok', m).onclick = (ev) => chay(ev.target, async () => {
        const lam = ds.filter((r) => !r.loi.length);
        const mk = $('#ex-mk', m).value;
        if (lam.some((r) => !r.cu && !(r.mat_khau || mk))) throw new Error('Nhập mật khẩu ban đầu chung cho tài khoản mới');
        if (lam.some((r) => r.thieuNhom) && !await hoi('Nhóm chưa có', 'Một số nhóm chưa có trong danh mục, những người đó sẽ để trống nhóm. Tiếp tục?', 'Tiếp tục')) return;
        const ketQua = [];
        for (const r of lam) {
          try {
            let id = r.cu?.id;
            if (!id) id = await q(sb.rpc('tao_tai_khoan', { p_ma_nv: r.ma, p_ho_ten: r.ten, p_vai_tro: r.vt, p_mat_khau: r.mat_khau || mk }));
            const nv = { ho_ten: r.ten, loai_ld: r.loai || r.cu?.loai_ld || null, dien_giai: r.dien_giai || null };
            if (r.nhomObj || !r.cu) nv.nhom_id = r.nhomObj?.id || null;
            if (r.toObj) nv.to_id = r.toObj.id;
            if (r.hs) nv.he_so = r.hs;
            await q(sb.from('nhan_vien').update(nv).eq('id', id));
            if (r.ns || r.sdt) await q(sb.from('nhan_vien_ho_so').upsert({ nhan_vien_id: id, ngay_sinh: r.ns || hoSo[id]?.ngay_sinh || null, sdt: r.sdt || hoSo[id]?.sdt || null }));
            ketQua.push(`${esc(r.ma)}: <span style="color:var(--luc)">${r.cu ? 'đã cập nhật' : 'đã tạo'}</span>`);
          } catch (err) { ketQua.push(`${esc(r.ma)}: <span style="color:var(--do)">${esc(thongBaoLoi(err))}</span>`); }
          $('#ex-kq', m).innerHTML = ketQua.join(' · ');
        }
        await taiDanhMuc(); toast(`Đã xử lý ${lam.length} người`);
        ev.target.textContent = 'Xong — đóng'; ev.target.onclick = () => { dongModal(); dieuHuong(); };
      });
    }
  });
}

function qtDanhMuc(el, cfg) {
  const ds = S.dm[cfg.dm];
  el.innerHTML = `<div class="row sb"><span class="muted">${ds.length} mục</span><div class="row">
      ${cfg.excel ? '<label class="btn">Nhập từ Excel<input type="file" id="dm-file" accept=".xlsx,.xls,.csv" class="hide"></label>' : ''}
      <button class="btn chinh" id="dm-them">+ Thêm</button></div></div>
    ${cfg.excel ? `<p class="muted small">File Excel: dòng đầu là tiêu đề, các cột theo thứ tự: ${cfg.cot.filter((c) => c[2] !== 'chon').map((c) => c[1]).join(', ')}.</p>` : ''}
    <div class="scroll" style="margin-top:8px"><table class="t"><tr>${cfg.cot.map((c) => `<th>${c[1]}</th>`).join('')}<th>Trạng thái</th><th></th></tr>
    ${ds.map((r) => `<tr>${cfg.cot.map((c) => `<td>${esc(c[3] ? c[3](r[c[0]]) : r[c[0]])}</td>`).join('')}
      <td>${r.dang_dung ? '<span class="badge da_duyet">Đang dùng</span>' : '<span class="badge dong">Ngừng</span>'}</td>
      <td><button class="btn nho" data-sua="${r.id}">Sửa</button></td></tr>`).join('')}</table></div>`;
  const form = (r) => moModal(`<h3>${r ? 'Sửa' : 'Thêm'} ${cfg.ten}</h3>
      ${cfg.cot.map(([k, t, kieu, , opts, tn]) => (kieu === 'chon'
    ? `<label class="f"><span>${t}</span><select data-k="${k}" ${tn ? `data-tao="${tn}"` : ''}>${opts(r ? r[k] : null)}</select></label>`
    : `<label class="f"><span>${t}</span><input type="${kieu || 'text'}" data-k="${k}" value="${esc(r ? (kieu === 'time' ? String(r[k]).slice(0, 5) : r[k] ?? '') : '')}"></label>`)).join('')}
      <label class="f"><span>Trạng thái</span><select id="dm-tt"><option value="1">Đang dùng</option><option value="0" ${r && !r.dang_dung ? 'selected' : ''}>Ngừng dùng</option></select></label>
      <div class="actions"><button class="btn chinh" id="dm-ok">Lưu</button><button class="btn" id="dm-huy">Hủy</button></div>`, (m) => {
    $('#dm-huy', m).onclick = dongModal;
    $$('select[data-tao]', m).forEach((sel) => ganTaoNhanh(sel, sel.dataset.tao));
    $('#dm-ok', m).onclick = (e) => chay(e.target, async () => {
      const v = { dang_dung: $('#dm-tt', m).value === '1' };
      $$('[data-k]', m).forEach((i) => { const kieu = cfg.cot.find((c) => c[0] === i.dataset.k)[2]; v[i.dataset.k] = kieu === 'number' || kieu === 'chon' ? (i.value === '' ? null : Number(i.value)) : i.value.trim(); });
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
      const v = rows.map((r) => Object.fromEntries(cfg.cot.filter((c) => c[2] !== 'chon').map(([k], i) => [k, String(r[i] ?? '').trim()])));
      await q(sb.from(cfg.bang).upsert(v, { onConflict: cfg.khoa }));
      toast(`Đã nhập ${v.length} dòng`); dieuHuong();
    });
    e.target.value = '';
  };
}
const qtMay = (el) => qtDanhMuc(el, { dm: 'may', bang: 'may_moc', ten: 'máy', excel: true, khoa: 'ma_may', batBuoc: ['ma_may', 'ten_may'], cot: [['ma_may', 'Mã máy'], ['ten_may', 'Tên máy'], ['nhom_id', 'Nhóm (không bắt buộc)', 'chon', tenNhom, optNhom, 'nhom']] });
const qtNhom = (el) => qtDanhMuc(el, { dm: 'nhom', bang: 'nhom', ten: 'nhóm', batBuoc: ['ten'], cot: [['ten', 'Tên nhóm (theo cột Làm lương)'], ['thu_tu', 'Thứ tự hiển thị', 'number']] });
const qtTo = (el) => qtDanhMuc(el, { dm: 'to', bang: 'to_sx', ten: 'tổ', batBuoc: ['ten'], cot: [['ten', 'Tên tổ'], ['nhom_id', 'Thuộc nhóm', 'chon', tenNhom, optNhom, 'nhom']] });
const qtLoi = (el) => qtDanhMuc(el, { dm: 'loi', bang: 'nguyen_nhan_loi', ten: 'nguyên nhân lỗi', batBuoc: ['ten'], cot: [['ten', 'Nguyên nhân lỗi'], ['thu_tu', 'Thứ tự hiển thị', 'number']] });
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
