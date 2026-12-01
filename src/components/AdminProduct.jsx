import React, { useState, useEffect, useMemo } from 'react';
import { sanPhamApi } from '../api';
import ProductForm from './ProductForm';
import ConfirmDeleteModal from './ConfirmDeleteModal';
import Pagination from './Pagination';
import thuongHieuApi from '../api/thuongHieuApi.js';
import chatLieuApi from '../api/chatLieuApi.js';
import danhMucApi from '../api/danhMucApi.js';
import xuatXuApi from '../api/xuatXuApi.js';
import saleSanPhamApi from '../api/saleSanPhamApi';
import kichThuocApi from '../api/kichThuocApi.js';
import mauSacApi from '../api/mauSacApi.js';
import MoneyInput from './MoneyInput';

// Địa chỉ backend để hiển thị ảnh (urlAnh dạng "/api/hinh-anh/file/xxx.jpg")
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';
const toSrc = (url) => (!url ? '' : url.startsWith('http') ? url : BASE_URL + url);

const fmtMoney = (v) => Number(v ?? 0).toLocaleString('vi-VN') + '₫';
/** Khoảng giá: 1 giá → "1.690.000₫"; khác nhau → "1.690.000 – 2.190.000₫" */
const fmtRange = (min, max) => {
    if (min == null) return null;
    if (max == null || Number(max) === Number(min)) return fmtMoney(min);
    return `${Number(min).toLocaleString('vi-VN')} – ${fmtMoney(max)}`;
};

