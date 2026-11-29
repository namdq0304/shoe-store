import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { authApi } from '../api';
import { useAuthStore, useCartStore } from '../store';
import GoogleLoginButton from './GoogleLoginButton.jsx';
import {
  AuthShell, Field, PasswordField, PasswordStrength, OtpInput, Alert,
  SubmitButton, TextButton, Divider, SegmentedTabs, Icon, FullPageSpinner,
} from './auth/AuthUI.jsx';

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
  ); // 'login' | 'register' | 'forgot'
  const [regErrors, setRegErrors] = useState({});

  // OTP đăng ký
  const [regOtpSent, setRegOtpSent] = useState(false);
  const [regOtp, setRegOtp]         = useState('');
  // Quên mật khẩu: step 1 = nhập email, step 2 = nhập OTP + mật khẩu mới
  const [fpStep, setFpStep]         = useState(1);
  const [fpEmail, setFpEmail]       = useState('');
  const [fpOtp, setFpOtp]           = useState('');
  const [fpPassword, setFpPassword] = useState('');
  const [fpConfirm, setFpConfirm]   = useState('');
  const [fpErrors, setFpErrors]     = useState({});
  // Đếm ngược "Gửi lại mã" (dùng chung cho đăng ký & quên mật khẩu)
  const [cooldown, setCooldown]     = useState(0);
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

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
    return <FullPageSpinner />;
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
    if (regOtpSent && !/^\d{6}$/.test(regOtp.trim())) er.otp = 'Mã OTP gồm 6 chữ số!';
    setRegErrors(er);
    if (Object.keys(er).length) return;

    const payload = {
      hoTen: regHoTen.trim(), email: regEmail.trim(),
      sdt: regPhone.trim(), password: regPassword,
    };
    setLoading(true);
    try {
      if (!regOtpSent) {
        // Bước 1: gửi OTP về email
        const res = await authApi.registerSendOtp(payload);
        setRegOtpSent(true);
        setRegOtp('');
        setCooldown(res?.choGuiLaiGiay || 60);
        setSuccessMessage(res?.message || 'Đã gửi mã OTP tới email của bạn!');
        return;
      }
      // Bước 2: xác thực OTP + tạo tài khoản
      const res = await authApi.registerCustomer({ ...payload, otp: regOtp.trim() });
      await hoanTatDangNhap(res, res.message || 'Đăng ký thành công!');
    } catch (err) {
      if (err?.data?.errors) setRegErrors(err.data.errors);
      setErrorMessage(err.message || 'Đăng ký thất bại, vui lòng thử lại!');
    } finally {
      setLoading(false);
    }
  };

  const resendRegisterOtp = async () => {
    if (cooldown > 0 || loading) return;
    clearMessages();
    setLoading(true);
    try {
      const res = await authApi.registerSendOtp({
        hoTen: regHoTen.trim(), email: regEmail.trim(), sdt: regPhone.trim(), password: regPassword,
      });
      setCooldown(res?.choGuiLaiGiay || 60);
      setSuccessMessage(res?.message || 'Đã gửi lại mã OTP!');
    } catch (err) {
      setErrorMessage(err.message || 'Không gửi lại được mã!');
    } finally {
      setLoading(false);
    }
  };

  // ── Quên mật khẩu ─────────────────────────────────────────────────────────
  const openForgot = () => {
    clearMessages();
    setFpErrors({});
    setFpStep(1);
    setFpEmail(email.trim());
    setFpOtp(''); setFpPassword(''); setFpConfirm('');
    setCooldown(0); // đếm ngược đăng ký không áp cho quên mật khẩu (backend tự chặn theo từng loại)
    setMode('forgot');
  };

  const sendForgotOtp = async (e) => {
    e?.preventDefault();
    clearMessages();
    if (!EMAIL_REGEX.test(fpEmail.trim())) { setFpErrors({ email: 'Email không đúng định dạng!' }); return; }
    if (cooldown > 0) return;
    setFpErrors({});
    setLoading(true);
    try {
      const res = await authApi.forgotPasswordOtp(fpEmail.trim());
      setFpStep(2);
      setCooldown(res?.choGuiLaiGiay || 60);
      setSuccessMessage(res?.message || 'Đã gửi mã OTP!');
    } catch (err) {
      setErrorMessage(err.message || 'Không gửi được mã OTP!');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    clearMessages();
    const er = {};
    if (!/^\d{6}$/.test(fpOtp.trim())) er.otp = 'Mã OTP gồm 6 chữ số!';
    if (fpPassword.length < 6) er.matKhauMoi = 'Mật khẩu ít nhất 6 ký tự!';
    if (fpPassword !== fpConfirm) er.confirm = 'Mật khẩu xác nhận không khớp!';
    setFpErrors(er);
    if (Object.keys(er).length) return;
    setLoading(true);
    try {
      const res = await authApi.resetPassword({ email: fpEmail.trim(), otp: fpOtp.trim(), matKhauMoi: fpPassword });
      setEmail(fpEmail.trim());
      setPassword('');
      setMode('login');
      setSuccessMessage(res?.message || 'Đặt lại mật khẩu thành công! Vui lòng đăng nhập.');
    } catch (err) {
      if (err?.data?.errors) setFpErrors(err.data.errors);
      setErrorMessage(err.message || 'Đặt lại mật khẩu thất bại!');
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

  const suaO = (k, setter) => (e) => {
    setter(e.target.value);
    if (regErrors[k]) setRegErrors((x) => ({ ...x, [k]: undefined }));
    // Đổi email / thông tin sau khi đã gửi OTP → phải gửi lại mã cho thông tin mới
    if (k === 'email' && regOtpSent) { setRegOtpSent(false); setRegOtp(''); }
  };
  const doiMode = (m) => { setMode(m); clearMessages(); setRegErrors({}); };

  const khoiGoogle = (
    <div className="space-y-4">
      <Divider>hoặc tiếp tục với</Divider>
      <GoogleLoginButton onCredential={handleGoogle} disabled={loading} />
    </div>
  );

  const tieuDe = {
    login:    { h: 'Chào mừng trở lại 👋', p: from !== '/' ? 'Đăng nhập để tiếp tục — xong sẽ quay lại trang bạn đang xem.' : 'Đăng nhập để theo dõi đơn hàng và nhận ưu đãi thành viên.' },
    register: { h: 'Tạo tài khoản mới', p: regOtpSent ? 'Bước 2/2 — nhập mã xác thực đã gửi tới email.' : 'Bước 1/2 — điền thông tin, chúng tôi sẽ gửi mã OTP xác thực email.' },
    forgot:   { h: 'Quên mật khẩu?', p: fpStep === 1 ? 'Nhập email đã đăng ký, chúng tôi sẽ gửi mã OTP để đặt lại mật khẩu.' : 'Nhập mã OTP và mật khẩu mới cho tài khoản của bạn.' },
  }[mode];

  return (
    <AuthShell
      panel={{
        eyebrow: 'VibeFlow Member',
        title: <>Bước đi tự tin,<br /><span className="text-[#c6f500]">phong cách riêng.</span></>,
        desc: 'Tham gia cộng đồng VibeFlow để mua sắm sneaker chính hãng nhanh hơn và nhận ưu đãi dành riêng cho thành viên.',
        image: 'https://images.unsplash.com/photo-1552346154-21d32810aba3?w=1200&auto=format&fit=crop&q=80',
        features: [
          { icon: 'truck',   title: 'Theo dõi đơn hàng', desc: 'Cập nhật trạng thái giao hàng theo thời gian thực.' },
          { icon: 'gift',    title: 'Ưu đãi thành viên', desc: 'Voucher và chương trình khuyến mãi độc quyền.' },
          { icon: 'refresh', title: 'Đặt hàng nhanh',    desc: 'Lưu sổ địa chỉ, giỏ hàng đồng bộ mọi thiết bị.' },
        ],
      }}
      topRight={(
        <Link
          to="/admin/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 hover:border-slate-300 bg-white px-3 py-2 rounded-lg transition"
        >
          <Icon name="shield" className="w-3.5 h-3.5" /> Cổng nhân viên
        </Link>
      )}
      footer={<span className="lg:hidden">© {new Date().getFullYear()} VibeFlow Sneakers</span>}
    >
      {/* Tiêu đề */}
      <div className="mb-7">
        {mode === 'forgot' && (
          <button type="button" onClick={() => doiMode('login')} className="mb-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-500 hover:text-slate-900 transition">
            <Icon name="back" className="w-4 h-4" /> Quay lại đăng nhập
          </button>
        )}
        <h1 className="text-[28px] leading-tight font-black tracking-tight text-slate-900">{tieuDe.h}</h1>
        <p className="mt-2 text-sm text-slate-500 leading-relaxed">{tieuDe.p}</p>
      </div>

      {mode !== 'forgot' && (
        <SegmentedTabs
          value={mode}
          onChange={doiMode}
          items={[{ value: 'login', label: 'Đăng nhập' }, { value: 'register', label: 'Đăng ký' }]}
        />
      )}

      <Alert type="error" onClose={() => setErrorMessage('')}>{errorMessage}</Alert>
      <Alert type="success">{successMessage}</Alert>

      {/* ── Form Đăng Nhập ── */}
      {mode === 'login' && (
        <form onSubmit={handleLogin} className="space-y-4 animate-fadeIn" key="login">
          <Field
            id="login-email" label="Email" icon="mail" type="text" autoComplete="username" autoFocus
            value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" required
          />
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-pass" className="text-[13px] font-semibold text-slate-700">Mật khẩu</label>
              <TextButton onClick={openForgot}>Quên mật khẩu?</TextButton>
            </div>
            <PasswordField
              id="login-pass" autoComplete="current-password" placeholder="Nhập mật khẩu" required
              value={password} onChange={(e) => setPassword(e.target.value)}
              show={showPassword} onToggle={() => setShowPassword(!showPassword)}
            />
          </div>
          <div className="pt-1">
            <SubmitButton loading={loading} loadingText="Đang đăng nhập...">Đăng nhập</SubmitButton>
          </div>
          {khoiGoogle}
          <p className="text-center text-[13px] text-slate-500 pt-1">
            Chưa có tài khoản? <TextButton onClick={() => doiMode('register')}>Đăng ký ngay</TextButton>
          </p>
        </form>
      )}

      {/* ── Form Đăng Ký ── */}
      {mode === 'register' && (
        <form onSubmit={handleRegister} className="space-y-4 animate-fadeIn" noValidate key="register">
          {!regOtpSent ? (
            <>
              <Field
                id="reg-name" label="Họ và tên" icon="user" required autoFocus
                type="text" value={regHoTen} onChange={suaO('hoTen', setRegHoTen)} placeholder="Nguyễn Văn An"
                maxLength={100} autoComplete="name" error={regErrors.hoTen}
              />
              <Field
                id="reg-email" label="Email" icon="mail" required
                type="email" value={regEmail} onChange={suaO('email', setRegEmail)} placeholder="email@example.com"
                maxLength={100} autoComplete="email" error={regErrors.email}
              />
              <Field
                id="reg-phone" label="Số điện thoại" icon="phone"
                type="tel" inputMode="numeric" maxLength={10} value={regPhone}
                onChange={(e) => suaO('sdt', setRegPhone)({ target: { value: e.target.value.replace(/\D/g, '') } })}
                placeholder="0987654321" autoComplete="tel" error={regErrors.sdt} hint="Không bắt buộc"
              />
              <div>
                <PasswordField
                  id="reg-pass" label="Mật khẩu" required autoComplete="new-password" placeholder="Ít nhất 6 ký tự"
                  value={regPassword} onChange={suaO('password', setRegPassword)} error={regErrors.password}
                  show={showRegPassword} onToggle={() => setShowRegPassword(!showRegPassword)}
                />
                <PasswordStrength value={regPassword} />
              </div>
              <PasswordField
                id="reg-confirm" label="Xác nhận mật khẩu" required autoComplete="new-password" placeholder="Nhập lại mật khẩu"
                value={regConfirm} onChange={suaO('confirm', setRegConfirm)}
                error={regErrors.confirm || (regConfirm && regConfirm !== regPassword ? 'Mật khẩu xác nhận chưa khớp' : '')}
                show={showRegPassword}
              />
            </>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-4">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 shrink-0 rounded-xl bg-[#c6f500] text-slate-900 flex items-center justify-center">
                  <Icon name="mail" className="w-5 h-5" />
                </span>
                <div className="text-[13px] text-slate-600 leading-5">
                  Mã gồm 6 chữ số đã được gửi tới<br />
                  <span className="font-semibold text-slate-900 break-all">{regEmail.trim()}</span>
                </div>
              </div>
              <OtpInput
                id="reg-otp" value={regOtp} error={regErrors.otp}
                onChange={(v) => { setRegOtp(v); if (regErrors.otp) setRegErrors((x) => ({ ...x, otp: undefined })); }}
              />
              <div className="flex items-center justify-between">
                <button type="button" onClick={() => { setRegOtpSent(false); setRegOtp(''); clearMessages(); }}
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-slate-500 hover:text-slate-900">
                  <Icon name="back" className="w-3.5 h-3.5" /> Sửa thông tin
                </button>
                <TextButton onClick={resendRegisterOtp} disabled={cooldown > 0 || loading}>
                  {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi lại mã'}
                </TextButton>
              </div>
            </div>
          )}

          <div className="pt-1">
            <SubmitButton loading={loading} loadingText={regOtpSent ? 'Đang tạo tài khoản...' : 'Đang gửi mã OTP...'}>
              {regOtpSent ? 'Xác nhận & tạo tài khoản' : 'Tiếp tục'}
            </SubmitButton>
          </div>
          {!regOtpSent && khoiGoogle}
          <p className="text-center text-[13px] text-slate-500 pt-1">
            Đã có tài khoản? <TextButton onClick={() => doiMode('login')}>Đăng nhập</TextButton>
          </p>
        </form>
      )}

      {/* ── Form Quên Mật Khẩu ── */}
      {mode === 'forgot' && (
        <div className="animate-fadeIn">
          {/* Thanh tiến trình 2 bước */}
          <div className="flex items-center gap-2 mb-6">
            {['Nhập email', 'Đặt mật khẩu mới'].map((t, i) => (
              <React.Fragment key={t}>
                <div className="flex items-center gap-2">
                  <span className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center transition
                    ${fpStep > i + 1 ? 'bg-slate-900 text-[#c6f500]' : fpStep === i + 1 ? 'bg-[#c6f500] text-slate-900' : 'bg-slate-100 text-slate-400'}`}>
                    {fpStep > i + 1 ? '✓' : i + 1}
                  </span>
                  <span className={`text-xs font-semibold ${fpStep >= i + 1 ? 'text-slate-900' : 'text-slate-400'}`}>{t}</span>
                </div>
                {i === 0 && <span className={`flex-1 h-px ${fpStep > 1 ? 'bg-slate-900' : 'bg-slate-200'}`} />}
              </React.Fragment>
            ))}
          </div>

          {fpStep === 1 ? (
            <form onSubmit={sendForgotOtp} className="space-y-4" noValidate>
              <Field
                id="fp-email" label="Email" icon="mail" type="email" autoComplete="email" maxLength={100} autoFocus
                value={fpEmail} onChange={(e) => { setFpEmail(e.target.value); setFpErrors({}); }}
                placeholder="email@example.com" error={fpErrors.email}
              />
              <SubmitButton loading={loading} loadingText="Đang gửi mã..." disabled={cooldown > 0}>
                {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi mã OTP'}
              </SubmitButton>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
              <div>
                <p className="text-[13px] font-semibold text-slate-700 mb-1.5">
                  Mã OTP gửi tới <span className="text-lime-700 break-all">{fpEmail.trim()}</span>
                </p>
                <OtpInput
                  id="fp-otp" value={fpOtp} error={fpErrors.otp}
                  onChange={(v) => { setFpOtp(v); setFpErrors((x) => ({ ...x, otp: undefined })); }}
                />
                <div className="mt-2 flex items-center justify-between">
                  <button type="button" onClick={() => { setFpStep(1); clearMessages(); }}
                    className="inline-flex items-center gap-1 text-[13px] font-semibold text-slate-500 hover:text-slate-900">
                    <Icon name="back" className="w-3.5 h-3.5" /> Đổi email
                  </button>
                  <TextButton onClick={() => sendForgotOtp()} disabled={cooldown > 0 || loading}>
                    {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi lại mã'}
                  </TextButton>
                </div>
              </div>
              <div>
                <PasswordField
                  id="fp-pass" label="Mật khẩu mới" autoComplete="new-password" placeholder="Ít nhất 6 ký tự"
                  value={fpPassword} onChange={(e) => { setFpPassword(e.target.value); setFpErrors((x) => ({ ...x, matKhauMoi: undefined })); }}
                  error={fpErrors.matKhauMoi} show={showRegPassword} onToggle={() => setShowRegPassword(!showRegPassword)}
                />
                <PasswordStrength value={fpPassword} />
              </div>
              <PasswordField
                id="fp-confirm" label="Xác nhận mật khẩu" autoComplete="new-password" placeholder="Nhập lại mật khẩu"
                value={fpConfirm} onChange={(e) => { setFpConfirm(e.target.value); setFpErrors((x) => ({ ...x, confirm: undefined })); }}
                error={fpErrors.confirm || (fpConfirm && fpConfirm !== fpPassword ? 'Mật khẩu xác nhận chưa khớp' : '')}
                show={showRegPassword}
              />
              <div className="pt-1">
                <SubmitButton loading={loading} loadingText="Đang xử lý...">Đặt lại mật khẩu</SubmitButton>
              </div>
            </form>
          )}
        </div>
      )}

      <div className="mt-8 pt-6 border-t border-slate-100 text-center">
        <Link to={from} className="inline-flex items-center gap-1.5 text-[13px] text-slate-500 hover:text-slate-900 transition">
          <Icon name="cart" className="w-4 h-4" /> Tiếp tục mua sắm, không cần đăng nhập
        </Link>
      </div>
    </AuthShell>
  );
}
