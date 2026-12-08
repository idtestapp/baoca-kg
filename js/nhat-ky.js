/* App Báo ca – XN Khuôn gá · Nhật ký sửa: mỗi lần thao tác (một giao dịch) là một dòng dễ hiểu;
   bấm vào để xem từng trường trước/sau, mở thẳng báo ca hoặc phiếu liên quan. */
'use strict';

const NK_BANG = {
  bao_ca: 'Báo ca', bao_ca_gia_cong: 'Dòng gia công', bao_ca_dung: 'Dừng máy / chờ việc', yeu_cau_sua: 'Yêu cầu sửa',
  phieu_giao_viec: 'Phiếu giao việc', dong_cong_viec: 'Dòng công việc', dong_cv_nguyen_cong: 'Nguyên công của dòng', phan_viec: 'Phân việc',
  nhan_vien: 'Nhân viên', nhan_vien_ho_so: 'Hồ sơ nhân viên', cau_hinh: 'Cấu hình', ky_chot: 'Chốt kỳ',
  nhom: 'Nhóm', to_sx: 'Tổ', nguyen_nhan_loi: 'Nguyên nhân lỗi',
};
const NK_NHOM = {
  bao_ca: ['bao_ca', 'bao_ca_gia_cong', 'bao_ca_dung', 'yeu_cau_sua'],
  phieu: ['phieu_giao_viec', 'dong_cong_viec', 'dong_cv_nguyen_cong', 'phan_viec'],
  nhan_vien: ['nhan_vien', 'nhan_vien_ho_so'],
  danh_muc: ['cau_hinh', 'nhom', 'to_sx', 'nguyen_nhan_loi'],
  ky_chot: ['ky_chot'],
};
const NK_HANH_DONG = { INSERT: 'Thêm', UPDATE: 'Sửa', DELETE: 'Xóa' };
const NK_TRUONG = {
  nhan_vien_id: 'Công nhân', ngay_bao_ca: 'Ngày báo ca', ca_id: 'Ca', gio_cong_phut: 'Giờ công (phút)', trang_thai: 'Trạng thái',
  thoi_diem_nhap: 'Lúc nhập', thoi_diem_gui: 'Lúc gửi duyệt', nguoi_nhap_ho: 'Người nhập hộ', nguoi_duyet: 'Người duyệt', thoi_diem_duyet: 'Lúc duyệt',
  ly_do_tra_lai: 'Lý do trả lại', dong_cv_id: 'Dòng công việc', nguyen_cong_id: 'Nguyên công', may_id: 'Máy', sl_ok: 'OK', sl_ng: 'NG',
  so_bien_ban: 'Số biên bản', phut_may: 'Phút máy', ng_chi_tiet: 'NG theo nguyên nhân', loai: 'Loại', ly_do_id: 'Lý do dừng', ghi_chu: 'Ghi chú', phut: 'Phút',
  nguoi_de_nghi: 'Người đề nghị', noi_dung: 'Nội dung đề nghị', ly_do: 'Lý do', nguoi_xu_ly: 'Người xử lý', thoi_diem_xu_ly: 'Lúc xử lý', ly_do_tu_choi: 'Lý do từ chối',
  so_phieu: 'Số phiếu', so_lenh_kh: 'KH lệnh', ngay_lap: 'Ngày lập', tien_do_hoan_thanh: 'Tiến độ hoàn thành', ngay_xl_nhiet: 'Ngày XL nhiệt', uu_tien: 'Ưu tiên',
  thang_kh: 'Tháng KH', nam_kh: 'Năm KH', tuan_kh: 'Tuần KH', nguoi_giao: 'Người giao', nguoi_thuc_hien_du_kien: 'Người thực hiện dự kiến',
  phieu_id: 'Phiếu', stt: 'STT', ten_san_pham: 'Sản phẩm', chi_tiet: 'Chi tiết', dvt: 'ĐVT', vat_lieu: 'Vật liệu', quy_cach: 'Quy cách', dang_vt: 'Dạng VT',
  noi_cap: 'Nơi cấp', ngay_cap: 'Ngày cấp', sl_giao: 'SL giao', dong_goc_id: 'Dòng gốc (giao bù)', thu_tu: 'Thứ tự', tg_dinh_muc_phut: 'T/G định mức (phút)',
  ma_nv: 'Mã NV', ho_ten: 'Họ tên', vai_tro: 'Vai trò', dang_lam: 'Đang làm', phai_doi_mat_khau: 'Phải đổi mật khẩu', nhom_id: 'Nhóm', to_id: 'Tổ',
  loai_ld: 'Loại lao động', he_so: 'Hệ số', dien_giai: 'Diễn giải', ngay_sinh: 'Ngày sinh', sdt: 'SĐT', khoa: 'Tham số', gia_tri: 'Giá trị', mo_ta: 'Mô tả',
  thang: 'Tháng', nguoi_chot: 'Người chốt', thoi_diem: 'Thời điểm', ten: 'Tên', dang_dung: 'Đang dùng', loi_id: 'Nguyên nhân',
  id: 'Mã dòng', xoa: 'Xóa dòng', sua: 'Sửa dòng', them: 'Thêm dòng', dung: 'Dừng/chờ',
};
const NK_AN = new Set(['id', 'tao_luc', 'cap_nhat_luc', 'bao_ca_id']);
const TT_PHIEU_NK = { mo: 'Đang mở', dong: 'Đã đóng' };
const TT_YC_NK = { cho: 'Chờ xử lý', chap_nhan: 'Chấp nhận', tu_choi: 'Từ chối' };

