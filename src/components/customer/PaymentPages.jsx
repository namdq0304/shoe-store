import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import donHangApi from '../../api/donHangApi';
import { useAuthStore, useCartStore } from '../../store';
import { formatVND } from './utils';

/** Khung trang đơn giản cho các bước thanh toán */
function Shell({ children }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 text-xs flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link to="/" className="font-black text-base tracking-tight">VibeFlow<span className="text-indigo-600">.</span></Link>
          <Link to="/" state={{ activeTab: 'customer', subTab: 'orders' }} className="text-indigo-600 font-bold hover:underline">Đơn hàng của tôi →</Link>
        </div>
      </header>
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-8">{children}</main>
    </div>
  );
}

const copy = async (text, setMsg) => {
  try { await navigator.clipboard.writeText(String(text)); setMsg('Đã sao chép'); }
  catch { setMsg('Không sao chép được'); }
  setTimeout(() => setMsg(''), 1500);
};

function useCountdown(han) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (!han) return null;
  const ms = new Date(han).getTime() - now;
  if (ms <= 0) return 'Đã hết hạn';
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
  return h > 0 ? `${h} giờ ${String(m).padStart(2, '0')} phút` : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * /thanh-toan/chuyen-khoan/:id — mã VietQR cho đơn trả trước.
 * Hỏi trạng thái mỗi 5 giây: shop xác nhận đã nhận tiền → báo thành công.
 */
