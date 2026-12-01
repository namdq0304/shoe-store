import { useState, useEffect } from 'react';
import FilterSidebar from './FilterSidebar';
import ProductCard from './ProductCard';
import useProducts from '../hooks/useProducts';
import useMenuData from '../hooks/useMenuData';
import { GENDERS, SORT_OPTIONS } from '../constants';
import {normalizeProduct} from "./HomeView.jsx";

// Điều chỉnh các map này cho khớp constants/DB của bạn
// Khớp SAN_PHAM.gioi_tinh: 0 nam, 1 nữ, 2 unisex (hiện cả khi lọc nam/nữ), 3 trẻ em
const GENDER_TO_API = { nam: 0, nu: 1, 'tre-em': 3 };
// Khớp PRICE_RANGES trong constants
const PRICE_TO_API = {
    'under-2m': { max: 1999999 },
    '2m-4m':    { min: 2000000, max: 4000000 },
    'over-4m':  { min: 4000001 },
};
const SORT_TO_API = {
    newest:       'newest',
    'price-asc':  'price_asc',
    'price-desc': 'price_desc',
};

const getName = (item) =>
    item?.tenDanhMuc ?? item?.tenThuongHieu ?? item?.tenChatLieu ?? item?.ten ?? item?.name ?? '';

const toBrandIds = (selectedBrands = [], brands = []) => {
    const ids = (selectedBrands || [])
        .map((b) => {
            if (typeof b === 'number' && Number.isFinite(b)) return b;
            const n = Number(b);
            if (Number.isInteger(n) && n > 0) return n;
            const name = String(b ?? '').trim().toLowerCase();
            const found = brands.find((x) => getName(x).toLowerCase() === name);
            return found?.id != null ? Number(found.id) : null;
        })
        .filter((id) => Number.isInteger(id) && id > 0);
    return [...new Set(ids)];
};

export function buildProductParams({
                                       selectedGender, selectedCategory, selectedBrands = [], selectedMaterial,
                                       onlySale, searchQuery, sortBy, brands = [],
                                       selectedGiaTri = [],
                                       selectedSize, priceRange,
                                   }) {
    const price = PRICE_TO_API[priceRange] || {};
    const brandIds = toBrandIds(selectedBrands, brands);
    return {
        q:            searchQuery?.trim() || '',
        gioiTinh:     GENDER_TO_API[selectedGender] ?? null,
        danhMucId:    selectedCategory   ?? null,
        // Gửi toàn bộ mảng id — serialize thành ?thuongHieuId=1&thuongHieuId=2
        thuongHieuId: brandIds.length > 0 ? brandIds : null,
        chatLieuId:   selectedMaterial   ?? null,
        kichThuocId:  selectedSize       ?? null,
        minPrice:     price.min ?? null,
        maxPrice:     price.max ?? null,
        // Thuộc tính theo môn: ?giaTriId=3&giaTriId=9 (cùng thuộc tính = HOẶC, khác thuộc tính = VÀ)
        giaTriId:     selectedGiaTri.length > 0 ? selectedGiaTri.map((g) => g.id) : null,
        onSale:       !!onlySale,
        sort:         SORT_TO_API[sortBy] ?? 'newest',
    };
}

const nameById = (list, id, fallback) => {
    const found = list.find((x) => Number(x.id) === Number(id));
    return found ? getName(found) : fallback;
};

function useDebounce(value, delay = 400) {
    const [v, setV] = useState(value);
    useEffect(() => {
        const t = setTimeout(() => setV(value), delay);
        return () => clearTimeout(t);
    }, [value, delay]);
    return v;
}