// Hiển thị một giá trị theo tên trường
function nkGiaTri(k, v, bang) {
  if (v === null || v === undefined || v === '') return '<span class="muted">—</span>';
  const nv = (id) => `${esc(maNV(id))} · ${esc(tenNV(id))}`;
  if (['nhan_vien_id', 'nguoi_nhap_ho', 'nguoi_duyet', 'nguoi_de_nghi', 'nguoi_xu_ly', 'nguoi_giao', 'nguoi_chot', 'nguoi_thuc_hien_du_kien'].includes(k)) return nv(v);
  if (k === 'ca_id') return esc(tenCa(v));
  if (k === 'may_id') return esc(tenMay(v));
  if (k === 'nguyen_cong_id') return esc(tenNC(v));
  if (k === 'ly_do_id') return esc((S.dm.ld.find((x) => x.id === v) || {}).ten || '#' + v);
  if (k === 'nhom_id') return esc(tenNhom(v) || '#' + v);
  if (k === 'to_id') return esc(tenTo(v) || '#' + v);
  if (k === 'loi_id') return esc(tenLoi(v));
  if (k === 'ng_chi_tiet') return esc(fmtNgCT(v) || '—');
  if (k === 'trang_thai') return esc((bang === 'phieu_giao_viec' ? TT_PHIEU_NK[v] : bang === 'yeu_cau_sua' ? TT_YC_NK[v] : null) || TRANG_THAI[v] || TT_DONG[v] || v);
  if (k === 'loai') return v === 'dung_may' ? 'Dừng máy' : v === 'cho_viec' ? 'Chờ việc' : esc(v);
  if (k === 'uu_tien') return v === 'khan_cap' ? 'Khẩn cấp' : 'Thường';
  if (k === 'vai_tro' && Array.isArray(v)) return esc(v.map((x) => VAI_TRO[x] || x).join(', '));
  if (typeof v === 'boolean') return v ? 'Có' : 'Không';
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return esc(gioVN(v));
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return esc(ngayVN(v));
  if (Array.isArray(v)) {
    if (!v.length) return '<span class="muted">không có</span>';
    if (v.every((x) => typeof x !== 'object')) return esc(v.map((x) => '#' + x).join(', '));
    const cot = [...new Set(v.flatMap((x) => Object.keys(x)))];
    return `<table class="t nk-con"><tr>${cot.map((c) => `<th>${esc(NK_TRUONG[c] || c)}</th>`).join('')}</tr>
      ${v.map((x) => `<tr>${cot.map((c) => `<td>${nkGiaTri(c, x[c], bang)}</td>`).join('')}</tr>`).join('')}</table>`;
  }
  if (typeof v === 'object') return Object.entries(v).map(([a, b]) => `<div><span class="muted">${esc(NK_TRUONG[a] || a)}:</span> ${nkGiaTri(a, b, bang)}</div>`).join('');
  if (typeof v === 'number') return fmtSo(v);
  return esc(v);
}
const nkBang = (x) => NK_BANG[x.bang] || x.bang;
const nkDong = (x) => x.gia_tri_moi || x.gia_tri_cu || {};
// Các trường thay đổi của một dòng nhật ký: [{k, cu, moi}]
function nkThayDoi(x) {
  const cu = x.gia_tri_cu || {}, moi = x.gia_tri_moi || {};
  const keys = [...new Set([...Object.keys(cu), ...Object.keys(moi)])].filter((k) => !NK_AN.has(k));
  if (x.hanh_dong === 'UPDATE') return keys.filter((k) => JSON.stringify(cu[k]) !== JSON.stringify(moi[k])).map((k) => ({ k, cu: cu[k], moi: moi[k] }));
  const src = x.hanh_dong === 'INSERT' ? moi : cu;
  return keys.filter((k) => src[k] !== null && src[k] !== '' && src[k] !== undefined).map((k) => ({ k, cu: x.hanh_dong === 'DELETE' ? cu[k] : undefined, moi: x.hanh_dong === 'INSERT' ? moi[k] : undefined }));
}

