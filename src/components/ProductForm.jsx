import React, { useEffect, useState } from 'react';
import { sanPhamApi } from '../api';
import chiTietSanPhamApi from '../api/chiTietSanPhamApi.js';
import ProductImages from './ProductImages.jsx';
import ProductVariants from './ProductVariants.jsx';
import hinhAnhApi from '../api/hinhAnhApi';
import { StagedImages, StagedVariants } from './StagedExtras.jsx';
import SalePanel from './SalePanel.jsx';
import thuocTinhApi from '../api/thuocTinhApi';
import { GIOI_TINH_OPTIONS } from './customer/constants';
import ProductAttributeFields, {
    toAttributePayload, missingRequired, fromSavedAttributes,
} from './ProductAttributeFields.jsx';

const emptyForm = {
    maSanPham: '', tenSanPham: '',
    danhMucId: '', thuongHieuId: '', xuatXuId: '', chatLieuId: '',
    giaBan: '', moTa: '',
    gioiTinh: '2',
};

// Chuyển sản phẩm từ API sang state của form
const toForm = (p) => ({
    maSanPham:    p.maSanPham ?? '',
    tenSanPham:   p.tenSanPham ?? '',
    danhMucId:    p.danhMucId ?? '',
    thuongHieuId: p.thuongHieuId ?? '',
    xuatXuId:     p.xuatXuId ?? '',
    chatLieuId:   p.chatLieuId ?? '',
    giaBan:       p.giaBan ?? '',
    moTa:         p.moTa ?? '',
    gioiTinh:     p.gioiTinh != null ? String(p.gioiTinh) : '2',
});

const inputCls =
    'w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#c6f500] transition';

function Field({ label, children, className = '' }) {
    return (
        <div className={className}>
            <label className="block font-bold text-slate-700 uppercase mb-1">{label}</label>
            {children}
        </div>
    );
}

function SelectField({ label, value, onChange, options, labelKey, placeholder }) {
    return (
        <Field label={label}>
            <select value={value} onChange={onChange} className={inputCls}>
                <option value="">{placeholder}</option>
                {options.map((o) => (
                    <option key={o.id} value={o.id}>{o[labelKey]}</option>
                ))}
            </select>
        </Field>
    );
}

/**
 * Modal Thêm / Sửa sản phẩm.
 *
 * Props:
 *   mode      — 'add' | 'edit'
 *   product   — sản phẩm đang sửa (chỉ dùng khi mode = 'edit')
 *   brands, danhMucs, xuatXus, chatLieus — dữ liệu cho các select
 *   onClose   — đóng modal
 *   onSaved   — (sanPham, mode) => void, gọi sau khi lưu thông tin thành công (để tải lại danh sách)
 *   onChanged — () => void, gọi khi ảnh / biến thể thay đổi (để tải lại danh sách)
 *
 * Thêm mới: nhập thông tin + chọn ảnh + thêm biến thể (chưa gửi lên server).
 * Bấm "Thêm Sản Phẩm" → gọi API tạo sản phẩm → có id → upload ảnh → tạo biến thể.
 * Nếu bước ảnh/biến thể lỗi, modal chuyển sang chế độ sửa để làm lại phần lỗi.
 */
