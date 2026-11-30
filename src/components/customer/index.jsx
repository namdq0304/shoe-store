import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { INITIAL_PRODUCTS } from '../../data/mockData';
import {useAuthStore, useCartStore} from '../../store';
import Footer from '../Footer';
import { STAFF_ROLES, NAV_MENU } from './constants';
import { formatVND } from './utils';
import useProductFilters from './hooks/useProductFilters';
import useCart from './hooks/useCart';
import useOrders from './hooks/useOrders';
import useMenuData from './hooks/useMenuData';

import PromoBanner from './components/PromoBanner';
import StoreHeader from './components/StoreHeader';
import HomeView from './components/HomeView';
import CatalogView from './components/CatalogView';
import CustomerPortal from './components/customer/CustomerPortal';
import useProducts from './hooks/useProducts';

import ProductDetailModal from './components/modals/ProductDetailModal';
import CustomerProductDetail from './components/CustomerProductDetail';
import SizeChartModal from './components/modals/SizeChartModal';
import CartDrawer from './components/modals/CartDrawer';
import OrderDetailModal from './components/modals/OrderDetailModal';
import CancelOrderModal from './components/modals/CancelOrderModal';

export default function OnlineStore2({ session: propSession, onLogout: propLogout }) {
  const navigate = useNavigate();
  const storeSession = useAuthStore((s) => s.session);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);
  const storeLogout = useAuthStore((s) => s.logout);
  const session = propSession || storeSession;
  const isStaff = STAFF_ROLES.includes((session?.role || '').toUpperCase());

  // Nhân viên / admin → chuyển thẳng về /admin
  useEffect(() => {
    if (hasHydrated && isStaff) navigate('/admin', { replace: true });
  }, [hasHydrated, isStaff, navigate]);

  const handleLogout = () => {
    if (typeof propLogout === 'function') propLogout();
    storeLogout();
    useCartStore.getState().resetOnLogout?.();
    navigate('/', { replace: true }); // đăng xuất xong vẫn ở lại cửa hàng (xem như khách vãng lai)
  };
  const fetchCart = useCartStore((s) => s.fetchCart);

  useEffect(() => {
    fetchCart()
  },[])

  // ── UI state ──
  const location = useLocation();
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'catalog' | 'customer'
  const [accountSubTab, setAccountSubTab] = useState('orders'); // 'orders' | 'profile' | 'address' | 'password'
  const [detailProduct, setDetailProduct] = useState(null);
  const [showSizeChart, setShowSizeChart] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [viewingOrder, setViewingOrder] = useState(null);
  const [cancelingOrder, setCancelingOrder] = useState(null);


  // ── Business logic (stores & hooks) ──
  const filters = useProductFilters();
  const cartState = useCart();
  const orderState = useOrders();
  const { menu, categories, brands, materials } = useMenuData();
  const { hotProducts, hotLoading , products, loading } = useProducts();
// Dùng chung cho menu, banner slider và các ô danh mục ở trang chủ
  const handleNavigate = (item) => {
    if (item.tab) {
      setActiveTab(item.tab);
    } else {
      filters.applyPreset(item.filter || {});
      setActiveTab('catalog');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Trang khác (giỏ hàng, thanh toán, menu tài khoản...) điều hướng về '/' kèm state
  // { activeTab, subTab } hoặc { filter } → mở đúng tab / bộ lọc
  useEffect(() => {
    const st = location.state;
    if (!st) return;
    if (st.filter) {
      if (st.filter.q !== undefined) handleSearch(st.filter.q);
      else handleNavigate({ filter: st.filter });
    } else if (st.activeTab) {
      setActiveTab(st.activeTab);
      if (st.subTab) setAccountSubTab(st.subTab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  // ── Handlers ──
  const handleSearch = (value) => {
    filters.setSearchQuery(value);
    setActiveTab('catalog');
  };

  const handleSelectJordan = () => {
    filters.setSelectedBrands(['Jordan']);
    setActiveTab('catalog');
  };

  const handleAddToCart = (product, size) => {
    // Khách vãng lai vẫn thêm được (giỏ lưu trên máy); chỉ cần đăng nhập khi đặt hàng
    cartState.addToCart(product, size);
    setDetailProduct(null);
    navigate('/gio-hang');
  };

  const handleApplyVoucher = async () => alert((await cartState.applyVoucher()).message);

  const handleCancelOrder = async (reason) => {
    const order = cancelingOrder;
    try {
      await orderState.cancelOrder(order, reason);
      useCartStore.getState().fetchCart?.(); // đơn chờ thanh toán bị hủy → sản phẩm đã trở lại giỏ
      alert(`Đã hủy thành công đơn hàng #${order.id}!`);
    } catch (e) {
      alert(e.message || 'Không hủy được đơn hàng!');
    } finally {
      setCancelingOrder(null);
    }
  };

  return (
    <div className="bg-slate-50 text-slate-900 min-h-screen flex flex-col selection:bg-indigo-100 selection:text-indigo-900">
      <PromoBanner />

      <StoreHeader
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          menu={menu}
          onNavigate={handleNavigate}
          searchQuery={filters.searchQuery}
          onSearch={handleSearch}
          session={session}
          isStaff={isStaff}
          onLogout={handleLogout}
          cartCount={cartState.cart.length}
          onOpenCart={() => navigate('/gio-hang')}
      />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6">
        {activeTab === 'home' && (
            <HomeView
              categories={categories}
              brands={brands}
              onNavigate={handleNavigate}
              onSelectProduct={setDetailProduct}
              hotProducts={hotProducts}
              hotLoading={hotLoading}
              products={products}
              loading={loading}
            />
        )}
        {activeTab === 'catalog' && (
          <CatalogView filters={filters} menuData={{ categories, brands, materials }} onSelectProduct={setDetailProduct} />
        )}
        {activeTab === 'customer' && (
          <CustomerPortal
            session={session}
            subTab={accountSubTab}
            onChangeSubTab={setAccountSubTab}
            allOrders={orderState.orders}
            orders={orderState.filteredOrders}
            totalOrders={orderState.orders.length}
            orderFilter={orderState.orderFilter}
            onChangeFilter={orderState.setOrderFilter}
            onViewOrder={setViewingOrder}
            onCancelOrder={setCancelingOrder}
          />
        )}
      </main>

      <Footer
        onSelectTab={setActiveTab}
        onSelectBrand={filters.setSelectedBrands}
        onOpenSizeChart={() => setShowSizeChart(true)}
      />

      {/* ── Overlays ── */}
      {detailProduct && (
        <CustomerProductDetail
          product={detailProduct}
          onClose={() => setDetailProduct(null)}
          onAddToCart={handleAddToCart}
          onOpenSizeChart={() => setShowSizeChart(true)}
        />
      )}
      {showSizeChart && <SizeChartModal onClose={() => setShowSizeChart(false)} />}


      {viewingOrder && <OrderDetailModal order={viewingOrder} onClose={() => setViewingOrder(null)} />}
      {cancelingOrder && (
        <CancelOrderModal order={cancelingOrder} onClose={() => setCancelingOrder(null)} onConfirm={handleCancelOrder} />
      )}
    </div>
  );
}