// Mô tả việc của một nhóm dòng (cùng người, cùng giao dịch)
function nkViec(rows) {
  const tt = (x) => { const c = (x.gia_tri_cu || {}).trang_thai, m = (x.gia_tri_moi || {}).trang_thai; return c !== m ? [c, m] : null; };
  const bc = rows.find((x) => x.bang === 'bao_ca' && x.hanh_dong === 'UPDATE' && tt(x));
  if (bc) {
    const [c, m] = tt(bc);
    const ten = { 'nhap>cho_duyet': 'Gửi duyệt', 'tra_lai>cho_duyet': 'Gửi duyệt lại', 'cho_duyet>nhap': 'Rút lại báo ca', 'cho_duyet>da_duyet': 'Duyệt báo ca',
      'cho_duyet>tra_lai': 'Trả lại báo ca', 'da_duyet>cho_duyet': 'Hủy duyệt báo ca' }[`${c}>${m}`];
    if (ten) return ten;
  }
  const yc = rows.find((x) => x.bang === 'yeu_cau_sua');
  if (yc) {
    if (yc.hanh_dong === 'INSERT') return 'Gửi yêu cầu sửa';
    const m = (yc.gia_tri_moi || {}).trang_thai;
    if (m === 'chap_nhan') return 'Chấp nhận yêu cầu sửa';
    if (m === 'tu_choi') return 'Từ chối yêu cầu sửa';
  }
  const kc = rows.find((x) => x.bang === 'ky_chot');
  if (kc) return kc.hanh_dong === 'DELETE' ? 'Mở khóa tháng' : 'Chốt tháng';
  const dong = rows.find((x) => x.bang === 'dong_cong_viec' && x.hanh_dong === 'UPDATE');
  if (dong) {
    const t = tt(dong);
    if (t && t[1] === 'dong') return 'Đóng dòng công việc';
    if (t && t[0] === 'dong') return 'Mở lại dòng công việc';
    if ((dong.gia_tri_cu || {}).sl_giao !== (dong.gia_tri_moi || {}).sl_giao) return 'Sửa SL giao';
  }
  const ph = rows.find((x) => x.bang === 'phieu_giao_viec' && x.hanh_dong === 'UPDATE' && tt(x));
  if (ph) return tt(ph)[1] === 'dong' ? 'Đóng phiếu' : 'Mở lại phiếu';
  if (rows.some((x) => ['bao_ca_gia_cong', 'bao_ca_dung'].includes(x.bang)) || rows.some((x) => x.bang === 'bao_ca' && x.hanh_dong === 'UPDATE')) {
    return rows.some((x) => x.ly_do) ? 'Sửa số liệu báo ca' : 'Nhập / sửa báo ca';
  }
  const x = rows[0];
  return `${NK_HANH_DONG[x.hanh_dong] || x.hanh_dong} ${nkBang(x).toLowerCase()}`;
}

