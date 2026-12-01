import { useLayoutEffect, useRef } from 'react';

/** Chuẩn hoá giá trị vào (số / chuỗi "2190000" / "2190000.00" / đã có dấu chấm) → chuỗi chữ số thô. */
const toRaw = (v) => {
  if (v === '' || v == null) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(Math.round(v)) : '';
  const s = String(v).trim();
  if (/^\d+(\.\d+)?$/.test(s) && !/^\d{1,3}(\.\d{3})+$/.test(s)) return String(Math.round(parseFloat(s))); // số kiểu API
  return s.replace(/\D/g, '');
};

/** "1000000" → "1.000.000" */
export const formatVndDigits = (raw) => (raw ? raw.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '');

/**
 * Ô nhập số tiền kiểu Việt Nam: hiển thị 1.000.000, giá trị trả ra vẫn là chuỗi số thô "1000000".
 * Dùng thay cho <input type="number"> mà không phải sửa handler: onChange nhận { target: { value: "1000000" } }.
 *
 * props: value, onChange(e), as (component input, mặc định <input>), placeholder (số sẽ được định dạng), ...các props khác của input
 */
export default function MoneyInput({ value, onChange, as: Comp = 'input', placeholder, min, max, step, ...rest }) {
  const ref = useRef(null);   // <input> trực tiếp
  const wrap = useRef(null);  // bọc component (React 18 không truyền ref qua component hàm)
  const caret = useRef(null); // số chữ số nằm bên phải con trỏ — giữ vị trí con trỏ sau khi chèn dấu chấm
  const raw = toRaw(value);
  const display = formatVndDigits(raw);

  useLayoutEffect(() => {
    const el = ref.current || wrap.current?.querySelector('input');
    if (!el || caret.current == null || document.activeElement !== el) return;
    const rightDigits = caret.current;
    caret.current = null;
    let pos = display.length, seen = 0;
    while (pos > 0 && seen < rightDigits) {
      if (/\d/.test(display[pos - 1])) seen++;
      pos--;
    }
    try { el.setSelectionRange(pos, pos); } catch { /* input không hỗ trợ selection */ }
  }, [display]);

  const handleChange = (e) => {
    const el = e.target;
    const text = el.value;
    const end = el.selectionEnd ?? text.length;
    caret.current = text.slice(end).replace(/\D/g, '').length;
    const next = text.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 15);
    onChange?.({ target: { value: next, name: el.name, id: el.id }, currentTarget: { value: next } });
  };

  const ph = placeholder != null && /^\d+$/.test(String(placeholder)) ? formatVndDigits(String(placeholder)) : placeholder;
  const input = (
    <Comp
      {...rest}
      {...(typeof Comp === 'string' ? { ref } : {})}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={display}
      placeholder={ph}
      onChange={handleChange}
    />
  );
  return typeof Comp === 'string' ? input : <span ref={wrap} style={{ display: 'contents' }}>{input}</span>;
}
