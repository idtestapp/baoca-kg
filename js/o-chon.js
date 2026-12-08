/* App Báo ca – XN Khuôn gá · Ô chọn có tìm kiếm.
   Mọi ô chọn (select) có từ 7 lựa chọn trở lên tự biến thành ô gõ để tìm: gõ một phần tên, mã nhân viên,
   mã máy, số phiếu… (không cần dấu, không phân biệt hoa thường, nhiều từ cách nhau bằng dấu cách),
   hoặc bấm mũi tên để xem cả danh sách. Ô select gốc vẫn giữ nguyên giá trị và sự kiện change,
   nên mọi màn hình dùng như cũ. Thêm class "khong-tim" vào select nếu muốn giữ kiểu thường. */
'use strict';

const OC_NGUONG = 7;
const GIA_TRI_SEL = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
const ocChu = (s) => (typeof boDau === 'function' ? boDau(s) : String(s ?? '')).toLowerCase();

function bocOChon(sel) {
  if (sel.dataset.oc || sel.multiple || sel.classList.contains('khong-tim') || !sel.parentNode) return;
  if (sel.size > 1) return;
  sel.dataset.oc = '1';
  // Ít lựa chọn (dưới OC_NGUONG) và không đánh dấu "tim": cùng giao diện nhưng chỉ bấm chọn, không gõ tìm
  const laNgan = () => sel.options.length < OC_NGUONG && !sel.classList.contains('tim');
  const vo = document.createElement('div');
  vo.className = 'oc';
  sel.parentNode.insertBefore(vo, sel);
  vo.innerHTML = `<input type="text" class="oc-o" autocomplete="off" autocapitalize="off" spellcheck="false" role="combobox" aria-expanded="false">
    <button type="button" class="oc-mui" tabindex="-1" aria-label="Mở danh sách"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg></button>
    <div class="oc-ds" role="listbox" hidden></div>`;
  vo.appendChild(sel);
  sel.tabIndex = -1;
  const o = $('.oc-o', vo), ds = $('.oc-ds', vo);
  let mo = false, chon = -1, hien = [];

  const nhanCua = (opt) => (opt ? opt.textContent.trim() : '');
  const laTrong = (opt) => !opt || opt.value === '';
  const capNhat = () => {
    const opt = sel.options[sel.selectedIndex];
    o.readOnly = laNgan(); vo.classList.toggle('ngan', o.readOnly);
    if (!mo || o.readOnly) o.value = laTrong(opt) ? '' : nhanCua(opt);
    o.placeholder = laTrong(opt) ? (nhanCua(opt) || 'Gõ để tìm hoặc chọn…') : 'Gõ để tìm…';
    o.disabled = sel.disabled;
    vo.classList.toggle('tat', sel.disabled);
  };
  const veDs = () => {
    const tu = o.readOnly ? [] : ocChu(o.value).split(/\s+/).filter(Boolean);
    const tat = [...sel.options].filter((x) => !x.hidden);
    // Lựa chọn "＋ Thêm … mới" luôn nằm cuối, không bị lọc
    const them = tat.filter((x) => x.value === (typeof MOI !== 'undefined' ? MOI : null));
    const thuong = tat.filter((x) => !them.includes(x) && !(laTrong(x) && tu.length));
    const khop = thuong.filter((x) => { const t = ocChu(`${x.textContent} ${x.dataset.tim || ''}`); return tu.every((w) => t.includes(w)); });
    hien = [...khop.slice(0, 300), ...them];
    if (chon >= hien.length) chon = hien.length - 1;
    const nhom = (x) => (x.parentElement && x.parentElement.tagName === 'OPTGROUP' ? x.parentElement.label : '');
    let nhomTruoc = null;
    ds.innerHTML = (hien.length ? hien.map((x, i) => {
      const g = nhom(x);
      const dau = g && g !== nhomTruoc ? `<div class="oc-nhom">${esc(g)}</div>` : '';
      nhomTruoc = g;
      return `${dau}<div class="oc-dong ${i === chon ? 'dang' : ''} ${x.value === sel.value && !laTrong(x) ? 'da' : ''} ${them.includes(x) ? 'them' : ''} ${x.disabled ? 'khoa' : ''}" data-i="${i}" role="option">${esc(x.textContent.trim())}</div>`;
    }).join('') : '<div class="oc-rong">Không tìm thấy. Thử gõ ít chữ hơn hoặc gõ mã.</div>')
      + (khop.length > 300 ? `<div class="oc-rong">Còn ${khop.length - 300} mục nữa, gõ thêm để thu hẹp.</div>` : '');
    const d = $('.oc-dong.dang', ds);
    if (d) d.scrollIntoView({ block: 'nearest' });
  };
  const moDs = () => {
    if (sel.disabled || mo) return;
    mo = true; vo.classList.add('mo'); o.setAttribute('aria-expanded', 'true');
    if (!o.readOnly) o.value = ''; chon = Math.max(0, [...sel.options].filter((x) => !x.hidden).findIndex((x) => x.value === sel.value && !laTrong(x)));
    ds.hidden = false; veDs();
    // Mở lên trên nếu phía dưới không đủ chỗ
    const r = vo.getBoundingClientRect();
    vo.classList.toggle('len', window.innerHeight - r.bottom < 260 && r.top > window.innerHeight - r.bottom);
  };
  const dongDs = () => { if (!mo) return; mo = false; vo.classList.remove('mo'); o.setAttribute('aria-expanded', 'false'); ds.hidden = true; capNhat(); };
  const chonMuc = (opt) => {
    if (!opt || opt.disabled) return;
    if (typeof MOI !== 'undefined' && opt.value === MOI) sel.dataset.goiY = o.value.trim();
    const doi = sel.value !== opt.value || opt.value === (typeof MOI !== 'undefined' ? MOI : null);
    GIA_TRI_SEL.set.call(sel, opt.value);
    dongDs();
    if (doi) { sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }
    capNhat();
  };

  o.addEventListener('focus', () => { if (!o.readOnly) moDs(); });
  o.addEventListener('click', () => { if (o.readOnly && mo) dongDs(); else moDs(); });
  o.addEventListener('input', () => { if (!mo) moDs(); chon = 0; veDs(); });
  o.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); if (!mo) { moDs(); return; }
      chon = Math.max(0, Math.min(hien.length - 1, chon + (e.key === 'ArrowDown' ? 1 : -1))); veDs();
    } else if (e.key === 'Enter' || (e.key === ' ' && o.readOnly)) {
      if (mo) { e.preventDefault(); chonMuc(hien[chon >= 0 ? chon : 0]); } else if (o.readOnly) { e.preventDefault(); moDs(); }
    } else if (e.key === 'Escape') { if (mo) { e.preventDefault(); e.stopPropagation(); dongDs(); } }
    else if (e.key === 'Tab') { if (mo && o.value.trim() && hien.length === 1) chonMuc(hien[0]); else dongDs(); }
  });
  o.addEventListener('blur', () => setTimeout(() => { if (!vo.contains(document.activeElement)) dongDs(); }, 150));
  ds.addEventListener('mousedown', (e) => e.preventDefault()); // giữ focus ở ô gõ
  ds.addEventListener('click', (e) => { const d = e.target.closest('.oc-dong'); if (d) chonMuc(hien[Number(d.dataset.i)]); });
  $('.oc-mui', vo).addEventListener('mousedown', (e) => e.preventDefault());
  $('.oc-mui', vo).addEventListener('click', () => { if (mo) dongDs(); else { o.focus(); moDs(); } });

  // Mã gán .value, thay danh sách lựa chọn, bật/tắt ô: cập nhật phần hiển thị
  Object.defineProperty(sel, 'value', { configurable: true, get() { return GIA_TRI_SEL.get.call(this); }, set(v) { GIA_TRI_SEL.set.call(this, v); capNhat(); } });
  sel.addEventListener('change', capNhat);
  new MutationObserver(() => { capNhat(); if (mo) veDs(); }).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
  // Kiểm tra bắt buộc của form: báo ở ô gõ
  sel.addEventListener('invalid', () => { vo.classList.add('loi'); setTimeout(() => o.focus(), 0); });
  sel.addEventListener('change', () => vo.classList.remove('loi'));
  capNhat();
}
// Ô ít lựa chọn: chờ đến khi đủ nhiều mới chuyển sang ô tìm
function theoDoiSoLuaChon(sel) {
  if (sel.dataset.ocTd) return;
  sel.dataset.ocTd = '1';
  const ob = new MutationObserver(() => { if (sel.options.length >= OC_NGUONG) { ob.disconnect(); bocOChon(sel); } });
  ob.observe(sel, { childList: true, subtree: true });
}
function bocMoiOChon(goc = document) { goc.querySelectorAll?.('select:not([data-oc])').forEach(bocOChon); }
new MutationObserver((ds) => { for (const d of ds) d.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.tagName === 'SELECT') bocOChon(n); else bocMoiOChon(n); } }); })
  .observe(document.documentElement, { childList: true, subtree: true });
