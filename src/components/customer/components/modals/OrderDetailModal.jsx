import { useNavigate } from 'react-router-dom';
import ModalShell from './ModalShell';
import { formatVND } from '../../utils';
import OrderTimeline from '../../../OrderTimeline';

export default function OrderDetailModal({ order, onClose }) {
  const navigate = useNavigate();
  const moSanPham = (it) => { if (!it.productId) return; onClose?.(); navigate(`/san-pham/${it.productId}`); };
  return (
    <ModalShell onClose={onClose} maxWidth="max-w-xl" className="p-4 sm:p-6 text-xs space-y-4">
      <div className="sticky top-0 z-10 -mx-4 -mt-4 sm:-mx-6 sm:-mt-6 px-4 pt-4 sm:px-6 sm:pt-6 bg-white flex justify-between items-center border-b border-slate-100 pb-3">
        <div>
          <span className="text-[10px] text-slate-400 uppercase font-bold">Chi Tiết Đơn Hàng</span>
          <h3 className="font-mono font-black text-sm text-indigo-600">#{order.id}</h3>
        </div>
        <button onClick={onClose} aria-label="Đóng" className="w-9 h-9 -mr-2 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 font-bold text-base">✕</button>
      </div>

      <div className="space-y-3">
        <div className="p-3 bg-white rounded-xl border border-slate-200">
          <div className="font-bold text-slate-800 mb-2">Trạng thái đơn hàng</div>
          <OrderTimeline lichSu={order.lichSu} trangThai={order.trangThai} online={order.online !== false} compact />
        </div>

        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
          <div className="font-bold text-slate-800 mb-1">Sản phẩm đặt mua:</div>
          <div className="divide-y divide-slate-200">
            {order.items.map((it, idx) => (
              <button type="button" key={idx} onClick={() => moSanPham(it)} disabled={!it.productId}
                title="Xem chi tiết sản phẩm"
                className="group w-full text-left flex items-center gap-3 py-2 rounded-lg enabled:hover:bg-white transition">
                <div className="w-14 h-14 shrink-0 rounded-lg overflow-hidden bg-white border border-slate-200">
                  {it.image
                    ? <img src={it.image} alt={it.name} className="w-full h-full object-cover" loading="lazy" />
                    : <div className="w-full h-full flex items-center justify-center text-xl text-slate-300">👟</div>}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-800 line-clamp-1 group-enabled:group-hover:text-indigo-600 group-enabled:group-hover:underline">{it.name}</p>
                  {it.code && <p className="font-mono text-[10px] text-slate-400">Mã SP: {it.code}</p>}
                  <p className="text-slate-500">Size {it.size}{it.color ? ` · ${it.color}` : ''} · x{it.qty}</p>
                </div>
                <span className="shrink-0 font-bold text-amber-600 whitespace-nowrap">{formatVND(it.price)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5 text-slate-500 [&>div]:gap-3 [&>div>*:first-child]:shrink-0 [&>div>*:last-child]:min-w-0 [&>div>*:last-child]:text-right [&>div>*:last-child]:break-words">
          <div className="flex justify-between"><span>Trạng thái đơn:</span><b className="text-slate-800">{order.status}</b></div>
          <div className="flex justify-between"><span>Người nhận:</span><b className="text-slate-800">{order.recipientName} ({order.phone})</b></div>
          <div className="flex justify-between"><span>Địa chỉ:</span><b className="text-slate-800">{order.address}</b></div>
          <div className="flex justify-between"><span>Ghi chú:</span><span className="text-slate-800">{order.note || 'Không có'}</span></div>
          <div className="flex justify-between"><span>Thanh toán:</span><b className="text-slate-800">{order.paymentMethod}</b></div>
          {order.subtotal > 0 && (
            <div className="flex justify-between"><span>Tiền hàng:</span><span className="text-slate-800">{formatVND(order.subtotal)}</span></div>
          )}
          {order.discount > 0 && (
            <div className="flex justify-between"><span>Giảm giá voucher:</span><span className="text-emerald-600 font-bold">−{formatVND(order.discount)}</span></div>
          )}
          <div className="flex justify-between"><span>Phí vận chuyển:</span>
            <span className="text-slate-800">{formatVND(order.shippingFee)}</span>
          </div>
          <div className="flex justify-between text-sm font-black text-slate-900 pt-2 border-t border-slate-100">
            <span>Tổng thanh toán:</span><span className="text-amber-600">{formatVND(order.total)}</span>
          </div>
        </div>
      </div>

      <div className="pt-2">
        <button onClick={onClose} className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition">Đóng</button>
      </div>
    </ModalShell>
  );
}
