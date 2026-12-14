/* App Báo ca – XN Khuôn gá · Báo ca: danh sách, tạo, xem, form gia công/dừng, sửa số liệu */
'use strict';

/* =====================================================================
   BÁO CA
   ===================================================================== */
function tongBaoCa(b) {
  const g = b.bao_ca_gia_cong || [];
  const ok = g.reduce((s, x) => s + x.sl_ok, 0);
  const ng = g.reduce((s, x) => s + x.sl_ng, 0);
  const phut = g.reduce((s, x) => s + x.phut_may, 0);
  const dung = (b.bao_ca_dung || []).reduce((s, x) => s + x.phut, 0);
  return { ok, ng, phut, dung, dong: g.length, heSo: b.gio_cong_phut ? phut / b.gio_cong_phut : 0 };
}

/* ---- Báo ca bị người khác sửa sau khi gửi: báo cho công nhân (hàm SQL file 25) ---- */
const KHOA_XEM_SUA = 'bc-da-xem-sua';
function daXemSuaDoc() { try { return JSON.parse(localStorage.getItem(KHOA_XEM_SUA) || '{}'); } catch (e) { return {}; } }
function ghiDaXemSua(id, luc) {
  try {
    const m = daXemSuaDoc(); m[id] = luc;
    const ks = Object.keys(m); ks.slice(0, Math.max(0, ks.length - 300)).forEach((k) => delete m[k]);
    localStorage.setItem(KHOA_XEM_SUA, JSON.stringify(m));
  } catch (e) { /* bỏ qua */ }
}
// Báo ca của tôi (62 ngày gần đây) có người khác sửa: [{ bao_ca_id, lan_cuoi, so_lan }]
async function baoCaBiSua() { try { const { data, error } = await sb.rpc('bao_ca_bi_sua'); return error ? [] : (data || []); } catch (e) { return []; } }
const laSuaMoi = (x, xem) => !xem[x.bao_ca_id] || xem[x.bao_ca_id] < x.lan_cuoi;
async function capNhatSoBiSua() {
  if (!S.me || laDuyet() || !coVai('cong_nhan')) return;
  const ds = await baoCaBiSua(), xem = daXemSuaDoc(), n = ds.filter((x) => laSuaMoi(x, xem)).length;
  const el = $('#nav a[data-h="#/bao-ca"] .dem');
  if (el) { el.textContent = n || ''; el.classList.toggle('hide', !n); el.title = n ? `${n} báo ca vừa được sửa` : ''; }
}
async function lichSuSua(id) { try { const { data, error } = await sb.rpc('lich_su_sua_bao_ca', { p_bao_ca: id }); return error ? [] : (data || []); } catch (e) { return []; } }
// Khung "Báo ca đã được sửa": mỗi lần sửa (cùng người, cùng lúc) một mục; số cũ gạch đỏ → số mới
function theLichSuSua(ls, dongMap) {
  const BO = new Set(['id', 'bao_ca_id', 'trang_thai', 'nguoi_duyet', 'thoi_diem_duyet', 'thoi_diem_gui', 'thoi_diem_nhap', 'ly_do_tra_lai', 'nhan_vien_id']);
  const nhan = (r) => {
    const g = r.gia_tri_moi || r.gia_tri_cu || {};
    if (r.bang === 'bao_ca_gia_cong') return `${esc(dongMap[g.dong_cv_id]?.chi_tiet || 'Dòng gia công')} · ${esc(tenNC(g.nguyen_cong_id))}`;
    if (r.bang === 'bao_ca_dung') return `${g.loai === 'dung_may' ? 'Dừng máy' : 'Chờ việc'}${g.ly_do_id ? ': ' + esc(tenLD(g.ly_do_id)) : ''}`;
    return 'Báo ca';
  };
  const doi = (r) => {
    const cu = r.gia_tri_cu || {}, moi = r.gia_tri_moi || {};
    if (r.hanh_dong === 'DELETE') return `Xóa ${r.bang === 'bao_ca' ? 'báo ca' : 'dòng'} ${nhan(r)}`;
    if (r.hanh_dong === 'INSERT') {
      const so = r.bang === 'bao_ca_gia_cong' ? `OK ${moi.sl_ok}, NG ${moi.sl_ng}, ${moi.phut_may} phút` : r.bang === 'bao_ca_dung' ? `${moi.phut} phút` : '';
      return `Thêm dòng ${nhan(r)}${so ? ': ' + so : ''}`;
    }
    const ks = Object.keys(moi).filter((k) => !BO.has(k) && JSON.stringify(moi[k]) !== JSON.stringify(cu[k]));
    if (!ks.length) return '';
    return `<span class="muted">${nhan(r)}:</span> ${ks.map((k) => `${esc(NK_TRUONG[k] || k)} <s>${nkGiaTri(k, cu[k], r.bang)}</s> → <b class="gt-moi">${nkGiaTri(k, moi[k], r.bang)}</b>`).join(', ')}`;
  };
  const lan = [];
  for (const r of ls) {
    const k = r.thoi_diem + '|' + r.nguoi, d = doi(r);
    if (!d) continue;
    let g = lan.find((x) => x.k === k);
    if (!g) lan.push(g = { k, r, ds: [], ly: new Set() });
    g.ds.push(d); if (r.ly_do) g.ly.add(r.ly_do);
  }
  if (!lan.length) return '';
  return `<div class="card the-da-sua"><h3>Báo ca đã được sửa</h3>${lan.map((g) => `<div class="lan-sua">
    <div class="row sb"><b>${esc(tenNV(g.r.nguoi))} <span class="muted">${esc(maNV(g.r.nguoi))}</span></b><span class="muted small">${gioVN(g.r.thoi_diem)}</span></div>
    <ul>${g.ds.map((d) => `<li>${d}</li>`).join('')}</ul>
    ${g.ly.size ? `<div class="small">Lý do: ${esc([...g.ly].join('; '))}</div>` : ''}</div>`).join('')}</div>`;
}

