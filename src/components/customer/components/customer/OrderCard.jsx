import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import donHangApi from '../../../../api/donHangApi';
import { formatVND } from '../../utils';
import ReviewOrderModal from '../reviews/ReviewOrderModal';
import OrderTimeline from '../../../OrderTimeline';

/** Cùng quy tắc lọc với hooks/useOrders.js ('Đã giao' khớp mọi trạng thái bắt đầu bằng "Đã giao"). */
export const matchOrderFilter = (order, filterId) => {
  if (filterId === 'all') return true;
  if (filterId === 'Đã giao') return (order.status || '').includes('Đã giao');
  return order.status === filterId;
};

const STATUS_STYLES = [
  { test: (s) => s === 'Chờ thanh toán', icon: '💳', cls: 'bg-rose-50 text-rose-700 border-rose-200', hint: 'Đơn đang chờ bạn thanh toán' },
  { test: (s) => s === 'Chờ xác nhận', icon: '⏳', cls: 'bg-amber-50 text-amber-700 border-amber-200', hint: 'Shop đang xác nhận đơn hàng' },
  { test: (s) => s === 'Đang chuẩn bị', icon: '📦', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200', hint: 'Shop đã xác nhận, đang đóng gói' },
  { test: (s) => typeof s === 'string' && s.startsWith('Giao thất bại'), icon: '⚠️', cls: 'bg-orange-50 text-orange-700 border-orange-200', hint: 'Giao hàng không thành công, đơn đã được hoàn về shop' },
  { test: (s) => s.includes('Đang giao'), icon: '🚚', cls: 'bg-sky-50 text-sky-700 border-sky-200', hint: 'Đơn hàng đang trên đường giao tới bạn' },
  { test: (s) => s.includes('Đã giao'), icon: '✅', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', hint: 'Giao hàng thành công' },
  { test: (s) => s === 'Đã hủy', icon: '✕', cls: 'bg-red-50 text-red-600 border-red-200', hint: 'Đơn hàng đã bị hủy' },
];
const DEFAULT_STYLE = { icon: '•', cls: 'bg-slate-50 text-slate-600 border-slate-200', hint: '' };

export const orderStatusStyle = (status = '') => STATUS_STYLES.find((x) => x.test(status)) || DEFAULT_STYLE;

const MAX_ITEMS_SHOWN = 2;

export default function OrderCard({ order, onView, onEdit, onCancel }) {
  const navigate = useNavigate();
  const choThanhToan = order.status === 'Chờ thanh toán';
  const laVietQr = /vietqr|chuyển khoản/i.test(order.paymentMethod || '');
  const canModify = order.status === 'Chờ xác nhận' || choThanhToan;
  const [showPay, setShowPay] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');
  const [showReview, setShowReview] = useState(false);
  const [showHistory, setShowHistory] = useState(false); // mở lịch sử trạng thái ngay trên thẻ
  const daGiao = order.trangThai === 5; // Hoàn thành → được đánh giá (như Shopee)

  // VietQR đang dùng → mở lại trang QR; còn lại tạo giao dịch mới (link VNPay mới / QR mới)
  const payWith = async (pt) => {
    if (pt === 'VIETQR' && laVietQr) { navigate(`/thanh-toan/chuyen-khoan/${order.dbId}`); return; }
    setPaying(true); setPayError('');
    try {
      const r = await donHangApi.thanhToanLai(order.dbId, pt);
      if (r?.paymentUrl) { window.location.assign(r.paymentUrl); return; }
      navigate(`/thanh-toan/chuyen-khoan/${order.dbId}`, { state: { thanhToan: r, donHang: { maHoaDon: order.id } } });
    } catch (e) {
      setPayError(e.message || 'Không tạo được giao dịch thanh toán');
    } finally {
      setPaying(false);
    }
  };
  const st = orderStatusStyle(order.status);
  const items = order.items || [];
  const shown = items.slice(0, MAX_ITEMS_SHOWN);
  const hidden = items.length - shown.length;
  const totalQty = items.reduce((s, i) => s + (Number(i.qty) || 0), 0);

  return (
    <article className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden text-xs hover:border-indigo-200 hover:shadow-md transition">
      {/* Đầu thẻ: mã đơn + ngày | trạng thái */}
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-slate-50/70 border-b border-slate-100">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono font-black text-indigo-600">#{order.id}</span>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500 truncate">{order.date}</span>
        </div>
        <div className="flex items-center gap-2">
          {st.hint && <span className="hidden sm:inline text-[11px] text-slate-400">{st.hint}</span>}
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold ${st.cls}`}>
            <span aria-hidden="true">{st.icon}</span>
            {order.status}
          </span>
        </div>
      </header>

      {/* Tiến trình đơn hàng (inline) + lịch sử trạng thái thu gọn */}
      <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-slate-100">
        <OrderTimeline lichSu={order.lichSu} trangThai={order.trangThai} online={order.online !== false} compact showList={false} />
        {(order.lichSu || []).length > 0 && (
          <>
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              aria-expanded={showHistory}
              className="mt-2 w-full text-center text-[11px] font-bold text-indigo-600 hover:text-indigo-800"
            >
              {showHistory ? 'Ẩn lịch sử trạng thái ▴' : `Lịch sử trạng thái (${order.lichSu.length}) ▾`}
            </button>
            {showHistory && (
              <div className="mt-2 rounded-xl bg-slate-50 border border-slate-100 p-3">
                <OrderTimeline lichSu={order.lichSu} trangThai={order.trangThai} compact showSteps={false} />
              </div>
            )}
          </>
        )}
      </div>

      {/* Danh sách sản phẩm — bấm 1 sản phẩm → trang chi tiết sản phẩm */}
      <div className="divide-y divide-slate-100">
        {shown.map((it, idx) => (
          <button
            type="button"
            key={`${it.name}-${it.size}-${idx}`}
            onClick={() => (it.productId ? navigate(`/san-pham/${it.productId}`) : onView(order))}
            className="group w-full text-left flex items-center gap-3 px-4 sm:px-5 py-3 hover:bg-slate-50/70 transition"
            title={it.productId ? 'Xem chi tiết sản phẩm' : 'Xem chi tiết đơn hàng'}
          >
            <div className="w-16 h-16 shrink-0 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
              {it.image || (idx === 0 && order.image) ? (
                <img src={it.image || order.image} alt={it.name} className="w-full h-full object-cover" loading="lazy" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-2xl text-slate-300">👟</div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm text-slate-900 line-clamp-1 group-hover:text-indigo-600 group-hover:underline">{it.name}</p>
              {it.code && <p className="font-mono text-[10px] text-slate-400">Mã SP: {it.code}</p>}
              <p className="text-slate-500 mt-0.5">
                Phân loại: Size {it.size}{it.color ? ` · ${it.color}` : ''}
              </p>
              <p className="text-slate-500">x{it.qty}</p>
            </div>
            <span className="font-bold text-slate-800 whitespace-nowrap">{formatVND(it.price)}</span>
          </button>
        ))}
        {hidden > 0 && (
          <button type="button" onClick={() => onView(order)}
            className="w-full px-4 sm:px-5 py-2 text-center text-[11px] font-bold text-slate-500 hover:bg-slate-50 hover:text-indigo-600">
            Xem thêm {hidden} sản phẩm khác ▾
          </button>
        )}
      </div>

      {/* Chân thẻ: người nhận + tổng tiền + thao tác */}
      <footer className="px-4 sm:px-5 py-3.5 border-t border-slate-100 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-[11px] text-slate-500 min-w-0 break-words">
            📍 <b className="text-slate-700">{order.recipientName}</b> · {order.phone} · {order.address}
          </p>
          <p className="shrink-0 text-right">
            <span className="text-slate-500">Thành tiền ({totalQty} sản phẩm): </span>
            <span className="text-base font-black text-amber-600">{formatVND(order.total)}</span>
          </p>
        </div>

        {order.cancelReason && (
          <p className="px-3 py-2 rounded-xl bg-red-50 border border-red-100 text-[11px] text-red-600">
            Lý do hủy: {order.cancelReason}
          </p>
        )}

        {/* Đơn chờ thanh toán: chọn cách trả (VNPay / VietQR) — có thể đổi phương thức */}
        {choThanhToan && showPay && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
            <p className="font-bold text-rose-800">Chọn cách thanh toán đơn #{order.id} — {formatVND(order.total)}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={paying} onClick={() => payWith('VNPAY')}
                className="px-4 py-2 rounded-xl bg-white border border-rose-200 font-bold text-slate-800 hover:border-rose-400 disabled:opacity-50">
                💳 VNPay {laVietQr ? '' : '(thử lại)'}
              </button>
              <button type="button" disabled={paying} onClick={() => payWith('VIETQR')}
                className="px-4 py-2 rounded-xl bg-white border border-rose-200 font-bold text-slate-800 hover:border-rose-400 disabled:opacity-50">
                🏦 Chuyển khoản VietQR
              </button>
              <button type="button" onClick={() => { setShowPay(false); setPayError(''); }} className="px-3 py-2 text-slate-500 font-bold">Đóng</button>
            </div>
            {paying && <p className="text-[11px] text-slate-500">Đang tạo giao dịch…</p>}
            {payError && <p className="text-[11px] text-red-600 font-bold">{payError}</p>}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          {choThanhToan && !showPay && (
            <button
              type="button"
              onClick={() => setShowPay(true)}
              className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold hover:bg-rose-700 transition shadow-sm"
            >
              💳 Thanh toán ngay
            </button>
          )}
          {canModify && (
            <>
              <button
                type="button"
                onClick={() => onCancel(order)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:border-red-300 hover:text-red-600 hover:bg-red-50 transition"
                title="Hủy đơn hàng nếu đổi ý"
              >
                Hủy đơn
              </button>
              {onEdit && !choThanhToan && (
                <button
                  type="button"
                  onClick={() => onEdit(order)}
                  className="px-4 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 font-bold hover:bg-indigo-100 transition"
                  title="Sửa tên, SĐT hoặc địa chỉ nhận hàng"
                >
                  Sửa địa chỉ
                </button>
              )}
            </>
          )}
          {daGiao && (
            <button
              type="button"
              onClick={() => setShowReview(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 text-slate-900 font-bold hover:bg-amber-500 transition shadow-sm"
              title="Đánh giá sản phẩm đã mua"
            >
              <span aria-hidden="true">★</span> Đánh giá
            </button>
          )}
          <button
            type="button"
            onClick={() => onView(order)}
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 transition shadow-sm"
          >
            Xem chi tiết
          </button>
        </div>
      </footer>
      {showReview && <ReviewOrderModal order={order} onClose={() => setShowReview(false)} />}
    </article>
  );
}
