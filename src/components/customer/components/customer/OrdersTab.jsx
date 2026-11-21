import { ORDER_FILTERS } from '../../constants';
import OrderCard, { matchOrderFilter } from './OrderCard';

export default function OrdersTab({ allOrders, orders, orderFilter, onChangeFilter, onView, onEdit, onCancel }) {
  const source = allOrders || orders;
  const countOf = (id) => source.filter((o) => matchOrderFilter(o, id)).length;

  return (
    <div className="space-y-4">
      {/* Thanh lọc theo trạng thái */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="flex min-w-max" role="tablist" aria-label="Lọc đơn hàng theo trạng thái">
          {ORDER_FILTERS.map((f) => {
            const active = orderFilter === f.id;
            const count = countOf(f.id);
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeFilter(f.id)}
                className={`flex-1 px-4 py-3.5 text-xs font-bold whitespace-nowrap border-b-2 transition ${
                  active ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {f.label}
                {count > 0 && (
                  <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'}`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="py-16 text-center bg-white rounded-2xl border border-slate-200 shadow-sm">
          <div className="text-4xl mb-3" aria-hidden="true">📭</div>
          <p className="text-sm font-bold text-slate-700">Chưa có đơn hàng nào</p>
          <p className="text-xs text-slate-400 mt-1">Không có đơn hàng nào trong mục này.</p>
        </div>
      ) : (
        orders.map((o) => <OrderCard key={o.id} order={o} onView={onView} onEdit={onEdit} onCancel={onCancel} />)
      )}
    </div>
  );
}
