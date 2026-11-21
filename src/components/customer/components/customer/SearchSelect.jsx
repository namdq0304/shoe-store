import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { INPUT_CLS } from '../../constants';

/** Bỏ dấu tiếng Việt để tìm kiếm: "ha noi" khớp "Thành phố Hà Nội". */
export const normalizeVi = (s) =>
  (s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

/**
 * Ô chọn có gợi ý (combobox): bấm vào hiện danh sách, gõ để lọc (không cần dấu),
 * chỉ nhận giá trị có trong danh sách. Dùng phím ↑ ↓ Enter Esc được.
 *
 * - value: tên đang chọn (string)
 * - options: [{ code, name }]
 * - onSelect(option)
 * - freeText: true khi không tải được danh sách → cho nhập tay (onFreeText(text))
 */
export default function SearchSelect({
  id,
  value,
  options,
  onSelect,
  onFreeText,
  freeText = false,
  placeholder,
  disabled = false,
  loading = false,
  invalid = false,
  emptyText = 'Không tìm thấy kết quả',
}) {
  const listId = useId();
  const wrapRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const filtered = useMemo(() => {
    const q = normalizeVi(query);
    if (!q) return options;
    return options.filter((o) => normalizeVi(o.name).includes(q));
  }, [options, query]);

  // Đóng khi bấm ra ngoài
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) close();
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, query]);

  // Cuộn tới mục đang được chọn bằng bàn phím
  useEffect(() => {
    if (!open || !listRef.current) return;
    listRef.current.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const openList = () => {
    if (disabled) return;
    setQuery('');
    const idx = options.findIndex((o) => o.name === value);
    setActive(idx >= 0 ? idx : 0);
    setOpen(true);
  };

  function close() {
    if (freeText && query.trim() && onFreeText) onFreeText(query.trim());
    setOpen(false);
    setQuery('');
  }

  const choose = (opt) => {
    onSelect(opt);
    setOpen(false);
    setQuery('');
  };

  const onKeyDown = (e) => {
    if (disabled) return;
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      e.preventDefault();
      openList();
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[active]) choose(filtered[active]);
      else close();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      setQuery('');
    } else if (e.key === 'Tab') {
      close();
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        disabled={disabled}
        value={open ? query : value || ''}
        placeholder={open && value ? value : placeholder}
        onFocus={() => !open && openList()}
        onClick={() => !open && openList()}
        onChange={(e) => {
          if (!open) setOpen(true);
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
        className={`${INPUT_CLS} pr-8 ${invalid ? '!border-red-400' : ''} ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-[10px] transition-transform ${open ? 'rotate-180' : ''}`}
      >
        ▼
      </span>

      {open && !freeText && (
        <ul
          id={listId}
          ref={listRef}
          role="listbox"
          className="absolute z-30 mt-1 w-full max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg py-1 text-xs"
        >
          {loading ? (
            <li className="px-3 py-3 text-slate-400">Đang tải...</li>
          ) : filtered.length === 0 ? (
            <li className="px-3 py-3 text-slate-400">{emptyText}</li>
          ) : (
            filtered.map((o, i) => {
              const selected = o.name === value;
              return (
                <li
                  key={o.code}
                  data-index={i}
                  role="option"
                  aria-selected={selected}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(o)}
                  className={`px-3 py-2 cursor-pointer flex items-center justify-between gap-2 ${
                    i === active ? 'bg-indigo-50' : ''
                  } ${selected ? 'font-bold text-indigo-700' : 'text-slate-700'}`}
                >
                  <span>{o.name}</span>
                  {selected && <span aria-hidden="true">✓</span>}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
