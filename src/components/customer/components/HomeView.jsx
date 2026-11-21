import { HERO_SLIDES, USP_ITEMS, CATEGORY_ICONS } from '../constants';
import { INITIAL_PRODUCTS } from '../../../data/mockData';
import HeroSlider from './HeroSlider';
import { useEffect, useState } from 'react';
import bannerApi from '../../../api/bannerApi';
import { bannerToSlide } from '../../bannerPresets';
import ProductCard from './ProductCard';

// Màu ô theo môn (mã DANH_MUC.ma_danh_muc); môn mới chưa có màu → màu mặc định
const SPORT_STYLE = {
  BONG_DA:  'from-emerald-500 to-green-700',
  BONG_RO:  'from-orange-500 to-red-600',
  CAU_LONG: 'from-sky-400 to-cyan-600',
  CHAY_BO:  'from-indigo-500 to-violet-600',
  GYM:      'from-slate-600 to-slate-900',
  SNEAKER:  'from-fuchsia-500 to-pink-600',
};
const DEFAULT_SPORT_STYLE = 'from-slate-500 to-slate-700';

// Lối tắt phụ theo đối tượng
const QUICK_FILTERS = [
  { label: 'Nam', filter: { gender: 'nam' } },
  { label: 'Nữ', filter: { gender: 'nu' } },
  { label: 'Trẻ em', filter: { gender: 'tre-em' } },
  { label: '🔥 Đang sale', filter: { sale: true } },
];

function SectionHeader({ title, onViewAll, count }) {
  return (
    <div className="flex justify-between items-center mb-6">
      <h2 className="text-xl font-black uppercase text-slate-900 flex items-center space-x-2">
        <span className="text-violet-500">⚡</span>
        <span>{title}</span>
      </h2>
      <button onClick={onViewAll} className="text-xs text-indigo-600 hover:underline font-bold">
        Xem tất cả{count ? ` (${count} mẫu)` : ''} ➔
      </button>
    </div>
  );
}

/**
 * Chuẩn hoá sản phẩm từ backend (field tiếng Việt) sang format
 * mà ProductCard đang dùng (field tiếng Anh của mock data).
 * Khi backend đã trả đúng field ProductCard cần, hàm này có thể bỏ đi.
 */
export function normalizeProduct(p) {
  if (!p) return p;
  return {
    ...p,
    // ProductCard dùng p.name, p.price, p.image, p.brand, p.isFlashSale
    name:       p.tenSanPham   ?? p.name,
    price:      Number(p.giaBan ?? p.price ?? 0),
    image:      p.urlAnhChinh  ?? p.image  ?? '',
    brand:      p.tenThuongHieu ?? p.brand ?? '',
    isFlashSale: p.flashSale   ?? p.isFlashSale ?? false,
    originalPrice: Number(p.giaGoc ?? p.originalPrice ?? 0),
    // Thêm tongBan để hiển thị số lượng bán nếu muốn
    tongBan:    p.tongBan      ?? 0,
  };
}

