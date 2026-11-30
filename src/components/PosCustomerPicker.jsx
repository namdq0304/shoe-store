import { useEffect, useRef, useState } from 'react';
import khachHangApi from '../api/khachHangApi';

const SDT_REGEX = /^0\d{9}$/;

/**
 * Chọn khách hàng cho hóa đơn tại quầy.
 * - Gõ SĐT / tên / mã KH → gợi ý khách có sẵn (bấm để chọn). Gõ đủ SĐT trùng 1 khách → tự chọn.
 * - SĐT chưa có trong hệ thống → thêm nhanh khách mới (họ tên + SĐT).
 * - Không chọn → khách lẻ.
 *
 * props: value = { id, hoTen, sdt, maKhachHang } | null, onChange(khach | null), disabled
 */
export default function PosCustomerPicker({ value, onChange, disabled = false }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [creating, setCreating] = useState(false); // đang hiện form thêm khách mới
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const boxRef = useRef(null);

  const query = q.trim();
  const laSdt = SDT_REGEX.test(query);

  // Tìm khách (debounce)
  useEffect(() => {
    setError('');
    if (query.length < 2) { setResults([]); return undefined; }
    let alive = true;
    setLoading(true);
    const t = setTimeout(() => {
      khachHangApi.search({ q: query, trangThai: true, page: 1, size: 6 })
        .then((r) => {
          if (!alive) return;
          const list = Array.isArray(r?.content) ? r.content : [];
          setResults(list);
          setActive(0);
          // Gõ đúng SĐT của 1 khách → chọn luôn
          const exact = laSdt ? list.find((k) => k.sdt === query) : null;
          if (exact) pick(exact);
        })
        .catch((e) => { if (alive) { setResults([]); setError(e.message || 'Không tìm được khách hàng'); } })
        .finally(() => { if (alive) setLoading(false); });
    }, 300);
    return () => { alive = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  // Bấm ra ngoài → đóng gợi ý
  useEffect(() => {
    const onDown = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const pick = (k) => {
    onChange?.({ id: k.id, hoTen: k.hoTen, sdt: k.sdt, maKhachHang: k.maKhachHang });
    setQ(''); setResults([]); setOpen(false); setCreating(false); setNewName(''); setError('');
  };

  const taoKhachMoi = async () => {
    if (!newName.trim()) { setError('Nhập họ tên khách hàng'); return; }
    setSaving(true); setError('');
    try {
      const k = await khachHangApi.create({ hoTen: newName.trim(), sdt: query, trangThai: true });
      pick(k);
    } catch (e) {
      setError(e.message || 'Không thêm được khách hàng');
    } finally {
      setSaving(false);
    }
  };

  const onKeyDown = (e) => {
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(results[active]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  // ── Đã chọn khách ──
  if (value) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-indigo-900">👤 {value.hoTen}</p>
          <p className="text-[11px] text-indigo-700">{value.sdt}{value.maKhachHang ? ` · ${value.maKhachHang}` : ''}</p>
        </div>
        <button type="button" disabled={disabled} onClick={() => onChange?.(null)}
          className="shrink-0 rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-40"
          title="Bỏ chọn — bán cho khách lẻ">
          ✕ Khách lẻ
        </button>
      </div>
    );
  }

  const khongCo = !loading && query.length >= 2 && results.length === 0;

  return (
    <div ref={boxRef} className="relative">
      <input
        value={q}
        disabled={disabled}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setCreating(false); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        inputMode="search"
        placeholder="SĐT / tên khách (để trống = khách lẻ)"
        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-400 disabled:bg-slate-50"
        aria-label="Tìm khách hàng theo số điện thoại hoặc tên"
      />
      {loading && <span className="absolute right-3 top-2 text-[11px] text-slate-400">Đang tìm…</span>}

      {open && query.length >= 2 && (
        <div className="absolute left-0 right-0 z-30 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          {results.map((k, i) => (
            <button key={k.id} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(k)}
              onMouseEnter={() => setActive(i)}
              className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs ${i === active ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}>
              <span className="min-w-0">
                <span className="block truncate font-bold text-slate-800">{k.hoTen}</span>
                <span className="text-[11px] text-slate-500">{k.sdt}</span>
              </span>
              <span className="shrink-0 font-mono text-[10px] text-slate-400">{k.maKhachHang}</span>
            </button>
          ))}

          {khongCo && !laSdt && (
            <p className="px-3 py-2 text-[11px] text-slate-500">Không tìm thấy khách. Nhập đủ SĐT 10 số để thêm khách mới.</p>
          )}

          {khongCo && laSdt && !creating && (
            <button type="button" onClick={() => setCreating(true)}
              className="w-full px-3 py-2 text-left text-xs font-bold text-emerald-700 hover:bg-emerald-50">
              + Thêm khách mới với SĐT {query}
            </button>
          )}

          {khongCo && laSdt && creating && (
            <div className="space-y-2 border-t border-slate-100 p-3">
              <p className="text-[11px] text-slate-500">Khách mới · SĐT <b>{query}</b></p>
              <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); taoKhachMoi(); } }}
                placeholder="Họ tên khách hàng"
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-emerald-400" />
              <div className="flex gap-2">
                <button type="button" onClick={() => setCreating(false)}
                  className="flex-1 rounded-lg border border-slate-200 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50">Hủy</button>
                <button type="button" onClick={taoKhachMoi} disabled={saving}
                  className="flex-1 rounded-lg bg-emerald-600 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
                  {saving ? 'Đang lưu…' : 'Lưu & chọn'}
                </button>
              </div>
            </div>
          )}

          {error && <p className="border-t border-slate-100 px-3 py-2 text-[11px] text-rose-600">{error}</p>}
        </div>
      )}
    </div>
  );
}