export default function CatalogView({ filters, menuData, onSelectProduct }) {
    const {
        selectedGender, setSelectedGender,
        selectedCategory, setSelectedCategory,
        selectedBrands, setSelectedBrands,
        selectedMaterial, setSelectedMaterial,
        onlySale, setOnlySale,
        searchQuery, setSearchQuery,
        sortBy, setSortBy,
    } = filters;

    // Ưu tiên menuData do cha truyền xuống (tránh gọi API trùng); không có thì tự tải
    const own = useMenuData();
    const { categories = [], brands = [], materials = [] } = menuData ?? own;

    const debouncedQuery = useDebounce(searchQuery);
    const { products, loading, error, pagination, loadPage } = useProducts(
        buildProductParams({ ...filters, searchQuery: debouncedQuery, brands }),
        { withHot: false }
    );
    const list = products.map(normalizeProduct);

    // Mobile: bộ lọc mở dạng panel trượt từ dưới lên thay vì chiếm cả màn hình phía trên lưới sản phẩm
    const [showFilter, setShowFilter] = useState(false);
    useEffect(() => {
        if (!showFilter) return undefined;
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKey = (e) => { if (e.key === 'Escape') setShowFilter(false); };
        window.addEventListener('keydown', onKey);
        return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
    }, [showFilter]);

    const currentGender = selectedGender || 'all';
    const genderLabel = GENDERS.find((g) => g.id === currentGender)?.label;
    const title = selectedGender ? `Giày ${genderLabel}` : 'Tất cả giày';

    // Chip bộ lọc đang bật (tên lấy từ menu theo id)
    const chips = [];
    if (selectedCategory) {
        chips.push({
            key: 'category',
            label: nameById(categories, selectedCategory, `Danh mục #${selectedCategory}`),
            onRemove: () => setSelectedCategory(null),
        });
    }
    selectedBrands.forEach((id) =>
        chips.push({
            key: `brand-${id}`,
            label: nameById(brands, id, `Thương hiệu #${id}`),
            onRemove: () => setSelectedBrands(selectedBrands.filter((x) => Number(x) !== Number(id))),
        })
    );
    if (selectedMaterial) {
        chips.push({
            key: 'material',
            label: `Chất liệu: ${nameById(materials, selectedMaterial, `#${selectedMaterial}`)}`,
            onRemove: () => setSelectedMaterial(null),
        });
    }
    (filters.selectedGiaTri || []).forEach((g) =>
        chips.push({ key: `gt-${g.id}`, label: g.label, onRemove: () => filters.toggleGiaTri(g) })
    );
    if (onlySale) chips.push({ key: 'sale', label: 'Đang sale', onRemove: () => setOnlySale(false) });
    if (searchQuery.trim()) chips.push({ key: 'q', label: `“${searchQuery}”`, onRemove: () => setSearchQuery('') });
    const soBoLoc = chips.filter((x) => x.key !== 'q').length
        + (filters.selectedSize ? 1 : 0)
        + (filters.priceRange && filters.priceRange !== 'all' ? 1 : 0);

    return (
        <div className="space-y-4 sm:space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
                <div className="flex items-end justify-between gap-3">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-black uppercase text-slate-900">{title}</h1>
                        <p className="text-xs text-slate-500 mt-1">
                            Tìm thấy <b className="text-slate-900">{pagination.totalElements}</b> sản phẩm
                        </p>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-3">
                    {/* Giới tính: mobile chia đều cả hàng */}
                    <div className="grid grid-cols-4 sm:flex bg-white border border-slate-200 rounded-xl p-1">
                        {GENDERS.map((g) => (
                            <button
                                key={g.id}
                                onClick={() => setSelectedGender(g.id === 'all' ? null : g.id)}
                                className={`px-2 sm:px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                                    currentGender === g.id ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                {g.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex gap-2">
                        {/* Nút mở bộ lọc — chỉ mobile/tablet */}
                        <button
                            type="button"
                            onClick={() => setShowFilter(true)}
                            className="lg:hidden flex-1 inline-flex items-center justify-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 active:bg-slate-50"
                        >
                            <span aria-hidden="true">⚙️</span> Bộ lọc
                            {soBoLoc > 0 && <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] leading-[18px]">{soBoLoc}</span>}
                        </button>
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            aria-label="Sắp xếp sản phẩm"
                            className="flex-1 sm:flex-none bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:border-indigo-400"
                        >
                            {SORT_OPTIONS.map((o) => (
                                <option key={o.id} value={o.id}>{o.label}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {chips.length > 0 && (
                <div className="flex sm:flex-wrap items-center gap-2 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {chips.map((c) => (
                        <span key={c.key} className="shrink-0 whitespace-nowrap inline-flex items-center space-x-1.5 pl-3 pr-2 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-bold">
              <span>{c.label}</span>
              <button onClick={c.onRemove} aria-label={`Bỏ lọc ${c.label}`} className="hover:text-red-500">✕</button>
            </span>
                    ))}
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                <div className="hidden lg:block">
                    <FilterSidebar filters={filters} categories={categories} brands={brands} materials={materials} />
                </div>

                {showFilter && (
                    <div className="lg:hidden fixed inset-0 z-50 flex items-end" role="dialog" aria-modal="true" aria-label="Bộ lọc sản phẩm">
                        <div className="absolute inset-0 bg-slate-900/50" onClick={() => setShowFilter(false)} />
                        <div className="relative w-full max-h-[85dvh] flex flex-col bg-slate-50 rounded-t-3xl shadow-2xl">
                            <div className="flex items-center justify-between px-5 pt-3 pb-2">
                                <span className="mx-auto absolute left-1/2 -translate-x-1/2 top-1.5 w-10 h-1 rounded-full bg-slate-300" aria-hidden="true" />
                                <span className="font-black text-sm text-slate-900 uppercase">Bộ lọc</span>
                                <button onClick={() => setShowFilter(false)} aria-label="Đóng bộ lọc" className="w-9 h-9 -mr-2 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-200 font-bold">✕</button>
                            </div>
                            <div className="flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
                                <FilterSidebar filters={filters} categories={categories} brands={brands} materials={materials} />
                            </div>
                            <div className="p-3 border-t border-slate-200 bg-white">
                                <button onClick={() => setShowFilter(false)}
                                    className="w-full py-3 rounded-xl bg-indigo-600 text-white text-sm font-black active:bg-indigo-700">
                                    Xem {pagination.totalElements} sản phẩm
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                <div className="lg:col-span-3">
                    {error ? (
                        <div className="py-16 text-center text-red-500 text-xs bg-white rounded-2xl border border-slate-200">{error}</div>
                    ) : loading ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-6">
                            {Array.from({ length: 6 }).map((_, i) => (
                                <div key={i} className="bg-white border border-slate-200 rounded-2xl overflow-hidden animate-pulse">
                                    <div className="aspect-square bg-slate-100" />
                                    <div className="p-3 space-y-2">
                                        <div className="h-3 bg-slate-100 rounded w-3/4" />
                                        <div className="h-3 bg-slate-100 rounded w-1/2" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : list.length === 0 ? (
                        <div className="py-16 text-center text-slate-400 text-xs bg-white rounded-2xl border border-slate-200">
                            Không tìm thấy sản phẩm phù hợp. Hãy thử gỡ bớt bộ lọc.
                        </div>
                    ) : (
                        <>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-6">
                                {list.map((p) => (
                                    <ProductCard key={p.id} product={p} onSelect={onSelectProduct} showSaleBadge />
                                ))}
                            </div>

                            {pagination.totalPages > 1 && (
                                <div className="flex justify-center items-center gap-2 sm:gap-3 mt-6 sm:mt-8">
                                    <button
                                        disabled={pagination.page === 0}
                                        onClick={() => loadPage(pagination.page - 1)}
                                        className="px-4 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl disabled:opacity-40"
                                    >← Trước</button>
                                    <span className="text-xs font-bold text-slate-600">
                    Trang {pagination.page + 1} / {pagination.totalPages}
                  </span>
                                    <button
                                        disabled={pagination.page + 1 >= pagination.totalPages}
                                        onClick={() => loadPage(pagination.page + 1)}
                                        className="px-4 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl disabled:opacity-40"
                                    >Sau →</button>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}