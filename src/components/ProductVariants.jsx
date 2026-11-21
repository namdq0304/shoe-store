import React, { useEffect, useState } from 'react';
import chiTietSanPhamApi from '../api/chiTietSanPhamApi';
import mauSacApi from '../api/mauSacApi';
import kichThuocApi from '../api/kichThuocApi';
import { BulkPriceModal, PriceHistoryModal } from './PriceTools';

const fmt = (v) => (v != null ? Number(v).toLocaleString('vi-VN') + '₫' : '—');
const errMsg = (e, fb) => e?.response?.data?.message || e?.message || fb;
const toNum = (s) => (s === '' || s == null ? null : Number(s));
const badNum = (n) => n !== null && (isNaN(n) || n < 0);
const inputCls = 'bg-white border border-slate-300 rounded-lg px-2 py-1 text-slate-900 focus:outline-none focus:border-[#c6f500]';

/**
 * Biến thể của 1 sản phẩm (trong form sửa sản phẩm).
 * Giá biến thể chỉ có GIÁ NHẬP + GIÁ BÁN. Giảm giá làm ở "Sale sản phẩm" (áp cho mọi biến thể);
 * khi đang sale, cột "Khách trả" hiện giá sau sale.
 */
export default function ProductVariants({ product: p, isAdmin, variants, loading, onChanged }) {
    const [showAdd, setShowAdd] = useState(false);
    const [editId, setEditId] = useState(null);
    const [form, setForm] = useState({ soLuong: '', giaBan: '', giaNhap: '' });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [priceModal, setPriceModal] = useState(null); // 'bulk' | 'history'

    const startEdit = (v) => {
        setEditId(v.id);
        setForm({
            soLuong: String(v.soLuong ?? 0),
            giaBan: v.giaBan != null ? String(v.giaBan) : '',
            giaNhap: v.giaNhap != null ? String(v.giaNhap) : '',
        });
        setError('');
    };

    const saveEdit = async (v) => {
        const qty = Number(form.soLuong);
        if (form.soLuong === '' || !Number.isInteger(qty) || qty < 0) return setError('Số lượng phải là số nguyên ≥ 0');
        const giaBan = toNum(form.giaBan), giaNhap = toNum(form.giaNhap);
        if ([giaBan, giaNhap].some(badNum)) return setError('Giá không hợp lệ');
        if (giaBan == null || giaBan <= 0) return setError('Vui lòng nhập giá bán');
        if (giaNhap != null && giaNhap > giaBan) return setError('Giá nhập không được lớn hơn giá bán');

        // Đổi giá → hỏi lý do (lưu vào lịch sử giá); chỉ đổi số lượng thì không hỏi
        const doiGia = giaBan !== (v.giaBan ?? null) || giaNhap !== (v.giaNhap ?? null);
        let lyDo = null;
        if (doiGia) {
            lyDo = window.prompt('Lý do đổi giá (lưu vào lịch sử giá):', 'Điều chỉnh giá');
            if (lyDo === null) return;
        }

        setBusy(true); setError('');
        try {
            await chiTietSanPhamApi.update(v.id, { soLuong: qty, giaBan, giaNhap, lyDo });
            setEditId(null);
            await onChanged?.();
        } catch (e) { setError(errMsg(e, 'Cập nhật thất bại!')); }
        finally { setBusy(false); }
    };

    const handleDelete = async (v) => {
        if (!window.confirm(`Xóa chi tiết ${v.tenMau} - size ${v.tenKichThuoc}?`)) return;
        setBusy(true); setError('');
        try { await chiTietSanPhamApi.delete(v.id); await onChanged?.(); }
        catch (e) { setError(errMsg(e, 'Xóa thất bại!')); }
        finally { setBusy(false); }
    };

    const sorted = [...variants].sort(
        (a, b) => a.tenMau.localeCompare(b.tenMau) || Number(a.tenKichThuoc) - Number(b.tenKichThuoc)
    );
    const dangSale = variants.some((v) => v.giaGocHieuLuc != null);
    const cols = (isAdmin ? 7 : 5) + (dangSale ? 1 : 0);
    const editingVariant = variants.find((v) => v.id === editId);
    const priceInput = (key) => (
        <input type="number" min="0" value={form[key]}
               onChange={(e) => setForm({ ...form, [key]: e.target.value })}
               onKeyDown={(e) => e.key === 'Enter' && saveEdit(editingVariant)}
               className={`w-28 text-right ${inputCls}`} />
    );

    return (
        <div className="px-6 pb-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <h4 className="text-xs font-black uppercase text-slate-700">Chi tiết ({variants.length})</h4>
                {isAdmin && !showAdd && (
                    <div className="flex flex-wrap gap-1.5">
                        {variants.length > 0 && (
                            <>
                                <button onClick={() => setPriceModal('bulk')}
                                        className="px-3 py-1.5 bg-white border border-slate-300 hover:border-[#c6f500] text-slate-700 text-[11px] font-black rounded-lg transition">
                                    💲 Đổi giá hàng loạt
                                </button>
                                <button onClick={() => setPriceModal('history')}
                                        className="px-3 py-1.5 bg-white border border-slate-300 hover:border-[#c6f500] text-slate-700 text-[11px] font-black rounded-lg transition">
                                    🕘 Lịch sử giá
                                </button>
                            </>
                        )}
                        <button onClick={() => { setShowAdd(true); setNotice(''); }}
                                className="px-3 py-1.5 bg-[#c6f500] hover:bg-[#b0dc00] text-black text-[11px] font-black rounded-lg transition">
                            ＋ Thêm chi tiết
                        </button>
                    </div>
                )}
            </div>

            {error && (
                <div className="mb-2 p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 text-[11px] flex items-center gap-2">
                    <span className="flex-1">{error}</span>
                    <button onClick={() => setError('')} className="font-bold hover:text-slate-900">✕</button>
                </div>
            )}
            {notice && <div className="mb-2 p-2 rounded-lg bg-amber-400/10 border border-amber-400/30 text-amber-600 text-[11px]">{notice}</div>}

            {isAdmin && showAdd && (
                <AddVariantForm
                    product={p}
                    onCancel={() => setShowAdd(false)}
                    onDone={async (skipped) => {
                        setShowAdd(false);
                        if (skipped?.length) setNotice(`Đã bỏ qua size ${skipped.join(', ')} vì chi tiết đã tồn tại.`);
                        await onChanged?.();
                    }}
                />
            )}

            {priceModal === 'bulk' && (
                <BulkPriceModal product={p} variants={variants} onClose={() => setPriceModal(null)}
                                onDone={async (msg) => { if (msg) setNotice(msg); await onChanged?.(); }} />
            )}
            {priceModal === 'history' && <PriceHistoryModal product={p} onClose={() => setPriceModal(null)} />}

            <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-xs text-left">
                    <thead className="bg-white text-slate-500 uppercase">
                    <tr>
                        <th className="px-3 py-2">Mã</th>
                        <th className="px-3 py-2">Màu</th>
                        <th className="px-3 py-2 text-center">Size</th>
                        <th className="px-3 py-2 text-center">SL</th>
                        {isAdmin && <th className="px-3 py-2 text-right">Giá nhập</th>}
                        <th className="px-3 py-2 text-right">Giá bán</th>
                        {dangSale && <th className="px-3 py-2 text-right" title="Giá sau sale sản phẩm đang chạy">Khách trả (sale)</th>}
                        {isAdmin && <th className="px-3 py-2 text-center">Thao tác</th>}
                    </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                    {loading && <tr><td colSpan={cols} className="px-3 py-4 text-center text-slate-500">Đang tải...</td></tr>}
                    {!loading && variants.length === 0 && (
                        <tr><td colSpan={cols} className="px-3 py-4 text-center text-slate-500">Chưa có chi tiết nào.</td></tr>
                    )}
                    {sorted.map((v) => {
                        const editing = editId === v.id;
                        return (
                            <tr key={v.id}>
                                <td className="px-3 py-2 font-mono text-slate-500">{v.maChiTiet}</td>
                                <td className="px-3 py-2">
                                    <span className="inline-block w-2.5 h-2.5 rounded-full mr-1.5 align-middle border border-slate-300"
                                          style={{ background: v.maHex || '#888' }} />
                                    {v.tenMau}
                                </td>
                                <td className="px-3 py-2 text-center font-bold text-slate-900">{v.tenKichThuoc}</td>
                                <td className="px-3 py-2 text-center">
                                    {editing ? (
                                        <input type="number" min="0" autoFocus value={form.soLuong}
                                               onChange={(e) => setForm({ ...form, soLuong: e.target.value })}
                                               className={`w-16 text-center ${inputCls}`} />
                                    ) : (
                                        <span className={`px-2 py-0.5 rounded-lg font-bold ${
                                            v.soLuong === 0 ? 'bg-red-500/15 text-red-600'
                                                : v.soLuong <= 5 ? 'bg-amber-400/15 text-amber-600'
                                                    : 'bg-[#c6f500]/15 text-lime-700'}`}>{v.soLuong}</span>
                                    )}
                                </td>
                                {isAdmin && (
                                    <td className="px-3 py-2 text-right">
                                        {editing ? priceInput('giaNhap') : (
                                            <span className={v.giaNhap == null ? 'text-slate-400' : 'text-sky-700'}>{fmt(v.giaNhap)}</span>
                                        )}
                                    </td>
                                )}
                                <td className="px-3 py-2 text-right">
                                    {editing ? priceInput('giaBan') : <span className="text-slate-800 font-bold">{fmt(v.giaBan)}</span>}
                                </td>
                                {dangSale && (
                                    <td className="px-3 py-2 text-right">
                                        {v.giaGocHieuLuc != null
                                            ? <span className="font-black text-red-600">{fmt(v.giaBanHieuLuc)}</span>
                                            : <span className="text-slate-400">—</span>}
                                    </td>
                                )}
                                {isAdmin && (
                                    <td className="px-3 py-2">
                                        <div className="flex items-center justify-center gap-1.5">
                                            {editing ? (
                                                <>
                                                    <button disabled={busy} onClick={() => saveEdit(v)}
                                                            className="px-2.5 py-1 bg-[#c6f500] text-black text-[10px] font-black rounded-lg disabled:opacity-50">💾</button>
                                                    <button disabled={busy} onClick={() => setEditId(null)}
                                                            className="px-2.5 py-1 bg-slate-100 text-slate-700 text-[10px] font-bold rounded-lg">Hủy</button>
                                                </>
                                            ) : (
                                                <>
                                                    <button disabled={busy} onClick={() => startEdit(v)}
                                                            className="px-2.5 py-1 bg-slate-50 hover:bg-[#c6f500]/10 border border-slate-300 text-lime-700 text-[10px] font-bold rounded-lg disabled:opacity-50">✏️</button>
                                                    <button disabled={busy} onClick={() => handleDelete(v)}
                                                            className="px-2.5 py-1 bg-slate-50 hover:bg-red-500/10 border border-slate-300 text-slate-500 hover:text-red-600 text-[10px] font-bold rounded-lg disabled:opacity-50">🗑️</button>
                                                </>
                                            )}
                                        </div>
                                    </td>
                                )}
                            </tr>
                        );
                    })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

// ───────────────── Form thêm chi tiết ─────────────────
function AddVariantForm({ product: p, onCancel, onDone }) {
    const [colors, setColors] = useState([]);
    const [sizes, setSizes] = useState([]);
    const [mauId, setMauId] = useState('');
    const [price, setPrice] = useState({ giaBan: '', giaNhap: '' });
    const [qtyBySize, setQtyBySize] = useState({});
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        Promise.all([mauSacApi.getAll(), kichThuocApi.getAll()])
            .then(([c, s]) => {
                setColors(Array.isArray(c) ? c : []);
                setSizes((Array.isArray(s) ? s : []).sort((a, b) => parseFloat(a.tenKichThuoc) - parseFloat(b.tenKichThuoc)));
            })
            .catch((e) => setError(errMsg(e, 'Không thể tải màu/size!')));
    }, []);

    const toggleSize = (id) => setQtyBySize((q) => {
        const n = { ...q }; if (id in n) delete n[id]; else n[id] = ''; return n;
    });
    const selectedIds = Object.keys(qtyBySize);

    const submit = async () => {
        if (!mauId) return setError('Vui lòng chọn màu!');
        if (selectedIds.length === 0) return setError('Vui lòng chọn ít nhất 1 size!');
        const items = [];
        for (const id of selectedIds) {
            const qty = Number(qtyBySize[id]);
            if (qtyBySize[id] === '' || !Number.isInteger(qty) || qty < 0)
                return setError('Số lượng mỗi size phải là số nguyên ≥ 0');
            items.push({ kichThuocId: Number(id), soLuong: qty });
        }
        const giaBan = toNum(price.giaBan), giaNhap = toNum(price.giaNhap);
        if ([giaBan, giaNhap].some(badNum)) return setError('Giá không hợp lệ!');
        if (giaNhap === null) return setError('Vui lòng nhập giá nhập!');
        if (giaBan === null || giaBan <= 0) return setError('Vui lòng nhập giá bán!');
        if (giaNhap > giaBan) return setError('Giá nhập không được lớn hơn giá bán!');

        setSaving(true); setError('');
        try {
            const res = await chiTietSanPhamApi.createBulk({
                sanPhamId: p.id, mauSacId: Number(mauId), giaBan, giaNhap, items,
            });
            await onDone(res?.skipped);
        } catch (e) { setError(errMsg(e, 'Thêm chi tiết thất bại!')); }
        finally { setSaving(false); }
    };

    const cls = `w-full ${inputCls} py-1.5`;
    const priceField = (key, label, placeholder) => (
        <div>
            <label className="block font-bold text-slate-500 mb-1">{label}</label>
            <input type="number" min="0" value={price[key]} placeholder={placeholder}
                   onChange={(e) => setPrice({ ...price, [key]: e.target.value })} className={cls} />
        </div>
    );

    return (
        <div className="mb-3 p-4 rounded-xl border border-slate-300 bg-white/60 space-y-3 text-xs">
            <div className="font-black uppercase text-slate-700">Thêm chi tiết mới</div>
            {error && <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600">{error}</div>}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                    <label className="block font-bold text-slate-500 mb-1">Màu *</label>
                    <select value={mauId} onChange={(e) => setMauId(e.target.value)} className={cls}>
                        <option value="">-- Chọn màu --</option>
                        {colors.map((c) => <option key={c.id} value={c.id}>{c.tenMau}</option>)}
                    </select>
                </div>
                {priceField('giaNhap', 'Giá nhập (₫) *', '1200000')}
                {priceField('giaBan', 'Giá bán (₫) *', String(p.giaBan ?? '1890000'))}
            </div>

            <div>
                <label className="block font-bold text-slate-500 mb-1.5">Size * (bấm để chọn nhiều)</label>
                <div className="flex flex-wrap gap-2">
                    {sizes.map((s) => (
                        <button key={s.id} type="button" onClick={() => toggleSize(String(s.id))}
                                className={`w-10 h-10 rounded-xl font-bold border transition ${
                                    String(s.id) in qtyBySize
                                        ? 'bg-[#c6f500] text-black border-[#c6f500]'
                                        : 'bg-white border-slate-300 text-slate-500 hover:border-slate-400'}`}>
                            {s.tenKichThuoc}
                        </button>
                    ))}
                </div>
            </div>

            {selectedIds.length > 0 && (
                <div>
                    <label className="block font-bold text-slate-500 mb-1.5">Số lượng từng size</label>
                    <div className="flex flex-wrap gap-2">
                        {selectedIds.map((id) => (
                            <div key={id} className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
                                <span className="font-bold text-slate-900 w-6 text-center">{sizes.find((x) => String(x.id) === id)?.tenKichThuoc}</span>
                                <input type="number" min="0" value={qtyBySize[id]} placeholder="SL"
                                       onChange={(e) => setQtyBySize({ ...qtyBySize, [id]: e.target.value })}
                                       className={`w-16 text-center ${inputCls}`} />
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
                <button onClick={onCancel} disabled={saving} className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-lg hover:bg-slate-200">Hủy</button>
                <button onClick={submit} disabled={saving}
                        className="px-4 py-2 bg-[#c6f500] hover:bg-[#b0dc00] text-black font-black rounded-lg disabled:opacity-50">
                    {saving ? 'Đang lưu...' : `Lưu ${selectedIds.length || ''} chi tiết`}
                </button>
            </div>
        </div>
    );
}