async function danhSachBaoCa() {
  const duyet = laDuyet();
  const tu = congNgay(homNay(), duyet ? -7 : -45);
  const ds = await layHet(() => {
    const x = sb.from('bao_ca').select('*, bao_ca_gia_cong(sl_ok, sl_ng, phut_may), bao_ca_dung(phut)').gte('ngay_bao_ca', tu);
    return duyet ? x : x.eq('nhan_vien_id', S.me.id);
  }, { giam: true, sapXep: (a, b) => -theoNgayId(a, b) });
  const biSua = duyet ? {} : Object.fromEntries((await baoCaBiSua()).map((x) => [x.bao_ca_id, x])), xemSua = daXemSuaDoc();
  $('#main').innerHTML = `
    <div class="row sb"><h1>${duyet ? 'Báo ca 7 ngày gần đây' : 'Báo ca của tôi'}</h1>
      <div class="row"><a class="btn" href="#/bao-cao/phieu-thang">In phiếu tháng</a><a class="btn chinh" href="#/bao-ca/moi">${duyet ? '+ Nhập hộ' : '+ Báo ca mới'}</a></div></div>
    ${duyet ? `<div class="row" style="margin-bottom:10px"><input type="search" id="loc-bc" class="grow" placeholder="Lọc theo tên, mã NV, trạng thái…"></div>` : ''}
    <div id="ds-bc" class="luoi-the">${ds.length ? '' : '<div class="card muted">Chưa có báo ca nào.</div>'}</div>`;
  const coNhapDo = new Set(Object.values(nhapDoDoc()).map((v) => v.baoCa));
  const ve = (loc = '') => {
    // Tìm không cần dấu, nhiều từ (vd "nguyen an cho")
    const tu = boDau(loc).split(' ').filter(Boolean);
    $('#ds-bc').innerHTML = ds.filter((b) => { if (!tu.length) return true; const c = boDau(`${tenNV(b.nhan_vien_id)} ${maNV(b.nhan_vien_id)} ${TRANG_THAI[b.trang_thai]} ${ngayVN(b.ngay_bao_ca)} ${tenCa(b.ca_id)}`); return tu.every((w) => c.includes(w)); })
      .map((b) => {
        const t = tongBaoCa(b);
        return `<div class="card click" data-id="${b.id}">
          <div class="row sb"><b>${ngayVN(b.ngay_bao_ca)} · ${esc(tenCa(b.ca_id))}</b><span>${coNhapDo.has(b.id) ? '<span class="badge nhap-do">Có phần nhập dở</span> ' : ''}${biSua[b.id] ? (laSuaMoi(biSua[b.id], xemSua) ? '<span class="badge da-sua moi">Vừa được sửa</span> ' : '<span class="badge da-sua">Đã sửa</span> ') : ''}${badge(b.trang_thai)}</span></div>
          ${duyet ? `<div>${esc(tenNV(b.nhan_vien_id))} <span class="muted">${esc(maNV(b.nhan_vien_id))}</span></div>` : ''}
          <div class="muted">${t.dong} dòng · OK ${fmtSo(t.ok)} · ${t.ng ? `<b class="so-ng">NG ${fmtSo(t.ng)}</b>` : 'NG 0'} · ${fmtSo(t.phut)} phút máy / ${fmtSo(b.gio_cong_phut)} phút công
          ${b.nguoi_nhap_ho ? ' · nhập hộ' : ''}</div>
          ${b.trang_thai === 'tra_lai' ? `<div class="loi small">Bị trả lại: ${esc(b.ly_do_tra_lai)}</div>` : ''}
        </div>`;
      }).join('') || '<div class="card muted">Không có báo ca phù hợp.</div>';
  };
  if (ds.length) ve();
  $('#ds-bc').onclick = (e) => { const c = e.target.closest('[data-id]'); if (c) location.hash = '#/bao-ca/' + c.dataset.id; };
  if (duyet) $('#loc-bc').oninput = (e) => ve(e.target.value);
}