export default function HomeView({ onNavigate, onSelectProduct, hotProducts = [], hotLoading = false ,
                                     products,
                                     loading,
                                     categories = [],
                                     brands = [],
                                 }) {
  // Fallback về mock data nếu backend chưa trả về
  const hot    = hotProducts.map(normalizeProduct);
  // Flash sale: ưu tiên từ hot (đã sắp xếp bán chạy), lọc những cái có isFlashSale
  const flashSale = hot.filter((p) => p.isFlashSale).slice(0, 4);

  const goAll = () => onNavigate({ filter: {} });

  // Banner do admin quản lý; server lỗi / chưa có banner nào → dùng banner mẫu
  const [slides, setSlides] = useState(null);
  useEffect(() => {
    let alive = true;
    bannerApi.getPublic()
      .then((list) => { if (alive) setSlides(Array.isArray(list) && list.length ? list.map(bannerToSlide) : HERO_SLIDES); })
      .catch(() => { if (alive) setSlides(HERO_SLIDES); });
    return () => { alive = false; };
  }, []);

  return (
    <div className="space-y-12">
      {slides
        ? <HeroSlider slides={slides} onNavigate={onNavigate} />
        : <div className="min-h-[360px] rounded-3xl bg-slate-200 animate-pulse" aria-label="Đang tải banner" />}

      {/* Cam kết */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {USP_ITEMS.map((u) => (
          <div key={u.title} className="bg-white border border-slate-200 rounded-2xl p-4 flex items-start space-x-3">
            <span className="text-xl">{u.icon}</span>
            <div>
              <div className="text-xs font-black text-slate-800">{u.title}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">{u.desc}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Mua theo môn — danh mục lấy từ DB */}
      {categories.length > 0 && (
        <div>
          <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
            <h2 className="text-xl font-black uppercase text-slate-900">Mua Theo Môn</h2>
            <div className="flex flex-wrap gap-2">
              {QUICK_FILTERS.map((q) => (
                <button
                  key={q.label}
                  onClick={() => onNavigate({ filter: q.filter })}
                  className="px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:border-indigo-400 hover:text-indigo-600 transition"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => onNavigate({ filter: { category: c.id } })}
                title={c.moTa || ''}
                className={`bg-gradient-to-br ${SPORT_STYLE[c.maDanhMuc] || DEFAULT_SPORT_STYLE} text-white rounded-2xl p-4 text-left hover:shadow-lg hover:-translate-y-0.5 transition`}
              >
                <div className="text-3xl" aria-hidden="true">{CATEGORY_ICONS[c.maDanhMuc] || '👟'}</div>
                <div className="mt-3 font-black uppercase text-sm leading-tight">{c.tenDanhMuc}</div>
                <div className="text-[11px] text-white/80 mt-1">Xem ngay ➔</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Thương hiệu — lấy từ DB */}
      {brands.length > 0 && (
      <div>
        <h2 className="text-xl font-black uppercase text-slate-900 mb-4">Thương Hiệu</h2>
        <div className="flex flex-wrap gap-3">
          {brands.map((b) => (
            <button
              key={b.id}
              onClick={() => onNavigate({ filter: { brand: b.tenThuongHieu } })}
              className="px-6 py-3 bg-white border border-slate-200 rounded-2xl text-sm font-black italic text-slate-700 hover:border-indigo-400 hover:text-indigo-600 transition"
            >
              {b.tenThuongHieu}
            </button>
          ))}
        </div>
      </div>
      )}

      {/* Flash Sale */}
      {/*{flashSale.length > 0 && (*/}
      {/*  <div>*/}
      {/*    <SectionHeader title="Flash Sale 🔥" onViewAll={() => onNavigate({ filter: { sale: true } })} />*/}
      {/*    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">*/}
      {/*      {flashSale.map((p) => (*/}
      {/*        <ProductCard key={p.id} product={p} onSelect={onSelectProduct} showSaleBadge />*/}
      {/*      ))}*/}
      {/*    </div>*/}
      {/*  </div>*/}
      {/*)}*/}

      {/* Sản phẩm hot — xếp theo lượt bán */}
      <div>
        <SectionHeader title="Sản Phẩm Đang Hot" onViewAll={goAll} count={hot.length} />

        {hotLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-2xl overflow-hidden animate-pulse">
                <div className="aspect-square bg-slate-100" />
                <div className="p-3 space-y-2">
                  <div className="h-3 bg-slate-100 rounded w-3/4" />
                  <div className="h-3 bg-slate-100 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {hot.map((p) => (
              <ProductCard key={p.id} product={p} onSelect={onSelectProduct} showSaleBadge />
            ))}
          </div>
        )}
      </div>

        {/* Sản phẩm mới nhất */}
        <div>
            <SectionHeader title="Sản Phẩm Mới Nhất" onViewAll={goAll} count={products?.length} />

            {loading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                    {Array.from({ length: 8 }).map((_, i) => (
                        <div key={i} className="bg-white border border-slate-200 rounded-2xl overflow-hidden animate-pulse">
                            <div className="aspect-square bg-slate-100" />
                            <div className="p-3 space-y-2">
                                <div className="h-3 bg-slate-100 rounded w-3/4" />
                                <div className="h-3 bg-slate-100 rounded w-1/2" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                    {(products ?? []).slice(0, 12).map(normalizeProduct).map((p) => (
                        <ProductCard key={p.id} product={p} onSelect={onSelectProduct} />
                    ))}
                </div>
            )}
        </div>
    </div>
  );
}
