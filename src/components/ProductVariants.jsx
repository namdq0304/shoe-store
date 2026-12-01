import React, { useEffect, useState } from 'react';
import chiTietSanPhamApi from '../api/chiTietSanPhamApi';
import { BulkPriceModal, PriceHistoryModal } from './PriceTools';
import MoneyInput from './MoneyInput';
import VariantMatrixBuilder from './VariantMatrixBuilder';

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

    // Bật / tắt bán (thay cho xoá): biến thể ngừng bán ẩn khỏi trang khách & bán tại quầy, vẫn giữ tồn kho + lịch sử
    const toggleBan = async (v) => {
        const bat = v.trangThai === false;
        if (!bat && !window.confirm(`Ngừng bán ${v.tenMau} - size ${v.tenKichThuoc}? Khách và quầy sẽ không thấy biến thể này (bật lại được bất cứ lúc nào).`)) return;
        setBusy(true); setError('');
        try { await chiTietSanPhamApi.doiTrangThai(v.id, bat); await onChanged?.(); }
        catch (e) { setError(errMsg(e, 'Đổi trạng thái thất bại!')); }
        finally { setBusy(false); }
    };

    const sorted = [...variants].sort(
        (a, b) => a.tenMau.localeCompare(b.tenMau) || Number(a.tenKichThuoc) - Number(b.tenKichThuoc)
    );
    const dangSale = variants.some((v) => v.giaGocHieuLuc != null);
    const cols = (isAdmin ? 8 : 5) + (dangSale ? 1 : 0);
    const editingVariant = variants.find((v) => v.id === editId);
    const priceInput = (key) => (
        <MoneyInput value={form[key]}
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
                    variants={variants}
                    onCancel={() => setShowAdd(false)}
                    onDone={async (msg) => {
                        setShowAdd(false);
                        if (msg) setNotice(msg);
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
                        {isAdmin && <th className="px-3 py-2 text-center">Đang bán</th>}
                        {isAdmin && <th className="px-3 py-2 text-center">Sửa</th>}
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
                            <tr key={v.id} className={v.trangThai === false ? 'bg-slate-50 opacity-60' : ''}>
                                <td className="px-3 py-2 font-mono text-slate-500">
                                    {v.maChiTiet}
                                    {v.trangThai === false && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[9px] font-black font-sans">NGỪNG BÁN</span>}
                                </td>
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
                                    <td className="px-3 py-2 text-center">
                                        <button type="button" role="switch" aria-checked={v.trangThai !== false} disabled={busy || editing}
                                                onClick={() => toggleBan(v)}
                                                title={v.trangThai === false ? 'Đang ngừng bán — bấm để bán lại' : 'Đang bán — bấm để ngừng bán'}
                                                className={`relative w-10 h-5 rounded-full transition disabled:opacity-50 ${v.trangThai !== false ? 'bg-[#c6f500]' : 'bg-slate-300'}`}>
                                            <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${v.trangThai !== false ? 'translate-x-5' : ''}`} />
                                        </button>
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
                                                <button disabled={busy} onClick={() => startEdit(v)}
                                                        className="px-2.5 py-1 bg-slate-50 hover:bg-[#c6f500]/10 border border-slate-300 text-lime-700 text-[10px] font-bold rounded-lg disabled:opacity-50">✏️</button>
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

// ───────────────── Form thêm chi tiết: nhiều màu × nhiều size, mỗi màu 1 giá ─────────────────
function AddVariantForm({ product: p, variants = [], onCancel, onDone }) {
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const existing = new Set(variants.map((v) => `${v.mauSacId}-${v.kichThuocId}`));

    // Mỗi màu gọi createBulk 1 lần (backend sẵn có); màu lỗi không chặn màu khác
    const submit = async (groups) => {
        setSaving(true); setError('');
        const loi = [], boQua = [];
        let tao = 0;
        for (const g of groups) {
            try {
                const res = await chiTietSanPhamApi.createBulk({
                    sanPhamId: p.id, mauSacId: g.mauSacId, giaBan: g.giaBan, giaNhap: g.giaNhap,
                    items: g.items.map(({ kichThuocId, soLuong }) => ({ kichThuocId, soLuong })),
                });
                const sk = res?.skipped || [];
                tao += g.items.length - sk.length;
                if (sk.length) boQua.push(`${g.tenMau} size ${sk.join(', ')}`);
            } catch (e) { loi.push(`${g.tenMau}: ${errMsg(e, 'thêm thất bại')}`); }
        }
        setSaving(false);
        if (loi.length) { setError(`Đã tạo ${tao} biến thể. Lỗi — ${loi.join(' · ')}`); return; }
        await onDone([`Đã tạo ${tao} biến thể.`, boQua.length ? `Bỏ qua (đã tồn tại): ${boQua.join('; ')}.` : ''].join(' ').trim());
    };

    return (
        <>
            {error && <div className="mb-2 p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 text-[11px]">{error}</div>}
            <VariantMatrixBuilder
                existing={existing}
                defaultGiaBan={p.giaBan}
                saving={saving}
                submitLabel={(n) => `Lưu ${n} biến thể`}
                onSubmit={submit}
                onCancel={onCancel}
            />
        </>
    );
}
