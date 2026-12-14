/* App Báo ca – XN Khuôn gá · Báo ca: form thêm/sửa dòng, sửa số liệu và yêu cầu sửa */
'use strict';

/* ---- Form thêm / sửa dòng gia công ---- */
// chonSan = {dong, nc}: mở sẵn dòng công việc và nguyên công (từ màn Việc được giao)
async function moFormGiaCong(b, g, luu, chonSan = null) {
  // Dòng công việc: tìm trên máy chủ (hàng chục nghìn dòng đang mở không tải hết về máy)
  const nvBC = b.nhan_vien_id;
  // Phần nhập dở lần trước (nếu có) của đúng hộp này
  const khoaND = `gc:${b.id}:${g ? g.id : 'moi'}`;
  const nd = nhapDoLay(khoaND), d0 = nd ? nd.duLieu || {} : null;
  const gt = (k, mac) => (d0 && d0[k] !== undefined && d0[k] !== null ? d0[k] : mac);
  // Dòng mới: chọn sẵn máy người này vừa dùng (dòng cuối của báo ca này, không có thì lần báo ca gần nhất)
  const canMay = !g && !(d0 && d0.may);
  const cuoi = canMay ? (b.bao_ca_gia_cong || []).slice().sort((x, y) => y.id - x.id)[0] : null;
  const idChon = g ? g.dong_cv_id : d0 && d0.dong ? d0.dong : chonSan ? chonSan.dong : null;
  // Ba lần hỏi máy chủ chạy cùng lúc: danh sách dòng mở, dòng đang sửa/chọn sẵn, máy lần báo ca gần nhất (lỗi thì bỏ qua gợi ý)
  const kqDau = await chay(null, () => Promise.all([
    timDongMo('', null, nvBC),
    idChon ? timDongMo('', [idChon], nvBC) : null,
    canMay && !cuoi ? q(sb.from('bao_ca_gia_cong').select('id, may_id, bao_ca!inner(nhan_vien_id)')
      .eq('bao_ca.nhan_vien_id', nvBC).order('id', { ascending: false }).limit(1)).catch(() => null) : null,
  ]));
  if (!kqDau) return;
  let [dongs] = kqDau;
  let tongDong = dongs.tong;
  let dongChon = (kqDau[1] || [])[0] || null;
  const tenBC = b.nhan_vien_id === S.me.id ? 'bạn' : tenNV(b.nhan_vien_id);
  let mayGoiY = null;
  if (canMay) {
    mayGoiY = cuoi ? cuoi.may_id : ((kqDau[2] || [])[0] || {}).may_id || null;
    if (mayGoiY && !S.dm.may.some((x) => x.id === mayGoiY && x.dang_dung)) mayGoiY = null;
  }
  const hang = chonSan && chonSan.n > 1 ? chonSan : null; // đang báo lần lượt nhiều việc
  const cuoiHang = !hang || chonSan.i + 1 >= chonSan.n;
  let tienDo = [];
  const nhanDong = (d) => `${d.chi_tiet} — ${d.ten_san_pham}`;
  moModal(`<h3>${g ? 'Sửa dòng gia công' : 'Thêm dòng gia công'}${hang ? ` <span class="muted small">· việc ${chonSan.i + 1}/${chonSan.n}</span>` : ''}</h3>${tinNhapDo(nd)}
    <label class="f"><span>Dòng công việc</span>
      <input type="search" id="gc-tim" placeholder="Gõ tên chi tiết, sản phẩm, số phiếu, KH lệnh…" ${g ? 'disabled' : ''} class="${chonSan && dongChon ? 'hide' : ''}">
      <div class="pick ${g || (chonSan && dongChon) ? 'hide' : ''}" id="gc-ds"></div>
      <div id="gc-dong" class="tin ${dongChon ? '' : 'hide'}"></div></label>
    <label class="f"><span>Nguyên công</span><select id="gc-nc"></select><div class="muted small" id="gc-con"></div><div class="muted small" id="gc-khoa"></div></label>
    <label class="f"><span>Máy</span><select id="gc-may" class="tim">${g ? '' : '<option value="">— Gõ mã hoặc tên máy để tìm —</option>'}${S.dm.may.filter((m) => m.dang_dung || (g && m.id === g.may_id)).map((m) => `<option value="${m.id}" ${Number(gt('may', g?.may_id ?? mayGoiY)) === m.id ? 'selected' : ''}>${esc(m.ma_may)} · ${esc(m.ten_may)}</option>`).join('')}</select>
      ${mayGoiY ? '<div class="muted small">Đã chọn sẵn máy bạn vừa dùng; làm máy khác thì đổi.</div>' : ''}</label>
    <div class="grid3">
      <label class="f"><span>SL OK</span><input type="number" id="gc-ok" min="0" step="1" value="${esc(gt('ok', g ? g.sl_ok : 0))}" inputmode="numeric"></label>
      <label class="f"><span>SL NG</span><input type="number" id="gc-ng" min="0" step="1" value="${esc(gt('ng', g ? g.sl_ng : 0))}" inputmode="numeric"></label>
      <label class="f"><span>Phút máy chạy</span><input type="number" id="gc-phut" min="1" step="1" value="${esc(gt('phut', g ? g.phut_may : ''))}" inputmode="numeric"></label>
    </div>
    <label class="f ${Number(gt('ng', g?.sl_ng || 0)) > 0 ? '' : 'hide'}" id="gc-bb-wrap"><span>Số biên bản nhập phế (bắt buộc khi có NG)</span><input type="text" id="gc-bb" value="${esc(gt('bb', g?.so_bien_ban || ''))}"></label>
    <div class="o-loi hide" id="gc-loi"></div>
    <p class="muted small">Chưa xong chiếc nào trong ngày thì để OK = 0, NG = 0 và chỉ ghi phút máy (gia công dở).</p>
    <div class="actions"><button class="btn chinh" id="gc-luu">${hang && !cuoiHang ? `Lưu, sang việc tiếp (${chonSan.i + 2}/${chonSan.n})` : 'Lưu'}</button>
      ${hang ? `<button class="btn" id="gc-bo-qua">${cuoiHang ? 'Bỏ qua việc này' : 'Bỏ qua, sang việc tiếp'}</button>` : ''}<button class="btn" id="gc-huy">${hang ? 'Dừng' : 'Hủy'}</button></div>`, (m) => {
    const veDs = () => {
      $('#gc-ds', m).innerHTML = dongs.map((d) => `<div data-d="${d.id}" class="${dongChon && dongChon.id === d.id ? 'on' : ''}">${d.phieu_giao_viec?.uu_tien === 'khan_cap' ? '<span class="badge khan_cap">Khẩn</span> ' : ''}${esc(nhanDong(d))}${d.duoc_giao ? ' <span class="badge hoan_tat">được giao</span>' : ''}${d.cua_toi ? ' <span class="badge nhap">vừa làm</span>' : ''}
          <small>${esc(d.phieu_giao_viec.so_phieu)}${d.phieu_giao_viec.so_lenh_kh ? ' · KH ' + esc(d.phieu_giao_viec.so_lenh_kh) : ''} · giao ${d.sl_giao}</small></div>`).join('')
        || '<div class="muted">Không có dòng công việc đang mở phù hợp.</div>';
      if (tongDong > dongs.length) $('#gc-ds', m).insertAdjacentHTML('beforeend', `<div class="muted small">Đang hiện ${dongs.length}/${fmtSo(tongDong)} dòng phù hợp — gõ thêm số phiếu, KH lệnh, tên chi tiết để thu hẹp.</div>`);
    };
    // Gõ đến đâu tìm đến đó (chờ 250 ms sau lần gõ cuối); chỉ hiện kết quả của lần gõ mới nhất
    let henTim = null, lanTim = 0;
    const timLai = (chu) => {
      clearTimeout(henTim);
      henTim = setTimeout(async () => {
        const lan = ++lanTim;
        $('#gc-ds', m).classList.add('dang-tim');
        try {
          const kq = await timDongMo(chu, null, nvBC);
          if (lan !== lanTim) return;
          dongs = kq; tongDong = kq.tong; veDs();
        } catch (e) { if (!e.daRoi) toast(thongBaoLoi(e), true); } finally { if (lan === lanTim) $('#gc-ds', m).classList.remove('dang-tim'); }
      }, 250);
    };
    const veNC = async () => {
      if (!dongChon) { $('#gc-nc', m).innerHTML = '<option value="">— Chọn dòng công việc trước —</option>'; return; }
      $('#gc-dong', m).classList.remove('hide');
      $('#gc-dong', m).innerHTML = `<b>${esc(dongChon.chi_tiet)}</b> — ${esc(dongChon.ten_san_pham)}<br><span class="small">${esc(dongChon.phieu_giao_viec?.so_phieu || '')} · giao ${dongChon.sl_giao}</span>`
        + (!g && $('#gc-ds', m).classList.contains('hide') ? ' <button type="button" class="btn nho" id="gc-doi-dong">Đổi dòng khác</button>' : '');
      if ($('#gc-doi-dong', m)) $('#gc-doi-dong', m).onclick = () => { $('#gc-ds', m).classList.remove('hide'); $('#gc-tim', m).classList.remove('hide'); $('#gc-doi-dong', m).remove(); $('#gc-tim', m).focus(); };
      tienDo = await q(sb.rpc('tien_do_dong', { p_dong_ids: [dongChon.id] }));
      // Nguyên công đã giao cho người khác (khoa) không chọn được; dòng cũ đang sửa vẫn giữ nguyên công của nó
      const ttNC = Object.fromEntries((dongChon.dong_cv_nguyen_cong || []).map((x) => [x.nguyen_cong_id, x]));
      const ds = dongChon.dong_cv_nguyen_cong && dongChon.dong_cv_nguyen_cong.length
        ? dongChon.dong_cv_nguyen_cong.slice().sort((a, c) => (a.thu_tu ?? 99) - (c.thu_tu ?? 99)).filter((x) => !x.khoa || x.nguyen_cong_id === g?.nguyen_cong_id).map((x) => x.nguyen_cong_id)
        : S.dm.nc.filter((n) => n.dang_dung).map((n) => n.id);
      if (g && !ds.includes(g.nguyen_cong_id)) ds.push(g.nguyen_cong_id);
      const soKhoa = (dongChon.dong_cv_nguyen_cong || []).filter((x) => x.khoa && x.nguyen_cong_id !== g?.nguyen_cong_id).length;
      const ncChon = d0 && d0.dong === dongChon.id && d0.nc ? d0.nc : (chonSan && chonSan.dong === dongChon.id ? chonSan.nc : g?.nguyen_cong_id);
      const coDs = !!(dongChon.dong_cv_nguyen_cong && dongChon.dong_cv_nguyen_cong.length);
      $('#gc-nc', m).innerHTML = (!ds.length ? `<option value="">— Mọi nguyên công của dòng này đã giao cho người khác —</option>` : '')
        + (ds.length > 1 || !coDs ? '<option value="">— Chọn nguyên công —</option>' : '') + ds.map((ncId) => {
        const td = tienDo.find((x) => x.nguyen_cong_id === ncId);
        const con = td ? td.con_lai : dongChon.sl_giao;
        const giao = ttNC[ncId] && ttNC[ncId].giao;
        return `<option value="${ncId}" ${ncChon === ncId ? 'selected' : ''}>${esc(tenNC(ncId))} — còn ${con}${giao ? ` · giao cho ${esc(tenBC)} ${giao}` : ''}</option>`;
      }).join('');
      $('#gc-khoa', m).textContent = soKhoa ? `${soKhoa} nguyên công khác của dòng này đã giao cho người khác nên không hiện.` : '';
      if (!coDs) ganTaoNhanh($('#gc-nc', m), 'nc');
      hienCon();
    };
    const hienCon = () => {
      const ncId = Number($('#gc-nc', m).value);
      const td = tienDo.find((x) => x.nguyen_cong_id === ncId);
      $('#gc-con', m).textContent = ncId ? (td
        ? `Giao ${td.sl_giao} · đã duyệt OK ${td.ok_duyet}, NG ${td.ng_duyet} · đang chờ duyệt ${td.dang_cho} · còn ${td.con_lai}${g ? ' (chưa trừ dòng đang sửa nếu chưa gửi)' : ''}`
        : `Giao ${dongChon.sl_giao} · chưa ai khai`) : '';
    };
    veDs();
    veNC();
    $('#gc-tim', m).oninput = (e) => timLai(e.target.value);
    $('#gc-ds', m).onclick = (e) => {
      const d = e.target.closest('[data-d]'); if (!d) return;
      dongChon = dongs.find((x) => x.id === Number(d.dataset.d));
      veDs(); veNC();
    };
    $('#gc-nc', m).onchange = hienCon;
    ganTaoNhanh($('#gc-may', m), 'may');
    const oLoi = oNgLoi($('#gc-loi', m), d0 && d0.ct !== undefined ? d0.ct : g?.ng_chi_tiet, () => Number($('#gc-ng', m).value || 0));
    $('#gc-ng', m).oninput = (e) => { $('#gc-bb-wrap', m).classList.toggle('hide', !(Number(e.target.value) > 0)); oLoi.doiNG(); };
    const tuLuu = ganNhapDo(m, khoaND, { baoCa: b.id, loai: 'gc', gId: g ? g.id : null, moTa: g ? 'Sửa dòng gia công' : 'Thêm dòng gia công' }, () => ({
      dong: dongChon && dongChon.id, nc: Number($('#gc-nc', m).value) || null, may: Number($('#gc-may', m).value) || null,
      ok: $('#gc-ok', m).value, ng: $('#gc-ng', m).value, phut: $('#gc-phut', m).value, bb: $('#gc-bb', m).value, ct: oLoi.lay(),
    }));
    $('#gc-ds', m).addEventListener('click', tuLuu.henGhi); // chọn dòng công việc là bấm, không phải gõ
    const bo = $('[data-bo-nhap-do]', m);
    if (bo) bo.onclick = () => { tuLuu.xoa(); dongModal(); moFormGiaCong(b, g, luu); };
    $('#gc-huy', m).onclick = () => { tuLuu.xoa(); if (chonSan) xoaViecChoBao(); dongModal(); };
    if ($('#gc-bo-qua', m)) $('#gc-bo-qua', m).onclick = () => { tuLuu.xoa(); dongModal(); if (sangViecTiep(chonSan)) dieuHuong(); else toast('Đã hết các việc đã chọn'); };
    $('#gc-luu', m).onclick = (e) => chay(e.target, async () => {
      const v = {
        dong_cv_id: dongChon && dongChon.id, nguyen_cong_id: Number($('#gc-nc', m).value), may_id: Number($('#gc-may', m).value),
        sl_ok: Number($('#gc-ok', m).value || 0), sl_ng: Number($('#gc-ng', m).value || 0),
        phut_may: Number($('#gc-phut', m).value || 0), so_bien_ban: $('#gc-bb', m).value.trim() || null,
      };
      if (!v.dong_cv_id) throw new Error('Chưa chọn dòng công việc');
      if (!v.nguyen_cong_id) throw new Error('Chưa chọn nguyên công');
      if (!v.may_id) throw new Error('Chưa chọn máy');
      if (v.sl_ok < 0 || v.sl_ng < 0 || !Number.isInteger(v.sl_ok) || !Number.isInteger(v.sl_ng)) throw new Error('Số lượng phải là số nguyên không âm');
      if (!(v.phut_may > 0)) throw new Error('Phải nhập phút máy chạy');
      if (v.phut_may > b.gio_cong_phut) throw new Error(`Phút máy vượt giờ công (${b.gio_cong_phut} phút)`);
      if (v.sl_ng > 0 && !v.so_bien_ban) throw new Error('Có NG thì phải ghi số biên bản nhập phế');
      const loiNG = oLoi.loi(); if (loiNG) throw new Error(loiNG);
      v.ng_chi_tiet = oLoi.lay();
      if (!v.sl_ng) v.so_bien_ban = null;
      const td = tienDo.find((x) => x.nguyen_cong_id === v.nguyen_cong_id);
      if (td && !g && v.sl_ok + v.sl_ng > td.con_lai) {
        if (!(await hoi('Vượt số còn lại', `Nguyên công này chỉ còn ${td.con_lai} cái. Vẫn lưu nháp? (Khi gửi duyệt sẽ bị chặn nếu vẫn vượt.)`, 'Vẫn lưu'))) return;
      }
      const ok = await luu(v);
      if (ok) {
        tuLuu.xoa(); dongModal();
        if (chonSan) toast(sangViecTiep(chonSan) ? `Đã lưu việc ${chonSan.i + 1}/${chonSan.n}` : (chonSan.n > 1 ? `Đã lưu xong ${chonSan.n} việc` : 'Đã lưu'));
        else toast('Đã lưu');
        dieuHuong();
      }
    });
  });
}

