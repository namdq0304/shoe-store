import { useEffect, useState } from 'react';
import phiVanChuyenApi from '../../api/phiVanChuyenApi';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore, useCartStore } from '../../store';
import { formatVND, toSrc } from './utils';
import { INPUT_CLS, PAYMENT_METHODS } from './constants';
import donHangApi from '../../api/donHangApi';

// Backend hiện chỉ xử lý COD cho đơn online; các phương thức khác hiện "Sắp có"
const COD = PAYMENT_METHODS[0].id;
import Footer from '../Footer';
import StoreHeader from './components/StoreHeader';
import useMenuData from './hooks/useMenuData';
import useAddresses from './hooks/useAddresses';
import AddressFields, { emptyAddress, formatAddress, validateAddress } from './components/customer/AddressForm';

const MAX_ADDRESSES = 10;

/** Khung 1 khối của trang thanh toán */
function Section({ step, title, action, children }) {
  return (
    <section className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-sm font-black text-slate-900 uppercase tracking-wide flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-[11px] flex items-center justify-center">{step}</span>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * Trang thanh toán (/thanh-toan) — tách riêng khỏi giỏ hàng.
 * 1. Địa chỉ nhận hàng (chọn từ sổ địa chỉ hoặc nhập mới, Tỉnh/Phường chọn từ danh sách)
 * 2. Sản phẩm   3. Ghi chú + phương thức thanh toán   4. Tổng tiền + Đặt hàng
 */
export default function CheckoutPage() {
  const navigate = useNavigate();
  const { menu } = useMenuData();

  const session = useAuthStore((s) => s.session);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);
  const logout = useAuthStore((s) => s.logout);

  const cart = useCartStore((s) => s.cart);
  const subtotal = useCartStore((s) => s.subtotal);
  const itemCount = useCartStore((s) => s.itemCount);
  const appliedVoucher = useCartStore((s) => s.appliedVoucher);
  const discountAmount = useCartStore((s) => s.discountAmount);
  const removeVoucher = useCartStore((s) => s.removeVoucher);
  const fetchCart = useCartStore((s) => s.fetchCart);

  const { addresses, loading, save } = useAddresses(!!session);
  const [mode, setMode] = useState('saved'); // 'saved' | 'new'
  const [selectedId, setSelectedId] = useState(null);
  const [newAddr, setNewAddr] = useState(() => emptyAddress(session));
  const [saveToBook, setSaveToBook] = useState(true);
  const [errors, setErrors] = useState({});
  const [note, setNote] = useState('');
  const [payment, setPayment] = useState(COD);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [placed, setPlaced] = useState(false);
  const [successOrder, setSuccessOrder] = useState(null); // đơn COD vừa đặt thành công → hiện hộp xác nhận
  // Cấu hình thanh toán (sandbox / thật, VNPay đã cấu hình chưa, thẻ test sandbox)
  const [payCfg, setPayCfg] = useState(null);
  useEffect(() => { donHangApi.cauHinhThanhToan().then(setPayCfg).catch(() => setPayCfg(null)); }, []);

  // ── Phí vận chuyển: tính lại khi đổi địa chỉ / giỏ hàng (server cũng tự tính lại lúc đặt hàng) ──
  const [ship, setShip] = useState(null);          // kết quả từ /phi-van-chuyen/uoc-tinh
  const [shipLoading, setShipLoading] = useState(false);
  const [shipError, setShipError] = useState('');

  // Chưa đăng nhập → đi đăng nhập rồi quay lại trang này
  useEffect(() => {
    if (hasHydrated && !session) navigate('/login', { replace: true, state: { from: '/thanh-toan' } });
  }, [hasHydrated, session, navigate]);

  useEffect(() => {
    if (session) fetchCart?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // Có sổ địa chỉ → chọn sẵn địa chỉ mặc định; chưa có → nhập mới
  useEffect(() => {
    if (loading) return;
    if (addresses.length === 0) { setMode('new'); return; }
    setSelectedId((cur) =>
      addresses.some((a) => a.id === cur) ? cur : (addresses.find((a) => a.macDinh) || addresses[0]).id
    );
  }, [addresses, loading]);

  const cartKey = cart.map((c) => `${c.chiTietSanPhamId}x${c.qty}@${c.product?.price}`).join(',');
  useEffect(() => {
    let params = null;
    if (mode === 'saved' && selectedId) params = { diaChiId: selectedId };
    else if (mode === 'new' && newAddr.tinhThanh) params = { tinhThanh: newAddr.tinhThanh, phuongXa: newAddr.phuongXa || undefined };
    if (!params || !session || cart.length === 0) { setShip(null); setShipError(''); return; }
    let alive = true;
    setShipLoading(true);
    const t = setTimeout(() => {
      phiVanChuyenApi.uocTinh({ ...params, theoGio: true })
        .then((r) => { if (alive) { setShip(r); setShipError(''); } })
        .catch((e) => { if (alive) { setShip(null); setShipError(e.message || 'Không tính được phí ship'); } })
        .finally(() => { if (alive) setShipLoading(false); });
    }, 300);
    return () => { alive = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, selectedId, newAddr.tinhThanh, newAddr.phuongXa, cartKey, session]);
  const phiShip = ship ? Number(ship.phiVanChuyen) : 0;
  // Voucher chỉ gửi lên khi đủ điều kiện đơn tối thiểu (server kiểm tra lại + tự tính tiền giảm)
  const voucherDung = appliedVoucher && discountAmount > 0 ? appliedVoucher : null;
  const tongThanhToan = Math.max(0, subtotal - (voucherDung ? discountAmount : 0)) + phiShip;

  const handleNavigate = (item) => {
    if (item.tab) navigate('/', { state: { activeTab: item.tab } });
    else navigate('/', { state: { filter: item.filter } });
  };

  const handlePlaceOrder = async () => {
    setSubmitError('');
    if (cart.length === 0) { setSubmitError('Giỏ hàng của bạn đang trống!'); return; }

    let body;
    if (mode === 'saved') {
      const a = addresses.find((x) => x.id === selectedId);
      if (!a) { setSubmitError('Vui lòng chọn địa chỉ nhận hàng!'); return; }
      body = { diaChiId: a.id };
    } else {
      const er = validateAddress(newAddr);
      setErrors(er);
      if (Object.keys(er).length) {
        setSubmitError('Vui lòng điền đầy đủ địa chỉ nhận hàng!');
        document.getElementById('checkout-address')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      setSubmitting(true);
      if (saveToBook && addresses.length < MAX_ADDRESSES) {
        try {
          await save(null, newAddr);
        } catch (err) {
          // Lưu sổ lỗi không chặn đặt hàng
          console.warn('Không lưu được địa chỉ vào sổ:', err.message);
        }
      }
      body = {
        tenNguoiNhan: newAddr.nguoiNhan.trim(),
        sdtNguoiNhan: newAddr.sdt.trim(),
        diaChiGiao: formatAddress(newAddr),
        tinhThanh: newAddr.tinhThanh,
        phuongXa: newAddr.phuongXa,
      };
    }

    setSubmitting(true);
    try {
      // Server lấy sản phẩm + giá + tồn kho từ giỏ hàng trên server, trừ kho và xóa giỏ
      // Gửi kèm tổng tiền khách đang thấy: nếu shop vừa đổi giá, server từ chối để khách xem lại (không tự tính tiền mới)
      const res = await donHangApi.datHang({
        ...body, ghiChu: note.trim() || null, phuongThucThanhToan: payment, tongTienDuKien: subtotal,
        // Phí ship khách đang thấy — server tính lại, lệch thì báo (null = chưa có báo giá, để server tự tính)
        phiVanChuyenDuKien: ship ? Number(ship.phiVanChuyen) : null,
        maKhuyenMai: voucherDung ? voucherDung.maKhuyenMai : null,
      });
      if (appliedVoucher) removeVoucher(); // mã đã dùng cho đơn này
      const order = res?.donHang || res;
      const tt = res?.thanhToan;
      setPlaced(true);
      await fetchCart?.(); // giỏ trên server đã được xóa → đồng bộ lại
      if (tt?.paymentUrl) {
        // VNPay: chuyển sang cổng thanh toán; xong VNPay đưa về /thanh-toan/ket-qua
        window.location.assign(tt.paymentUrl);
        return;
      }
      if (tt?.qrUrl) {
        // VietQR: sang trang mã QR chờ chuyển khoản
        navigate(`/thanh-toan/chuyen-khoan/${order.id}`, { replace: true, state: { thanhToan: tt, donHang: order } });
        return;
      }
      setSuccessOrder(order); // hiện hộp xác nhận đặt hàng thành công
    } catch (err) {
      setSubmitError(err.message || 'Đặt hàng thất bại, vui lòng thử lại!');
      fetchCart?.(); // tồn kho / giá có thể đã đổi → tải lại giỏ
    } finally {
      setSubmitting(false);
    }
  };

  const selectedAddress = addresses.find((a) => a.id === selectedId);
  const isEmpty = cart.length === 0 && !placed;

  return (
    <div className="bg-slate-50 min-h-screen flex flex-col text-slate-900">
      <StoreHeader
        activeTab=""
        onChangeTab={(tab) => navigate('/', { state: { activeTab: tab } })}
        menu={menu}
        onNavigate={handleNavigate}
        searchQuery=""
        onSearch={(q) => navigate('/', { state: { filter: { q } } })}
        session={session}
        isStaff={['ADMIN', 'NHAN_VIEN'].includes((session?.role || '').toUpperCase())}
        onLogout={() => { logout(); navigate('/'); }}
        cartCount={cart.length}
        onOpenCart={() => navigate('/gio-hang')}
      />

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 text-xs">
        <nav className="flex items-center gap-2 text-xs text-slate-400 mb-6">
          <Link to="/" className="hover:text-indigo-600 transition">Trang chủ</Link>
          <span>/</span>
          <Link to="/gio-hang" className="hover:text-indigo-600 transition">Giỏ hàng</Link>
          <span>/</span>
          <span className="text-slate-700 font-bold">Thanh toán</span>
        </nav>

        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight pb-6 mb-8 border-b border-slate-200/80">
          💳 THANH TOÁN
        </h1>

        {isEmpty ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-10 text-center shadow-sm max-w-xl mx-auto">
            <p className="text-sm font-bold text-slate-700">Giỏ hàng đang trống, chưa có gì để thanh toán.</p>
            <Link to="/" className="inline-block mt-6 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase rounded-2xl">
              Tiếp tục mua sắm
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-8 space-y-6">
              {/* 1. Địa chỉ nhận hàng */}
              <div id="checkout-address">
                <Section
                  step={1}
                  title="📍 Địa chỉ nhận hàng"
                  action={addresses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => { setMode(mode === 'saved' ? 'new' : 'saved'); setErrors({}); setSubmitError(''); }}
                      className="text-[11px] font-bold text-indigo-600 hover:underline"
                    >
                      {mode === 'saved' ? '+ Giao tới địa chỉ khác' : '← Chọn từ sổ địa chỉ'}
                    </button>
                  )}
                >
                  {loading && addresses.length === 0 ? (
                    <div className="h-20 rounded-xl bg-slate-100 animate-pulse" />
                  ) : mode === 'saved' ? (
                    <div className="space-y-2" role="radiogroup" aria-label="Chọn địa chỉ nhận hàng">
                      {addresses.map((a) => (
                        <label
                          key={a.id}
                          className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition ${
                            selectedId === a.id
                              ? 'border-indigo-400 bg-indigo-50/50 ring-1 ring-indigo-100'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="radio"
                            name="checkout-address"
                            checked={selectedId === a.id}
                            onChange={() => setSelectedId(a.id)}
                            className="mt-0.5 w-4 h-4 accent-indigo-600"
                          />
                          <span className="min-w-0">
                            <span className="flex flex-wrap items-center gap-2">
                              <b className="text-slate-900 text-sm">{a.nguoiNhan}</b>
                              <span className="text-slate-500">{a.sdt}</span>
                              {a.macDinh && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-bold">Mặc định</span>
                              )}
                            </span>
                            <span className="block text-slate-600 mt-0.5 break-words">{formatAddress(a)}</span>
                          </span>
                        </label>
                      ))}
                      <p className="text-[11px] text-slate-400">Quản lý địa chỉ tại Tài khoản → Sổ Địa Chỉ.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <AddressFields
                        value={newAddr}
                        errors={errors}
                        showDefault={false}
                        idPrefix="checkout"
                        onChange={(v) => { setNewAddr(v); setErrors({}); }}
                      />
                      {addresses.length < MAX_ADDRESSES && (
                        <label className="flex items-center gap-2 text-slate-600 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={saveToBook}
                            onChange={(e) => setSaveToBook(e.target.checked)}
                            className="w-4 h-4 accent-indigo-600"
                          />
                          <span>Lưu địa chỉ này vào sổ địa chỉ</span>
                        </label>
                      )}
                    </div>
                  )}
                </Section>
              </div>

              {/* 2. Sản phẩm */}
              <Section
                step={2}
                title={`🛒 Sản phẩm (${cart.length})`}
                action={<Link to="/gio-hang" className="text-[11px] font-bold text-indigo-600 hover:underline">Sửa giỏ hàng</Link>}
              >
                <div className="divide-y divide-slate-100">
                  {cart.map((item, idx) => {
                    const prod = item.product || {};
                    const img = toSrc(prod.image || prod.urlAnhChinh || '');
                    const qty = Number(item.qty) || 1;
                    const price = Number(prod.price) || 0;
                    return (
                      <div key={`${prod.id}-${item.size}-${item.color}-${idx}`} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                        <div className="w-16 h-16 shrink-0 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                          {img ? (
                            <img src={img} alt={prod.name || 'Sản phẩm'} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-2xl text-slate-300">👟</div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-sm text-slate-900 line-clamp-2">{prod.name || prod.tenSanPham || 'Giày Sneaker'}</p>
                          <p className="text-slate-500 mt-1">
                            Size {item.size}{item.color ? ` · ${item.color}` : ''} · {formatVND(price)} × {qty}
                          </p>
                        </div>
                        <span className="font-black text-sm text-amber-600 whitespace-nowrap">{formatVND(price * qty)}</span>
                      </div>
                    );
                  })}
                </div>
              </Section>

              {/* 3. Ghi chú + thanh toán */}
              <Section step={3} title="💰 Phương thức thanh toán">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Phương thức thanh toán">
                  {PAYMENT_METHODS.map((m) => {
                    const off = m.id === 'VNPAY' && payCfg && !payCfg.vnpayDaCauHinh;
                    return (
                    <label
                      key={m.id}
                      title={off ? 'Shop chưa cấu hình VNPay' : ''}
                      className={`flex items-start gap-2 p-3 rounded-2xl border transition cursor-pointer ${
                        payment === m.id
                          ? 'border-indigo-400 bg-indigo-50/50 ring-1 ring-indigo-100 text-indigo-700'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="checkout-payment"
                        checked={payment === m.id}
                        disabled={off}
                        onChange={() => setPayment(m.id)}
                        className="w-4 h-4 mt-0.5 accent-indigo-600"
                      />
                      <span>
                        <span className="font-bold">{m.icon} {m.label}</span>
                        <span className="block text-[10px] text-slate-500 mt-0.5">{off ? 'Chưa khả dụng' : m.desc}</span>
                      </span>
                    </label>
                    );
                  })}
                </div>
                {payment === 'VIETQR' && payCfg?.sandbox && (
                  <p className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                    🧪 Chế độ thử nghiệm: ở trang mã QR có nút <b>“Giả lập ngân hàng báo đã nhận tiền”</b> — không cần chuyển khoản thật.
                  </p>
                )}
                {payment !== COD && (
                  <p className="mt-2 text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                    {payment === 'VNPAY'
                      ? '🔒 Sau khi bấm Đặt hàng, bạn sẽ được chuyển sang cổng VNPay để thanh toán. Hàng được giữ trong 15 phút; thanh toán không thành công thì sản phẩm tự trở lại giỏ.'
                      : '🏦 Sau khi bấm Đặt hàng, hệ thống hiện mã QR có sẵn số tiền + nội dung chuyển khoản (mã đơn). Shop xác nhận khi nhận được tiền; đơn chưa chuyển khoản sau 24 giờ sẽ tự hủy.'}
                  </p>
                )}
                <div className="mt-4">
                  <label htmlFor="checkout-note" className="block text-slate-600 font-bold mb-1">Ghi chú đơn hàng (tùy chọn)</label>
                  <input
                    id="checkout-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={255}
                    placeholder="Giao giờ hành chính, gọi trước khi đến..."
                    className={INPUT_CLS}
                  />
                </div>
              </Section>
            </div>

            {/* 4. Tổng tiền */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24">
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
                <h2 className="text-sm font-black text-slate-900 uppercase tracking-wide border-b border-slate-100 pb-3">
                  🧾 Tóm tắt đơn hàng
                </h2>

                {mode === 'saved' && selectedAddress && (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
                    <p className="text-[11px] font-bold text-slate-500 uppercase mb-1">Giao tới</p>
                    <p className="font-bold text-slate-800">{selectedAddress.nguoiNhan} · {selectedAddress.sdt}</p>
                    <p className="text-slate-600 mt-0.5 break-words">{formatAddress(selectedAddress)}</p>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex justify-between text-slate-600">
                    <span>Tạm tính ({itemCount} món):</span>
                    <span className="font-bold text-slate-800">{formatVND(subtotal)}</span>
                  </div>
                  {voucherDung ? (
                    <div className="flex justify-between text-emerald-600 font-bold">
                      <span>Giảm giá ({voucherDung.maKhuyenMai}):</span>
                      <span>−{formatVND(discountAmount)}</span>
                    </div>
                  ) : appliedVoucher ? (
                    <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-100 rounded-xl p-2">
                      Mã {appliedVoucher.maKhuyenMai} cần đơn từ {formatVND(Number(appliedVoucher.donToiThieu))} — chưa được áp dụng.{' '}
                      <Link to="/gio-hang" className="font-bold underline">Đổi mã</Link>
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-400">
                      Có mã giảm giá? <Link to="/gio-hang" className="font-bold text-indigo-600 hover:underline">Nhập ở giỏ hàng</Link>
                    </p>
                  )}
                  <div className="flex justify-between gap-2 text-slate-600">
                    <span>
                      Phí vận chuyển:
                      {ship && (
                        <span className="block text-[10px] text-slate-400">
                          {ship.moTa} · {(ship.khoiLuongGram / 1000).toLocaleString('vi-VN')}kg · dự kiến {ship.thoiGianDuKien}
                        </span>
                      )}
                    </span>
                    {shipLoading ? (
                      <span className="text-slate-400">Đang tính…</span>
                    ) : !ship ? (
                      <span className="text-slate-400 text-right">{shipError ? 'Tính khi đặt hàng' : 'Chọn địa chỉ để tính'}</span>
                    ) : ship.mienPhi ? (
                      <span className="text-right">
                        <span className="block text-[11px] text-slate-400 line-through">{formatVND(ship.phiGoc)}</span>
                        <span className="font-bold text-emerald-600">Miễn phí</span>
                      </span>
                    ) : (
                      <span className="font-bold text-slate-800">{formatVND(ship.phiVanChuyen)}</span>
                    )}
                  </div>
                  {ship && !ship.mienPhi && Number(ship.canMuaThem) > 0 && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100 text-[11px] text-emerald-700">
                      🚚 Mua thêm <b>{formatVND(ship.canMuaThem)}</b> để được <b>miễn phí vận chuyển</b> (đơn từ {formatVND(ship.nguongMienPhi)})
                      <div className="mt-1.5 h-1.5 rounded-full bg-emerald-100 overflow-hidden">
                        <div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, (subtotal / Number(ship.nguongMienPhi)) * 100)}%` }} />
                      </div>
                    </div>
                  )}
                  <hr className="border-slate-100" />
                  <div className="flex justify-between items-baseline">
                    <span className="text-sm font-black text-slate-900">Tổng thanh toán:</span>
                    <span className="text-2xl font-black text-amber-600 tracking-tight">{formatVND(tongThanhToan)}</span>
                  </div>
                </div>

                {submitError && (
                  <p className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-600 font-bold">{submitError}</p>
                )}

                <button
                  type="button"
                  onClick={handlePlaceOrder}
                  disabled={submitting || (loading && mode === 'saved')}
                  className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase text-xs rounded-2xl transition shadow-indigo hover:shadow-lg disabled:opacity-50"
                >
                  {submitting ? 'Đang xử lý...' : payment === 'VNPAY' ? 'Đặt hàng & thanh toán VNPay ➔' : payment === 'VIETQR' ? 'Đặt hàng & lấy mã QR ➔' : 'Đặt hàng ➔'}
                </button>
                <Link to="/gio-hang" className="block text-center text-[11px] font-bold text-indigo-600 hover:underline">
                  ← Quay lại giỏ hàng
                </Link>
              </div>
            </aside>
          </div>
        )}
      </main>

      <Footer onSelectTab={() => navigate('/')} onSelectBrand={() => navigate('/')} onOpenSizeChart={() => {}} />

      {successOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-labelledby="order-success-title">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-7 text-center">
            <div className="mx-auto w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-3xl font-black">✓</div>
            <h2 id="order-success-title" className="mt-4 text-lg font-black text-slate-900">Đặt hàng thành công!</h2>
            <p className="mt-1 text-xs text-slate-500">Cảm ơn bạn đã mua hàng. Shop sẽ xác nhận đơn sớm.</p>
            <div className="mt-5 rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-left space-y-2">
              <div className="flex justify-between gap-3"><span className="text-slate-500">Mã đơn hàng</span><b className="font-mono text-indigo-700">#{successOrder.maHoaDon}</b></div>
              <div className="flex justify-between gap-3"><span className="text-slate-500">Thanh toán</span><b>Khi nhận hàng (COD)</b></div>
              <div className="flex justify-between gap-3 pt-2 border-t border-slate-200"><span className="text-slate-500">Tổng thanh toán</span><b className="text-base text-rose-600">{formatVND(successOrder.thanhTien)}</b></div>
            </div>
            <div className="mt-6 flex flex-col sm:flex-row gap-2">
              <button
                onClick={() => navigate('/', { replace: true })}
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50"
              >
                Tiếp tục mua sắm
              </button>
              <button
                autoFocus
                onClick={() => navigate('/', { replace: true, state: { activeTab: 'customer', subTab: 'orders' } })}
                className="flex-1 px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700"
              >
                Xem đơn hàng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