export function VietQrPaymentPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const fetchCart = useCartStore((s) => s.fetchCart);
  const [info, setInfo] = useState(location.state?.thanhToan ? { ...location.state.thanhToan, trangThai: 'CHO', maHoaDon: location.state.donHang?.maHoaDon } : null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [huyLoading, setHuyLoading] = useState(false);
  const [sbLoading, setSbLoading] = useState(false);
  const [vnpLoading, setVnpLoading] = useState(false);

  // Đổi sang VNPay (giao dịch chuyển khoản đang chờ sẽ bị thay thế)
  const doiSangVnPay = async () => {
    setVnpLoading(true); setError('');
    try {
      const r = await donHangApi.thanhToanLai(id, 'VNPAY');
      if (r?.paymentUrl) window.location.assign(r.paymentUrl);
    } catch (e) { setError(e.message || 'Không tạo được link VNPay'); setVnpLoading(false); }
  };

  // SANDBOX: giả lập webhook ngân hàng (Casso / SePay) báo đã nhận tiền
  const giaLapNhanTien = async () => {
    setSbLoading(true);
    try { const r = await donHangApi.sandboxChuyenKhoan(id); setInfo((old) => ({ ...(old || {}), ...r })); }
    catch (e) { setError(e.message || 'Giả lập thất bại'); }
    finally { setSbLoading(false); }
  };
  const timer = useRef(null);

  const load = useCallback(async () => {
    try {
      const r = await donHangApi.thanhToan(id);
      setInfo((old) => ({ ...(old || {}), ...r }));
      setError('');
      return r;
    } catch (e) {
      setError(e.message || 'Không tải được thông tin thanh toán');
      return null;
    }
  }, [id]);

  useEffect(() => {
    if (!session) { navigate('/login', { replace: true, state: { from: location.pathname } }); return; }
    load();
    timer.current = setInterval(async () => {
      const r = await load();
      if (r && r.trangThai !== 'CHO') clearInterval(timer.current);
    }, 5000);
    return () => clearInterval(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, session]);

  const conLai = useCountdown(info?.hanThanhToan);

  const huy = async () => {
    if (!window.confirm('Hủy đơn này? Sản phẩm sẽ được trả lại vào giỏ để bạn đặt lại / chọn cách thanh toán khác.')) return;
    setHuyLoading(true);
    try {
      await donHangApi.huy(id, 'Đổi phương thức thanh toán');
      await fetchCart?.();
      navigate('/gio-hang', { replace: true });
    } catch (e) {
      setError(e.message || 'Không hủy được đơn');
    } finally {
      setHuyLoading(false);
    }
  };

  if (!info && !error) return <Shell><p className="text-center text-slate-500">Đang tải…</p></Shell>;

  if (info?.trangThai === 'THANH_CONG') {
    return (
      <Shell>
        <div className="bg-white border border-emerald-200 rounded-3xl p-8 text-center space-y-3 shadow-sm">
          <div className="text-5xl">✅</div>
          <h1 className="text-lg font-black text-emerald-700">Shop đã nhận được tiền!</h1>
          <p className="text-slate-600">Đơn <b>#{info.maHoaDon}</b> ({formatVND(info.thanhTien)}) đã được thanh toán và đang chờ shop xác nhận giao hàng.</p>
          <Link to="/" state={{ activeTab: 'customer', subTab: 'orders' }} className="inline-block mt-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold">Xem đơn hàng</Link>
        </div>
      </Shell>
    );
  }
  if (info?.trangThai === 'THAT_BAI' || info?.trangThaiDon === 6) {
    return (
      <Shell>
        <div className="bg-white border border-red-200 rounded-3xl p-8 text-center space-y-3 shadow-sm">
          <div className="text-5xl">⌛</div>
          <h1 className="text-lg font-black text-red-600">Đơn đã bị hủy</h1>
          <p className="text-slate-600">Đơn <b>#{info.maHoaDon}</b> chưa được thanh toán (quá hạn hoặc đã hủy). Sản phẩm đã được trả lại vào giỏ hàng.</p>
          <Link to="/gio-hang" onClick={() => fetchCart?.()} className="inline-block mt-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold">Về giỏ hàng</Link>
        </div>
      </Shell>
    );
  }
  if (info?.trangThai === 'KHONG_CAN') {
    return <Shell><p className="text-center text-slate-500">Đơn này không cần thanh toán trước.</p></Shell>;
  }

  return (
    <Shell>
      <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-black">🏦 Chuyển khoản VietQR</h1>
            <p className="text-slate-500">Đơn <b className="font-mono">#{info?.maHoaDon}</b></p>
          </div>
          {conLai && (
            <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-bold">
              ⏳ Còn {conLai}
            </span>
          )}
        </div>

        {error && <p className="m-4 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-600">{error}</p>}

        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
          <div className="text-center">
            {info?.qrUrl
              ? <img src={info.qrUrl} alt="Mã VietQR" className="w-64 h-64 mx-auto object-contain border border-slate-200 rounded-2xl bg-white" />
              : <div className="w-64 h-64 mx-auto rounded-2xl bg-slate-100 animate-pulse" />}
            <p className="mt-2 text-[11px] text-slate-500">Mở app ngân hàng → Quét QR. Số tiền và nội dung đã được điền sẵn.</p>
          </div>
          <dl className="space-y-3">
            {[
              ['Số tiền', formatVND(info?.soTien ?? info?.thanhTien), info?.soTien ?? info?.thanhTien, 'text-xl font-black text-amber-600'],
              ['Nội dung chuyển khoản', info?.maThamChieu, info?.maThamChieu, 'font-mono font-black text-indigo-700'],
              ['Số tài khoản', info?.soTaiKhoan, info?.soTaiKhoan, 'font-mono font-bold'],
              ['Chủ tài khoản', info?.tenTaiKhoan, null, 'font-bold'],
            ].map(([label, value, toCopy, cls]) => (
              <div key={label} className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <dt className="text-[10px] uppercase font-bold text-slate-400">{label}</dt>
                <dd className="flex items-center justify-between gap-2">
                  <span className={cls}>{value || '—'}</span>
                  {toCopy != null && (
                    <button type="button" onClick={() => copy(toCopy, setMsg)} className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-600 hover:border-indigo-300">Sao chép</button>
                  )}
                </dd>
              </div>
            ))}
            {msg && <p className="text-[11px] text-emerald-600 font-bold">{msg}</p>}
          </dl>
        </div>

        <div className="px-6 pb-6 space-y-3">
          <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-800 flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-indigo-500 animate-pulse shrink-0" />
            <span>Đang chờ shop xác nhận đã nhận tiền… Trang tự cập nhật, bạn có thể đóng trang và theo dõi ở <b>Đơn hàng của tôi</b>.</span>
          </div>
          {info?.sandbox && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2">
              <span className="text-amber-900"><b>🧪 SANDBOX</b> — tài khoản nhận là tài khoản thử nghiệm. Bấm để giả lập ngân hàng báo đã nhận tiền (thay cho chuyển khoản thật).</span>
              <button onClick={giaLapNhanTien} disabled={sbLoading}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black disabled:opacity-50">
                {sbLoading ? 'Đang giả lập…' : '🧪 Giả lập ngân hàng báo đã nhận tiền'}
              </button>
            </div>
          )}
          <p className="text-[11px] text-slate-500">
            ⚠ Vui lòng chuyển <b>đúng số tiền</b> và giữ nguyên <b>nội dung chuyển khoản</b> để shop đối soát nhanh. Hàng đã được giữ cho bạn; quá hạn chưa chuyển khoản đơn sẽ tự hủy.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <button onClick={doiSangVnPay} disabled={vnpLoading || huyLoading}
              className="px-4 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 font-bold hover:bg-indigo-100 disabled:opacity-50">
              {vnpLoading ? 'Đang chuyển…' : '💳 Thanh toán bằng VNPay'}
            </button>
            <button onClick={huy} disabled={huyLoading}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:border-red-300 hover:text-red-600 disabled:opacity-50">
              {huyLoading ? 'Đang hủy…' : 'Hủy đơn'}
            </button>
            <Link to="/" state={{ activeTab: 'customer', subTab: 'orders' }} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold">Tôi đã chuyển khoản</Link>
          </div>
        </div>
      </div>
    </Shell>
  );
}

