import React, { useEffect, useRef, useState } from 'react';
import VariantMatrixBuilder from './VariantMatrixBuilder';

const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const fmt = (v) => (v != null ? Number(v).toLocaleString('vi-VN') + '₫' : '—');
const errMsg = (e, fb) => e?.response?.data?.message || e?.message || fb;
const inputCls = 'bg-white border border-slate-300 rounded-lg px-2 py-1 text-slate-900 focus:outline-none focus:border-[#c6f500]';

let seq = 0;
const nextId = () => `tmp-${Date.now()}-${seq++}`;

/* ════════════════ Ảnh chờ upload ════════════════ */
/**
 * Props:
 *   images    — [{ id, file, url }]   (url là blob preview)
 *   setImages — setter
 *   mainId    — id ảnh sẽ được đặt làm ảnh chính
 *   setMainId — setter
 */
export function StagedImages({ images, setImages, mainId, setMainId }) {
    const fileRef = useRef(null);
    const [error, setError] = useState('');

    // Giải phóng blob URL khi đóng modal
    const imagesRef = useRef(images);
    imagesRef.current = images;
    useEffect(() => () => imagesRef.current.forEach((i) => URL.revokeObjectURL(i.url)), []);

    const handleFiles = (e) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (files.length === 0) return;
        for (const f of files) {
            if (!ALLOWED.includes(f.type)) return setError(`"${f.name}" không phải ảnh JPG, PNG, WEBP, GIF`);
            if (f.size > MAX_SIZE) return setError(`"${f.name}" lớn hơn 5MB`);
        }
        setError('');
        const added = files.map((file) => ({ id: nextId(), file, url: URL.createObjectURL(file) }));
        setImages([...images, ...added]);
        if (!mainId) setMainId(added[0].id);
    };

    const remove = (img) => {
        URL.revokeObjectURL(img.url);
        const rest = images.filter((i) => i.id !== img.id);
        setImages(rest);
        if (mainId === img.id) setMainId(rest[0]?.id ?? null);
    };

    return (
        <div className="px-6 pb-6">
            <h4 className="text-xs font-black uppercase text-slate-700 mb-2">Ảnh sản phẩm ({images.length})</h4>
            <div className="flex flex-wrap gap-3">
                {images.map((img) => (
                    <div key={img.id} className="relative group">
                        <div className={`w-20 h-20 rounded-xl overflow-hidden border-2 ${mainId === img.id ? 'border-[#c6f500]' : 'border-slate-300'}`}>
                            <img src={img.url} alt={img.file.name} className="w-full h-full object-cover" />
                        </div>
                        {mainId === img.id
                            ? <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#c6f500] text-black font-black text-[9px]">⭐ Chính</span>
                            : <button type="button" onClick={() => setMainId(img.id)}
                                      className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-[#c6f500] font-bold text-[9px] opacity-0 group-hover:opacity-100 transition">
                                Đặt chính
                            </button>}
                        <button type="button" onClick={() => remove(img)}
                                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">✕</button>
                    </div>
                ))}
                <button type="button" onClick={() => fileRef.current?.click()}
                        className="w-20 h-20 rounded-xl border-2 border-dashed border-slate-300 hover:border-[#c6f500] text-slate-500 hover:text-lime-700 text-2xl font-bold flex items-center justify-center transition"
                        title="Thêm ảnh">＋</button>
                <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={handleFiles} />
            </div>
            <p className="text-[11px] text-slate-500 mt-2">Ảnh sẽ được tải lên sau khi sản phẩm được tạo.</p>
            {error && (
                <div className="mt-2 p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 text-[11px] flex items-center gap-2">
                    <span className="flex-1">{error}</span>
                    <button onClick={() => setError('')} className="font-bold hover:text-slate-900">✕</button>
                </div>
            )}
        </div>
    );
}

/* ════════════════ Biến thể chờ lưu ════════════════ */
/**
 * Mỗi phần tử: { key, mauSacId, tenMau, maHex, giaNhap, giaBan,
 *               items: [{ kichThuocId, tenKichThuoc, soLuong }] }
 * (một màu + nhiều size, khớp với chiTietSanPhamApi.createBulk)
 */
export function StagedVariants({ variants, setVariants, defaultGiaBan }) {
    const [showAdd, setShowAdd] = useState(false);

    return (
        <div className="px-6 pb-6">
            <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-black uppercase text-slate-700">
                    Biến thể ({variants.reduce((n, v) => n + v.items.length, 0)})
                </h4>
                {!showAdd && (
                    <button type="button" onClick={() => setShowAdd(true)}
                            className="px-3 py-1.5 bg-[#c6f500] hover:bg-[#b0dc00] text-black text-[11px] font-black rounded-lg transition">
                        ＋ Thêm chi tiết
                    </button>
                )}
            </div>

            {showAdd && (
                <VariantMatrixBuilder
                    blockedColors={new Set(variants.map((v) => v.mauSacId))}
                    blockedReason="Màu này đã có trong danh sách — xoá dòng cũ để thêm lại"
                    defaultGiaBan={defaultGiaBan}
                    submitLabel={(n) => `Thêm ${n} biến thể vào danh sách`}
                    onCancel={() => setShowAdd(false)}
                    onSubmit={(groups) => {
                        setVariants([...variants, ...groups.map((g) => ({ ...g, key: nextId() }))]);
                        setShowAdd(false);
                    }}
                />
            )}

            <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-xs text-left">
                    <thead className="bg-white text-slate-500 uppercase">
                    <tr>
                        <th className="px-3 py-2">Màu</th>
                        <th className="px-3 py-2">Size × SL</th>
                        <th className="px-3 py-2 text-right">Giá bán</th>
                        <th className="px-3 py-2 text-right">Giá nhập</th>
                        <th className="px-3 py-2 text-center">Xóa</th>
                    </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                    {variants.length === 0 && (
                        <tr><td colSpan={5} className="px-3 py-4 text-center text-slate-500">Chưa có biến thể nào (có thể thêm sau).</td></tr>
                    )}
                    {variants.map((v) => (
                        <tr key={v.key}>
                            <td className="px-3 py-2">
                                <span className="inline-block w-2.5 h-2.5 rounded-full mr-1.5 align-middle border border-slate-300"
                                      style={{ background: v.maHex || '#888' }} />
                                {v.tenMau}
                            </td>
                            <td className="px-3 py-2">
                                <div className="flex flex-wrap gap-1">
                                    {v.items.map((it) => (
                                        <span key={it.kichThuocId} className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-bold">
                                            {it.tenKichThuoc} × {it.soLuong}
                                        </span>
                                    ))}
                                </div>
                            </td>
                            <td className="px-3 py-2 text-right text-slate-700">{v.giaBan != null ? fmt(v.giaBan) : <span className="text-slate-400">—</span>}</td>
                            <td className="px-3 py-2 text-right text-slate-700">{fmt(v.giaNhap)}</td>
                            <td className="px-3 py-2 text-center">
                                <button type="button" onClick={() => setVariants(variants.filter((x) => x.key !== v.key))}
                                        className="px-2.5 py-1 bg-slate-50 hover:bg-red-500/10 border border-slate-300 text-slate-500 hover:text-red-600 text-[10px] font-bold rounded-lg">🗑️</button>
                            </td>
                        </tr>
                    ))}
                    </tbody>
                </table>
            </div>
            <p className="text-[11px] text-slate-500 mt-2">Biến thể sẽ được lưu sau khi sản phẩm được tạo.</p>
        </div>
    );
}
