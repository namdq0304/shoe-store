import { useEffect, useMemo, useState } from 'react';
import mauSacApi from '../api/mauSacApi';
import kichThuocApi from '../api/kichThuocApi';
import MoneyInput from './MoneyInput';

const inputCls = 'bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-slate-900 focus:outline-none focus:border-[#c6f500]';
const errMsg = (e, fb) => e?.response?.data?.message || e?.message || fb;
const toNum = (s) => (s === '' || s == null ? null : Number(s));

/** Chọn nhanh size theo khoảng (so theo số) */
const PRESETS = [
  { label: '35–40 (nữ)', from: 35, to: 40 },
  { label: '39–44 (nam)', from: 39, to: 44 },
  { label: '30–35 (trẻ em)', from: 30, to: 35 },
];

/**
 * Tạo nhiều biến thể 1 lần: chọn nhiều MÀU × nhiều SIZE → bảng, MỖI MÀU 1 GIÁ NHẬP / GIÁ BÁN riêng,
 * mỗi ô là số lượng của size đó. Ô trống = không tạo; 0 = tạo với tồn kho 0.
 *
 * props:
 *   existing      — Set chuỗi "mauSacId-kichThuocId" đã có (ô đó khoá, hiện "Đã có")
 *   blockedColors — Set mauSacId không được chọn (vd đã có trong danh sách chờ), kèm lý do blockedReason
 *   defaultGiaBan — giá bán gợi ý (giá mặc định sản phẩm)
 *   submitLabel(n)— nhãn nút lưu theo số biến thể
 *   saving        — đang lưu
 *   onSubmit(groups) — groups: [{ mauSacId, tenMau, maHex, giaNhap, giaBan, items:[{kichThuocId, tenKichThuoc, soLuong}] }]
 *   onCancel
 */