/* ---- Tạo báo ca mới ---- */
function manHinhBaoCaMoi() {
  const duyet = laDuyet();
  const lui = so(S.dm.ch.so_ngay_lui || 2);
  const hn = homNay();
  const caGoiY = caHienTai();
  const congNhan = S.dm.nv.filter((n) => n.dang_lam && n.vai_tro.includes('cong_nhan'));
  $('#main').innerHTML = `<h1>${duyet ? 'Nhập hộ báo ca' : 'Báo ca mới'}</h1>
    <div class="card"><form id="f-bc">
      ${duyet ? `<label class="f"><span>Công nhân</span><select id="bc-nv" class="tim" required><option value="">— Gõ tên hoặc mã nhân viên —</option>
        ${congNhan.map((n) => `<option value="${n.id}">${esc(n.ma_nv)} · ${esc(n.ho_ten)}</option>`).join('')}</select></label>` : ''}
      <div class="grid3">
        <label class="f"><span>Ngày báo ca</span><input type="date" id="bc-ngay" value="${hn}" max="${hn}" ${duyet ? '' : `min="${congNgay(hn, -lui)}"`} required></label>
        <label class="f"><span>Ca làm việc</span><select id="bc-ca" required>
          ${S.dm.ca.filter((c) => c.dang_dung).map((c) => `<option value="${c.id}" ${caGoiY && c.id === caGoiY.id ? 'selected' : ''}>${esc(c.ten)} (${c.gio_bat_dau.slice(0, 5)}–${c.gio_ket_thuc.slice(0, 5)})</option>`).join('')}
        </select></label>
        <label class="f"><span>Giờ công (phút)</span><input type="number" id="bc-gc" min="1" step="1" value="${phutCa(caGoiY)}" required></label>
      </div>
      ${duyet ? '' : `<p class="muted">Được báo lùi tối đa ${lui} ngày. Ca đêm qua 0 giờ thì chọn ngày bắt đầu ca.</p>`}
      ${layViecChoBao() ? `<div class="tin small">Tạo báo ca xong, app mở sẵn dòng gia công cho ${layViecChoBao().n > 1 ? `<b>${layViecChoBao().n} việc</b> đã chọn, lần lượt từng việc` : `việc <b>${esc(layViecChoBao().ten)}</b>`}.</div>` : ''}
      <div class="actions"><button class="btn chinh" type="submit">Tạo báo ca</button><a class="btn" href="#/bao-ca">Quay lại</a></div>
    </form></div>`;
  $('#f-bc a.btn').addEventListener('click', xoaViecChoBao);
  $('#bc-ca').onchange = (e) => { $('#bc-gc').value = phutCa(S.dm.ca.find((c) => c.id === Number(e.target.value))); };
  ganTaoNhanh($('#bc-ca'), 'ca');
  // Đến từ Việc được giao hoặc phiếu việc in: chọn sẵn người báo ca (chính mình, hoặc người được nhập hộ khi trưởng ca quét phiếu)
  const nvHang = layViecChoBao() ? layViecChoBao().nv || S.me.id : null;
  if (duyet && nvHang && $('#bc-nv').querySelector(`option[value="${nvHang}"]`)) { $('#bc-nv').value = nvHang; $('#bc-nv').dispatchEvent(new Event('change')); }
  $('#f-bc').onsubmit = async (e) => {
    e.preventDefault();
    const nvId = duyet ? $('#bc-nv').value : S.me.id;
    const ngay = $('#bc-ngay').value;
    await chay($('button', e.target), async () => {
      const { data, error } = await sb.from('bao_ca').insert({
        nhan_vien_id: nvId, ngay_bao_ca: ngay, ca_id: Number($('#bc-ca').value), gio_cong_phut: Number($('#bc-gc').value),
      }).select('id').single();
      if (error) {
        if (error.code === '23505') {
          const cu = await q(sb.from('bao_ca').select('id').eq('nhan_vien_id', nvId).eq('ngay_bao_ca', ngay).maybeSingle());
          if (cu) { toast('Ngày này đã có báo ca, mở báo ca đó'); location.hash = '#/bao-ca/' + cu.id; return; }
        }
        throw error;
      }
      location.hash = '#/bao-ca/' + data.id;
    });
  };
}

