/* App Báo ca – XN Khuôn gá · In phiếu việc cá nhân (giấy) và báo ca từ mã QR trên phiếu
   Công nhân không dùng điện thoại trong giờ làm, nên việc được giao đến tay bằng tờ in.
   - moInPhieuViec(phieu?): hộp chọn người, ngày/ca, khổ in, kèm bảng tổ → ghi lần in (tao_lan_in) → xem trước, in.
     Có phieu thì chỉ in việc của phiếu đó (nút "In cho người làm" ở chi tiết phiếu).
   - Tờ in: 2 người/tờ A4 dọc (đường cắt) hoặc mỗi người 1 tờ; mỗi tờ có mã QR mở #/in/<id lần in>.
   - manHinhQuetIn(id): sau khi quét QR — xem các việc trên tờ, chọn rồi báo ca (chính người đó) hoặc nhập hộ (trưởng ca). */

const tenToNV = (n) => (S.dm.to.find((t) => t.id === n.to_id) || {}).ten || '';
// Giờ in kiểu 16:42 09/12 (giờ Việt Nam)
const gioIn = (ts) => { if (!ts) return ''; const d = new Date(ts), tz = { timeZone: 'Asia/Ho_Chi_Minh' };
  return `${d.toLocaleTimeString('en-GB', { ...tz, hour: '2-digit', minute: '2-digit' })} ${ngayVN(d.toLocaleDateString('en-CA', tz)).slice(0, 5)}`; };

