import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { authApi } from '../api';
import { useAuthStore, useCartStore } from '../store';
import GoogleLoginButton from './GoogleLoginButton.jsx';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SDT_REGEX = /^0\d{9}$/;

/**
 * Trang đăng nhập / đăng ký dành riêng cho KHÁCH HÀNG.
 * Route: /login  (state.from = trang cần quay lại sau khi đăng nhập; ?mode=register mở sẵn tab đăng ký)
 *
 * - Khách KHÔNG bắt buộc đăng nhập để xem / thêm giỏ hàng; chỉ tới đây khi cần (đặt hàng...).
 * - Đăng nhập / đăng ký / Google xong → gộp giỏ hàng vãng lai vào tài khoản → quay lại trang trước.
 * - Đã đăng nhập là nhân viên (ADMIN/NHAN_VIEN) → redirect về /admin
 */
export default function AuthLogin() {
  const navigate    = useNavigate();
  const location    = useLocation();
  const login       = useAuthStore((s) => s.login);
  const session     = useAuthStore((s) => s.session);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);
  const mergeGuestCart = useCartStore((s) => s.mergeGuestCart);

  // Chỉ quay lại đường dẫn nội bộ (tránh open-redirect)
  const fromRaw = location.state?.from;
  const from = typeof fromRaw === 'string' && fromRaw.startsWith('/') && !fromRaw.startsWith('//') && fromRaw !== '/login'
    ? fromRaw : '/';
  const dangDieuHuong = useRef(false); // true khi chính trang này đang xử lý chuyển trang sau đăng nhập

  const [mode, setMode] = useState(
    new URLSearchParams(location.search).get('mode') === 'register' ? 'register' : 'login'
  ); // 'login' | 'register'
  const [regErrors, setRegErrors] = useState({});

  // Form đăng nhập
  const [email, setEmail]               = useState('');
  const [password, setPassword]         = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Form đăng ký
  const [regHoTen, setRegHoTen]                   = useState('');
  const [regEmail, setRegEmail]                   = useState('');
  const [regPhone, setRegPhone]                   = useState('');
  const [regPassword, setRegPassword]             = useState('');
  const [regConfirm, setRegConfirm]               = useState('');
  const [showRegPassword, setShowRegPassword]     = useState(false);

  const [loading, setLoading]             = useState(false);
  const [errorMessage, setErrorMessage]   = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Auto-redirect nếu đã đăng nhập (mở /login khi đang có phiên)
  useEffect(() => {
    if (!hasHydrated || !session || dangDieuHuong.current) return;
    const role = (session.role || '').toUpperCase();
    if (role === 'ADMIN' || role === 'NHAN_VIEN') {
      navigate('/admin', { replace: true });
    } else {
      navigate(from, { replace: true });
    }
  }, [hasHydrated, session, navigate, from]);

  if (!hasHydrated) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-[#c6f500] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const clearMessages = () => { setErrorMessage(''); setSuccessMessage(''); };

  /** Sau khi backend trả phiên (đăng nhập / đăng ký / Google): lưu phiên, gộp giỏ vãng lai, quay lại trang trước. */
  const hoanTatDangNhap = async (res, thongBao) => {
    dangDieuHuong.current = true;
    login({
      role:         res.role || 'KHACH_HANG',
      name:         res.hoTen || res.email || 'Khách Hàng',
      phone:        res.sdt || '',
      email:        res.email || '',
      accessToken:  res.accessToken,
      refreshToken: res.refreshToken,
      id:           res.id,
      maKhachHang:  res.maKhachHang,
    });
    setSuccessMessage(thongBao || res.message || 'Đăng nhập thành công! Đang chuyển hướng...');
    try { await mergeGuestCart(); } catch { /* giỏ vãng lai lỗi không chặn đăng nhập */ }
    setTimeout(() => navigate(from, { replace: true }), 500);
  };

  // ── Đăng nhập khách hàng ──────────────────────────────────────────────────
  const handleLogin = async (e) => {
    e.preventDefault();
    clearMessages();
    if (!email.trim() || !password) {
      setErrorMessage('Vui lòng nhập đầy đủ email và mật khẩu!');
      return;
    }
    setLoading(true);
    try {
      const res = await authApi.loginCustomer({ username: email.trim(), password });
      await hoanTatDangNhap(res, 'Đăng nhập thành công! Đang chuyển hướng...');
    } catch (err) {
      setErrorMessage(err.message || 'Sai email hoặc mật khẩu!');
    } finally {
      setLoading(false);
    }
  };

  // ── Đăng ký khách hàng (xong là đăng nhập luôn) ───────────────────────────
  const handleRegister = async (e) => {
    e.preventDefault();
    clearMessages();
    const er = {};
    if (!regHoTen.trim()) er.hoTen = 'Vui lòng nhập họ tên!';
    if (!regEmail.trim()) er.email = 'Vui lòng nhập email!';
    else if (!EMAIL_REGEX.test(regEmail.trim())) er.email = 'Email không đúng định dạng!';
    if (regPhone.trim() && !SDT_REGEX.test(regPhone.trim())) er.sdt = 'SĐT gồm 10 số, bắt đầu bằng 0!';
    if (regPassword.length < 6) er.password = 'Mật khẩu ít nhất 6 ký tự!';
    if (regPassword !== regConfirm) er.confirm = 'Mật khẩu xác nhận không khớp!';
    setRegErrors(er);
    if (Object.keys(er).length) return;

    setLoading(true);
    try {
      const res = await authApi.registerCustomer({
        hoTen: regHoTen.trim(), email: regEmail.trim(),
        sdt: regPhone.trim(), password: regPassword,
      });
      await hoanTatDangNhap(res, res.message || 'Đăng ký thành công!');
    } catch (err) {
      if (err?.data?.errors) setRegErrors(err.data.errors);
      setErrorMessage(err.message || 'Đăng ký thất bại, vui lòng thử lại!');
    } finally {
      setLoading(false);
    }
  };

  // ── Đăng nhập bằng Google ─────────────────────────────────────────────────
  const handleGoogle = async (credential) => {
    clearMessages();
    setLoading(true);
    try {
      const res = await authApi.loginGoogle(credential);
      await hoanTatDangNhap(res, res.message);
    } catch (err) {
      setErrorMessage(err.message || 'Đăng nhập Google thất bại!');
    } finally {
      setLoading(false);
    }
  };

  const loiO = (k) => regErrors[k] && <p className="mt-1 text-[11px] text-red-600">{regErrors[k]}</p>;
  const vien = (k) => (regErrors[k] ? 'border-red-400' : 'border-slate-200');
  const suaO = (k, setter) => (e) => { setter(e.target.value); if (regErrors[k]) setRegErrors((x) => ({ ...x, [k]: undefined })); };

  const khoiGoogle = (
    <div className="pt-1 space-y-3">
      <div className="flex items-center gap-3 text-[11px] text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />hoặc<span className="h-px flex-1 bg-slate-200" />
      </div>
      <GoogleLoginButton onCredential={handleGoogle} disabled={loading} />
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between selection:bg-[#c6f500] selection:text-black relative overflow-hidden">
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-[#c6f500]/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-[#c6f500]/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="border-b border-slate-200/80 bg-white/70 backdrop-blur-xl px-6 py-4 flex items-center justify-between z-10 sticky top-0">
        <Link to="/" className="flex items-center space-x-2">
          <svg className="w-8 h-8" viewBox="0 0 40 40" fill="none">
            <path d="M8 12L15 28L22 12" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M14 26C18 31 24 32 30 14" stroke="#c6f500" strokeWidth="4" strokeLinecap="round" />
          </svg>
          <span className="text-xl font-black italic tracking-tight">
            <span className="text-slate-900">Vibe</span><span className="text-lime-700">Flow</span>
          </span>
        </Link>
        <Link
          to="/admin/login"
          className="text-xs text-slate-500 hover:text-slate-700 transition border border-slate-200 hover:border-slate-300 px-3 py-1.5 rounded-xl"
        >
          🛡️ Cổng Nhân Viên
        </Link>
      </header>

      {/* Card */}
      <main className="flex-1 flex items-center justify-center p-4 z-10">
        <div className="w-full max-w-md bg-white/90 border border-slate-200/90 rounded-3xl p-7 shadow-2xl">

          {/* Title */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center px-3 py-1 rounded-full bg-slate-50 border border-slate-200 text-lime-700 text-xs font-bold uppercase tracking-wider mb-3">
              ⚡ Tài Khoản Khách Hàng
            </div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900">
              {mode === 'login' ? 'Đăng Nhập' : 'Đăng Ký'} <span className="text-lime-700">VibeFlow</span>
            </h1>
            {from !== '/' && (
              <p className="mt-2 text-xs text-slate-500">Đăng nhập để tiếp tục — xong sẽ quay lại trang bạn đang xem.</p>
            )}
          </div>

          {/* Sub-tabs */}
          <div className="flex border-b border-slate-200 mb-5 text-xs font-bold">
            {['login', 'register'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { setMode(m); clearMessages(); setRegErrors({}); }}
                className={`flex-1 pb-3 transition border-b-2 -mb-px ${
                  mode === m ? 'border-[#c6f500] text-lime-700' : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                {m === 'login' ? 'Đăng Nhập' : 'Đăng Ký Thành Viên'}
              </button>
            ))}
          </div>

          {/* Alerts */}
          {errorMessage && (
            <div className="mb-4 p-3 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-600 text-xs flex items-start space-x-2">
              <span className="mt-0.5 shrink-0">⚠️</span>
              <span className="flex-1">{errorMessage}</span>
              <button type="button" onClick={() => setErrorMessage('')} className="font-bold hover:text-slate-900 shrink-0">✕</button>
            </div>
          )}
          {successMessage && (
            <div className="mb-4 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 text-xs flex items-center space-x-2">
              <span>✅</span><span>{successMessage}</span>
            </div>
          )}

          {/* ── Form Đăng Nhập ── */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">Email</label>
                <input
                  type="text" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@example.com" required
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#c6f500] focus:ring-1 focus:ring-[#c6f500] transition"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">Mật Khẩu</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••" required
                    className="w-full bg-white border border-slate-200 rounded-xl pl-4 pr-10 py-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#c6f500] focus:ring-1 focus:ring-[#c6f500] transition"
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-700">
                    {showPassword
                      ? <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" /></svg>
                      : <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                    }
                  </button>
                </div>
              </div>
              <button type="submit" disabled={loading} className="w-full py-3.5 bg-[#c6f500] hover:bg-[#b0dc00] text-black font-black uppercase text-xs tracking-wider rounded-xl transition flex items-center justify-center space-x-2 disabled:opacity-50">
                {loading
                  ? <><svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg><span>Đang đăng nhập...</span></>
                  : <span>Đăng Nhập ➔</span>
                }
              </button>
              {khoiGoogle}
              <p className="text-center text-xs text-slate-500">
                Chưa có tài khoản?{' '}
                <button type="button" onClick={() => { setMode('register'); clearMessages(); }} className="font-bold text-lime-700 hover:underline">
                  Đăng ký ngay
                </button>
              </p>
            </form>
          )}

          {/* ── Form Đăng Ký ── */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3" noValidate>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Họ Và Tên <span className="text-red-500">*</span></label>
                <input type="text" value={regHoTen} onChange={suaO('hoTen', setRegHoTen)} placeholder="Nguyễn Văn An" maxLength={100} autoComplete="name"
                  className={`w-full bg-white border ${vien('hoTen')} rounded-xl px-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#c6f500] transition`} />
                {loiO('hoTen')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Email <span className="text-red-500">*</span></label>
                  <input type="email" value={regEmail} onChange={suaO('email', setRegEmail)} placeholder="email@example.com" maxLength={100} autoComplete="email"
                    className={`w-full bg-white border ${vien('email')} rounded-xl px-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#c6f500] transition`} />
                  {loiO('email')}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Số Điện Thoại</label>
                  <input type="tel" inputMode="numeric" maxLength={10} value={regPhone} onChange={suaO('sdt', setRegPhone)} placeholder="0987654321" autoComplete="tel"
                    className={`w-full bg-white border ${vien('sdt')} rounded-xl px-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#c6f500] transition`} />
                  {loiO('sdt')}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Mật Khẩu <span className="text-red-500">*</span></label>
                  <input type={showRegPassword ? 'text' : 'password'} value={regPassword} onChange={suaO('password', setRegPassword)} placeholder="Ít nhất 6 ký tự" autoComplete="new-password"
                    className={`w-full bg-white border ${vien('password')} rounded-xl px-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#c6f500] transition`} />
                  {loiO('password')}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Xác Nhận <span className="text-red-500">*</span></label>
                  <input type={showRegPassword ? 'text' : 'password'} value={regConfirm} onChange={suaO('confirm', setRegConfirm)} placeholder="Nhập lại mật khẩu" autoComplete="new-password"
                    className={`w-full bg-white border ${vien('confirm')} rounded-xl px-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#c6f500] transition`} />
                  {loiO('confirm')}
                </div>
              </div>
              <label className="flex items-center space-x-2 text-xs text-slate-500 cursor-pointer">
                <input type="checkbox" checked={showRegPassword} onChange={(e) => setShowRegPassword(e.target.checked)} className="w-3.5 h-3.5 rounded bg-white border-slate-300 accent-[#c6f500]" />
                <span>Hiện mật khẩu</span>
              </label>
              <button type="submit" disabled={loading} className="w-full py-3.5 bg-[#c6f500] hover:bg-[#b0dc00] text-black font-black uppercase text-xs tracking-wider rounded-xl transition flex items-center justify-center disabled:opacity-50">
                {loading ? 'Đang tạo tài khoản...' : 'Đăng Ký Ngay ➔'}
              </button>
              {khoiGoogle}
            </form>
          )}

          <Link to={from} className="mt-5 block text-center text-xs text-slate-500 hover:text-slate-800 transition">
            ← Tiếp tục mua sắm, không cần đăng nhập
          </Link>
        </div>
      </main>

      <footer className="border-t border-slate-200/50 py-3 px-6 z-10 text-center">
        <p className="text-[11px] text-slate-400">© 2026 VibeFlow Sneakers</p>
      </footer>
    </div>
  );
}