/* Tìm dòng công việc đang mở trên máy chủ (gõ không dấu, nhiều từ). Chữ rỗng: gợi ý việc mình vừa làm, việc khẩn, sắp đến hạn.
   Trả về mảng dòng (cùng dạng như trước: có phieu_giao_viec, dong_cv_nguyen_cong) kèm thuộc tính .tong = tổng số dòng phù hợp. */
// nv: người của báo ca (nhập hộ thì là công nhân được nhập hộ): nguyên công đã giao cho người khác được đánh dấu khoa,
// dòng mà mọi nguyên công đã giao cho người khác thì không hiện; việc được giao cho người này lên đầu.
async function timDongMo(chu, ids = null, nv = null) {
  const rows = (await q(sb.rpc('tim_dong_mo', { p_tu: chu || '', p_gioi_han: 40, p_ids: ids, p_nv: nv }))) || [];
  const ds = rows.map((r) => ({ ...r, phieu_giao_viec: { so_phieu: r.so_phieu, so_lenh_kh: r.so_lenh_kh, uu_tien: r.uu_tien, trang_thai: r.trang_thai_phieu, tien_do_hoan_thanh: r.tien_do_hoan_thanh },
    dong_cv_nguyen_cong: r.nguyen_cong || [] }));
  ds.tong = rows.length ? Number(rows[0].tong) : 0;
  return ds;
}
async function taiDong(ids) {
  if (!ids.length) return [];
  return q(sb.from('dong_cong_viec').select('id, stt, ten_san_pham, chi_tiet, sl_giao, trang_thai, phieu_giao_viec(so_phieu, so_lenh_kh)').in('id', ids));
}

