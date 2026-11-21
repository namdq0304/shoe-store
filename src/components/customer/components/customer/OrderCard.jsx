import { formatVND } from '../../utils';

/** Cùng quy tắc lọc với hooks/useOrders.js ('Đã giao' khớp mọi trạng thái bắt đầu bằng "Đã giao"). */
export const matchOrderFilter = (order, filterId) => {
  if (filterId === 'all') return true;
  if (filterId === 'Đã giao') return (order.status || '').includes('Đã giao');
  return order.status === filterId;
};

const STATUS_STYLES = [
  { test: (s) => s === 'Chờ xác nhận', icon: '⏳', cls: 'bg-amber-50 text-amber-700 border-amber-200', hint: 'Shop đang xác nhận đơn hàng' },
  { test: (s) => s === 'Đang chuẩn bị', icon: '📦', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200', hint: 'Shop đã xác nhận, đang đóng gói' },
  { test: (s) => s === 'Giao thất bại', icon: '⚠️', cls: 'bg-orange-50 text-orange-700 border-orange-200', hint: 'Giao chưa thành công, shop sẽ liên hệ lại' },
  { test: (s) => s.includes('Đang giao'), icon: '🚚', cls: 'bg-sky-50 text-sky-700 border-sky-200', hint: 'Đơn hàng đang trên đường giao tới bạn' },
  { test: (s) => s.includes('Đã giao'), icon: '✅', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', hint: 'Giao hàng thành công' },
  { test: (s) => s === 'Đã hủy', icon: '✕', cls: 'bg-red-50 text-red-600 border-red-200', hint: 'Đơn hàng đã bị hủy' },
];
const DEFAULT_STYLE = { icon: '•', cls: 'bg-slate-50 text-slate-600 border-slate-200', hint: '' };

export const orderStatusStyle = (status = '') => STATUS_STYLES.find((x) => x.test(status)) || DEFAULT_STYLE;

const MAX_ITEMS_SHOWN = 2;

export default function OrderCard({ order, onView, onEdit, onCancel }) {
  const canModify = order.status === 'Chờ xác nhận';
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

      {/* Danh sách sản phẩm — bấm để xem chi tiết */}
      <button
        type="button"
        onClick={() => onView(order)}
        className="w-full text-left divide-y divide-slate-100 hover:bg-slate-50/50 transition"
        aria-label={`Xem chi tiết đơn ${order.id}`}
      >
        {shown.map((it, idx) => (
          <div key={`${it.name}-${it.size}-${idx}`} className="flex items-center gap-3 px-4 sm:px-5 py-3">
            <div className="w-16 h-16 shrink-0 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
              {idx === 0 && order.image ? (
                <img src={order.image} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-2xl text-slate-300">👟</div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm text-slate-900 line-clamp-1">{it.name}</p>
              <p className="text-slate-500 mt-0.5">
                Phân loại: Size {it.size}{it.color ? ` · ${it.color}` : ''}
              </p>
              <p className="text-slate-500">x{it.qty}</p>
            </div>
            <span className="font-bold text-slate-800 whitespace-nowrap">{formatVND(it.price)}</span>
          </div>
        ))}
        {hidden > 0 && (
          <div className="px-4 sm:px-5 py-2 text-center text-[11px] font-bold text-slate-500">
            Xem thêm {hidden} sản phẩm khác ▾
          </div>
        )}
      </button>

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

        <div className="flex flex-wrap justify-end gap-2">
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
              {onEdit && (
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
          <button
            type="button"
            onClick={() => onView(order)}
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 transition shadow-sm"
          >
            Xem chi tiết
          </button>
        </div>
      </footer>
    </article>
  );
}