export default function ProductForm({
                                        mode, product, brands, danhMucs, xuatXus, chatLieus, onClose, onSaved, onChanged,
                                    }) {
    // Sản phẩm đã lưu (null khi đang thêm mới và chưa bấm lưu)
    const [current, setCurrent] = useState(mode === 'add' ? null : product);
    const isAdd = !current;
    const [form, setForm] = useState(mode === 'add' ? emptyForm : toForm(product));
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [saving, setSaving] = useState(false);

    // ── Ảnh + biến thể nhập trước khi sản phẩm có id (chỉ dùng khi thêm mới) ──
    const [stagedImages, setStagedImages] = useState([]);
    const [stagedMainId, setStagedMainId] = useState(null);
    const [stagedVariants, setStagedVariants] = useState([]);

    // ── Biến thể ──
    const [variants, setVariants] = useState([]);
    const [varLoading, setVarLoading] = useState(false);
    const productId = current?.id;

    const loadVariants = async () => {
        setVarLoading(true);
        try {
            const data = await chiTietSanPhamApi.getBySanPham(productId);
            setVariants(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error('Không thể tải biến thể:', err);
        } finally {
            setVarLoading(false);
        }
    };

    useEffect(() => {
        if (productId) loadVariants();
    }, [productId]);

    const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    // ── Thuộc tính theo môn (loại đinh, mặt đường, độ đệm, cổ giày...) ──
    const [attrDefs, setAttrDefs] = useState([]);
    const [attrValues, setAttrValues] = useState({});
    const [attrLoading, setAttrLoading] = useState(false);
    const [attrMissing, setAttrMissing] = useState(new Set());

    // Danh sách thuộc tính của môn đang chọn (+ dùng chung)
    useEffect(() => {
        if (!form.danhMucId) { setAttrDefs([]); return; }
        let alive = true;
        setAttrLoading(true);
        thuocTinhApi.getByDanhMuc(form.danhMucId)
            .then((res) => { if (alive) setAttrDefs(Array.isArray(res) ? res : []); })
            .catch(() => { if (alive) setAttrDefs([]); })
            .finally(() => { if (alive) setAttrLoading(false); });
        return () => { alive = false; };
    }, [form.danhMucId]);

    // Sửa: nạp giá trị đã lưu của sản phẩm
    useEffect(() => {
        if (!productId) return;
        let alive = true;
        thuocTinhApi.getCuaSanPham(productId)
            .then((res) => { if (alive) setAttrValues(fromSavedAttributes(Array.isArray(res) ? res : [])); })
            .catch(() => {});
        return () => { alive = false; };
    }, [productId]);

    const saveAttributes = (id) => thuocTinhApi.saveCuaSanPham(id, toAttributePayload(attrDefs, attrValues));

    const validate = () => {
        if (!form.tenSanPham.trim()) return 'Vui lòng nhập tên sản phẩm!';
        if (!form.danhMucId)         return 'Vui lòng chọn danh mục!';
        if (!form.thuongHieuId)      return 'Vui lòng chọn thương hiệu!';
        if (!form.xuatXuId)          return 'Vui lòng chọn xuất xứ!';
        // Giá bán mặc định chỉ cần khi thêm mới (để điền cho biến thể để trống giá)
        if (isAdd && (form.giaBan === '' || isNaN(+form.giaBan) || +form.giaBan <= 0))
            return 'Giá bán mặc định không hợp lệ!';
        const miss = missingRequired(attrDefs, attrValues);
        setAttrMissing(miss);
        if (miss.size) {
            return 'Vui lòng nhập thuộc tính bắt buộc: '
                + attrDefs.filter((t) => miss.has(t.id)).map((t) => t.tenThuocTinh).join(', ');
        }
        return '';
    };

    const handleSave = async () => {
        const err = validate();
        if (err) return setError(err);

        setSaving(true);
        setError('');
        try {
            const payload = {
                tenSanPham:   form.tenSanPham.trim(),
                danhMucId:    Number(form.danhMucId),
                thuongHieuId: Number(form.thuongHieuId),
                xuatXuId:     Number(form.xuatXuId),
                chatLieuId:   form.chatLieuId ? Number(form.chatLieuId) : null,
                giaBan:       form.giaBan !== '' ? Number(form.giaBan) : null,
                moTa:         form.moTa.trim(),
                gioiTinh:     form.gioiTinh !== '' ? Number(form.gioiTinh) : 2,
            };
            if (!isAdd) {
                // ── SỬA: chỉ cập nhật thông tin, ảnh/biến thể đã lưu riêng ──
                const saved = await sanPhamApi.update(current.id, payload);
                // Lưu thuộc tính sau khi đã cập nhật danh mục (server kiểm thuộc tính theo môn mới)
                try {
                    await saveAttributes(current.id);
                } catch (e) {
                    await onSaved?.(saved, 'edit');
                    setError(`Đã lưu thông tin, nhưng thuộc tính chưa lưu được: ${e.response?.data?.message || e.message || 'lỗi'}`);
                    return;
                }
                await onSaved?.(saved, 'edit');
                onClose();
                return;
            }

            // ── THÊM: 1) tạo sản phẩm → lấy id ──
            const saved = await sanPhamApi.create(payload);
            const newId = saved?.data?.data?.id;
            console.log(149,saved.data , newId)
            if (!newId) throw new Error('Server không trả về id sản phẩm!');

            const problems = [];

            // 1b) thuộc tính theo môn
            try {
                await saveAttributes(newId);
            } catch (e) {
                problems.push(`Thuộc tính: ${e.response?.data?.message || e.message || 'lưu thất bại'}`);
            }

            // 2) upload ảnh (mọi ảnh một lượt), rồi đặt ảnh chính
            if (stagedImages.length > 0) {
                try {
                    const added = await hinhAnhApi.upload(newId, stagedImages.map((i) => i.file));
                    const mainIdx = Math.max(0, stagedImages.findIndex((i) => i.id === stagedMainId));
                    if (Array.isArray(added) && added[mainIdx]) {
                        await hinhAnhApi.setAnhChinh(added[mainIdx].id);
                    }
                } catch (e) {
                    problems.push(`Ảnh: ${e.response?.data?.message || e.message || 'upload thất bại'}`);
                }
            }

            // 3) tạo biến thể: mỗi màu một lần createBulk
            for (const v of stagedVariants) {
                try {
                    await chiTietSanPhamApi.createBulk({
                        sanPhamId: newId,
                        mauSacId: v.mauSacId,
                        // Biến thể để trống giá bán → dùng giá bán mặc định của sản phẩm (trước đây gửi null → không bán được)
                        giaBan: v.giaBan ?? Number(form.giaBan),
                        giaNhap: v.giaNhap,
                        items: v.items.map(({ kichThuocId, soLuong }) => ({ kichThuocId, soLuong })),
                    });
                } catch (e) {
                    problems.push(`Màu ${v.tenMau}: ${e.response?.data?.message || e.message || 'thêm thất bại'}`);
                }
            }

            await onSaved?.(saved, 'add');

            if (problems.length === 0) {
                onClose();
            } else {
                // Sản phẩm đã tạo: chuyển sang chế độ sửa để làm lại phần lỗi
                // (ảnh/biến thể đã lưu thành công sẽ hiện ra từ server)
                stagedImages.forEach((i) => URL.revokeObjectURL(i.url));
                setStagedImages([]); setStagedVariants([]); setStagedMainId(null);
                setCurrent(saved);
                setForm(toForm(saved));
                setError(
                    'Đã tạo sản phẩm nhưng một số mục chưa lưu được, vui lòng thêm lại bên dưới:\n• ' +
                    problems.join('\n• ')
                );
            }
        } catch (e) {
            setError(e.response?.data?.message || e.message || 'Lưu sản phẩm thất bại!');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-50 border border-slate-300 rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">

                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-slate-50 z-10">
                    <h3 className="font-black text-sm uppercase text-slate-900">
                        {isAdd ? '➕ Thêm Sản Phẩm Mới' : '✏️ Sửa Sản Phẩm'}
                    </h3>
                    <button onClick={onClose} className="text-slate-500 hover:text-slate-900 font-bold text-lg">✕</button>
                </div>

                {/* Body */}
                <div className="p-6 space-y-4 text-xs">
                    {notice && (
                        <div className="p-3 rounded-xl bg-[#c6f500]/10 border border-[#c6f500]/30 text-lime-700 flex items-center gap-2">
                            <span className="flex-1">{notice}</span>
                            <button onClick={() => setNotice('')} className="font-bold hover:text-slate-900">✕</button>
                        </div>
                    )}
                    {error && (
                        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 flex items-center gap-2">
                            <span>⚠️</span><span className="whitespace-pre-line">{error}</span>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {/* Mã do server tự sinh khi lưu (SP + 8 ký tự, không trùng) — không cho nhập tay */}
                        <Field label="Mã sản phẩm">
                            <input value={isAdd ? '' : form.maSanPham} readOnly disabled
                                   placeholder="Tự động tạo khi lưu"
                                   title={isAdd ? 'Hệ thống tự tạo mã khi lưu sản phẩm' : 'Mã sản phẩm không đổi được'}
                                   className={`${inputCls} font-mono bg-slate-100 text-slate-600 cursor-not-allowed`} />
                        </Field>
                        <Field label="Tên sản phẩm *" className="sm:col-span-2">
                            <input value={form.tenSanPham} onChange={setField('tenSanPham')}
                                   maxLength={150} placeholder="Nike Air Jordan 1..." className={inputCls} />
                        </Field>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <SelectField label="Danh mục *" value={form.danhMucId} onChange={setField('danhMucId')}
                                     options={danhMucs} labelKey="tenDanhMuc" placeholder="-- Chọn danh mục --" />
                        <SelectField label="Thương hiệu *" value={form.thuongHieuId} onChange={setField('thuongHieuId')}
                                     options={brands} labelKey="tenThuongHieu" placeholder="-- Chọn thương hiệu --" />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <SelectField label="Xuất xứ *" value={form.xuatXuId} onChange={setField('xuatXuId')}
                                     options={xuatXus} labelKey="tenXuatXu" placeholder="-- Chọn xuất xứ --" />
                        <SelectField label="Chất liệu" value={form.chatLieuId} onChange={setField('chatLieuId')}
                                     options={chatLieus} labelKey="tenChatLieu" placeholder="-- Chọn chất liệu --" />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <Field label="Giới tính">
                            <select value={form.gioiTinh} onChange={setField('gioiTinh')} className={inputCls}>
                                {GIOI_TINH_OPTIONS.map((g) => (
                                    <option key={g.id} value={g.id}>{g.label}</option>
                                ))}
                            </select>
                        </Field>
                    </div>

                    {/* Thuộc tính theo môn — đổi danh mục thì danh sách đổi theo */}
                    <div className="space-y-2">
                        <p className="font-bold text-slate-700 uppercase">
                            Thuộc tính theo môn
                            <span className="ml-2 normal-case font-normal text-[10px] text-slate-400">
                                (quản lý ở Thuộc tính → Thuộc tính theo môn)
                            </span>
                        </p>
                        {form.danhMucId ? (
                            <ProductAttributeFields
                                defs={attrDefs}
                                values={attrValues}
                                onChange={(next) => { setAttrValues(next); setAttrMissing(new Set()); }}
                                loading={attrLoading}
                                missing={attrMissing}
                            />
                        ) : (
                            <p className="text-[11px] text-slate-400">Chọn danh mục để nhập thuộc tính.</p>
                        )}
                    </div>

                    {isAdd && (
                        <>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <Field label="Giá bán mặc định (₫) *">
                                    <input type="number" min="0" value={form.giaBan} onChange={setField('giaBan')}
                                           placeholder="2890000" className={`${inputCls} !text-lime-700`} />
                                </Field>
                            </div>
                            <p className="text-[10px] text-slate-500 -mt-2">
                                Biến thể để trống giá bán sẽ dùng giá này. Giá nhập nhập ở từng biến thể. Giảm giá → dùng “Sale sản phẩm” sau khi tạo.
                            </p>
                        </>
                    )}

                    <Field label={`Mô tả (${form.moTa.length}/500)`}>
                        <textarea rows={3} maxLength={500} value={form.moTa} onChange={setField('moTa')}
                                  placeholder="Mô tả ngắn về sản phẩm..." className={`${inputCls} resize-none`} />
                    </Field>

                </div>

                {/* Ảnh + biến thể */}
                {isAdd ? (
                    <div className="border-t border-slate-200 pt-5">
                        <StagedImages
                            images={stagedImages} setImages={setStagedImages}
                            mainId={stagedMainId} setMainId={setStagedMainId}
                        />
                        <StagedVariants
                            variants={stagedVariants} setVariants={setStagedVariants}
                            defaultGiaBan={form.giaBan}
                        />
                    </div>
                ) : (
                    <div className="border-t border-slate-200 pt-5">
                        <ProductImages
                            productId={productId}
                            fallbackSrc={current.urlAnh || ''}
                            onChanged={onChanged}
                        />
                        <SalePanel
                            product={current}
                            variants={variants}
                            isAdmin
                            onChanged={async () => { await loadVariants(); onChanged?.(); }}
                        />
                        <ProductVariants
                            product={current}
                            isAdmin
                            variants={variants}
                            loading={varLoading}
                            onChanged={async () => {
                                await loadVariants();
                                onChanged?.();
                            }}
                        />
                    </div>
                )}

                {/* Footer */}
                <div className="px-6 pb-6 flex gap-3 justify-end border-t border-slate-200 pt-4">
                    <button onClick={onClose} disabled={saving}
                            className="px-5 py-2.5 bg-slate-100 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-200 transition">
                        {isAdd ? 'Hủy' : 'Đóng'}
                    </button>
                    <button onClick={handleSave} disabled={saving}
                            className="px-6 py-2.5 bg-[#c6f500] hover:bg-[#b0dc00] text-black font-black text-xs rounded-xl transition shadow disabled:opacity-50">
                        {saving ? 'Đang lưu...' : isAdd ? '➕ Thêm Sản Phẩm' : '💾 Lưu Thông Tin'}
                    </button>
                </div>
            </div>
        </div>
    );
}