/* ---- Màn hình một báo ca ---- */
async function manHinhBaoCa(idStr) {
  if (idStr === 'moi') return manHinhBaoCaMoi();
  const id = Number(idStr);
  const b = await q(sb.from('bao_ca').select('*, bao_ca_gia_cong(*), bao_ca_dung(*)').eq('id', id).maybeSingle());
  if (!b) { $('#main').innerHTML = '<div class="loi">Không tìm thấy báo ca hoặc bạn không có quyền xem.</div>'; return; }
  const [yc, ls] = await Promise.all([q(sb.from('yeu_cau_sua').select('*').eq('bao_ca_id', id).order('id', { ascending: false })), lichSuSua(id)]);
  const dongIds = [...new Set(b.bao_ca_gia_cong.map((g) => g.dong_cv_id))];
  const dongs = await taiDong(dongIds);
  const dongMap = Object.fromEntries(dongs.map((d) => [d.id, d]));
  const laChu = b.nhan_vien_id === S.me.id || b.nguoi_nhap_ho === S.me.id;
  const suaDuoc = laChu && ['nhap', 'tra_lai'].includes(b.trang_thai);
  const duyetDuoc = laDuyet() && b.trang_thai === 'cho_duyet' && b.nguoi_nhap_ho !== S.me.id && b.nhan_vien_id !== S.me.id;
  const ycCho = yc.find((y) => y.trang_thai === 'cho');
  if (b.nhan_vien_id === S.me.id && ls.length) { ghiDaXemSua(id, ls.reduce((m, r) => (r.thoi_diem > m ? r.thoi_diem : m), '')); capNhatSoBiSua(); }
  const t = tongBaoCa(b);
  const ca = S.dm.ca.find((c) => c.id === b.ca_id);

  b.bao_ca_gia_cong.sort((x, y) => x.id - y.id);
  const dongGC = b.bao_ca_gia_cong.map((g) => {
    const d = dongMap[g.dong_cv_id] || {};
    return `<div class="card line ${g.sl_ng ? 'ng' : ''}">
      <div class="row sb"><b>${esc(d.chi_tiet || '')}</b><span class="muted">${esc(d.phieu_giao_viec?.so_phieu || '')}</span></div>
      <div class="muted small">${esc(d.ten_san_pham || '')}</div>
      <div class="dong-nc-may"><span class="nhan-nho">Nguyên công</span> <b>${esc(tenNC(g.nguyen_cong_id))}</b></div>
      <div class="dong-nc-may"><span class="nhan-nho">Máy</span> ${esc(tenMay(g.may_id))}</div>
      <div class="tong" style="margin-top:4px"><span>OK <b>${g.sl_ok}</b></span><span>NG <b>${g.sl_ng}</b></span>
        <span><b>${g.phut_may}</b> phút</span>${g.so_bien_ban ? `<span class="muted">BB: ${esc(g.so_bien_ban)}</span>` : ''}
        ${!g.sl_ok && !g.sl_ng ? '<span class="badge">Gia công dở</span>' : ''}</div>
      ${g.sl_ng ? `<div class="small" style="margin-top:4px;color:var(--do)">${g.ng_chi_tiet ? 'Lỗi: ' + esc(fmtNgCT(g.ng_chi_tiet)) : 'Chưa ghi nguyên nhân lỗi'}</div>` : ''}
      ${suaDuoc ? `<div class="actions"><button class="btn nho" data-sua-gc="${g.id}">Sửa</button><button class="btn nho do" data-xoa-gc="${g.id}">Xóa</button></div>` : ''}
    </div>`;
  }).join('');
  const dongDung = (b.bao_ca_dung || []).map((x) => `<div class="card line dung">
      <div class="row sb"><b>${x.loai === 'dung_may' ? 'Dừng máy' : 'Chờ việc'}: ${esc(tenLD(x.ly_do_id))}</b><span><b>${x.phut}</b> phút</span></div>
      ${x.may_id ? `<div class="muted">${esc(tenMay(x.may_id))}</div>` : ''}${x.ghi_chu ? `<div class="muted">${esc(x.ghi_chu)}</div>` : ''}
      ${suaDuoc ? `<div class="actions"><button class="btn nho do" data-xoa-dung="${x.id}">Xóa</button></div>` : ''}</div>`).join('');

  $('#main').innerHTML = `
    <div class="row sb"><h1>Báo ca ${ngayVN(b.ngay_bao_ca)}</h1>${badge(b.trang_thai)}</div>
    <div id="nhap-do"></div>
    <div class="bc-2cot"><div class="bc-trai">
    <div class="card"><dl class="kv">
      <dt>Công nhân</dt><dd>${esc(tenNV(b.nhan_vien_id))} (${esc(maNV(b.nhan_vien_id))})</dd>
      <dt>Ca</dt><dd>${esc(tenCa(b.ca_id))}${ca ? ` (${ca.gio_bat_dau.slice(0, 5)}–${ca.gio_ket_thuc.slice(0, 5)})` : ''}</dd>
      <dt>Giờ công</dt><dd>${b.gio_cong_phut} phút</dd>
      ${b.nguoi_nhap_ho ? `<dt>Nhập hộ</dt><dd>${esc(tenNV(b.nguoi_nhap_ho))}</dd>` : ''}
      <dt>Vào dữ liệu</dt><dd>${gioVN(b.thoi_diem_nhap)}</dd>
      ${b.nguoi_duyet ? `<dt>Duyệt</dt><dd>${esc(tenNV(b.nguoi_duyet))} · ${gioVN(b.thoi_diem_duyet)}</dd>` : ''}
    </dl>
    ${b.trang_thai === 'tra_lai' ? `<div class="loi">Bị trả lại: ${esc(b.ly_do_tra_lai)}</div>` : ''}
    ${suaDuoc ? '<div class="actions"><button class="btn nho" id="sua-dau">Sửa ngày, ca, giờ công</button></div>' : ''}
    </div>
    ${theLichSuSua(ls, dongMap)}
    <div class="card"><div class="tong"><span>OK <b>${fmtSo(t.ok)}</b></span><span>NG <b>${fmtSo(t.ng)}</b></span>
      <span>Phút máy <b>${fmtSo(t.phut)}</b></span><span>Giờ công <b>${fmtSo(b.gio_cong_phut)}</b></span>
      <span>Hệ số đứng máy <b>${t.heSo.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b></span>${t.dung ? `<span>Dừng/chờ (phút) <b>${fmtSo(t.dung)}</b></span>` : ''}</div></div>
    </div><div class="bc-phai">
    <h2>Gia công (${b.bao_ca_gia_cong.length} dòng)</h2>
    <div class="luoi-the">${dongGC || '<div class="card muted">Chưa có dòng gia công.</div>'}</div>
    ${suaDuoc ? '<button class="btn full" id="them-gc">+ Thêm dòng gia công</button>' : ''}
    <h2>Dừng máy, chờ việc <span class="muted small">(không bắt buộc)</span></h2>
    ${dongDung ? `<div class="luoi-the">${dongDung}</div>` : '<div class="muted small" style="margin-bottom:8px">Không có.</div>'}
    ${suaDuoc ? '<button class="btn full" id="them-dung">+ Thêm dừng máy / chờ việc</button>' : ''}
    <div class="actions" id="nut-bc"></div>
    ${suaDuoc ? '<div class="thanh-duoi chi-dt" id="thanh-bc"><button class="btn" data-bam="#them-gc">+ Thêm dòng</button><button class="btn chinh" data-bam="#nut-bc .nut-gui">Gửi duyệt</button></div>' : ''}
    ${yc.length ? `<h2>Yêu cầu sửa</h2>${yc.map((y) => theYeuCau(y, b, dongMap)).join('')}` : ''}
    <div class="actions"><a class="btn" href="#/bao-ca">← Danh sách</a></div>
    </div></div>`;

  const nut = $('#nut-bc');
  // Điện thoại: thanh dính đáy (Thêm dòng, Gửi duyệt) bấm hộ nút tương ứng trong trang
  if ($('#thanh-bc')) $('#thanh-bc').onclick = (e) => { const b = e.target.closest('[data-bam]'); if (b) $(b.dataset.bam)?.click(); };
  const them = (html, fn) => { const el = document.createElement('span'); el.innerHTML = html; const btn = el.firstElementChild; btn.onclick = () => fn(btn); nut.appendChild(btn); };
  if (suaDuoc) {
    them('<button class="btn chinh nut-gui">Gửi duyệt</button>', async (btn) => {
      const conDo = nhapDoCuaBaoCa(id).filter((x) => x.loai !== 'sua');
      if (conDo.length && !(await hoi('Còn phần nhập dở chưa lưu', `Báo ca này còn ${conDo.length} phần nhập dở chưa lưu (${esc(conDo.map((x) => x.moTa).join(", "))}). Gửi duyệt thì phần đó bị bỏ. Vẫn gửi?`, 'Vẫn gửi duyệt'))) return;
      await chay(btn, async () => { await q(sb.rpc('gui_duyet', { p_id: id })); conDo.forEach((x) => nhapDoXoa(x.khoa)); toast('Đã gửi duyệt'); dieuHuong(); });
    });
    if (b.trang_thai === 'nhap') them('<button class="btn do">Xóa báo ca</button>', async (btn) => {
      if (!(await hoi('Xóa báo ca', `Xóa báo ca nháp ngày <b>${ngayVN(b.ngay_bao_ca)}</b> và mọi dòng trong đó? Không khôi phục được.`, 'Xóa báo ca', true))) return;
      await chay(btn, async () => { await q(sb.from('bao_ca').delete().eq('id', id)); toast('Đã xóa'); location.hash = '#/bao-ca'; });
    });
  }
  if (laChu && b.trang_thai === 'cho_duyet') them('<button class="btn">Rút lại để sửa</button>', (btn) => chay(btn, async () => {
    await q(sb.rpc('rut_lai', { p_id: id })); toast('Đã rút lại'); dieuHuong();
  }));
  if (duyetDuoc) {
    them('<button class="btn chinh">Duyệt</button>', (btn) => chay(btn, async () => {
      const n = await q(sb.rpc('duyet', { p_ids: [id] })); toast(n ? 'Đã duyệt' : 'Báo ca này đã có người khác xử lý', !n); capNhatSoChoDuyet(); dieuHuong();
    }));
    them('<button class="btn do">Trả lại</button>', async (btn) => {
      const ld = await nhapLyDo('Trả lại báo ca'); if (!ld) return;
      await chay(btn, async () => { await q(sb.rpc('tra_lai', { p_id: id, p_ly_do: ld })); toast('Đã trả lại'); capNhatSoChoDuyet(); dieuHuong(); });
    });
    them('<button class="btn">Sửa số liệu</button>', () => moSuaSoLieu(b, dongMap, 'truc_tiep'));
  }
  if (b.trang_thai === 'da_duyet' && b.nhan_vien_id === S.me.id && !ycCho) {
    them('<button class="btn">Yêu cầu sửa</button>', () => moSuaSoLieu(b, dongMap, 'yeu_cau'));
  }
  if (b.trang_thai === 'da_duyet' && laQT()) {
    them('<button class="btn">Sửa trực tiếp (quản trị)</button>', () => moSuaSoLieu(b, dongMap, 'truc_tiep'));
    them('<button class="btn do">Hủy duyệt</button>', async (btn) => {
      const ld = await nhapLyDo('Hủy duyệt báo ca'); if (!ld) return;
      await chay(btn, async () => { await q(sb.rpc('huy_duyet', { p_id: id, p_ly_do: ld })); toast('Đã hủy duyệt'); dieuHuong(); });
    });
  }
  const luuSua = (g) => async (v) => { await q(sb.from('bao_ca_gia_cong').update(v).eq('id', g.id)); return true; };
  const luuThem = async (v) => {
      const { error } = await sb.from('bao_ca_gia_cong').insert({ bao_ca_id: id, ...v });
      if (error && error.code === '23505') {
        const cu = b.bao_ca_gia_cong.find((g) => g.dong_cv_id === v.dong_cv_id && g.nguyen_cong_id === v.nguyen_cong_id && g.may_id === v.may_id);
        if (cu && await hoi('Dòng đã có', `Đã có dòng cùng chi tiết, nguyên công và máy (OK ${cu.sl_ok}, NG ${cu.sl_ng}, ${cu.phut_may} phút). Cộng thêm vào dòng đó?`, 'Cộng thêm')) {
          await q(sb.from('bao_ca_gia_cong').update({
            sl_ok: cu.sl_ok + v.sl_ok, sl_ng: cu.sl_ng + v.sl_ng, phut_may: cu.phut_may + v.phut_may,
            so_bien_ban: [cu.so_bien_ban, v.so_bien_ban].filter(Boolean).join(', ') || null,
            ng_chi_tiet: cu.sl_ng + v.sl_ng ? gopNgCT(cu.ng_chi_tiet || (cu.sl_ng ? [{ loi_id: (S.dm.loi.find((l) => l.ten === 'Khác') || {}).id, sl: cu.sl_ng }] : []), v.ng_chi_tiet) : null,
          }).eq('id', cu.id));
          return true;
        }
        return false;
      }
      if (error) throw error;
      return true;
  };
  if (suaDuoc) {
    $('#them-gc').onclick = () => moFormGiaCong(b, null, luuThem);
    $('#them-dung').onclick = () => moFormDung(b);
    $('#sua-dau').onclick = () => moSuaDau(b);
    $('#main').onclick = async (e) => {
      const s = e.target.closest('[data-sua-gc]'), x = e.target.closest('[data-xoa-gc]'), xd = e.target.closest('[data-xoa-dung]');
      if (s) {
        const g = b.bao_ca_gia_cong.find((z) => z.id === Number(s.dataset.suaGc));
        moFormGiaCong(b, g, luuSua(g));
      }
      const gx = x && b.bao_ca_gia_cong.find((z) => z.id === Number(x.dataset.xoaGc));
      if (x && await hoi('Xóa dòng', `Xóa dòng gia công <b>${esc(dongMap[gx?.dong_cv_id]?.chi_tiet || '')} · ${esc(tenNC(gx?.nguyen_cong_id))}</b> (OK ${gx?.sl_ok ?? 0}, NG ${gx?.sl_ng ?? 0})?`, 'Xóa dòng', true)) {
        await chay(x, async () => { await q(sb.from('bao_ca_gia_cong').delete().eq('id', Number(x.dataset.xoaGc))); dieuHuong(); });
      }
      if (xd && await hoi('Xóa dòng', 'Xóa dòng dừng máy / chờ việc này?', 'Xóa dòng', true)) {
        await chay(xd, async () => { await q(sb.from('bao_ca_dung').delete().eq('id', Number(xd.dataset.xoaDung))); dieuHuong(); });
      }
    };
  }
  $$('[data-ycok]').forEach((el) => { el.onclick = () => xuLyYeuCau(Number(el.dataset.ycok), true, el); });
  $$('[data-yctc]').forEach((el) => { el.onclick = () => xuLyYeuCau(Number(el.dataset.yctc), false, el); });

  // Phần nhập dở chưa lưu của báo ca này (trên máy này): mở lại hộp đang nhập dở; báo ca đã đổi trạng thái thì bỏ
  const moLai = (x) => {
    if (x.loai === 'gc' && suaDuoc && !x.gId) return () => moFormGiaCong(b, null, luuThem);
    if (x.loai === 'gc' && suaDuoc) { const g = b.bao_ca_gia_cong.find((z) => z.id === x.gId); return g ? () => moFormGiaCong(b, g, luuSua(g)) : null; }
    if (x.loai === 'dung' && suaDuoc) return () => moFormDung(b);
    if (x.loai === 'sua' && x.cheDo === 'truc_tiep' && (duyetDuoc || (b.trang_thai === 'da_duyet' && laQT()))) return () => moSuaSoLieu(b, dongMap, 'truc_tiep');
    if (x.loai === 'sua' && x.cheDo === 'yeu_cau' && b.trang_thai === 'da_duyet' && b.nhan_vien_id === S.me.id && !ycCho) return () => moSuaSoLieu(b, dongMap, 'yeu_cau');
    return null;
  };
  const veNhapDo = () => {
    const ds = nhapDoCuaBaoCa(id).filter((x) => { if (moLai(x)) return true; nhapDoXoa(x.khoa); return false; });
    $('#nhap-do').innerHTML = ds.map((x) => `<div class="tin row sb nhap-do-bao"><span>Phần nhập dở chưa lưu: <b>${esc(x.moTa)}</b> · lúc ${gioVN(x.luc)}</span>
      <span class="row"><button class="btn nho chinh" data-mo-nd="${esc(x.khoa)}">Mở lại</button><button class="btn nho" data-bo-nd="${esc(x.khoa)}">Bỏ</button></span></div>`).join('');
    $$('[data-mo-nd]').forEach((el) => { const x = ds.find((z) => z.khoa === el.dataset.moNd); el.onclick = () => moLai(x)(); });
    $$('[data-bo-nd]').forEach((el) => { el.onclick = async () => {
      if (!(await hoi('Bỏ phần nhập dở', 'Xóa phần đang nhập dở chưa lưu này khỏi máy?', 'Bỏ', true))) return;
      nhapDoXoa(el.dataset.boNd); veNhapDo();
    }; });
  };
  veNhapDo();
  // Đến từ nút "Báo ca việc này" ở màn Việc được giao: mở sẵn hộp thêm dòng với đúng việc đó
  // (chọn nhiều việc thì mở lần lượt: lưu hoặc bỏ qua xong, màn hình vẽ lại và mở việc tiếp theo)
  const viec = layViecChoBao();
  // Lấy ra khỏi hàng ngay khi mở: lỡ đóng hộp (bấm ra ngoài) thì không tự mở lại về sau
  if (viec && suaDuoc && b.nhan_vien_id === (viec.nv || S.me.id)) { xoaViecChoBao(); moFormGiaCong(b, null, luuThem, viec); }
  else if (viec && !suaDuoc) xoaViecChoBao();
}