async function moInPhieuViec(phieu) {
  // Việc chưa giao người sẽ không có trên phiếu in → nhắc giao trước (chỉ nhắc, không chặn)
  const demChuaGiao = async () => {
    if (!phieu) { const r = await sb.rpc('dem_viec_chua_giao'); return r.error ? 0 : so(r.data); }
    const r = await sb.rpc('viec_chua_giao', { p_phan: 0, p_so_phan: 1 });
    if (r.error || !r.data) return 0;
    const cua = new Set(r.data.d.filter((d) => d[1] === phieu.id).map((d) => d[0]));
    return r.data.h.filter((h) => cua.has(h[0])).length;
  };
  const [ds0, soChuaGiao] = await Promise.all([q(sb.rpc('nguoi_de_in', { p_phieu: phieu ? phieu.id : null })), demChuaGiao()]);
  const ds = ds0 || [];
  const nguoi = ds.map(([nv, so, moi, bo, cuoi]) => ({ nv, so, moi, bo, cuoi, n: S.dm.nv.find((x) => x.id === nv) || { id: nv, ma_nv: '', ho_ten: '—' } }))
    .sort((a, b) => (tenToNV(a.n) || 'zz').localeCompare(tenToNV(b.n) || 'zz') || a.n.ma_nv.localeCompare(b.n.ma_nv));
  const giaoTruoc = () => {
    dongModal();
    S.locGV = { tim: phieu ? phieu.so_phieu : '', nv: '', to: '', chiThieu: true, ...(S.locGV || {}), theo: 'chua', locCG: '' };
    S.locGV.tim = phieu ? phieu.so_phieu : '';
    if (location.hash === '#/bao-cao/giao-viec') dieuHuong(); else location.hash = '#/bao-cao/giao-viec';
  };
  if (!nguoi.length) {
    if (soChuaGiao && await hoi('Chưa có việc để in', `${phieu ? 'Phiếu này' : 'Các phiếu đang mở'} còn ${fmtSo(soChuaGiao)} nguyên công chưa giao người. Giao việc trước rồi in?`, 'Giao việc trước')) giaoTruoc();
    else if (!soChuaGiao) toast(phieu ? 'Phiếu này chưa phân việc cho ai, hoặc mọi việc đã làm xong.' : 'Chưa có việc nào đang giao cho người lao động.', 'err');
    return;
  }
  const coMoi = nguoi.filter((x) => x.moi || x.bo).length;
  const hn = homNay(), gio = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit' });
  const caDung = S.dm.ca.filter((c) => c.dang_dung);
  const toCo = [...new Set(nguoi.map((x) => x.n.to_id || 0))];
  const st = Object.assign({ kho: 2, bangTo: false }, S.inViec || {});
  moModal(`<h3>In phiếu việc${phieu ? ` · ${esc(phieu.so_phieu)}` : ''}</h3>
    <p class="muted small" style="margin-top:-6px">Mỗi người một phiếu ghi việc được giao, số lượng, ô để ghi máy, OK, NG, phút; cuối ca quét mã QR trên phiếu để báo ca.
      ${phieu ? 'Chỉ in việc của phiếu này.' : 'In toàn bộ việc còn lại của từng người, việc khẩn và hạn gần lên đầu.'}</p>
    ${soChuaGiao ? `<div class="canh-bao canh-bao-in row sb"><span>${phieu ? 'Phiếu này còn' : 'Còn'} <b>${fmtSo(soChuaGiao)} nguyên công chưa giao người</b>; những việc này sẽ không có trên phiếu in.</span>
      <button class="btn nho" id="iv-giao-truoc">Giao việc trước</button></div>` : ''}
    <div class="grid3">
      <label class="f"><span>Ngày làm</span><input type="date" id="iv-ngay" value="${Number(gio) >= 14 ? congNgay(hn, 1) : hn}"></label>
      <label class="f"><span>Ca</span><select id="iv-ca"><option value="">—</option>${caDung.map((c) => `<option value="${c.id}">${esc(c.ten)}</option>`).join('')}</select></label>
      <label class="f"><span>Tổ</span><select id="iv-to"><option value="">Tất cả tổ</option>${S.dm.to.filter((t) => toCo.includes(t.id)).map((t) => `<option value="${t.id}">${esc(t.ten)}</option>`).join('')}${toCo.includes(0) ? '<option value="0">Chưa có tổ</option>' : ''}</select></label>
    </div>
    <div class="nhanh-loc loc-cg" style="padding-top:4px">
      <button class="btn nho" data-iv-chon="het">Chọn tất cả (${nguoi.length})</button>
      <button class="btn nho" data-iv-chon="moi">Chỉ người có việc mới, thay đổi (${coMoi})</button>
      <button class="btn nho" data-iv-chon="bo">Bỏ chọn hết</button>
    </div>
    <div class="ds-in" id="iv-ds">${nguoi.map((x) => `<label class="dong-in" data-to="${x.n.to_id || 0}">
        <input type="checkbox" class="chk" value="${x.nv}" ${!coMoi || x.moi || x.bo ? 'checked' : ''}>
        <span><b>${esc(x.n.ho_ten)}</b> <span class="muted">${esc(x.n.ma_nv)}${tenToNV(x.n) ? ' · ' + esc(tenToNV(x.n)) : ''}</span>
          <span class="small muted">${x.so} việc${x.moi ? ` · <b class="chu-vang">${x.moi} mới/đổi</b>` : ''}${x.bo ? ` · <b class="chu-do">${x.bo} đã thôi giao</b>` : ''} · ${x.cuoi ? 'in lần cuối ' + gioIn(x.cuoi) : 'chưa in lần nào'}</span></span></label>`).join('')}</div>
    <div class="row" style="gap:16px;flex-wrap:wrap;margin-top:8px">
      <label class="f" style="margin:0"><span>Khổ in</span><select id="iv-kho"><option value="2" ${st.kho === 2 ? 'selected' : ''}>2 người / tờ A4 (cắt đôi)</option><option value="1" ${st.kho === 1 ? 'selected' : ''}>Mỗi người 1 tờ A4</option></select></label>
      <label class="o-chon"><input type="checkbox" class="chk" id="iv-bang-to" ${st.bangTo ? 'checked' : ''}> Kèm bảng phân việc của tổ (A4 ngang, dán bảng tin)</label>
    </div>
    <div class="actions"><button class="btn chinh" id="iv-ok">Xem và in</button><button class="btn" id="iv-huy">Hủy</button></div>`, (m) => {
    m.classList.add('rong');
    const hop = () => $$('#iv-ds input', m);
    const dem = () => { const n = hop().filter((c) => c.checked && c.closest('.dong-in').style.display !== 'none').length; $('#iv-ok', m).textContent = n ? `Xem và in (${n} người)` : 'Xem và in'; };
    $('#iv-huy', m).onclick = dongModal;
    if ($('#iv-giao-truoc', m)) $('#iv-giao-truoc', m).onclick = giaoTruoc;
    $('#iv-to', m).onchange = (e) => { const v = e.target.value; $$('.dong-in', m).forEach((d) => { d.style.display = !v || d.dataset.to === v ? '' : 'none'; }); dem(); };
    $$('[data-iv-chon]', m).forEach((b) => { b.onclick = () => {
      const k = b.dataset.ivChon;
      hop().forEach((c) => { const x = nguoi.find((y) => y.nv === c.value); c.checked = k === 'het' || (k === 'moi' && !!(x.moi || x.bo)); });
      dem();
    }; });
    $('#iv-ds', m).onchange = dem; dem();
    $('#iv-ok', m).onclick = () => chay($('#iv-ok', m), async () => {
      const chon = hop().filter((c) => c.checked && c.closest('.dong-in').style.display !== 'none').map((c) => c.value);
      if (!chon.length) { toast('Chưa chọn người nào', 'err'); return; }
      S.inViec = { kho: Number($('#iv-kho', m).value), bangTo: $('#iv-bang-to', m).checked };
      const ngay = $('#iv-ngay', m).value || null, ca = $('#iv-ca', m).value ? Number($('#iv-ca', m).value) : null;
      const vds = (await q(sb.rpc('viec_de_in', { p_nv: chon, p_phieu: phieu ? phieu.id : null }))) || [];
      const theo = new Map(vds.map((x) => [x.nv, x]));
      const tren = chon.map((nv) => theo.get(nv)).filter((x) => x && (x.viec.length || x.bo.length));
      if (!tren.length) { toast('Những người đã chọn không còn việc nào để in', 'err'); return; }
      const lan = await q(sb.rpc('tao_lan_in', { p_ds: tren.map((x) => ({ nv: x.nv, viec: x.viec.map((v) => [v.dong, v.nc, v.giao]) })), p_ngay: ngay, p_ca: ca, p_phieu: phieu ? phieu.id : null }));
      const idCua = new Map(lan.map((x) => [x.nv, x.id]));
      // Việc đã thôi giao: lấy tên chi tiết để ghi lên tờ (báo bỏ tờ cũ)
      const boDong = [...new Set(tren.flatMap((x) => x.bo.map((b) => b[0])))];
      const dongBo = boDong.length ? await q(sb.from('dong_cong_viec').select('id, chi_tiet, phieu_giao_viec(so_phieu)').in('id', boDong)) : [];
      dongModal();
      const thoiGian = new Date().toISOString();
      moVungIn(htmlPhieuViec(tren, { ngay, ca, kho: S.inViec.kho, bangTo: S.inViec.bangTo, idCua, dongBo, luc: thoiGian, phieu }),
        `Phiếu việc · ${tren.length} người${ngay ? ' · ' + ngayVN(ngay) : ''}${ca ? ' · ' + tenCa(ca) : ''}`);
      toast(`Đã ghi lần in cho ${tren.length} người`);
    });
  });
}