function moFormDung(b) {
  const khoaND = `dung:${b.id}`;
  const nd = nhapDoLay(khoaND), d0 = nd ? nd.duLieu || {} : {};
  const chon = (a, c) => (String(a) === String(c) ? 'selected' : '');
  moModal(`<h3>Dừng máy / chờ việc</h3>${tinNhapDo(nd)}
    <label class="f"><span>Loại</span><select id="du-loai"><option value="dung_may">Dừng máy</option><option value="cho_viec" ${chon(d0.loai, 'cho_viec')}>Chờ việc</option></select></label>
    <label class="f ${d0.loai === 'cho_viec' ? 'hide' : ''}" id="du-may-wrap"><span>Máy</span><select id="du-may" class="tim"><option value="">— Chọn máy —</option>${S.dm.may.filter((m) => m.dang_dung).map((m) => `<option value="${m.id}" ${chon(d0.may, m.id)}>${esc(m.ma_may)} · ${esc(m.ten_may)}</option>`).join('')}</select></label>
    <label class="f"><span>Lý do</span><select id="du-ld">${S.dm.ld.filter((l) => l.dang_dung).map((l) => `<option value="${l.id}" ${chon(d0.ld, l.id)}>${esc(l.ten)}</option>`).join('')}</select></label>
    <div class="grid2"><label class="f"><span>Thời gian (phút)</span><input type="number" id="du-phut" min="1" inputmode="numeric" value="${esc(d0.phut ?? '')}"></label>
    <label class="f"><span>Ghi chú</span><input type="text" id="du-gc" value="${esc(d0.gc ?? '')}"></label></div>
    <div class="actions"><button class="btn chinh" id="du-luu">Lưu</button><button class="btn" id="du-huy">Hủy</button></div>`, (m) => {
    const tuLuu = ganNhapDo(m, khoaND, { baoCa: b.id, loai: 'dung', moTa: 'Dừng máy / chờ việc' }, () => ({
      loai: $('#du-loai', m).value, may: $('#du-may', m).value, ld: $('#du-ld', m).value, phut: $('#du-phut', m).value, gc: $('#du-gc', m).value }));
    const bo = $('[data-bo-nhap-do]', m);
    if (bo) bo.onclick = () => { tuLuu.xoa(); dongModal(); moFormDung(b); };
    $('#du-loai', m).onchange = (e) => $('#du-may-wrap', m).classList.toggle('hide', e.target.value !== 'dung_may');
    ganTaoNhanh($('#du-may', m), 'may'); ganTaoNhanh($('#du-ld', m), 'ld');
    $('#du-huy', m).onclick = () => { tuLuu.xoa(); dongModal(); };
    $('#du-luu', m).onclick = (e) => chay(e.target, async () => {
      const loai = $('#du-loai', m).value;
      const v = { bao_ca_id: b.id, loai, may_id: loai === 'dung_may' ? Number($('#du-may', m).value) || null : null,
        ly_do_id: Number($('#du-ld', m).value), phut: Number($('#du-phut', m).value || 0), ghi_chu: $('#du-gc', m).value.trim() || null };
      if (loai === 'dung_may' && !v.may_id) throw new Error('Chọn máy bị dừng');
      if (!(v.phut > 0)) throw new Error('Nhập số phút');
      await q(sb.from('bao_ca_dung').insert(v));
      tuLuu.xoa(); dongModal(); toast('Đã lưu'); dieuHuong();
    });
  });
}

