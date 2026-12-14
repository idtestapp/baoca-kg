/* App Báo ca – XN Khuôn gá · Duyệt báo ca */
'use strict';

/* =====================================================================
   DUYỆT
   ===================================================================== */
async function manHinhDuyet() {
  S.soChoLucVe = undefined;
  const [ds, yc] = await Promise.all([
    // Kèm số phiếu, sản phẩm của từng dòng để tìm ngay trên máy (một lần gọi, không gọi thêm)
    q(sb.from('bao_ca').select('*, bao_ca_gia_cong(*, dong_cong_viec(ten_san_pham, chi_tiet, phieu_giao_viec(so_phieu, so_lenh_kh))), bao_ca_dung(*)')
      .eq('trang_thai', 'cho_duyet').order('ngay_bao_ca').order('id')),
    q(sb.from('yeu_cau_sua').select('*').eq('trang_thai', 'cho').order('id')),
  ]);
  S.soChoLucVe = ds.length + yc.length;
  const nguong = so(S.dm.ch.nguong_gio_cong_phut);
  const nvOf = (id) => S.dm.nv.find((n) => n.id === id) || {};
  const mayOf = (id) => S.dm.may.find((m) => m.id === id) || {};
  const tNhom = (id) => (S.dm.nhom.find((x) => x.id === id) || {}).ten || '';
  const tTo = (id) => (S.dm.to.find((x) => x.id === id) || {}).ten || '';

  // Tính sẵn cho từng báo ca: tổng, cảnh báo, chuỗi tìm (bỏ dấu)
  const X = ds.map((b) => {
    const t = tongBaoCa(b), n = nvOf(b.nhan_vien_id);
    const canh = [];
    if (t.ng) canh.push(`NG ${t.ng}`);
    if (t.heSo > 3) canh.push(`hệ số đứng máy ${t.heSo.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}`);
    const vuotGio = !!(nguong && b.gio_cong_phut > nguong);
    if (vuotGio) canh.push('giờ công vượt ngưỡng');
    if (!t.dong) canh.push('không có dòng gia công');
    const dong = (b.bao_ca_gia_cong || []).map((g) => {
      const d = g.dong_cong_viec || {}, pg = d.phieu_giao_viec || {}, m = mayOf(g.may_id);
      return { so: pg.so_phieu || '', sp: [d.ten_san_pham, d.chi_tiet].filter(Boolean).join(' · '),
        chu: ocChu([pg.so_phieu, pg.so_lenh_kh, d.ten_san_pham, d.chi_tiet, m.ma_may, m.ten_may].join(' ')) };
    });
    return { b, t, canh, vuotGio, n, dong,
      chuNguoi: ocChu([n.ho_ten, n.ma_nv, ngayVN(b.ngay_bao_ca), tenCa(b.ca_id), b.nguoi_nhap_ho ? tenNV(b.nguoi_nhap_ho) : ''].join(' ')),
      tuNhap: b.nguoi_nhap_ho === S.me.id || b.nhan_vien_id === S.me.id };
  });
  X.sort((a, c) => (c.t.ng > 0) - (a.t.ng > 0));

  // Bộ lọc nhớ trong phiên (mở một báo ca rồi quay lại vẫn giữ)
  let L = {};
  try { L = JSON.parse(sessionStorage.getItem('loc-duyet') || '{}'); } catch (e) { L = {}; }
  L = { tim: '', ngay: '', ca: '', nhom: '', to: '', canh: '', gom: '', ...L };
  const luuL = () => { try { sessionStorage.setItem('loc-duyet', JSON.stringify(L)); } catch (e) { /* bỏ qua */ } };
  const chon = new Set();

  const dem = (f) => X.reduce((m, x) => { const k = f(x); m[k] = (m[k] || 0) + 1; return m; }, {});
  const soNgay = dem((x) => x.b.ngay_bao_ca), soCa = dem((x) => x.b.ca_id);
  const ngays = Object.keys(soNgay).sort();
  const cas = S.dm.ca.filter((c) => soCa[c.id]);
  const coNhom = S.dm.nhom.length > 0, coTo = S.dm.to.length > 0;
  const opt = (v, txt, cur) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(txt)}</option>`;

  const hop = (x) => {
    if (L.ngay && x.b.ngay_bao_ca !== L.ngay) return null;
    if (L.ca && String(x.b.ca_id) !== L.ca) return null;
    if (L.nhom && String(x.n.nhom_id || '') !== L.nhom) return null;
    if (L.to && String(x.n.to_id || '') !== L.to) return null;
    if (L.canh === 'co' && !x.canh.length) return null;
    if (L.canh === 'khong' && x.canh.length) return null;
    const tu = ocChu(L.tim).split(/\s+/).filter(Boolean);
    if (!tu.length) return [];
    const khop = [];
    for (const w of tu) {
      if (x.chuNguoi.includes(w)) continue;
      const ds2 = x.dong.filter((d) => d.chu.includes(w));
      if (!ds2.length) return null;
      ds2.forEach((d) => khop.push(d));
    }
    return khop;
  };

  const theBC = (x, khop) => {
    const { b, t, canh } = x;
    const kTxt = [...new Set((khop || []).map((d) => [d.so, d.sp].filter(Boolean).join(' · ')))];
    // Tick đúng ô vuông là chọn; bấm chỗ khác trên thẻ là xem chi tiết
    const do_ = (co, v) => co ? `<b class="so-ng">${v}</b>` : v; // số có vấn đề tô đỏ ngay trong dòng, không thêm dòng cảnh báo
    return `<div class="card the-duyet ${canh.length ? 'line ng' : ''}" data-mo="${b.id}" ${canh.length ? `title="Cảnh báo: ${esc(canh.join(', '))}"` : ''}>
      ${x.tuNhap ? '<span class="tu-nhap">Tự nhập hộ</span>' : `<input type="checkbox" class="chk" data-chon="${b.id}" ${chon.has(b.id) ? 'checked' : ''} aria-label="Chọn báo ca của ${esc(tenNV(b.nhan_vien_id))}">`}
      <div class="grow">
        <div class="row sb"><b>${esc(tenNV(b.nhan_vien_id))} <span class="muted">${esc(maNV(b.nhan_vien_id))}</span></b>
        <span class="muted">${ngayVN(b.ngay_bao_ca)} · ${esc(tenCa(b.ca_id))}</span></div>
        <div class="muted small">${do_(!t.dong, `${t.dong} dòng`)} · OK ${t.ok} · ${do_(t.ng, `NG ${t.ng}`)} · ${t.phut}/${do_(x.vuotGio, b.gio_cong_phut)} phút${t.dung ? ` · dừng ${t.dung} phút` : ''}${t.heSo > 3 ? ` · ${do_(true, `hệ số đứng máy ${t.heSo.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}`)}` : ''}${b.nguoi_nhap_ho ? ' · nhập hộ bởi ' + esc(tenNV(b.nguoi_nhap_ho)) : ''}</div>
        ${kTxt.length ? `<div class="small khop-tim">Khớp: ${esc(kTxt[0])}${kTxt.length > 1 ? ` <span class="muted">+${kTxt.length - 1} dòng khác</span>` : ''}</div>` : ''}
      </div></div>`;
  };

  const tenGom = (x) => {
    if (L.gom === 'ngay-ca') return { k: x.b.ngay_bao_ca + '|' + String(x.b.ca_id).padStart(4, '0'), t: `${ngayVN(x.b.ngay_bao_ca)} · ${tenCa(x.b.ca_id)}` };
    if (L.gom === 'to') {
      const ten = coTo ? tTo(x.n.to_id) : tNhom(x.n.nhom_id);
      return { k: (ten ? '0' : '1') + ten, t: ten || (coTo ? 'Chưa xếp tổ' : 'Chưa xếp nhóm') };
    }
    if (L.gom === 'cn') return { k: (x.n.ma_nv || '') + '|' + x.b.nhan_vien_id, t: `${x.n.ho_ten || '—'} ${x.n.ma_nv ? '(' + x.n.ma_nv + ')' : ''}` };
    return null;
  };

  const coLoc = () => !!(L.tim || L.ngay || L.ca || L.nhom || L.to || L.canh);
  // Yêu cầu sửa: lọc theo ô Tìm (tên/mã CN, ngày, chi tiết, số phiếu, máy)
  const locYC = () => {
    const tu = ocChu(L.tim || '').split(/\s+/).filter(Boolean), ds = $$('.yc-muc');
    if (!ds.length) return;
    let n = 0;
    ds.forEach((el) => { const ok = tu.every((w) => el.dataset.chu.includes(w)); el.classList.toggle('hide', !ok); if (ok) n++; });
    $('#yc-dem').textContent = `Yêu cầu sửa chờ xử lý (${tu.length ? `${n}/${ds.length}` : ds.length})`;
    $('#yc-rong').classList.toggle('hide', n > 0);
  };
  const veDS = () => {
    if ($('#yc-dem')) locYC();
    const hien = [];
    X.forEach((x) => { const k = hop(x); if (k) hien.push([x, k]); });
    const idHien = new Set(hien.map(([x]) => x.b.id));
    [...chon].forEach((id) => { if (!idHien.has(id)) chon.delete(id); });
    let html;
    if (!X.length) html = '<div class="card muted">Không có báo ca chờ duyệt.</div>';
    else if (!hien.length) html = '<div class="card muted">Không có báo ca nào khớp bộ lọc.</div>';
    else if (!L.gom) html = `<div class="luoi-the">${hien.map(([x, k]) => theBC(x, k)).join('')}</div>`;
    else {
      const g = new Map();
      hien.forEach(([x, k]) => { const n = tenGom(x); if (!g.has(n.k)) g.set(n.k, { t: n.t, ds: [] }); g.get(n.k).ds.push([x, k]); });
      html = [...g.entries()].sort((a, c) => a[0].localeCompare(c[0], 'vi')).map(([k, v]) => {
        const ids = v.ds.filter(([x]) => !x.tuNhap).map(([x]) => x.b.id);
        const ng = v.ds.filter(([x]) => x.canh.length).length;
        return `<div class="nhom-duyet"><div class="row sb dau-nhom"><b>${esc(v.t)} <span class="muted">· ${v.ds.length} báo ca${ng ? ` · <span style="color:var(--do)">${ng} cảnh báo</span>` : ''}</span></b>
          ${ids.length ? `<button class="btn nho" data-chon-nhom="${ids.join(',')}">Chọn cả nhóm</button>` : ''}</div>
          <div class="luoi-the">${v.ds.map(([x, kq]) => theBC(x, kq)).join('')}</div></div>`;
      }).join('');
    }
    $('#d-ds').innerHTML = html;
    $('#d-dem').textContent = coLoc() ? `Chờ duyệt (hiện ${hien.length}/${X.length})` : `Chờ duyệt (${X.length})`;
    $('#d-xoa').classList.toggle('hide', !coLoc());
    const nBat = ['ngay', 'ca', 'nhom', 'to', 'canh', 'gom'].filter((k) => L[k]).length;
    if ($('#d-them')) $('#d-them').textContent = nBat ? `Lọc, gộp nhóm (${nBat})` : 'Lọc, gộp nhóm';
    capNut();
  };
  const capNut = () => {
    const n = chon.size;
    const nut = $('#duyet-chon');
    if (nut) nut.textContent = n ? `Duyệt đã chọn (${n})` : 'Duyệt đã chọn';
  };

  let ycHtml = '';
  if (yc.length) {
    const bcIds = [...new Set(yc.map((y) => y.bao_ca_id))];
    const bcs = await q(sb.from('bao_ca').select('*, bao_ca_gia_cong(*)').in('id', bcIds));
    const dongs = await taiDong([...new Set(bcs.flatMap((x) => x.bao_ca_gia_cong.map((g) => g.dong_cv_id)))]);
    const dm = Object.fromEntries(dongs.map((d) => [d.id, d]));
    ycHtml = yc.map((y) => {
      const b = bcs.find((x) => x.id === y.bao_ca_id);
      const chu = ocChu([tenNV(b.nhan_vien_id), maNV(b.nhan_vien_id), ngayVN(b.ngay_bao_ca), ...b.bao_ca_gia_cong.map((g) => { const d = dm[g.dong_cv_id] || {}; return [d.chi_tiet, d.ten_san_pham, d.phieu_giao_viec?.so_phieu, d.phieu_giao_viec?.so_lenh_kh, tenMay(g.may_id), maMay(g.may_id)].join(' '); })].join(' '));
      return `<div class="yc-muc" data-chu="${esc(chu)}"><div class="muted small" style="margin:8px 0 2px">Báo ca <a href="#/bao-ca/${b.id}">${ngayVN(b.ngay_bao_ca)} · ${esc(tenNV(b.nhan_vien_id))}</a></div>${theYeuCau(y, b, dm)}</div>`;
    }).join('');
  }
  const boLoc = X.length ? `<div class="card bo-loc loc-duyet"><div class="hang-loc">
      <label class="f grow"><span>Tìm</span><input type="search" id="d-tim" value="${esc(L.tim)}" placeholder="Tên/mã CN, số phiếu, sản phẩm, máy" autocomplete="off"></label>
      <button class="btn nho nut-loc-them" id="d-them" type="button">Lọc, gộp nhóm</button>
      <label class="f"><span>Ngày</span><select id="d-ngay">${opt('', `Tất cả ngày (${X.length})`, L.ngay)}${ngays.map((d) => opt(d, `${ngayVN(d)} (${soNgay[d]})`, L.ngay)).join('')}</select></label>
      <label class="f"><span>Ca</span><select id="d-ca">${opt('', 'Tất cả ca', L.ca)}${cas.map((c) => opt(c.id, `${c.ten} (${soCa[c.id]})`, L.ca)).join('')}</select></label>
      ${coNhom ? `<label class="f"><span>Nhóm</span><select id="d-nhom">${opt('', 'Tất cả nhóm', L.nhom)}${S.dm.nhom.map((x) => opt(x.id, x.ten, L.nhom)).join('')}</select></label>` : ''}
      ${coTo ? `<label class="f"><span>Tổ</span><select id="d-to">${opt('', 'Tất cả tổ', L.to)}${S.dm.to.map((x) => opt(x.id, x.ten, L.to)).join('')}</select></label>` : ''}
      <label class="f"><span>Cảnh báo</span><select id="d-canh">${opt('', 'Tất cả', L.canh)}${opt('co', 'Có cảnh báo', L.canh)}${opt('khong', 'Không cảnh báo', L.canh)}</select></label>
      <label class="f"><span>Gộp theo</span><select id="d-gom">${opt('', 'Không gộp', L.gom)}${opt('ngay-ca', 'Ngày và ca', L.gom)}${coNhom || coTo ? opt('to', coTo ? 'Tổ' : 'Nhóm', L.gom) : ''}${opt('cn', 'Công nhân', L.gom)}</select></label>
    </div></div>` : '';
  $('#main').innerHTML = `<h1>Duyệt báo ca</h1>
    ${boLoc}
    <div class="row sb"><div class="row"><h2 id="d-dem">Chờ duyệt (${X.length})</h2><button class="btn nho hide" id="d-xoa">Xóa lọc</button></div>
      ${X.length ? '<div class="row hang-duyet"><button class="btn" id="chon-het">Chọn tất cả đang hiện</button><button class="btn chinh" id="duyet-chon">Duyệt đã chọn</button></div>' : ''}</div>
    <div id="d-ds"></div>
    <h2 id="yc-dem">Yêu cầu sửa chờ xử lý (${yc.length})</h2>
    ${ycHtml || '<div class="card muted">Không có yêu cầu sửa.</div>'}<div class="card muted hide" id="yc-rong">Không có yêu cầu sửa nào khớp ô Tìm.</div>`;
  veDS();
  $('#main').onclick = (e) => {
    const cn = e.target.closest('[data-chon-nhom]');
    if (cn) {
      const ids = cn.dataset.chonNhom.split(',').map(Number);
      const het = ids.every((id) => chon.has(id));
      ids.forEach((id) => (het ? chon.delete(id) : chon.add(id)));
      $$('[data-chon]').forEach((c) => { c.checked = chon.has(Number(c.dataset.chon)); });
      return capNut();
    }
    if (e.target.closest('[data-chon]')) return; // tick ô vuông: chỉ chọn, không mở
    const mo = e.target.closest('[data-mo]'); if (mo) { location.hash = '#/bao-ca/' + mo.dataset.mo; return; }
  };
  $('#main').onchange = (e) => {
    const c = e.target.closest('[data-chon]');
    if (c) { const id = Number(c.dataset.chon); c.checked ? chon.add(id) : chon.delete(id); capNut(); }
  };
  if (X.length) {
    const doi = (id, k) => { const el = $(id); if (el) el.onchange = () => { L[k] = el.value; luuL(); veDS(); }; };
    doi('#d-ngay', 'ngay'); doi('#d-ca', 'ca'); doi('#d-nhom', 'nhom'); doi('#d-to', 'to'); doi('#d-canh', 'canh'); doi('#d-gom', 'gom');
    let hen;
    $('#d-tim').oninput = (e) => { clearTimeout(hen); hen = setTimeout(() => { L.tim = e.target.value; luuL(); veDS(); }, 150); };
    $('#d-them').onclick = () => $('.loc-duyet').classList.toggle('mo');
    $('#d-xoa').onclick = () => {
      L = { ...L, tim: '', ngay: '', ca: '', nhom: '', to: '', canh: '' }; luuL();
      ['#d-tim', '#d-ngay', '#d-ca', '#d-nhom', '#d-to', '#d-canh'].forEach((id) => { const el = $(id); if (el) el.value = ''; });
      veDS();
    };
    $('#chon-het').onclick = () => {
      const all = $$('[data-chon]'); const het = all.length && all.every((c) => c.checked);
      all.forEach((c) => { c.checked = !het; const id = Number(c.dataset.chon); het ? chon.delete(id) : chon.add(id); });
      capNut();
    };
    $('#duyet-chon').onclick = (e) => {
      const ids = [...chon];
      if (!ids.length) return toast('Chưa chọn báo ca nào', true);
      const nCanh = X.filter((x) => chon.has(x.b.id) && x.canh.length).length;
      hoi('Duyệt báo ca', `Duyệt <b>${ids.length}</b> báo ca đã chọn?${nCanh ? ` Trong đó <b class="so-ng">${nCanh}</b> báo ca có cảnh báo (số tô đỏ).` : ''} Báo ca đã duyệt là số liệu chính thức; muốn gỡ phải nhờ quản trị hủy duyệt.`, `Duyệt ${ids.length} báo ca`).then((dy) => dy && chay(e.target, async () => {
        const n = await q(sb.rpc('duyet', { p_ids: ids }));
        toast(`Đã duyệt ${n} báo ca${n < ids.length ? ` · ${ids.length - n} báo ca đã có người khác xử lý` : ''}`); capNhatSoChoDuyet(); dieuHuong();
      }));
    };
  }
  $$('[data-ycok]').forEach((el) => { el.onclick = (e) => { e.stopPropagation(); xuLyYeuCau(Number(el.dataset.ycok), true, el); }; });
  $$('[data-yctc]').forEach((el) => { el.onclick = (e) => { e.stopPropagation(); xuLyYeuCau(Number(el.dataset.yctc), false, el); }; });
}