export default function VariantMatrixBuilder({
  existing = new Set(), blockedColors = new Set(), blockedReason = 'Màu này đã được thêm',
  defaultGiaBan, submitLabel = (n) => `Lưu ${n} biến thể`, saving = false, onSubmit, onCancel,
}) {
  const [colors, setColors] = useState([]);
  const [sizes, setSizes] = useState([]);
  const [selColors, setSelColors] = useState([]);   // [mauSacId]
  const [selSizes, setSelSizes] = useState([]);     // [kichThuocId]
  const [rows, setRows] = useState({});             // mauSacId → { giaNhap, giaBan, qty: { sizeId: '' } }
  const [all, setAll] = useState({ giaNhap: '', giaBan: defaultGiaBan ? String(defaultGiaBan) : '', qty: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([mauSacApi.getAll(), kichThuocApi.getAll()])
      .then(([c, s]) => {
        setColors((Array.isArray(c) ? c : []).filter((x) => x.trangThai !== false));
        setSizes((Array.isArray(s) ? s : []).filter((x) => x.trangThai !== false)
          .sort((a, b) => parseFloat(a.tenKichThuoc) - parseFloat(b.tenKichThuoc)));
      })
      .catch((e) => setError(errMsg(e, 'Không thể tải màu / size!')));
  }, []);

  const sizeById = useMemo(() => new Map(sizes.map((s) => [s.id, s])), [sizes]);
  const colorById = useMemo(() => new Map(colors.map((c) => [c.id, c])), [colors]);
  const sizeCols = useMemo(() => selSizes.map((id) => sizeById.get(id)).filter(Boolean)
    .sort((a, b) => parseFloat(a.tenKichThuoc) - parseFloat(b.tenKichThuoc)), [selSizes, sizeById]);
  const daCo = (m, s) => existing.has(`${m}-${s}`);

  const toggleColor = (id) => {
    if (blockedColors.has(id)) return;
    if (selColors.includes(id)) { setSelColors((cur) => cur.filter((x) => x !== id)); return; }
    // màu mới: điền sẵn giá đang nhập ở ô 'Áp cho tất cả'
    setRows((r) => (r[id] ? r : { ...r, [id]: { giaNhap: all.giaNhap, giaBan: all.giaBan, qty: {} } }));
    setSelColors((cur) => [...cur, id]);
  };
  const toggleSize = (id) => setSelSizes((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const preset = (from, to) => setSelSizes(sizes.filter((s) => {
    const n = parseFloat(s.tenKichThuoc); return n >= from && n <= to;
  }).map((s) => s.id));

  const setRow = (m, patch) => setRows((r) => ({ ...r, [m]: { ...r[m], ...patch } }));
  const setQty = (m, s, v) => setRows((r) => ({ ...r, [m]: { ...r[m], qty: { ...r[m].qty, [s]: v.replace(/\D/g, '').slice(0, 5) } } }));
  const applyAll = (key) => setRows((r) => {
    const n = { ...r };
    selColors.forEach((m) => {
      if (key === 'qty') {
        const qty = { ...n[m].qty };
        sizeCols.forEach((s) => { if (!daCo(m, s.id)) qty[s.id] = all.qty; });
        n[m] = { ...n[m], qty };
      } else n[m] = { ...n[m], [key]: all[key] };
    });
    return n;
  });

  // Đếm biến thể sẽ tạo (ô có nhập số, chưa tồn tại)
  const count = selColors.reduce((n, m) => n + sizeCols.filter((s) => !daCo(m, s.id) && (rows[m]?.qty?.[s.id] ?? '') !== '').length, 0);

  const submit = () => {
    setError('');
    if (selColors.length === 0) return setError('Chọn ít nhất 1 màu.');
    if (sizeCols.length === 0) return setError('Chọn ít nhất 1 size.');
    const groups = [];
    for (const m of selColors) {
      const r = rows[m] || { qty: {} };
      const c = colorById.get(m);
      const items = sizeCols.filter((s) => !daCo(m, s.id) && (r.qty[s.id] ?? '') !== '')
        .map((s) => ({ kichThuocId: s.id, tenKichThuoc: s.tenKichThuoc, soLuong: Number(r.qty[s.id]) }));
      if (items.length === 0) continue;                       // màu không nhập size nào → bỏ qua
      const giaNhap = toNum(r.giaNhap), giaBan = toNum(r.giaBan);
      if (giaNhap == null) return setError(`Màu ${c?.tenMau}: nhập giá nhập.`);
      if (giaBan == null || giaBan <= 0) return setError(`Màu ${c?.tenMau}: nhập giá bán.`);
      if (giaNhap > giaBan) return setError(`Màu ${c?.tenMau}: giá nhập không được lớn hơn giá bán.`);
      groups.push({ mauSacId: m, tenMau: c?.tenMau, maHex: c?.maHex, giaNhap, giaBan, items });
    }
    if (groups.length === 0) return setError('Nhập số lượng cho ít nhất 1 ô (ô trống = không tạo).');
    onSubmit(groups);
  };

  const chip = (on, extra = '') => `px-2.5 py-1.5 rounded-lg border text-xs font-bold transition ${extra} ${
    on ? 'bg-[#c6f500] border-[#c6f500] text-black' : 'bg-white border-slate-300 text-slate-600 hover:border-slate-400'}`;

  return (
    <div className="mb-3 p-4 rounded-xl border border-slate-300 bg-white/60 space-y-4 text-xs">
      <div className="font-black uppercase text-slate-700">Thêm biến thể (nhiều màu × nhiều size)</div>
      {error && <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600">{error}</div>}

      {/* Bước 1: màu */}
      <div>
        <p className="font-bold text-slate-500 mb-1.5">① Màu * <span className="font-normal">(chọn nhiều)</span></p>
        <div className="flex flex-wrap gap-1.5">
          {colors.map((c) => {
            const blocked = blockedColors.has(c.id);
            return (
              <button key={c.id} type="button" onClick={() => toggleColor(c.id)} disabled={blocked}
                title={blocked ? blockedReason : ''} aria-pressed={selColors.includes(c.id)}
                className={`${chip(selColors.includes(c.id), 'flex items-center gap-1.5')} ${blocked ? 'opacity-40 cursor-not-allowed' : ''}`}>
                <span className="w-3 h-3 rounded-full border border-slate-300" style={{ background: c.maHex || '#888' }} />
                {c.tenMau}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bước 2: size */}
      <div>
        <div className="flex flex-wrap items-center gap-2 mb-1.5">
          <p className="font-bold text-slate-500">② Size * <span className="font-normal">(chọn nhiều)</span></p>
          {PRESETS.map((p) => (
            <button key={p.label} type="button" onClick={() => preset(p.from, p.to)}
              className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-600">{p.label}</button>
          ))}
          <button type="button" onClick={() => setSelSizes(sizes.map((s) => s.id))} className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-600">Tất cả</button>
          {selSizes.length > 0 && <button type="button" onClick={() => setSelSizes([])} className="text-[10px] font-bold text-red-500 hover:underline">Bỏ chọn</button>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {sizes.map((s) => (
            <button key={s.id} type="button" onClick={() => toggleSize(s.id)} aria-pressed={selSizes.includes(s.id)}
              className={`${chip(selSizes.includes(s.id))} w-11`}>{s.tenKichThuoc}</button>
          ))}
        </div>
      </div>

      {/* Bước 3: bảng giá + số lượng */}
      {selColors.length > 0 && sizeCols.length > 0 && (
        <div className="space-y-2">
          <p className="font-bold text-slate-500">③ Giá theo từng màu + số lượng từng size <span className="font-normal">(ô trống = không tạo, 0 = tạo tồn 0)</span></p>

          {/* Áp nhanh cho mọi dòng */}
          <div className="flex flex-wrap items-end gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <span className="font-bold text-slate-600 self-center">Áp cho tất cả:</span>
            <label className="flex flex-col gap-0.5">
              <span className="text-[10px] text-slate-500">Giá nhập</span>
              <div className="flex gap-1">
                <MoneyInput value={all.giaNhap} onChange={(e) => setAll({ ...all, giaNhap: e.target.value })} placeholder="1200000" className={`${inputCls} w-28`} />
                <button type="button" onClick={() => applyAll('giaNhap')} className="px-2 rounded-lg bg-slate-200 hover:bg-slate-300 font-bold">↓</button>
              </div>
            </label>
            <label className="flex flex-col gap-0.5">
              <span className="text-[10px] text-slate-500">Giá bán</span>
              <div className="flex gap-1">
                <MoneyInput value={all.giaBan} onChange={(e) => setAll({ ...all, giaBan: e.target.value })} placeholder="1890000" className={`${inputCls} w-28`} />
                <button type="button" onClick={() => applyAll('giaBan')} className="px-2 rounded-lg bg-slate-200 hover:bg-slate-300 font-bold">↓</button>
              </div>
            </label>
            <label className="flex flex-col gap-0.5">
              <span className="text-[10px] text-slate-500">Số lượng mỗi size</span>
              <div className="flex gap-1">
                <input inputMode="numeric" value={all.qty} onChange={(e) => setAll({ ...all, qty: e.target.value.replace(/\D/g, '').slice(0, 5) })} placeholder="10" className={`${inputCls} w-16 text-center`} />
                <button type="button" onClick={() => applyAll('qty')} className="px-2 rounded-lg bg-slate-200 hover:bg-slate-300 font-bold">↓</button>
              </div>
            </label>
            <span className="text-[10px] text-slate-400 self-center">Bấm ↓ để điền xuống mọi màu, rồi sửa riêng từng dòng nếu cần.</span>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="text-xs min-w-full">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-2 py-2 text-left sticky left-0 bg-slate-50 z-10">Màu</th>
                  <th className="px-2 py-2 text-left">Giá nhập *</th>
                  <th className="px-2 py-2 text-left">Giá bán *</th>
                  {sizeCols.map((s) => <th key={s.id} className="px-1 py-2 text-center w-14">{s.tenKichThuoc}</th>)}
                  <th className="px-2 py-2 text-center">Tổng SL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selColors.map((m) => {
                  const c = colorById.get(m); const r = rows[m] || { qty: {} };
                  const lo = toNum(r.giaNhap) != null && toNum(r.giaBan) != null && toNum(r.giaNhap) > toNum(r.giaBan);
                  return (
                    <tr key={m} className="bg-white">
                      <td className="px-2 py-1.5 sticky left-0 bg-white z-10 whitespace-nowrap font-bold">
                        <span className="inline-block w-3 h-3 rounded-full mr-1.5 align-middle border border-slate-300" style={{ background: c?.maHex || '#888' }} />
                        {c?.tenMau}
                        <button type="button" onClick={() => toggleColor(m)} title="Bỏ màu này" className="ml-1.5 text-slate-300 hover:text-red-500">✕</button>
                      </td>
                      <td className="px-2 py-1.5"><MoneyInput value={r.giaNhap} onChange={(e) => setRow(m, { giaNhap: e.target.value })} placeholder="giá nhập" className={`${inputCls} w-28 ${lo ? '!border-red-400' : ''}`} /></td>
                      <td className="px-2 py-1.5"><MoneyInput value={r.giaBan} onChange={(e) => setRow(m, { giaBan: e.target.value })} placeholder="giá bán" className={`${inputCls} w-28 ${lo ? '!border-red-400' : ''}`} /></td>
                      {sizeCols.map((s) => (
                        <td key={s.id} className="px-1 py-1.5 text-center">
                          {daCo(m, s.id)
                            ? <span className="inline-block w-12 py-1.5 rounded-lg bg-slate-100 text-[10px] text-slate-400" title="Biến thể này đã tồn tại">Đã có</span>
                            : <input inputMode="numeric" value={r.qty[s.id] ?? ''} onChange={(e) => setQty(m, s.id, e.target.value)}
                                placeholder="—" aria-label={`Số lượng ${c?.tenMau} size ${s.tenKichThuoc}`}
                                className={`${inputCls} w-12 text-center px-1 ${(r.qty[s.id] ?? '') !== '' ? 'bg-lime-50 border-lime-400' : ''}`} />}
                        </td>
                      ))}
                      {/* Tổng số lượng của dòng (chỉ hiển thị) */}
                      <td className="px-2 py-1.5 text-center font-black text-slate-900 whitespace-nowrap">
                        {sizeCols.reduce((t, s) => t + (daCo(m, s.id) ? 0 : Number(r.qty[s.id] || 0)), 0)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-1">
        <span className="mr-auto text-slate-500">{count > 0 ? <>Sẽ tạo <b className="text-slate-900">{count}</b> biến thể</> : 'Chưa có ô nào được nhập số lượng'}</span>
        <button type="button" onClick={onCancel} disabled={saving} className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-lg hover:bg-slate-200">Hủy</button>
        <button type="button" onClick={submit} disabled={saving || count === 0}
          className="px-4 py-2 bg-[#c6f500] hover:bg-[#b0dc00] text-black font-black rounded-lg disabled:opacity-50">
          {saving ? 'Đang lưu...' : submitLabel(count)}
        </button>
      </div>
    </div>
  );
}
