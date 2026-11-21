import { useState } from 'react';
import OrdersTab from './OrdersTab';
import ProfileTab from './ProfileTab';
import PasswordTab from './PasswordTab';
import AddressBookTab from './AddressBookTab';

const tabCls = (active) =>
  `py-3 border-b-2 transition ${active ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-700'}`;

export default function CustomerPortal({
  session,
  subTab: subTabProp, onChangeSubTab,
  allOrders, orders, totalOrders, orderFilter, onChangeFilter,
  onViewOrder, onEditOrder, onCancelOrder,
}) {
  // Tab con có thể do cha điều khiển (menu tài khoản ở header) hoặc tự quản lý
  const [localSubTab, setLocalSubTab] = useState('orders'); // 'orders' | 'profile' | 'address' | 'password'
  const subTab = subTabProp ?? localSubTab;
  const setSubTab = onChangeSubTab ?? setLocalSubTab;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center space-x-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-black text-2xl flex items-center justify-center shadow-indigo">
            {session?.name ? session.name.charAt(0) : 'U'}
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900">{session?.name || 'Nguyễn Văn An'}</h2>
            <div className="text-xs text-slate-500">{session?.phone || '0987.654.321'} • {session?.email || 'an.nguyen@vibeflow.vn'}</div>
            <div className="mt-1 inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-600 border border-amber-200 text-[11px] font-bold">
              <span>👑 Thẻ VIP Vàng (Gold) • Tích lũy: 850 Điểm</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-6 overflow-x-auto whitespace-nowrap border-b border-slate-200 text-xs font-bold">
        <button onClick={() => setSubTab('orders')} className={tabCls(subTab === 'orders')}>Đơn Hàng Của Tôi ({totalOrders})</button>
        <button onClick={() => setSubTab('profile')} className={tabCls(subTab === 'profile')}>Thông Tin Cá Nhân</button>
        <button onClick={() => setSubTab('address')} className={tabCls(subTab === 'address')}>Sổ Địa Chỉ</button>
        <button onClick={() => setSubTab('password')} className={tabCls(subTab === 'password')}>Đổi Mật Khẩu</button>
      </div>

      {subTab === 'orders' && (
        <OrdersTab allOrders={allOrders} orders={orders} orderFilter={orderFilter} onChangeFilter={onChangeFilter}
          onView={onViewOrder} onEdit={onEditOrder} onCancel={onCancelOrder} />
      )}
      {subTab === 'profile' && <ProfileTab session={session} />}
      {subTab === 'address' && <AddressBookTab session={session} />}
      {subTab === 'password' && <PasswordTab />}
    </div>
  );
}
