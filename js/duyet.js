/* App Báo ca – XN Khuôn gá · Duyệt báo ca */
'use strict';

/* =====================================================================
   DUYỆT
   ===================================================================== */
async function manHinhDuyet() {
  S.soChoLucVe = undefined;
  const [ds, yc] = await Promise.all([
    q(sb.from('bao_ca').select('*, bao_ca_gia_cong(*), bao_ca_dung(*)').eq('trang_thai', 'cho_duyet').order('ngay_bao_ca').order('id')),
    q(sb.from('yeu_cau_sua').select('*').eq('trang_thai', 'cho').order('id')),
  ]);
  S.soChoLucVe = ds.length + yc.length;
  const nguong = so(S.dm.ch.nguong_gio_cong_phut);
  const theBC = (b) => {
    const t = tongBaoCa(b);
    const tuNhap = b.nguoi_nhap_ho === S.me.id || b.nhan_vien_id === S.me.id;
    const canh = [];
    if (t.ng) canh.push(`NG ${t.ng}`);
    if (t.heSo > 3) canh.push(`hệ số đứng máy ${t.heSo.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}`);
    if (nguong && b.gio_cong_phut > nguong) canh.push('giờ công vượt ngưỡng');
    if (!t.dong) canh.push('không có dòng gia công');
    return `<div class="card ${canh.length ? 'line ng' : ''}"><div class="row">
      ${tuNhap ? '<span class="muted small">Tự nhập hộ</span>' : `<input type="checkbox" class="chk" data-chon="${b.id}">`}
      <div class="grow click" data-mo="${b.id}" style="cursor:pointer">
        <div class="row sb"><b>${esc(tenNV(b.nhan_vien_id))} <span class="muted">${esc(maNV(b.nhan_vien_id))}</span></b>
        <span class="muted">${ngayVN(b.ngay_bao_ca)} · ${esc(tenCa(b.ca_id))}</span></div>
        <div class="muted small">${t.dong} dòng · OK ${t.ok} · NG ${t.ng} · ${t.phut}/${b.gio_cong_phut} phút${t.dung ? ` · dừng ${t.dung} phút` : ''}${b.nguoi_nhap_ho ? ' · nhập hộ bởi ' + esc(tenNV(b.nguoi_nhap_ho)) : ''}</div>
        ${canh.length ? `<div class="small" style="color:var(--do)">⚠ ${canh.join(' · ')}</div>` : ''}
      </div></div></div>`;
  };
  ds.sort((a, c) => (tongBaoCa(c).ng > 0) - (tongBaoCa(a).ng > 0));
  let ycHtml = '';
  if (yc.length) {
    const bcIds = [...new Set(yc.map((y) => y.bao_ca_id))];
    const bcs = await q(sb.from('bao_ca').select('*, bao_ca_gia_cong(*)').in('id', bcIds));
    const dongs = await taiDong([...new Set(bcs.flatMap((x) => x.bao_ca_gia_cong.map((g) => g.dong_cv_id)))]);
    const dm = Object.fromEntries(dongs.map((d) => [d.id, d]));
    ycHtml = yc.map((y) => {
      const b = bcs.find((x) => x.id === y.bao_ca_id);
      return `<div class="muted small" style="margin:8px 0 2px">Báo ca <a href="#/bao-ca/${b.id}">${ngayVN(b.ngay_bao_ca)} · ${esc(tenNV(b.nhan_vien_id))}</a></div>${theYeuCau(y, b, dm)}`;
    }).join('');
  }
  $('#main').innerHTML = `<h1>Duyệt báo ca</h1>
    <div class="row sb"><h2>Chờ duyệt (${ds.length})</h2>
      ${ds.length ? '<div class="row"><button class="btn nho" id="chon-het">Chọn tất cả</button><button class="btn chinh" id="duyet-chon">Duyệt đã chọn</button></div>' : ''}</div>
    <div class="luoi-the">${ds.map(theBC).join('') || '<div class="card muted">Không có báo ca chờ duyệt.</div>'}</div>
    <h2>Yêu cầu sửa chờ xử lý (${yc.length})</h2>
    ${ycHtml || '<div class="card muted">Không có yêu cầu sửa.</div>'}`;
  $('#main').onclick = (e) => { const mo = e.target.closest('[data-mo]'); if (mo) location.hash = '#/bao-ca/' + mo.dataset.mo; };
  if (ds.length) {
    $('#chon-het').onclick = () => { const all = $$('[data-chon]'); const het = all.every((c) => c.checked); all.forEach((c) => { c.checked = !het; }); };
    $('#duyet-chon').onclick = (e) => {
      const ids = $$('[data-chon]').filter((c) => c.checked).map((c) => Number(c.dataset.chon));
      if (!ids.length) return toast('Chưa chọn báo ca nào', true);
      chay(e.target, async () => {
        const n = await q(sb.rpc('duyet', { p_ids: ids }));
        toast(`Đã duyệt ${n} báo ca${n < ids.length ? ` · ${ids.length - n} báo ca đã có người khác xử lý` : ''}`); capNhatSoChoDuyet(); dieuHuong();
      });
    };
  }
  $$('[data-ycok]').forEach((el) => { el.onclick = (e) => { e.stopPropagation(); xuLyYeuCau(Number(el.dataset.ycok), true, el); }; });
  $$('[data-yctc]').forEach((el) => { el.onclick = (e) => { e.stopPropagation(); xuLyYeuCau(Number(el.dataset.yctc), false, el); }; });
}