/** onXemBienThe(p): mở màn Quản lý biến thể lọc sẵn sản phẩm p (AdminPos truyền vào) */
export default function AdminProduct({ isAdmin, onXemBienThe }) {

    // ── Danh sách sản phẩm ─────────────────────────────────────────────────
    const [products, setProducts] = useState([]);
    const [saleMap, setSaleMap] = useState({}); // { sanPhamId: sale đang chạy }
    const [prodLoading, setProdLoading] = useState(false);
    const [prodError, setProdError] = useState('');

    // ── Bộ lọc ─────────────────────────────────────────────────────────────
    const [prodSearch, setProdSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [prodBrandFilter, setProdBrandFilter] = useState('all');
    const [prodStockFilter, setProdStockFilter] = useState('all');
    const [prodSaleOnly, setProdSaleOnly] = useState(false); // lọc sản phẩm đang có sale (lọc ở backend)
    // Lọc thêm (backend): danh mục, đối tượng + nâng cao: size / màu / khoảng giá (cùng 1 biến thể)
    const [prodDanhMuc, setProdDanhMuc] = useState('');
    const [prodTrangThai, setProdTrangThai] = useState(''); // '' tất cả | 'true' đang bán | 'false' ngừng bán
    const [prodGioiTinh, setProdGioiTinh] = useState('');
    const [showAdv, setShowAdv] = useState(false);
    const [prodSize, setProdSize] = useState('');
    const [prodMau, setProdMau] = useState('');
    const [giaTu, setGiaTu] = useState('');
    const [giaDen, setGiaDen] = useState('');
    const [giaTuQ, setGiaTuQ] = useState('');
    const [giaDenQ, setGiaDenQ] = useState('');
    useEffect(() => {
        const t = setTimeout(() => { setGiaTuQ(giaTu); setGiaDenQ(giaDen); setPage(0); }, 500);
        return () => clearTimeout(t);
    }, [giaTu, giaDen]);
    const soLocNangCao = [prodSize, prodMau, giaTu, giaDen].filter(Boolean).length;
    const [sizes, setSizes] = useState([]);
    const [colors, setColors] = useState([]);
    useEffect(() => {
        kichThuocApi.getAll().then((r) => setSizes((Array.isArray(r) ? r : []).filter((x) => x.trangThai !== false)
            .sort((a, b) => parseFloat(a.tenKichThuoc) - parseFloat(b.tenKichThuoc)))).catch(() => {});
        mauSacApi.getAll().then((r) => setColors((Array.isArray(r) ? r : []).filter((x) => x.trangThai !== false))).catch(() => {});
    }, []);
    const resetLoc = () => {
        setProdSearch(''); setProdBrandFilter('all'); setProdStockFilter('all'); setProdSaleOnly(false);
        setProdDanhMuc(''); setProdGioiTinh(''); setProdTrangThai(''); setProdSize(''); setProdMau(''); setGiaTu(''); setGiaDen(''); setPage(0);
    };
    const coLoc = prodSearch || prodBrandFilter !== 'all' || prodStockFilter !== 'all' || prodSaleOnly
        || prodDanhMuc || prodGioiTinh !== '' || prodTrangThai !== '' || soLocNangCao > 0;

    // ── Phân trang (backend đếm từ 0) ──────────────────────────────────────
    const [page, setPage] = useState(0);
    const [pageSize, setPageSize] = useState(10);
    const [totalPages, setTotalPages] = useState(0);
    const [totalElements, setTotalElements] = useState(0);

    // ── Dữ liệu dùng chung cho select / hiển thị ───────────────────────────
    const [brands, setBrands] = useState([]);
    const [chatLieus, setChatLieus] = useState([]);
    const [danhMucs, setDanhMucs] = useState([]);
    const [xuatXus, setXuatXus] = useState([]);

    const [togglingId, setTogglingId] = useState(null);

    const handleToggleStatus = async (p) => {
        if (togglingId) return;
        const next = !p.trangThai;
        setTogglingId(p.id);

        // Cập nhật giao diện ngay, lỗi thì hoàn lại
        setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, trangThai: next } : x)));
        try {
            await sanPhamApi.updateStatus(p.id, next);
        } catch (err) {
            setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, trangThai: !next } : x)));
            setProdError(err.response?.data?.message || err.message || 'Đổi trạng thái thất bại!');
        } finally {
            setTogglingId(null);
        }
    };

    // ── Modal: null | 'add' | 'edit' | 'delete' ───────────────────
    const [prodModal, setProdModal] = useState(null);
    const [selectedProd, setSelectedProd] = useState(null);

    const brandMap = useMemo(
        () => new Map(brands.map((b) => [String(b.id), b.tenThuongHieu])),
        [brands]
    );
    const chatLieuMap = useMemo(
        () => new Map(chatLieus.map((c) => [String(c.id), c.tenChatLieu])),
        [chatLieus]
    );

    // Debounce ô tìm kiếm, tránh gọi API mỗi lần gõ phím
    useEffect(() => {
        const t = setTimeout(() => {
            setDebouncedSearch(prodSearch.trim());
            setPage(0);
        }, 400);
        return () => clearTimeout(t);
    }, [prodSearch]);

    // Tải dữ liệu dùng chung một lần
    useEffect(() => {
        Promise.all([
            thuongHieuApi.getAll(),
            chatLieuApi.getAll(),
            danhMucApi.getAll(),
            xuatXuApi.getAll(),
        ])
            .then(([b, c, d, x]) => {
                setBrands(Array.isArray(b) ? b : []);
                setChatLieus(Array.isArray(c) ? c : []);
                setDanhMucs(Array.isArray(d) ? d : []);
                setXuatXus(Array.isArray(x) ? x : []);
            })
            .catch((err) => console.error('Không thể tải danh mục dùng chung:', err));
    }, []);

    // Tải lại sản phẩm khi đổi trang / size / thương hiệu / từ khóa
    useEffect(() => {
        fetchProducts();
    }, [page, pageSize, prodBrandFilter, debouncedSearch, prodSaleOnly, prodStockFilter, prodDanhMuc, prodGioiTinh, prodTrangThai, prodSize, prodMau, giaTuQ, giaDenQ]);

    const fetchProducts = async () => {
        setProdLoading(true);
        setProdError('');
        try {
            const data = await sanPhamApi.getAll({
                page,
                size: pageSize,
                q: debouncedSearch,
                thuongHieuId: prodBrandFilter === 'all' ? undefined : prodBrandFilter,
                dangSale: prodSaleOnly || undefined,
                tonKho: prodStockFilter === 'all' ? undefined : prodStockFilter,
                danhMucId: prodDanhMuc || undefined,
                trangThai: prodTrangThai === '' ? undefined : prodTrangThai,
                gioiTinh: prodGioiTinh === '' ? undefined : prodGioiTinh,
                kichThuocId: prodSize || undefined,
                mauSacId: prodMau || undefined,
                minPrice: giaTuQ || undefined,
                maxPrice: giaDenQ || undefined,
            });
            setProducts(Array.isArray(data?.content) ? data.content : []);
            saleSanPhamApi.dangChay().then((m) => setSaleMap(m || {})).catch(() => setSaleMap({}));
            setTotalPages(data?.totalPages ?? 0);
            setTotalElements(data?.totalElements ?? 0);
        } catch (err) {
            setProdError(err.response?.data?.message || err.message || 'Không thể tải danh sách sản phẩm!');
        } finally {
            setProdLoading(false);
        }
    };

    // ── Mở / đóng modal ────────────────────────────────────────────────────
    const openAdd = () => { setSelectedProd(null); setProdModal('add'); };
    const openEdit = (p) => { setSelectedProd(p); setProdModal('edit'); };
    const openDelete = (p) => { setSelectedProd(p); setProdModal('delete'); };
    const closeModal = () => { setProdModal(null); setSelectedProd(null); };

    // Gọi sau khi ProductForm lưu thông tin thành công: chỉ tải lại danh sách,
    // việc đóng modal do ProductForm tự quyết định (thêm mới thì giữ mở để thêm ảnh/biến thể)
    const handleSaved = async () => {
        await fetchProducts();
    };

    const handleDeleteProduct = async () => {
        setProdLoading(true);
        try {
            await sanPhamApi.delete(selectedProd.id);
            closeModal();
            // Xóa dòng cuối của trang thì lùi về trang trước (effect sẽ tự tải lại)
            if (products.length === 1 && page > 0) {
                setPage(page - 1);
            } else {
                await fetchProducts();
            }
        } catch (err) {
            setProdError(err.response?.data?.message || err.message || 'Xóa sản phẩm thất bại!');
            closeModal();
        } finally {
            setProdLoading(false);
        }
    };

    // Mọi bộ lọc (kể cả tồn kho) chạy ở backend → phân trang / tổng số luôn đúng
    const filteredProducts = products;

    const COLS = 8;

    return (
        <div className="space-y-4">

            {/* ── Header ── */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                    <h2 className="text-lg font-black uppercase text-slate-900">Quản Lý Sản Phẩm</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        {filteredProducts.length} / {totalElements} sản phẩm
                    </p>
                </div>
                {isAdmin && (
                    <button
                        onClick={openAdd}
                        className="flex items-center space-x-2 px-4 py-2.5 bg-[#c6f500] hover:bg-[#b0dc00] text-black text-xs font-black rounded-xl transition shadow"
                    >
                        <span>＋</span><span>Thêm Sản Phẩm</span>
                    </button>
                )}
            </div>

            {/* ── Toolbar ── */}
            <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z" />
                    </svg>
                    <input
                        type="text"
                        placeholder="Tìm tên, mã sản phẩm..."
                        value={prodSearch}
                        onChange={(e) => setProdSearch(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#c6f500] transition"
                    />
                </div>
                <select
                    value={prodBrandFilter}
                    onChange={(e) => { setProdBrandFilter(e.target.value); setPage(0); }}
                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#c6f500] transition"
                >
                    <option value="all">Tất cả thương hiệu</option>
                    {brands.map((b) => <option key={b.id} value={b.id}>{b.tenThuongHieu}</option>)}
                </select>
                <select
                    value={prodStockFilter}
                    onChange={(e) => { setProdStockFilter(e.target.value); setPage(0); }}
                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#c6f500] transition"
                >
                    <option value="all">Tất cả tồn kho</option>
                    <option value="low">Sắp hết (≤ 10)</option>
                    <option value="out">Hết hàng</option>
                </select>
                <select
                    value={prodTrangThai}
                    onChange={(e) => { setProdTrangThai(e.target.value); setPage(0); }}
                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#c6f500] transition"
                    aria-label="Lọc theo trạng thái"
                >
                    <option value="">Tất cả trạng thái</option>
                    <option value="true">Đang bán</option>
                    <option value="false">Ngừng bán</option>
                </select>
                <select
                    value={prodDanhMuc}
                    onChange={(e) => { setProdDanhMuc(e.target.value); setPage(0); }}
                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#c6f500] transition"
                    aria-label="Lọc theo danh mục"
                >
                    <option value="">Tất cả danh mục</option>
                    {danhMucs.map((d) => <option key={d.id} value={d.id}>{d.tenDanhMuc}</option>)}
                </select>
                <select
                    value={prodGioiTinh}
                    onChange={(e) => { setProdGioiTinh(e.target.value); setPage(0); }}
                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#c6f500] transition"
                    aria-label="Lọc theo đối tượng"
                >
                    <option value="">Mọi đối tượng</option>
                    <option value="0">Nam</option>
                    <option value="1">Nữ</option>
                    <option value="3">Trẻ em</option>
                </select>
                <button
                    type="button"
                    onClick={() => setShowAdv((v) => !v)}
                    aria-expanded={showAdv}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold transition whitespace-nowrap ${
                        showAdv || soLocNangCao ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                    }`}
                >
                    ⚙️ Nâng cao{soLocNangCao ? ` (${soLocNangCao})` : ''} {showAdv ? '▴' : '▾'}
                </button>
                <button
                    type="button"
                    onClick={() => { setProdSaleOnly((v) => !v); setPage(0); }}
                    aria-pressed={prodSaleOnly}
                    title="Chỉ hiện sản phẩm có chương trình sale đang chạy"
                    className={`px-3 py-2 rounded-xl border text-xs font-bold transition whitespace-nowrap ${
                        prodSaleOnly ? 'bg-red-500 border-red-500 text-white' : 'bg-white border-slate-200 text-slate-700 hover:border-red-300 hover:text-red-600'
                    }`}
                >
                    🏷️ Đang sale
                </button>
                <button
                    onClick={fetchProducts}
                    disabled={prodLoading}
                    className="px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-bold rounded-xl transition disabled:opacity-50"
                    title="Tải lại"
                >
                    {prodLoading ? '⏳' : '🔄'}
                </button>
            </div>

            {showAdv && (
                <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <select value={prodSize} onChange={(e) => { setProdSize(e.target.value); setPage(0); }}
                        className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs" aria-label="Lọc theo size">
                        <option value="">Mọi size</option>
                        {sizes.map((k) => <option key={k.id} value={k.id}>Size {k.tenKichThuoc}</option>)}
                    </select>
                    <select value={prodMau} onChange={(e) => { setProdMau(e.target.value); setPage(0); }}
                        className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs" aria-label="Lọc theo màu">
                        <option value="">Mọi màu</option>
                        {colors.map((m) => <option key={m.id} value={m.id}>{m.tenMau}</option>)}
                    </select>
                    <div className="flex items-center gap-1.5">
                        <span className="text-xs text-slate-500">Giá bán</span>
                        <MoneyInput value={giaTu} onChange={(e) => setGiaTu(e.target.value)} placeholder="từ"
                            className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs w-28" aria-label="Giá từ" />
                        <span className="text-slate-400">–</span>
                        <MoneyInput value={giaDen} onChange={(e) => setGiaDen(e.target.value)} placeholder="đến"
                            className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs w-28" aria-label="Giá đến" />
                    </div>
                    <span className="text-[11px] text-slate-400">Size + màu + giá phải cùng 1 biến thể</span>
                </div>
            )}
            {coLoc && (
                <div className="flex justify-end -mt-2">
                    <button type="button" onClick={resetLoc} className="text-xs font-bold text-red-600 hover:underline">✕ Xóa toàn bộ bộ lọc</button>
                </div>
            )}

            {/* Lỗi API */}
            {prodError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 text-xs flex items-center gap-2">
                    <span>⚠️</span><span>{prodError}</span>
                    <button onClick={() => setProdError('')} className="ml-auto font-bold hover:text-slate-900">✕</button>
                </div>
            )}

            {/* ── Table ── */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wide">
                        <tr>
                            <th className="px-4 py-3 font-bold w-16">Ảnh</th>
                            <th className="px-4 py-3 font-bold">Tên / Mã</th>
                            <th className="px-4 py-3 font-bold">Thương Hiệu</th>
                            <th className="px-4 py-3 font-bold">Chất Liệu</th>
                            <th className="px-4 py-3 font-bold text-right">Giá Bán</th>
                            <th className="px-4 py-3 font-bold text-center">Tồn Kho</th>
                            <th className="px-4 py-3 font-bold text-center">Trạng Thái</th>
                            <th className="px-4 py-3 font-bold text-center">Hành Động</th>
                        </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/60">

                        {prodLoading && products.length === 0 && (
                            <tr>
                                <td colSpan={COLS} className="px-4 py-12 text-center">
                                    <div className="flex items-center justify-center gap-2 text-slate-500">
                                        <div className="w-4 h-4 border-2 border-[#c6f500] border-t-transparent rounded-full animate-spin" />
                                        <span>Đang tải sản phẩm...</span>
                                    </div>
                                </td>
                            </tr>
                        )}

                        {!prodLoading && filteredProducts.length === 0 && (
                            <tr>
                                <td colSpan={COLS} className="px-4 py-12 text-center text-slate-500">
                                    {products.length === 0
                                        ? 'Chưa có sản phẩm nào. Bấm "+ Thêm Sản Phẩm" để bắt đầu.'
                                        : 'Không có sản phẩm phù hợp với bộ lọc tồn kho.'}
                                </td>
                            </tr>
                        )}

                        {filteredProducts.map((p) => {
                            const name = p.tenSanPham || '—';
                            const brand = brandMap.get(String(p.thuongHieuId)) || 'Chưa có';
                            const chatLieu = chatLieuMap.get(String(p.chatLieuId)) || '—';
                            const stock = p.tongTonKho ?? 0;
                            // Giá nằm ở từng biến thể → hiện khoảng giá các biến thể đang bán (backend tổng hợp)
                            const giaGoc = fmtRange(p.giaMin ?? p.giaBan, p.giaMax);
                            const giaSale = p.giaMinSale != null ? fmtRange(p.giaMinSale, p.giaMaxSale) : null;
                            const chuaGia = Number(p.soBienTheChuaGia || 0);
                            const sale = saleMap[p.id];
                            const imgSrc = toSrc(p.urlAnhChinh ?? p.anhChinhUrl);

                            return (
                                <tr key={p.id} className={`hover:bg-slate-50/40 transition ${p.trangThai ? '' : 'bg-slate-50/60 opacity-60'}`}>
                                    {/* Ảnh */}
                                    <td className="px-4 py-3">
                                        {imgSrc
                                            ? <img src={imgSrc} alt={name} className="w-12 h-12 rounded-xl object-cover bg-slate-50" />
                                            : <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-xl">👟</div>}
                                    </td>

                                    {/* Tên / Mã */}
                                    <td className="px-4 py-3">
                                        <div className="font-bold text-slate-900 line-clamp-1 max-w-[200px]">{name}</div>
                                        <div className="text-slate-500 font-mono mt-0.5">
                                            {p.maSanPham}
                                            {!p.trangThai && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[9px] font-black font-sans">NGỪNG BÁN</span>}
                                        </div>
                                    </td>

                                    {/* Thương hiệu */}
                                    <td className="px-4 py-3">
                                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-bold">{brand}</span>
                                    </td>

                                    {/* Chất liệu */}
                                    <td className="px-4 py-3">
                                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-bold">{chatLieu}</span>
                                    </td>

                                    {/* Giá bán */}
                                    <td className="px-4 py-3 text-right whitespace-nowrap">
                                        {giaGoc == null ? (
                                            <div className="font-bold text-red-500" title="Chưa biến thể nào có giá bán — vào Biến thể để nhập giá">Chưa có giá</div>
                                        ) : giaSale && giaSale !== giaGoc ? (
                                            <>
                                                <div className="font-black text-red-600">{giaSale}</div>
                                                <div className="text-[10px] text-slate-400 line-through">{giaGoc}</div>
                                            </>
                                        ) : (
                                            <div className="font-black text-lime-700">{giaGoc}</div>
                                        )}
                                        {chuaGia > 0 && giaGoc != null && (
                                            <div className="text-[10px] font-bold text-amber-600" title="Biến thể chưa có giá sẽ không bán được">⚠ {chuaGia} biến thể chưa có giá</div>
                                        )}
                                        {sale && (
                                            <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-red-50 text-red-600 border border-red-200 text-[10px] font-black"
                                                  title={sale.tenChuongTrinh + ' — đến ' + new Date(sale.ngayKetThuc).toLocaleString('vi-VN')}>
                                                🏷️ Sale {sale.loaiGiam === 1 ? '−' + Number(sale.giaTriGiam) + '%' : '−' + fmtMoney(sale.giaTriGiam)}
                                            </span>
                                        )}
                                    </td>

                                    {/* Tồn kho */}
                                    <td className="px-4 py-3 text-center">
                                            <span className={`px-2.5 py-1 rounded-lg font-black text-[11px] ${
                                                stock === 0 ? 'bg-red-500/15 text-red-600'
                                                    : stock <= 10 ? 'bg-amber-400/15 text-amber-600'
                                                        : 'bg-[#c6f500]/15 text-lime-700'
                                            }`}>
                                                {stock === 0 ? 'Hết hàng' : `${stock} đôi`}
                                            </span>
                                    </td>

                                    {/* Trạng thái */}
                                    <td className="px-4 py-3 text-center">
                                        <button
                                            onClick={() => handleToggleStatus(p)}
                                            disabled={togglingId === p.id}
                                            className={`relative w-10 h-5 rounded-full transition ${p.trangThai ? 'bg-[#c6f500]' : 'bg-slate-200'}`}
                                        >
    <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
        p.trangThai ? 'translate-x-5' : ''
    }`} />
                                        </button>
                                    </td>

                                    {/* Hành động */}
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-center gap-1.5">
                                            {onXemBienThe && (
                                                <button
                                                    onClick={() => onXemBienThe(p)}
                                                    title="Xem / sửa các biến thể (màu × size) của sản phẩm này"
                                                    className="px-3 py-1.5 bg-slate-50 hover:bg-sky-50 border border-slate-300 hover:border-sky-300 text-sky-700 text-[10px] font-bold rounded-lg transition whitespace-nowrap"
                                                >
                                                    🧩 Biến thể
                                                </button>
                                            )}
                                            {isAdmin && (
                                                <button
                                                    onClick={() => openEdit(p)}
                                                    className="px-3 py-1.5 bg-slate-50 hover:bg-[#c6f500]/10 border border-slate-300 hover:border-[#c6f500]/50 text-lime-700 text-[10px] font-bold rounded-lg transition"
                                                >
                                                    ✏️ Sửa
                                                </button>
                                            )}
                                            {/*{isAdmin && (*/}
                                            {/*    <button*/}
                                            {/*        onClick={() => openDelete(p)}*/}
                                            {/*        className="px-2.5 py-1.5 bg-slate-50 hover:bg-red-500/10 border border-slate-300 hover:border-red-500/40 text-slate-500 hover:text-red-600 text-[10px] font-bold rounded-lg transition"*/}
                                            {/*    >*/}
                                            {/*        🗑️*/}
                                            {/*    </button>*/}
                                            {/*)}*/}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ── Phân trang ── */}
            <Pagination
                page={page}
                totalPages={totalPages}
                pageSize={pageSize}
                loading={prodLoading}
                onPage={setPage}
                onPageSize={(n) => { setPageSize(n); setPage(0); }}
            />

            {/* ── Modal thêm / sửa + quản lý ảnh, biến thể (chỉ ADMIN) ── */}
            {(prodModal === 'add' || prodModal === 'edit') && isAdmin && (
                <ProductForm
                    mode={prodModal}
                    product={selectedProd}
                    brands={brands}
                    danhMucs={danhMucs}
                    xuatXus={xuatXus}
                    chatLieus={chatLieus}
                    onClose={closeModal}
                    onSaved={handleSaved}
                    onChanged={fetchProducts}
                />
            )}

            {/* ── Modal xác nhận xóa (chỉ ADMIN) ── */}
            {prodModal === 'delete' && selectedProd && isAdmin && (
                <ConfirmDeleteModal
                    name={selectedProd.tenSanPham}
                    loading={prodLoading}
                    onCancel={closeModal}
                    onConfirm={handleDeleteProduct}
                />
            )}
        </div>
    );
}