/* Mã QR (SVG) mở báo ca từ tờ in: cùng địa chỉ app (giữ ?moi_truong=thu), đường dẫn #/in/<id> */
function maQR(id) {
  try {
    const qr = qrcode(0, 'M');
    qr.addData(`${location.origin}${location.pathname}${location.search}#/in/${id}`);
    qr.make();
    return qr.createSvgTag({ cellSize: 2, margin: 0, scalable: true });
  } catch (e) { return ''; }
}

function htmlPhieuViec(tren, o) {
  const tenNCMap = new Map(S.dm.nc.map((n) => [n.id, n.ten]));
  const nvCua = (id) => S.dm.nv.find((n) => n.id === id) || { ma_nv: '', ho_ten: '—' };
  const dau = (o.ngay ? `Ngày ${ngayVN(o.ngay)}` : '') + (o.ca ? ` · ${esc(tenCa(o.ca))}` : '');
  const mot = (x) => {
    const n = nvCua(x.nv);
    const hang = x.viec.map((v, i) => `<tr>
        <td class="giua">${i + 1}</td>
        <td>${v.khan ? '<span class="nhan-in">KHẨN</span> ' : ''}${v.moi ? '<span class="nhan-in">MỚI</span> ' : ''}<b>${esc(v.phieu)}</b>${v.lenh ? ` · KH ${esc(v.lenh)}` : ''}<br>
          <b>${esc(v.ct)}</b> · ${esc(v.sp)}${v.vl || v.qc ? `<br><span class="nho-in">${esc([v.vl, v.qc].filter(Boolean).join(' · '))}</span>` : ''}
          <span class="nho-in">${v.han ? `<br>Hạn ${ngayVN(v.han)}` : ''}${v.tg ? `${v.han ? ' · ' : '<br>'}ĐM ${fmtSo(v.tg)} ph/cái` : ''}</span></td>
        <td>${v.tt}. ${esc(tenNCMap.get(v.nc) || '—')}${v.truoc ? `<br><span class="nho-in">sau: ${esc(tenNCMap.get(v.truoc) || '')}</span>` : ''}</td>
        <td class="giua"><b>${fmtSo(v.giao)}</b></td><td class="giua">${fmtSo(v.giao - v.da - v.cho)}</td>
        <td></td><td></td><td></td><td></td></tr>`).join('');
    const bo = x.bo.map(([d, nc]) => { const r = (o.dongBo || []).find((z) => z.id === d) || {}; return `${esc((r.phieu_giao_viec || {}).so_phieu || '')} ${esc(r.chi_tiet || '')} – ${esc(tenNCMap.get(nc) || '')}`; });
    const id = o.idCua.get(x.nv);
    return `<section class="pv-nguoi">
      <div class="pv-dau"><div><div class="nho-in">XN KHUÔN GÁ</div><div class="pv-tieu">PHIẾU VIỆC CÁ NHÂN</div></div>
        <div class="pv-phai">${dau}<br><span class="nho-in">In ${gioIn(o.luc)} · Số ${id}${o.phieu ? ` · chỉ phiếu ${esc(o.phieu.so_phieu)}` : ''}</span></div></div>
      <div class="pv-ai"><span>Họ tên: <b>${esc(n.ho_ten)}</b> · ${esc(n.ma_nv)}${tenToNV(n) ? ` · ${esc(tenToNV(n))}` : ''}</span><span>Người giao: ${esc(S.me.ho_ten)}</span></div>
      ${x.viec.length ? `<table class="pv-bang"><colgroup><col style="width:4%"><col style="width:35%"><col style="width:19%"><col style="width:6%"><col style="width:6%"><col style="width:9%"><col style="width:7%"><col style="width:7%"><col style="width:7%"></colgroup>
        <thead><tr><th>#</th><th>Việc (phiếu · chi tiết · VL, quy cách)</th><th>Nguyên công</th><th>Giao</th><th>Còn</th><th>Máy</th><th>OK</th><th>NG</th><th>Phút</th></tr></thead>
        <tbody>${hang}</tbody></table>` : '<p class="pv-trong">Không còn việc được giao.</p>'}
      ${bo.length ? `<div class="pv-bo"><b>Đã thôi giao, bỏ theo tờ cũ:</b> ${bo.join('; ')}</div>` : ''}
      <div class="pv-ghi">Dừng/chờ (lý do, phút): ...........................................................  Số biên bản NG: ....................</div>
      <div class="pv-cuoi">
        <div class="pv-ky"><div>Người giao</div><div>Người nhận</div></div>
        ${x.viec.length ? `<div class="pv-qr">${maQR(id)}<div class="nho-in">Cuối ca quét mã<br>để báo ca ${x.viec.length} việc</div></div>` : ''}
      </div>
    </section>`;
  };
  let html = `<div class="pv-in kho-${o.kho}">${tren.map(mot).join('')}</div>`;
  if (o.bangTo) {
    const nhom = new Map();
    tren.forEach((x) => { const n = nvCua(x.nv); const k = tenToNV(n) || 'Chưa có tổ'; if (!nhom.has(k)) nhom.set(k, []); nhom.get(k).push(x); });
    html += [...nhom].map(([to, ds]) => `<div class="phieu-in pv-bang-to">
      <div class="pv-dau"><div><div class="nho-in">XN KHUÔN GÁ</div><div class="pv-tieu">BẢNG PHÂN VIỆC · ${esc(to.toUpperCase())}</div></div><div class="pv-phai">${dau}<br><span class="nho-in">In ${gioIn(o.luc)}</span></div></div>
      <table><colgroup><col style="width:16%"><col style="width:4%"><col style="width:15%"><col style="width:27%"><col style="width:20%"><col style="width:6%"><col style="width:6%"><col style="width:6%"></colgroup>
        <thead><tr><th>Người</th><th>#</th><th>Phiếu</th><th>Chi tiết · sản phẩm</th><th>Nguyên công</th><th>Giao</th><th>Còn</th><th>Hạn</th></tr></thead>
        <tbody>${ds.map((x) => { const n = nvCua(x.nv); const so = Math.max(1, x.viec.length);
          return (x.viec.length ? x.viec : [null]).map((v, i) => `<tr>${i === 0 ? `<td rowspan="${so}"><b>${esc(n.ho_ten)}</b><br>${esc(n.ma_nv)}</td>` : ''}
            ${v ? `<td class="giua">${i + 1}</td><td>${v.khan ? '<b>KHẨN</b> ' : ''}${esc(v.phieu)}</td><td>${esc(v.ct)} · ${esc(v.sp)}</td><td>${v.tt}. ${esc(tenNCMap.get(v.nc) || '')}</td>
              <td class="giua">${fmtSo(v.giao)}</td><td class="giua">${fmtSo(v.giao - v.da - v.cho)}</td><td class="giua">${v.han ? ngayVN(v.han).slice(0, 5) : ''}</td>` : '<td colspan="7">Không còn việc</td>'}</tr>`).join(''); }).join('')}</tbody></table></div>`).join('');
  }
  return html;
}