/* ---- Sửa số liệu: trưởng ca/quản trị sửa trực tiếp, hoặc công nhân gửi yêu cầu sửa ---- */
function moSuaSoLieu(b, dongMap, cheDo) {
  const yeuCau = cheDo === 'yeu_cau';
  const ds = b.bao_ca_gia_cong;
  const khoaND = `sua:${b.id}:${cheDo}`;
  const nd = nhapDoLay(khoaND), d0 = nd ? nd.duLieu || {} : {};
  const o = (g, k, mac) => { const r = (d0.dong || {})[g.id]; return r && r[k] !== undefined && r[k] !== null ? r[k] : mac; };
  const ct = Object.fromEntries(ds.map((g) => [g.id, d0.ct && g.id in d0.ct ? d0.ct[g.id] : (g.ng_chi_tiet ? g.ng_chi_tiet.map((x) => ({ ...x })) : null)]));
  moModal(`<h3>${yeuCau ? 'Yêu cầu sửa báo ca đã duyệt' : 'Sửa số liệu báo ca'}</h3>${tinNhapDo(nd)}
    <p class="muted small">Sửa trực tiếp vào ô. Tick "Xóa" để bỏ dòng. ${yeuCau ? 'Yêu cầu sẽ được trưởng ca hoặc quản đốc xem xét.' : 'Mọi thay đổi được ghi nhật ký kèm lý do.'}</p>
    <label class="f"><span>Giờ công (phút)</span><input type="number" id="ss-gc" min="1" value="${esc(d0.gc ?? b.gio_cong_phut)}"></label>
    <table class="t bang-sua"><tr><th>Chi tiết / nguyên công / máy</th><th class="n">OK</th><th class="n">NG</th><th>Số BB</th><th>Nguyên nhân lỗi</th><th class="n">Phút máy</th><th>Xóa</th></tr>
    ${ds.map((g) => `<tr data-g="${g.id}"><td class="ten small"><b>${esc(dongMap[g.dong_cv_id]?.chi_tiet || '')}</b><br><span class="muted">${esc(tenNC(g.nguyen_cong_id))} · ${esc(maMay(g.may_id))}</span></td>
      <td data-nhan="OK"><input type="number" min="0" inputmode="numeric" data-k="sl_ok" value="${esc(o(g, 'sl_ok', g.sl_ok))}"></td>
      <td data-nhan="NG"><input type="number" min="0" inputmode="numeric" data-k="sl_ng" value="${esc(o(g, 'sl_ng', g.sl_ng))}"></td>
      <td data-nhan="Số biên bản"><input type="text" data-k="so_bien_ban" value="${esc(o(g, 'so_bien_ban', g.so_bien_ban || ''))}"></td>
      <td class="ng-loi" data-nhan="Nguyên nhân lỗi"><span class="small ct-txt">${esc(fmtNgCT(ct[g.id]))}</span> <button type="button" class="btn nho" data-ct="${g.id}">Ghi lỗi</button></td>
      <td data-nhan="Phút máy"><input type="number" min="1" inputmode="numeric" data-k="phut_may" value="${esc(o(g, 'phut_may', g.phut_may))}"></td>
      <td class="xoa"><label class="o-chon"><input type="checkbox" class="chk" data-xoa ${o(g, 'xoa', false) ? 'checked' : ''}><span class="nhan-xoa">Xóa dòng</span></label></td></tr>`).join('')}
    </table>
    <label class="f" style="margin-top:10px"><span>Lý do</span><textarea id="ss-ld" rows="2">${esc(d0.ld || '')}</textarea></label>
    <div class="actions"><button class="btn chinh" id="ss-ok">${yeuCau ? 'Gửi yêu cầu' : 'Lưu thay đổi'}</button><button class="btn" id="ss-huy">Hủy</button></div>`, (m) => {
    m.classList.add('rong'); // bảng 7 cột: hộp rộng trên máy tính; điện thoại mỗi dòng thành một thẻ (xem app.css)
    const tuLuu = ganNhapDo(m, khoaND, { baoCa: b.id, loai: 'sua', cheDo, moTa: yeuCau ? 'Yêu cầu sửa báo ca' : 'Sửa số liệu báo ca' }, () => ({
      gc: $('#ss-gc', m).value, ld: $('#ss-ld', m).value, ct,
      dong: Object.fromEntries($$('tr[data-g]', m).map((tr) => [tr.dataset.g, {
        ...Object.fromEntries($$('[data-k]', tr).map((i) => [i.dataset.k, i.value])), xoa: $('[data-xoa]', tr).checked }])),
    }));
    const bo = $('[data-bo-nhap-do]', m);
    if (bo) bo.onclick = () => { tuLuu.xoa(); dongModal(); moSuaSoLieu(b, dongMap, cheDo); };
    $('#ss-huy', m).onclick = () => { tuLuu.xoa(); dongModal(); };
    $$('[data-ct]', m).forEach((nut) => {
      nut.onclick = () => {
        const tr = nut.closest('tr'), id = Number(nut.dataset.ct);
        const layNG = () => Number($('[data-k="sl_ng"]', tr).value || 0);
        if (!(layNG() > 0)) { toast('Dòng này không có NG', true); return; }
        const el = hopChong(`<h3>Nguyên nhân lỗi (${layNG()} NG)</h3><div class="o-loi" id="hl-loi"></div>
          <div class="actions"><button class="btn chinh" data-ok>Xong</button><button class="btn" data-huy>Hủy</button></div>`);
        const o = oNgLoi($('#hl-loi', el), ct[id], layNG);
        $('[data-huy]', el).onclick = () => el.remove();
        $('[data-ok]', el).onclick = () => {
          const l = o.loi(); if (l) { toast(l, true); return; }
          ct[id] = o.lay(); $('.ct-txt', tr).textContent = fmtNgCT(ct[id]); el.remove(); tuLuu.henGhi();
        };
      };
    });
    $('#ss-ok', m).onclick = (e) => chay(e.target, async () => {
      const nd = { sua: [], xoa: [] };
      const gc = Number($('#ss-gc', m).value);
      if (gc !== b.gio_cong_phut) nd.gio_cong_phut = gc;
      $$('tr[data-g]', m).forEach((tr) => {
        const g = ds.find((x) => x.id === Number(tr.dataset.g));
        if ($('[data-xoa]', tr).checked) { nd.xoa.push(g.id); return; }
        const moi = { id: g.id };
        let doi = false;
        $$('[data-k]', tr).forEach((inp) => {
          const k = inp.dataset.k;
          const v = k === 'so_bien_ban' ? (inp.value.trim() || null) : Number(inp.value);
          if ((g[k] ?? null) !== v) { moi[k] = v; doi = true; }
        });
        const ngMoi = 'sl_ng' in moi ? moi.sl_ng : g.sl_ng;
        if (chuanNgCT(ngMoi ? ct[g.id] : null) !== chuanNgCT(g.sl_ng ? g.ng_chi_tiet : null)) { moi.ng_chi_tiet = ngMoi ? ct[g.id] : null; doi = true; }
        if (doi) {
          if (ngMoi > 0 && !('so_bien_ban' in moi ? moi.so_bien_ban : g.so_bien_ban)) throw new Error('Dòng có NG phải ghi số biên bản');
          if (ngMoi > 0 && ('sl_ng' in moi || 'ng_chi_tiet' in moi)) {
            const l = kiemNgCT(ct[g.id], ngMoi);
            if (l) throw new Error(`${dongMap[g.dong_cv_id]?.chi_tiet || 'Dòng'} – ${tenNC(g.nguyen_cong_id)}: ${l}. Bấm "Ghi lỗi" ở dòng đó.`);
          }
          nd.sua.push(moi);
        }
      });
      if (!nd.sua.length && !nd.xoa.length && !('gio_cong_phut' in nd)) throw new Error('Chưa có thay đổi nào');
      const ld = $('#ss-ld', m).value.trim();
      if (!ld) throw new Error('Phải ghi lý do');
      if (yeuCau) {
        await q(sb.rpc('gui_yeu_cau_sua', { p_bao_ca_id: b.id, p_nd: nd, p_ly_do: ld }));
        toast('Đã gửi yêu cầu sửa');
      } else {
        await q(sb.rpc('sua_bao_ca', { p_bao_ca_id: b.id, p_nd: nd, p_ly_do: ld }));
        toast('Đã sửa');
      }
      tuLuu.xoa(); dongModal(); dieuHuong();
    });
  });
}

