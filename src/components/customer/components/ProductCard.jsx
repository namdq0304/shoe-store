import { useNavigate } from 'react-router-dom';
import { formatVND, toSrc } from '../utils';
import { useAuthStore } from '../../../store';

export default function ProductCard({ product, onSelect, showSaleBadge = false, onAddToCart }) {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);

  const handleClick = () => {
    // Nếu có id thật từ backend → navigate đến trang chi tiết
    if (product?.id) {
      navigate(`/san-pham/${product.id}`);
    } else if (onSelect) {
      // Fallback cho mock data không có id chuẩn
      onSelect(product);
    }
  };

  const handleAddToCart = (e) => {
    e.stopPropagation();
    // Khách vãng lai vẫn thêm được vào giỏ — chỉ cần đăng nhập khi đặt hàng
    if (onAddToCart) {
      onAddToCart(product);
      return;
    }

    // Với sản phẩm giày cần chọn size & màu sắc trước khi thêm,
    // điều hướng vào trang chi tiết để khách chọn size
    if (product?.id) {
      navigate(`/san-pham/${product.id}`);
    } else if (onSelect) {
      onSelect(product);
    }
  };

  const imgSrc = product?.urlAnhChinh ?? product?.image ?? '';
  const name   = product?.tenSanPham  ?? product?.name  ?? '';
  const brand  = product?.brand       ?? '';
  const price  = product?.giaBan      ?? product?.price ?? 0;
  const orig   = product?.giaGoc      ?? product?.originalPrice ?? 0;
  const isSale = product?.flashSale   ?? product?.isFlashSale   ?? false;

  const discountPct = Number(orig) > Number(price) && Number(orig) > 0
    ? Math.round((1 - Number(price) / Number(orig)) * 100)
    : 0;

  return (
    <div
      className="bg-white border border-slate-200 rounded-xl sm:rounded-2xl overflow-hidden hover:border-indigo-300 hover:shadow-md sm:hover:-translate-y-0.5 transition-all duration-200 flex flex-col cursor-pointer group"
      onClick={handleClick}
    >
      {/* Ảnh */}
      <div className="relative aspect-square bg-slate-100 overflow-hidden">
        {imgSrc ? (
          <img
            src={toSrc(imgSrc)}
            alt={name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-200 text-4xl">👟</div>
        )}

        {showSaleBadge && isSale && (
          <span className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 bg-red-500 text-white text-[9px] sm:text-[10px] font-black px-1.5 sm:px-2 py-0.5 rounded-full">
            🔥 SALE
          </span>
        )}
        {discountPct > 0 && !isSale && (
          <span className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 bg-indigo-600 text-white text-[9px] sm:text-[10px] font-black px-1.5 sm:px-2 py-0.5 rounded-full">
            −{discountPct}%
          </span>
        )}
      </div>

      {/* Thông tin */}
      <div className="p-2.5 sm:p-3.5 flex flex-col flex-1">
        <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">{brand}</span>
        <h3 className="font-bold text-xs text-slate-800 line-clamp-2 leading-snug min-h-[2.5em] mt-0.5 flex-1 group-hover:text-indigo-600 transition-colors">
          {name}
        </h3>
        <div className="flex items-center justify-between mt-2 sm:mt-3 pt-2 sm:pt-2.5 border-t border-slate-100 gap-1.5">
          <div className="min-w-0 flex-1">
            <span className="block font-black text-[13px] sm:text-sm text-amber-600 truncate">{formatVND(price)}</span>
            {Number(orig) > Number(price) && (
              <span className="block text-[10px] text-slate-400 line-through">{formatVND(orig)}</span>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {/* Nút thêm vào giỏ hàng ngay trên card */}
            <button
              type="button"
              onClick={handleAddToCart}
              title="Thêm vào giỏ hàng"
              aria-label="Thêm vào giỏ hàng"
              className="w-8 h-8 sm:w-auto sm:h-auto sm:px-2.5 sm:py-1.5 justify-center rounded-xl bg-indigo-50 hover:bg-indigo-600 text-indigo-600 hover:text-white text-xs font-bold transition flex items-center gap-1 shadow-sm"
            >
              <span>🛒</span>
              <span className="hidden sm:inline">Thêm</span>
            </button>

            <span className="hidden sm:inline-block px-2.5 py-1.5 rounded-xl bg-slate-100 group-hover:bg-slate-200 text-xs font-bold transition text-slate-700">
              Xem
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