/* Hàng việc chờ báo ca (sessionStorage 'viec-cho-bao'): {ds: [{dong, nc, ten}], i, luc}.
   Hết hạn sau 10 phút không thao tác; rời khỏi màn báo ca thì bỏ (dieuHuong). */
function docHangViec() {
  try { const v = JSON.parse(sessionStorage.getItem('viec-cho-bao') || 'null'); return v && v.ds && v.i < v.ds.length && Date.now() - v.luc < 10 * 60e3 ? v : null; } catch (e) { return null; }
}
function datHangViec(ds, i = 0, nv = null) { try { sessionStorage.setItem('viec-cho-bao', JSON.stringify({ ds, i, nv, luc: Date.now() })); } catch (e) { /* bỏ qua */ } }
function layViecChoBao() { const h = docHangViec(); return h ? { ...h.ds[h.i], i: h.i, n: h.ds.length, ds: h.ds, nv: h.nv || null } : null; }
// Đưa việc tiếp theo (sau việc v đang mở) vào hàng; trả về false khi đã hết
function sangViecTiep(v) { if (!v || v.i + 1 >= v.n) { xoaViecChoBao(); return false; } datHangViec(v.ds, v.i + 1, v.nv); return true; }
function xoaViecChoBao() { try { sessionStorage.removeItem('viec-cho-bao'); } catch (e) { /* bỏ qua */ } }

