/* App Báo ca – XN Khuôn gá · Dùng chung: thêm nhanh danh mục trong ô chọn, NG theo nguyên nhân lỗi */
'use strict';

/* ---------- Thêm nhanh danh mục ngay trong ô chọn ---------- */
const MOI = '__moi';
const DM_NHANH = {
  may: { ten: 'máy', bang: 'may_moc', dm: 'may', quyen: () => laQD(), truong: [['ma_may', 'Mã máy'], ['ten_may', 'Tên máy']], nhan: (r) => `${r.ma_may} · ${r.ten_may}` },
  nc: { ten: 'nguyên công', bang: 'nguyen_cong', dm: 'nc', quyen: () => laQD(), truong: [['ten', 'Tên nguyên công']] },
  ld: { ten: 'lý do dừng', bang: 'ly_do_dung', dm: 'ld', quyen: () => laQD(), truong: [['ten', 'Lý do']] },
  loi: { ten: 'nguyên nhân lỗi', bang: 'nguyen_nhan_loi', dm: 'loi', quyen: () => laDuyet(), truong: [['ten', 'Nguyên nhân lỗi']] },
  ca: { ten: 'ca làm việc', bang: 'ca_lam_viec', dm: 'ca', quyen: () => laQT(), truong: [['ten', 'Tên ca'], ['gio_bat_dau', 'Giờ bắt đầu', 'time'], ['gio_ket_thuc', 'Giờ kết thúc', 'time']],
    nhan: (r) => `${r.ten} (${String(r.gio_bat_dau).slice(0, 5)}–${String(r.gio_ket_thuc).slice(0, 5)})` },
  nhom: { ten: 'nhóm', bang: 'nhom', dm: 'nhom', quyen: () => laQT(), truong: [['ten', 'Tên nhóm']] },
  to: { ten: 'tổ', bang: 'to_sx', dm: 'to', quyen: () => laQT(), truong: [['ten', 'Tên tổ'], ['nhom_id', 'Thuộc nhóm', 'nhom']] },
};
const chuanTen = (v) => String(v ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
// Mở hộp thêm mục mới; trả về bản ghi vừa tạo (hoặc mục trùng tên có sẵn), null nếu hủy
function taoNhanhDM(loai, goiY = '') {
  const c = DM_NHANH[loai];
  return new Promise((res) => {
    const el = hopChong(`<h3>Thêm ${c.ten} mới</h3>
      ${c.truong.map(([k, t, kieu]) => (kieu === 'nhom' ? `<label class="f"><span>${t}</span><select data-k="${k}">${optNhom(null)}</select></label>`
        : `<label class="f"><span>${t}</span><input type="${kieu || 'text'}" data-k="${k}"></label>`)).join('')}
      <p class="muted small">Mục mới được lưu vào danh mục ${c.ten} và chọn luôn vào ô đang điền.</p>
      <div class="actions"><button class="btn chinh" data-ok>Thêm và chọn</button><button class="btn" data-huy>Hủy</button></div>`);
    const xong = (r) => { el.remove(); res(r); };
    $('[data-huy]', el).onclick = () => xong(null);
    const dau = $('input', el); if (dau) { if (goiY) dau.value = goiY; dau.focus(); }
    $$('input', el).forEach((i) => { i.onkeydown = (e) => { if (e.key === 'Enter') $('[data-ok]', el).click(); }; });
    $('[data-ok]', el).onclick = (e) => chay(e.target, async () => {
      const v = {};
      $$('[data-k]', el).forEach((i) => { v[i.dataset.k] = i.tagName === 'SELECT' ? (Number(i.value) || null) : i.value.trim(); });
      if (c.truong.some(([k, , kieu]) => kieu !== 'nhom' && !v[k])) throw new Error('Điền đủ thông tin');
      const khoa = c.truong[0][0], ds = S.dm[c.dm];
      const co = ds.find((x) => chuanTen(x[khoa]) === chuanTen(v[khoa]));
      if (co) {
        if (!co.dang_dung) throw new Error(`"${co[khoa]}" đã có nhưng đang ngừng dùng. Nhờ quản trị bật lại trong danh mục.`);
        toast('Đã có sẵn trong danh mục, chọn luôn mục đó'); xong(co); return;
      }
      const r = await q(sb.from(c.bang).insert(v).select().single());
      ds.push(r);
      toast(`Đã thêm ${c.ten} "${r[khoa]}"`);
      xong(r);
    });
  });
}
// Gắn dòng "＋ Thêm … mới" vào cuối ô chọn; gọi lại sau mỗi lần vẽ lại danh sách lựa chọn
function ganTaoNhanh(sel, loai, sauKhiTao) {
  const c = DM_NHANH[loai];
  if (!sel || !c.quyen()) return;
  if (!sel.querySelector(`option[value="${MOI}"]`)) sel.insertAdjacentHTML('beforeend', `<option value="${MOI}">＋ Thêm ${c.ten} mới…</option>`);
  if (sel.dataset.tn) return;
  sel.dataset.tn = loai;
  sel.dataset.truoc = sel.value === MOI ? '' : sel.value;
  sel.addEventListener('change', async (e) => {
    if (sel.value !== MOI) { sel.dataset.truoc = sel.value; return; }
    e.stopImmediatePropagation();
    const r = await taoNhanhDM(loai, sel.dataset.goiY || '');
    delete sel.dataset.goiY;
    if (!r) { sel.value = sel.dataset.truoc; return; }
    if (!sel.querySelector(`option[value="${r.id}"]`)) sel.insertBefore(new Option((c.nhan || ((x) => x.ten))(r), r.id), sel.querySelector(`option[value="${MOI}"]`));
    sel.value = String(r.id);
    if (sauKhiTao) sauKhiTao(r);
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }, true);
}

/* ---------- NG tách theo nguyên nhân lỗi ---------- */
const tenLoi = (id) => (S.dm.loi.find((x) => x.id === id) || {}).ten || '?';
const fmtNgCT = (ct) => (ct || []).map((x) => `${tenLoi(x.loi_id)}: ${x.sl}`).join('; ');
const chuanNgCT = (ct) => JSON.stringify((ct || []).map((x) => [Number(x.loi_id), Number(x.sl)]).sort((a, b) => a[0] - b[0]));
function kiemNgCT(ct, ng) {
  if (!ng) return null;
  if (!ct || !ct.length) return 'Có NG thì phải ghi nguyên nhân lỗi';
  if (ct.some((x) => !x.loi_id)) return 'Chọn nguyên nhân lỗi cho từng dòng NG';
  if (ct.some((x) => !(Number.isInteger(x.sl) && x.sl > 0))) return 'Số lượng NG của mỗi nguyên nhân phải là số nguyên lớn hơn 0';
  if (new Set(ct.map((x) => x.loi_id)).size !== ct.length) return 'Mỗi nguyên nhân lỗi chỉ chọn một lần';
  const t = ct.reduce((s, x) => s + x.sl, 0);
  if (t !== ng) return `Tổng NG theo nguyên nhân (${t}) phải bằng số NG (${ng})`;
  return null;
}
// Khối nhập NG theo nguyên nhân. layNG() trả về số NG hiện tại của dòng.
function oNgLoi(el, banDau, layNG) {
  let ds = (banDau || []).map((x) => ({ loi_id: x.loi_id, sl: x.sl }));
  const tongTxt = () => {
    const ng = layNG(), t = ds.reduce((s, x) => s + (Number(x.sl) || 0), 0);
    const sp = $('.da-phan', el);
    if (sp) { sp.textContent = `Đã phân ${t}/${ng} NG`; sp.className = 'small da-phan ' + (t === ng ? 'ok-chu' : 'loi-chu'); }
  };
  const ve = () => {
    const ng = layNG();
    el.classList.toggle('hide', !(ng > 0));
    if (!(ng > 0)) return;
    if (!ds.length) ds = [{ loi_id: null, sl: ng }];
    el.innerHTML = `<div class="nhan-loi">Nguyên nhân lỗi <span class="muted small">— tách số NG theo từng lỗi</span></div>
      ${ds.map((x, i) => `<div class="dong-loi" data-i="${i}"><select data-k="loi_id"><option value="">— Chọn nguyên nhân —</option>
          ${S.dm.loi.filter((l) => l.dang_dung || l.id === x.loi_id).map((l) => `<option value="${l.id}" ${l.id === x.loi_id ? 'selected' : ''}>${esc(l.ten)}</option>`).join('')}</select>
        <input type="number" min="1" step="1" inputmode="numeric" data-k="sl" value="${x.sl ?? ''}" placeholder="SL" aria-label="Số NG">
        <button type="button" class="btn nho do" data-xoa-loi="${i}" ${ds.length < 2 ? 'disabled' : ''} aria-label="Bỏ dòng">✕</button></div>`).join('')}
      <div class="row sb" style="margin-top:6px"><button type="button" class="btn nho" data-them-loi>＋ Thêm nguyên nhân</button><span class="small da-phan"></span></div>`;
    $$('select[data-k]', el).forEach((s) => ganTaoNhanh(s, 'loi'));
    tongTxt();
  };
  const doc = (e) => {
    const r = e.target.closest('.dong-loi'); if (!r) return;
    const x = ds[Number(r.dataset.i)]; const k = e.target.dataset.k;
    if (k === 'loi_id' && e.target.value !== MOI) x.loi_id = Number(e.target.value) || null;
    if (k === 'sl') x.sl = e.target.value === '' ? null : Number(e.target.value);
    tongTxt();
  };
  el.addEventListener('input', doc);
  el.addEventListener('change', doc);
  el.addEventListener('click', (e) => {
    const x = e.target.closest('[data-xoa-loi]');
    if (x) { ds.splice(Number(x.dataset.xoaLoi), 1); ve(); }
    if (e.target.closest('[data-them-loi]')) {
      const con = layNG() - ds.reduce((s, z) => s + (Number(z.sl) || 0), 0);
      ds.push({ loi_id: null, sl: con > 0 ? con : null }); ve();
    }
  });
  ve();
  return {
    ve,
    // NG đổi: nếu chỉ có một nguyên nhân thì số NG của nó đi theo
    doiNG: () => { if (ds.length === 1) ds[0].sl = layNG() || null; ve(); },
    lay: () => (layNG() > 0 ? ds.map((x) => ({ loi_id: x.loi_id, sl: x.sl })) : null),
    loi: () => kiemNgCT(layNG() > 0 ? ds : null, layNG()),
  };
}
function gopNgCT(a, b) {
  const m = new Map();
  [...(a || []), ...(b || [])].forEach((x) => m.set(x.loi_id, (m.get(x.loi_id) || 0) + x.sl));
  return [...m].map(([loi_id, sl]) => ({ loi_id, sl }));
}
