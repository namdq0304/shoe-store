import { useEffect, useState } from 'react';
import { PRICE_RANGES, CATEGORY_ICONS } from '../constants';
import thuocTinhApi from '../../../api/thuocTinhApi';
import kichThuocApi from '../../../api/kichThuocApi';

export default function FilterSidebar({ filters, categories, brands, materials = [] }) {
    const {
        selectedBrands, setSelectedBrands,
        selectedSize, setSelectedSize,
        priceRange, setPriceRange,
        selectedCategory, setSelectedCategory,
        selectedMaterial, setSelectedMaterial,
        onlySale, setOnlySale,
        selectedGiaTri = [], toggleGiaTri,
        resetFilters,
    } = filters;

    // Thuộc tính dùng để lọc của môn đang chọn (+ thuộc tính dùng chung như cổ giày, form chân).
    // Chưa chọn môn → chỉ thuộc tính dùng chung.
    const [thuocTinhs, setThuocTinhs] = useState([]);
    const catId = Number(selectedCategory);
    const validCat = Number.isInteger(catId) && catId > 0;
    useEffect(() => {
        let alive = true;
        thuocTinhApi.getByDanhMuc(validCat ? catId : null, { chiLoc: true })
            .then((res) => { if (alive) setThuocTinhs(Array.isArray(res) ? res.filter((t) => t.giaTris?.length) : []); })
            .catch(() => { if (alive) setThuocTinhs([]); });
        return () => { alive = false; };
    }, [catId, validCat]);
    const isOn = (id) => selectedGiaTri.some((g) => g.id === id);

    // Size lấy từ DB (KICH_THUOC), sắp theo số; lọc theo id
    const [sizes, setSizes] = useState([]);
    useEffect(() => {
        kichThuocApi.getAll()
            .then((res) => setSizes((Array.isArray(res) ? res : [])
                .sort((a, b) => parseFloat(a.tenKichThuoc) - parseFloat(b.tenKichThuoc))))
            .catch(() => setSizes([]));
    }, []);

    const toggleBrand = (b, checked) => {
        setSelectedBrands(checked ? [...selectedBrands, b] : selectedBrands.filter((x) => x !== b));
    }

    const labelCls = 'flex items-center space-x-2 text-xs text-slate-500 py-1 lg:py-0 mb-1 lg:mb-1.5 cursor-pointer hover:text-slate-800 transition';
     const getName = (item) =>
        item?.tenDanhMuc ?? item?.tenThuongHieu ?? item?.tenChatLieu ?? item?.ten ?? item?.name ?? '';
    return (
        <div className="bg-white border border-slate-200 rounded-3xl p-5 space-y-6 h-fit shadow-sm">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <span className="font-black text-sm text-slate-900 uppercase">Bộ Lọc Tìm Kiếm</span>
                <button onClick={resetFilters} className="text-[11px] text-indigo-600 hover:underline font-bold">Xóa lọc</button>
            </div>

            <label className={labelCls}>
                <input type="checkbox" checked={onlySale} onChange={(e) => setOnlySale(e.target.checked)} className="accent-indigo-600" />
                <span className="font-bold text-red-500">🔥 Chỉ hiện hàng đang sale</span>
            </label>

            <div>
                <label className="text-xs font-bold text-slate-600 block mb-2">Môn Thể Thao</label>
                <label className={labelCls}>
                    <input type="radio" name="store-category" checked={!selectedCategory} onChange={() => setSelectedCategory(null)} className="accent-indigo-600" />
                    <span>Tất cả môn</span>
                </label>
                {categories.map((c) => (
                    <label key={c.id} className={labelCls}>
                        <input type="radio" name="store-category" checked={selectedCategory === c.id} onChange={() => setSelectedCategory(c.id)} className="accent-indigo-600" />
                        <span>{CATEGORY_ICONS[c.maDanhMuc] ? `${CATEGORY_ICONS[c.maDanhMuc]} ` : ''}{c.tenDanhMuc}</span>
                    </label>
                ))}
            </div>

            {/* Thuộc tính theo môn: loại đinh, mặt đường, độ đệm, cổ giày... */}
            {thuocTinhs.map((t) => (
                <div key={t.id}>
                    <label className="text-xs font-bold text-slate-600 block mb-2">{t.tenThuocTinh}</label>
                    <div className="flex flex-wrap gap-1.5">
                        {t.giaTris.map((g) => {
                            const on = isOn(g.id);
                            return (
                                <button
                                    key={g.id}
                                    type="button"
                                    title={g.moTa || ''}
                                    aria-pressed={on}
                                    onClick={() => toggleGiaTri({ id: g.id, thuocTinhId: t.id, label: g.giaTri })}
                                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border text-left transition ${
                                        on ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-indigo-400'
                                    }`}
                                >
                                    {g.giaTri}
                                </button>
                            );
                        })}
                    </div>
                </div>
            ))}

            <div>
                <label className="text-xs font-bold text-slate-600 block mb-2">Thương Hiệu</label>
                {brands.map((b) => {
                    const id = Number(b.id);
                    const checked = selectedBrands.some((x) => Number(x) === id);
                    return (
                        <label key={b.id} className="flex items-center gap-2 text-xs text-slate-600 py-1 lg:py-0.5 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                    setSelectedBrands(
                                        checked
                                            ? selectedBrands.filter((x) => Number(x) !== id)
                                            : [...selectedBrands, id]
                                    );
                                }}
                            />
                            {getName(b)}
                        </label>
                    );
                })}
            </div>

            <div>
                <label className="text-xs font-bold text-slate-600 block mb-2">Kích Cỡ Giày (EU)</label>
                <div className="grid grid-cols-4 lg:grid-cols-3 gap-1.5">
                    {sizes.map((s) => (
                        <button
                            key={s.id}
                            type="button"
                            aria-pressed={selectedSize === s.id}
                            onClick={() => setSelectedSize(selectedSize === s.id ? null : s.id)}
                            className={`py-2 lg:py-1.5 rounded-lg text-xs font-bold border transition ${
                                selectedSize === s.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-indigo-400'
                            }`}
                        >
                            {s.tenKichThuoc}
                        </button>
                    ))}
                </div>
            </div>

            {materials.length > 0 && (
                <div>
                    <label className="text-xs font-bold text-slate-600 block mb-2">Chất Liệu</label>
                    <select
                        value={selectedMaterial ?? ''}
                        onChange={(e) => setSelectedMaterial(e.target.value ? Number(e.target.value) : null)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-indigo-400"
                    >
                        <option value="">Tất cả chất liệu</option>
                        {materials.map((m) => <option key={m.id} value={m.id}>{m.tenChatLieu}</option>)}
                    </select>
                </div>
            )}

            <div>
                <label className="text-xs font-bold text-slate-600 block mb-2">Khoảng Giá</label>
                {PRICE_RANGES.map((item) => (
                    <label key={item.id} className={labelCls}>
                        <input type="radio" name="store-price-opt" checked={priceRange === item.id} onChange={() => setPriceRange(item.id)} className="accent-indigo-600" />
                        <span>{item.label}</span>
                    </label>
                ))}
            </div>
        </div>
    );
}