async function qtNhatKy(el) {
  const hn = homNay();
  const st = { tu: congNgay(hn, -30), den: hn, nhom: '', nguoi: '', coLyDo: true, tim: '', ds: [], het: false };
  el.innerHTML = `<div class="card bo-loc"><div class="hang-loc">
      <label class="f"><span>Từ ngày</span><input type="date" id="nk-tu" value="${st.tu}"></label>
      <label class="f"><span>Đến ngày</span><input type="date" id="nk-den" value="${st.den}"></label>
      <label class="f"><span>Đối tượng</span><select id="nk-nhom"><option value="">Tất cả</option><option value="bao_ca">Báo ca</option><option value="phieu">Phiếu giao việc</option>
        <option value="nhan_vien">Nhân viên</option><option value="danh_muc">Cấu hình, danh mục</option><option value="ky_chot">Chốt kỳ</option></select></label>
      <label class="f"><span>Người làm</span><select id="nk-nguoi" class="tim"><option value="">Tất cả</option>${S.dm.nv.map((n) => `<option value="${n.id}">${esc(n.ma_nv)} · ${esc(n.ho_ten)}</option>`).join('')}</select></label>
      <label class="f grow"><span>Tìm</span><input type="search" id="nk-tim" placeholder="Lý do, việc, tên, mã…"></label>
      <label class="o-chon"><input type="checkbox" class="chk" id="nk-ly-do" checked> Chỉ thay đổi có ghi lý do</label></div></div>
    <p class="muted small" id="nk-tt"></p><div id="nk-bang"><div class="loading">Đang tải…</div></div>
    <div class="row" style="justify-content:center"><button class="btn" id="nk-them" hidden>Tải thêm</button></div>`;
  const ctx = { bc: new Map(), dong: new Map(), phieu: new Map() };

  async function taiNguCanh(rows) {
    const idBc = new Set(), idDong = new Set(), idPhieu = new Set();
    rows.forEach((x) => {
      const r = nkDong(x);
      if (x.bang === 'bao_ca') idBc.add(Number(x.ban_ghi_id));
      if (r.bao_ca_id) idBc.add(r.bao_ca_id);
      if (x.bang === 'phieu_giao_viec') idPhieu.add(Number(x.ban_ghi_id));
      if (x.bang === 'dong_cong_viec') idDong.add(Number(x.ban_ghi_id));
      if (r.dong_cv_id) idDong.add(r.dong_cv_id);
      if (r.phieu_id) idPhieu.add(r.phieu_id);
    });
    const theoLo = async (ids, map, tao) => {
      const can = [...ids].filter((i) => i && !map.has(i));
      for (let i = 0; i < can.length; i += 200) (await q(tao(can.slice(i, i + 200)))).forEach((r) => map.set(r.id, r));
    };
    await theoLo(idBc, ctx.bc, (ids) => sb.from('bao_ca').select('id, nhan_vien_id, ngay_bao_ca').in('id', ids));
    await theoLo(idDong, ctx.dong, (ids) => sb.from('dong_cong_viec').select('id, phieu_id, ten_san_pham, chi_tiet').in('id', ids));
    ctx.dong.forEach((d) => idPhieu.add(d.phieu_id));
    await theoLo(idPhieu, ctx.phieu, (ids) => sb.from('phieu_giao_viec').select('id, so_phieu, so_lenh_kh').in('id', ids));
  }
  // Đối tượng của một nhóm: chữ hiển thị + đường dẫn mở
  function doiTuong(rows) {
    for (const x of rows) {
      const r = nkDong(x);
      const bcId = x.bang === 'bao_ca' ? Number(x.ban_ghi_id) : r.bao_ca_id;
      if (bcId) {
        const b = ctx.bc.get(bcId) || (x.bang === 'bao_ca' ? r : null);
        return { chu: b ? `Báo ca ${maNV(b.nhan_vien_id)} · ${tenNV(b.nhan_vien_id)} · ${ngayVN(b.ngay_bao_ca)}` : `Báo ca #${bcId} (đã xóa)`, link: ctx.bc.has(bcId) ? '#/bao-ca/' + bcId : '' };
      }
      const dongId = x.bang === 'dong_cong_viec' ? Number(x.ban_ghi_id) : r.dong_cv_id;
      const phieuId = x.bang === 'phieu_giao_viec' ? Number(x.ban_ghi_id) : r.phieu_id || (ctx.dong.get(dongId) || {}).phieu_id;
      if (phieuId) {
        const p = ctx.phieu.get(phieuId), d = ctx.dong.get(dongId);
        return { chu: `Phiếu ${p ? p.so_phieu : '#' + phieuId}${d ? ` · ${d.chi_tiet}` : ''}`, link: p ? '#/phieu/' + phieuId : '' };
      }
      if (x.bang === 'nhan_vien' || x.bang === 'nhan_vien_ho_so') { const id = r.id || r.nhan_vien_id; return { chu: `Nhân viên ${maNV(id)} · ${tenNV(id)}`, link: '' }; }
      if (x.bang === 'ky_chot') return { chu: `Tháng ${String(r.thang || x.ban_ghi_id).slice(5, 7)}/${String(r.thang || x.ban_ghi_id).slice(0, 4)}`, link: '' };
      if (x.bang === 'cau_hinh') return { chu: `Cấu hình: ${r.mo_ta || r.khoa}`, link: '' };
      return { chu: `${nkBang(x)}: ${r.ten || r.ma_nv || '#' + x.ban_ghi_id}`, link: '' };
    }
    return { chu: '', link: '' };
  }

  async function tai(them) {
    if (!them) { st.ds = []; st.het = false; $('#nk-bang').innerHTML = '<div class="loading">Đang tải…</div>'; }
    let x = sb.from('nhat_ky_sua').select('*').neq('bang', 'nhat_ky_sua')
      .gte('thoi_diem', st.tu + 'T00:00:00+07:00').lte('thoi_diem', st.den + 'T23:59:59.999+07:00');
    if (st.coLyDo) x = x.not('ly_do', 'is', null);
    if (st.nhom) x = x.in('bang', NK_NHOM[st.nhom]);
    if (st.nguoi) x = x.eq('nguoi', st.nguoi);
    if (st.ds.length) x = x.lt('id', st.ds[st.ds.length - 1].id);
    const moi = await q(x.order('id', { ascending: false }).limit(1000));
    // Không cắt ngang một giao dịch: nếu đủ 1000 dòng thì bỏ nhóm cuối, lần sau tải tiếp
    let giu = moi;
    if (moi.length === 1000) {
      const k = moi[moi.length - 1].thoi_diem;
      giu = moi.filter((r) => r.thoi_diem !== k);
      if (!giu.length) giu = moi;
    } else st.het = true;
    st.ds.push(...giu);
    await taiNguCanh(giu);
    ve();
  }

  function ve() {
    // Gộp theo giao dịch: cùng người, cùng thời điểm (mọi dòng trong một giao dịch có chung thời điểm)
    const m = new Map();
    st.ds.forEach((x) => { const k = `${x.nguoi}|${x.thoi_diem}`; if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
    let nhom = [...m.values()].map((rows) => {
      const dt = doiTuong(rows);
      return { rows, luc: rows[0].thoi_diem, nguoi: rows[0].nguoi, viec: nkViec(rows), dt: dt.chu, link: dt.link,
        so: rows.reduce((s, x) => s + (x.hanh_dong === 'UPDATE' ? nkThayDoi(x).length : 1), 0), ly: rows.find((x) => x.ly_do)?.ly_do || '' };
    });
    const l = boDau(st.tim.trim());
    if (l) nhom = nhom.filter((r) => boDau(`${r.viec} ${r.dt} ${r.ly} ${maNV(r.nguoi)} ${tenNV(r.nguoi)}`).includes(l));
    $('#nk-tt').textContent = `${fmtSo(nhom.length)} lần thao tác (${fmtSo(st.ds.length)} dòng thay đổi) từ ${ngayVN(st.tu)} đến ${ngayVN(st.den)}${st.het ? '' : ' · còn nữa, bấm Tải thêm'}. Bấm một dòng để xem chi tiết trước/sau.`;
    const cot = [
      { t: 'Thời điểm', k: 'luc', h: (r) => `<span class="small">${esc(gioVN(r.luc))}</span>`, x: (r) => gioVN(r.luc) },
      { t: 'Người làm', k: 'nguoi', v: (r) => (r.nguoi ? `${maNV(r.nguoi)} · ${tenNV(r.nguoi)}` : 'Hệ thống') },
      { t: 'Việc', k: 'viec', h: (r) => `<b>${esc(r.viec)}</b>` },
      { t: 'Đối tượng', k: 'dt', h: (r) => (r.link ? `<a href="${r.link}">${esc(r.dt)}</a>` : esc(r.dt)) },
      { t: 'Số thay đổi', k: 'so', n: true },
      { t: 'Lý do', k: 'ly', h: (r) => `<span class="small">${esc(r.ly)}</span>` },
    ];
    veBang($('#nk-bang'), cot, nhom, { rong: 'Không có thay đổi nào phù hợp.', moDong: nkChiTiet });
    $('#nk-them').hidden = st.het;
  }

  function nkChiTiet(g) {
    const old = $('#ngan-ct'); if (old) old.remove();
    const el2 = document.createElement('div');
    el2.id = 'ngan-ct'; el2.className = 'nct-nen';
    document.body.appendChild(el2); document.body.classList.add('dang-mo-nct');
    const dong = () => { el2.remove(); document.body.classList.remove('dang-mo-nct'); window.removeEventListener('hashchange', dong); document.removeEventListener('keydown', phim); };
    const phim = (e) => { if (e.key === 'Escape') dong(); };
    window.addEventListener('hashchange', dong); document.addEventListener('keydown', phim);
    const theThe = (x) => {
      const td = nkThayDoi(x);
      const r = nkDong(x);
      const nhan = x.bang === 'bao_ca_gia_cong' ? `${(ctx.dong.get(r.dong_cv_id) || {}).chi_tiet || 'Dòng #' + r.dong_cv_id} · ${tenNC(r.nguyen_cong_id)} · ${maMay(r.may_id)}`
        : x.bang === 'bao_ca_dung' ? `${r.loai === 'dung_may' ? 'Dừng máy' : 'Chờ việc'}${r.may_id ? ' · ' + maMay(r.may_id) : ''}`
          : x.bang === 'dong_cong_viec' ? `${r.ten_san_pham || ''} – ${r.chi_tiet || ''}`
            : x.bang === 'dong_cv_nguyen_cong' ? `${(ctx.dong.get(r.dong_cv_id) || {}).chi_tiet || ''} · ${tenNC(r.nguyen_cong_id)}`
              : x.bang === 'phan_viec' ? `${(ctx.dong.get(r.dong_cv_id) || {}).chi_tiet || ''} · ${tenNC(r.nguyen_cong_id)} · ${tenNV(r.nhan_vien_id)}` : '';
      const loaiHD = { INSERT: 'them', UPDATE: 'sua', DELETE: 'xoa' }[x.hanh_dong];
      return `<div class="card nk-the">
        <div class="nk-the-dau"><span class="nk-hd ${loaiHD}">${NK_HANH_DONG[x.hanh_dong]}</span> <b>${esc(nkBang(x))}</b>${nhan ? ` <span class="muted">· ${esc(nhan)}</span>` : ''}
          <span class="muted small" style="margin-left:auto">#${esc(x.ban_ghi_id)}</span></div>
        ${td.length ? `<div class="scroll"><table class="t nk-bang"><tr><th>Trường</th>${x.hanh_dong !== 'INSERT' ? '<th>Trước</th>' : ''}${x.hanh_dong !== 'DELETE' ? '<th>Sau</th>' : ''}</tr>
          ${td.map((t) => `<tr><td class="muted">${esc(NK_TRUONG[t.k] || t.k)}</td>${x.hanh_dong !== 'INSERT' ? `<td class="${x.hanh_dong === 'UPDATE' ? 'nk-cu' : ''}">${nkGiaTri(t.k, t.cu, x.bang)}</td>` : ''}${x.hanh_dong !== 'DELETE' ? `<td class="${x.hanh_dong === 'UPDATE' ? 'nk-moi' : ''}">${nkGiaTri(t.k, t.moi, x.bang)}</td>` : ''}</tr>`).join('')}</table></div>`
          : '<p class="muted small">Không có trường nào đổi giá trị.</p>'}</div>`;
    };
    // Thứ tự dễ đọc: báo ca/phiếu trước, các dòng con sau
    const thuTu = ['bao_ca', 'yeu_cau_sua', 'bao_ca_gia_cong', 'bao_ca_dung', 'phieu_giao_viec', 'dong_cong_viec', 'dong_cv_nguyen_cong', 'phan_viec'];
    const rows = [...g.rows].sort((a, b) => (thuTu.indexOf(a.bang) + 1 || 99) - (thuTu.indexOf(b.bang) + 1 || 99) || a.id - b.id);
    el2.innerHTML = `<aside class="nct nk-ngan" role="dialog">
      <div class="nct-dau"><div class="nct-tieu"><h3>${esc(g.viec)}</h3>
        <p class="muted small">${esc(gioVN(g.luc))} · ${esc(g.nguoi ? `${maNV(g.nguoi)} · ${tenNV(g.nguoi)}` : 'Hệ thống')}</p></div>
        <div class="row">${g.link ? `<a class="btn nho chinh" href="${g.link}">Mở ${g.link.includes('bao-ca') ? 'báo ca' : 'phiếu'}</a>` : ''}<button class="btn nho" id="nk-dong">✕</button></div></div>
      <div class="nk-tom">${g.dt ? `<div><span class="muted">Đối tượng:</span> ${esc(g.dt)}</div>` : ''}
        ${g.ly ? `<div><span class="muted">Lý do:</span> <b>${esc(g.ly)}</b></div>` : ''}
        <div><span class="muted">Gồm:</span> ${esc(Object.entries(rows.reduce((m2, x) => { const k = `${NK_HANH_DONG[x.hanh_dong].toLowerCase()} ${nkBang(x).toLowerCase()}`; m2[k] = (m2[k] || 0) + 1; return m2; }, {})).map(([k, n]) => `${n} ${k}`).join(', '))}</div></div>
      ${rows.map(theThe).join('')}</aside>`;
    $('#nk-dong', el2).onclick = dong;
    el2.onclick = (e) => { if (e.target === el2) dong(); };
  }

  const doi = () => {
    const a = $('#nk-tu').value, b = $('#nk-den').value;
    if (!a || !b || a > b) { toast('Khoảng ngày chưa đúng', true); return; }
    st.tu = a; st.den = b; tai(false);
  };
  $('#nk-tu').onchange = $('#nk-den').onchange = doi;
  $('#nk-nhom').onchange = (e) => { st.nhom = e.target.value; tai(false); };
  $('#nk-nguoi').onchange = (e) => { st.nguoi = e.target.value; tai(false); };
  $('#nk-ly-do').onchange = (e) => { st.coLyDo = e.target.checked; tai(false); };
  $('#nk-tim').oninput = (e) => { st.tim = e.target.value; ve(); };
  $('#nk-them').onclick = (e) => chay(e.target, () => tai(true));
  await tai(false);
}

/* =====================================================================
   LỖI APP: lỗi bất ngờ gửi về từ máy người dùng (bảng loi_giao_dien, 18_loi_giao_dien.sql)
   ===================================================================== */
const LOAI_LOI_APP = { js: 'Lỗi JavaScript', promise: 'Lỗi xử lý ngầm', 'man-hinh': 'Màn hình không mở được', nut: 'Thao tác lỗi', 'tai-file': 'Không tải được file' };
function thietBi(ua) {
  ua = ua || '';
  const os = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : 'Khác';
  const tr = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '';
  return [os, tr].filter(Boolean).join(' · ');
}
async function qtLoiApp(el) {
  let daXem = null;
  try { daXem = localStorage.getItem('loi-app-da-xem'); localStorage.setItem('loi-app-da-xem', new Date().toISOString()); } catch (e) { /* bỏ qua */ }
  const ds = await q(sb.from('loi_giao_dien').select('*').order('lan_cuoi', { ascending: false }).limit(500));
  capNhatSoLoiApp();
  const tong = ds.reduce((a, x) => a + so(x.so_lan), 0);
  const moi = daXem ? ds.filter((x) => x.lan_cuoi > daXem).length : 0;
  el.innerHTML = `<div class="card"><p style="margin:0">Lỗi bất ngờ app gặp trên máy người dùng, tự gửi về (lỗi quá 90 ngày tự xóa).
      Nên xem mỗi tuần; lỗi lặp lại hoặc nhiều người cùng gặp thì gửi cho người bảo trì app (chụp màn hình hoặc bấm vào dòng để xem chi tiết).</p></div>
    <div class="row sb" style="margin:10px 0"><span class="muted small">${ds.length ? `${fmtSo(ds.length)} lỗi khác nhau · ${fmtSo(tong)} lần${moi ? ` · <b>${fmtSo(moi)} mới</b> từ lần xem trước` : ''}` : ''}</span>
      ${ds.length ? '<button class="btn do nho" id="la-xoa">Xóa hết (đã xử lý xong)</button>' : ''}</div>
    ${ds.length ? `<div class="scroll"><table class="t" id="la-bang"><tr><th>Lần cuối</th><th>Người gặp</th><th>Loại</th><th>Thông báo</th><th class="n">Số lần</th><th>Đang ở</th><th>Thiết bị</th><th>Bản app</th></tr>
      ${ds.map((x) => `<tr class="${daXem && x.lan_cuoi > daXem ? 'moi' : ''}"><td class="nowrap">${gioVN(x.lan_cuoi)}</td><td>${esc(maNV(x.nhan_vien_id))} · ${esc(tenNV(x.nhan_vien_id))}</td>
        <td>${esc(LOAI_LOI_APP[x.loai] || x.loai)}</td>
        <td><details><summary>${esc(x.thong_diep)}</summary><pre class="small" style="white-space:pre-wrap;margin:6px 0 0">${esc(x.chi_tiet || '(không có chi tiết)')}\n\nLần đầu: ${gioVN(x.thoi_diem)} · Màn hình ${esc(x.man_hinh || '')}\n${esc(x.trinh_duyet || '')}</pre></details></td>
        <td class="n">${fmtSo(x.so_lan)}</td><td>${esc(x.trang || '')}</td><td class="nowrap">${esc(thietBi(x.trinh_duyet))}</td><td>${esc(x.phien_ban || '')}</td></tr>`).join('')}</table></div>`
    : '<div class="card muted">Chưa có lỗi nào được ghi nhận.</div>'}`;
  const nut = $('#la-xoa');
  if (nut) nut.onclick = () => chay(nut, async () => {
    if (!(await hoi('Xóa hết lỗi app', `Xóa ${fmtSo(ds.length)} lỗi đang hiện? Chỉ nên xóa khi đã xử lý xong; lỗi mới sau này vẫn được ghi tiếp.`, 'Xóa hết', true))) return;
    await q(sb.from('loi_giao_dien').delete().lte('id', Math.max(...ds.map((x) => x.id))));
    toast('Đã xóa');
    await qtLoiApp(el);
  });
}