/* ---------- Sau khi quét mã QR trên phiếu việc: #/in/<id> ---------- */
async function manHinhQuetIn(id) {
  $('#main').innerHTML = '<div class="loading">Đang mở phiếu việc…</div>';
  const { data: r, error } = await sb.rpc('viec_lan_in', { p_id: Number(id) });
  if (error) { $('#main').innerHTML = `<h1>Phiếu việc</h1><div class="loi">${esc(thongBaoLoi(error))}</div><p><a class="btn" href="#/bao-ca">Về Báo ca</a></p>`; return; }
  const laMinh = r.nv === S.me.id;
  const hienTai = (await q(sb.rpc('viec_duoc_giao', { p_nv: laMinh ? null : r.nv }))) || [];
  const tenNCMap = new Map(S.dm.nc.map((n) => [n.id, n.ten]));
  const viec = r.viec.map(([dong, nc, giao]) => {
    const h = hienTai.find((x) => x.dong_cv_id === dong && x.nguyen_cong_id === nc);
    const con = h ? h.giao - so(h.ok) - so(h.ng) - so(h.cho) : 0;
    return { dong, nc, giao, h, con, ten: h ? `${h.chi_tiet} – ${tenNCMap.get(nc) || ''}` : tenNCMap.get(nc) || '' };
  });
  const coThe = viec.filter((v) => v.h && v.con > 0);
  $('#main').innerHTML = `<h1>Phiếu việc ${laMinh ? 'của bạn' : 'của ' + esc(tenNV(r.nv))}</h1>
    <p class="muted">In ${gioIn(r.luc)}${r.ngay ? ` · ngày làm ${ngayVN(r.ngay)}` : ''}${r.ca ? ` · ${esc(tenCa(r.ca))}` : ''}.
      ${laMinh ? 'Chọn các việc đã làm trong ca rồi bấm Báo ca; app mở lần lượt từng việc, bạn điền theo số đã ghi trên phiếu.' : 'Bạn đang nhập hộ: chọn các việc đã làm, app tạo hoặc mở báo ca nhập hộ cho người này.'}</p>
    <div class="card"><div class="ds-in">${viec.map((v, i) => `<label class="dong-in ${v.h && v.con > 0 ? '' : 'mo-di'}">
        <input type="checkbox" class="chk" value="${i}" ${v.h && v.con > 0 ? 'checked' : 'disabled'}>
        <span><b>${i + 1}. ${esc(v.h ? v.h.so_phieu : '')} ${esc(v.ten)}</b>
          <span class="small muted">${v.h ? `giao ${fmtSo(v.h.giao)} · đã duyệt ${fmtSo(so(v.h.ok) + so(v.h.ng))} · chờ duyệt ${fmtSo(so(v.h.cho))} · còn ${fmtSo(Math.max(0, v.con))}` : 'không còn giao cho người này (đã đổi phân việc hoặc phiếu đã đóng)'}${v.h && v.con <= 0 ? ' · đã làm đủ' : ''}</span></span></label>`).join('')}</div>
      <div class="actions"><button class="btn chinh" id="qi-bao" ${coThe.length ? '' : 'disabled'}>Báo ca việc đã chọn</button><a class="btn" href="#/bao-ca">Để sau</a></div></div>`;
  const nut = $('#qi-bao');
  const dem = () => { const n = $$('.ds-in input:checked').length; nut.textContent = n ? `${laMinh ? 'Báo ca' : 'Nhập hộ'} ${n} việc đã chọn` : 'Chọn ít nhất một việc'; };
  $('.ds-in').onchange = dem; dem();
  nut.onclick = () => {
    const chon = $$('.ds-in input:checked').map((c) => viec[Number(c.value)]);
    if (!chon.length) return;
    baoCaViec(chon.map((v) => ({ dong: v.dong, nc: v.nc, ten: v.ten })), nut, r.nv);
  };
}