function theYeuCau(y, b, dongMap) {
  const nd = y.noi_dung || {};
  const dong = (id) => b.bao_ca_gia_cong.find((g) => g.id === id);
  const nhan = (g) => g ? `${esc(dongMap[g.dong_cv_id]?.chi_tiet || '')} · ${esc(tenNC(g.nguyen_cong_id))} · ${esc(maMay(g.may_id))}` : 'Dòng đã thay đổi';
  const TEN = { sl_ok: 'OK', sl_ng: 'NG', so_bien_ban: 'BB', phut_may: 'Phút', may_id: 'Máy', ng_chi_tiet: 'Nguyên nhân lỗi' };
  const gtri = (k, v) => (k === 'ng_chi_tiet' ? fmtNgCT(v) || '—' : k === 'may_id' ? maMay(v) : v ?? '');
  const chiTiet = [
    'gio_cong_phut' in nd ? `<li>Giờ công: <del>${b.gio_cong_phut}</del> → <ins>${nd.gio_cong_phut}</ins></li>` : '',
    ...(nd.sua || []).map((s) => { const g = dong(s.id); return `<li>${nhan(g)}: ${Object.keys(s).filter((k) => k !== 'id').map((k) => `${TEN[k] || k} <del>${esc(g ? gtri(k, g[k]) : '?')}</del> → <ins>${esc(gtri(k, s[k]))}</ins>`).join(', ')}</li>`; }),
    ...(nd.xoa || []).map((id) => `<li>Xóa dòng: ${nhan(dong(id))}</li>`),
    ...(nd.them || []).map((t) => `<li>Thêm: ${esc(tenNC(t.nguyen_cong_id))} · ${esc(maMay(t.may_id))} · OK ${t.sl_ok || 0}, NG ${t.sl_ng || 0}, ${t.phut_may} phút</li>`),
  ].join('');
  const tt = { cho: 'Chờ xử lý', chap_nhan: 'Đã chấp nhận', tu_choi: 'Đã từ chối' }[y.trang_thai];
  const cls = { cho: 'cho_duyet', chap_nhan: 'da_duyet', tu_choi: 'tra_lai' }[y.trang_thai];
  const xuLyDuoc = y.trang_thai === 'cho' && laDuyet() && y.nguoi_de_nghi !== S.me.id;
  return `<div class="card"><div class="row sb"><b>#${y.id} · ${gioVN(y.tao_luc)}</b><span class="badge ${cls}">${tt}</span></div>
    <div class="muted small">Người đề nghị: ${esc(tenNV(y.nguoi_de_nghi))} · Lý do: ${esc(y.ly_do)}</div>
    <ul class="diff small">${chiTiet}</ul>
    ${y.trang_thai === 'tu_choi' ? `<div class="loi small">Từ chối: ${esc(y.ly_do_tu_choi)}</div>` : ''}
    ${y.nguoi_xu_ly ? `<div class="muted small">Xử lý: ${esc(tenNV(y.nguoi_xu_ly))} · ${gioVN(y.thoi_diem_xu_ly)}</div>` : ''}
    ${xuLyDuoc ? `<div class="actions"><button class="btn chinh nho" data-ycok="${y.id}">Chấp nhận</button><button class="btn do nho" data-yctc="${y.id}">Từ chối</button></div>` : ''}</div>`;
}
async function xuLyYeuCau(id, chapNhan, btn) {
  let ld = null;
  if (!chapNhan) { ld = await nhapLyDo('Từ chối yêu cầu sửa'); if (!ld) return; }
  else if (!(await hoi('Chấp nhận yêu cầu sửa', `Chấp nhận yêu cầu sửa <b>#${id}</b>? Báo ca đã duyệt sẽ được sửa ngay theo số mới (màu xanh) trong yêu cầu, và công nhân được báo là báo ca đã được sửa.`, 'Chấp nhận'))) return;
  await chay(btn, async () => {
    await q(sb.rpc('xu_ly_yeu_cau_sua', { p_id: id, p_chap_nhan: chapNhan, p_ly_do: ld }));
    toast(chapNhan ? 'Đã chấp nhận, báo ca đã được sửa' : 'Đã từ chối');
    capNhatSoChoDuyet(); dieuHuong();
  });
}