/**
 * /thanh-toan/ket-qua?ma=&ketQua=thanh_cong|that_bai&maLoi= — VNPay đưa trình duyệt về đây (qua backend đã kiểm chữ ký).
 * Hỏi lại server để hiển thị đúng trạng thái thật (không tin tham số trên URL).
 */
export function VnPayResultPage() {
  const [sp] = useSearchParams();
  const ma = sp.get('ma');
  const session = useAuthStore((s) => s.session);
  const fetchCart = useCartStore((s) => s.fetchCart);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ma) { setError('Thiếu mã đơn hàng'); return; }
    if (!session) return;
    donHangApi.thanhToanTheoMa(ma)
      .then((r) => { setInfo(r); fetchCart?.(); })   // thất bại → giỏ đã được khôi phục
      .catch((e) => setError(e.message || 'Không kiểm tra được kết quả thanh toán'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ma, session]);

  const ok = info?.trangThai === 'THANH_CONG';
  const loiVnPay = {
    '24': 'Bạn đã hủy giao dịch.',
    '11': 'Hết thời gian chờ thanh toán.',
    '51': 'Tài khoản không đủ số dư.',
    '65': 'Vượt hạn mức giao dịch trong ngày.',
    '75': 'Ngân hàng đang bảo trì.',
    '79': 'Nhập sai mật khẩu thanh toán quá số lần quy định.',
  }[sp.get('maLoi')];

  return (
    <Shell>
      {!session ? (
        <p className="text-center text-slate-500">Vui lòng <Link to="/login" className="text-indigo-600 font-bold">đăng nhập</Link> để xem kết quả thanh toán đơn #{ma}.</p>
      ) : error ? (
        <p className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-center">{error}</p>
      ) : !info ? (
        <p className="text-center text-slate-500">Đang kiểm tra kết quả thanh toán…</p>
      ) : (
        <div className={`bg-white border rounded-3xl p-8 text-center space-y-3 shadow-sm ${ok ? 'border-emerald-200' : 'border-red-200'}`}>
          <div className="text-5xl">{ok ? '✅' : '❌'}</div>
          <h1 className={`text-lg font-black ${ok ? 'text-emerald-700' : 'text-red-600'}`}>
            {ok ? 'Thanh toán VNPay thành công!' : info.trangThai === 'CHO' ? 'Đang chờ kết quả từ VNPay…' : 'Thanh toán không thành công'}
          </h1>
          <p className="text-slate-600">
            Đơn <b className="font-mono">#{info.maHoaDon}</b> · {formatVND(info.thanhTien)}<br />
            {ok
              ? 'Shop sẽ xác nhận và giao hàng sớm. Bạn có thể theo dõi ở Đơn hàng của tôi.'
              : info.trangThai === 'CHO'
                ? 'Hệ thống chưa nhận được kết quả, vui lòng kiểm tra lại sau ít phút.'
                : <>{loiVnPay ? `${loiVnPay} ` : ''}Đơn đã được hủy và sản phẩm đã trở lại giỏ hàng — bạn có thể đặt lại hoặc chọn cách thanh toán khác.</>}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {ok || info.trangThai === 'CHO'
              ? <Link to="/" state={{ activeTab: 'customer', subTab: 'orders' }} className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold">Xem đơn hàng</Link>
              : <Link to="/gio-hang" className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold">Về giỏ hàng</Link>}
            <Link to="/" className="px-5 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-600">Tiếp tục mua sắm</Link>
          </div>
        </div>
      )}
    </Shell>
  );
}