function moSuaDau(b) {
  moModal(`<h3>Sửa ngày, ca, giờ công</h3>
    <label class="f"><span>Ngày báo ca</span><input type="date" id="sd-ngay" value="${b.ngay_bao_ca}" max="${homNay()}"></label>
    <label class="f"><span>Ca</span><select id="sd-ca">${S.dm.ca.map((c) => `<option value="${c.id}" ${c.id === b.ca_id ? 'selected' : ''}>${esc(c.ten)}</option>`).join('')}</select></label>
    <label class="f"><span>Giờ công (phút)</span><input type="number" id="sd-gc" min="1" value="${b.gio_cong_phut}"></label>
    <div class="actions"><button class="btn chinh" id="sd-ok">Lưu</button><button class="btn" id="sd-huy">Hủy</button></div>`, (m) => {
    $('#sd-huy', m).onclick = dongModal;
    ganTaoNhanh($('#sd-ca', m), 'ca');
    $('#sd-ok', m).onclick = (e) => chay(e.target, async () => {
      await q(sb.from('bao_ca').update({ ngay_bao_ca: $('#sd-ngay', m).value, ca_id: Number($('#sd-ca', m).value), gio_cong_phut: Number($('#sd-gc', m).value) }).eq('id', b.id));
      dongModal(); toast('Đã lưu'); dieuHuong();
    });
  });
}
