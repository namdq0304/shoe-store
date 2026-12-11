import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authApi } from '../api';
import { useAuthStore } from '../store';
import useAdminFont from './admin/useAdminFont';
import {
  AuthShell, Field, PasswordField, Alert, SubmitButton, Icon, FullPageSpinner,
} from './auth/AuthUI.jsx';

const STAFF_ROLES = ['ADMIN', 'NHAN_VIEN'];

export default function AdminLogin() {
  useAdminFont();
  const navigate = useNavigate();
  const login         = useAuthStore((s) => s.login);
  const session       = useAuthStore((s) => s.session);
  const hasHydrated   = useAuthStore((s) => s._hasHydrated);

  const [username, setUsername]               = useState('');
  const [password, setPassword]               = useState('');
  const [showPassword, setShowPassword]       = useState(false);
  const [loading, setLoading]                 = useState(false);
  const [errorMessage, setErrorMessage]       = useState('');
  const [successMessage, setSuccessMessage]   = useState('');

  // Nếu đã đăng nhập với role staff → vào thẳng /admin
  useEffect(() => {
    if (!hasHydrated) return;
    if (session && STAFF_ROLES.includes((session.role || '').toUpperCase())) {
      navigate('/admin', { replace: true });
    }
  }, [hasHydrated, session, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!username.trim() || !password) {
      setErrorMessage('Vui lòng nhập email và mật khẩu!');
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.loginAdmin({
        username: username.trim(),
        password,
      });

      const roleCode = (res.role || '').toUpperCase();

      if (!STAFF_ROLES.includes(roleCode)) {
        setErrorMessage(`Tài khoản không có quyền truy cập hệ thống quản trị! (role: ${roleCode})`);
        return;
      }

      const sessionData = {
        role:        roleCode,
        name:        res.hoTen || res.email || 'Nhân viên',
        email:       res.email,
        maNhanVien:  res.maNhanVien,
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        id:          res.id,
        idVaiTro:    res.idVaiTro,
        tenVaiTro:   res.tenVaiTro,
      };

      login(sessionData);
      setSuccessMessage(`Chào ${sessionData.name}! Đang vào hệ thống...`);
      setTimeout(() => navigate('/admin', { replace: true }), 400);
    } catch (err) {
      setErrorMessage(err.message || 'Đăng nhập thất bại! Kiểm tra email / mật khẩu.');
    } finally {
      setLoading(false);
    }
  };

  // Đang chờ hydrate
  if (!hasHydrated) return <FullPageSpinner />;

  return (
    <AuthShell
      panel={{
        eyebrow: 'Hệ thống nội bộ',
        title: <>Quản lý cửa hàng<br /><span className="text-[#c6f500]">gọn gàng, nhanh chóng.</span></>,
        desc: 'Cổng dành cho Quản trị viên và Nhân viên VibeFlow — bán hàng tại quầy, xử lý đơn online và quản lý kho tại một nơi.',
        image: 'https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?w=1200&auto=format&fit=crop&q=80',
        features: [
          { icon: 'cart',  title: 'Bán hàng tại quầy',      desc: 'POS nhanh, in hoá đơn K80 ngay sau thanh toán.' },
          { icon: 'box',   title: 'Quản lý sản phẩm & kho', desc: 'Biến thể size, màu, tồn kho luôn chính xác.' },
          { icon: 'chart', title: 'Đơn hàng & thống kê',    desc: 'Theo dõi doanh thu và trạng thái đơn hàng.' },
        ],
      }}
      topRight={(
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 border border-slate-200 bg-white px-3 py-2 rounded-lg">
          <span className="w-2 h-2 rounded-full bg-lime-500 animate-pulse" /> Cổng nhân viên
        </span>
      )}
      footer={<span>© {new Date().getFullYear()} VibeFlow Sneakers — Hệ thống nội bộ</span>}
    >
      <div className="mb-8">
        <span className="w-12 h-12 rounded-2xl bg-slate-900 text-[#c6f500] flex items-center justify-center mb-5 shadow-lg shadow-slate-900/20">
          <Icon name="shield" className="w-6 h-6" />
        </span>
        <h1 className="text-[28px] leading-tight font-black tracking-tight text-slate-900">Đăng nhập quản trị</h1>
        <p className="mt-2 text-sm text-slate-500">Sử dụng tài khoản nhân viên được cấp để truy cập hệ thống.</p>
      </div>

      <Alert type="error" onClose={() => setErrorMessage('')}>{errorMessage}</Alert>
      <Alert type="success">{successMessage}</Alert>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field
          id="admin-email" label="Email nhân viên" icon="mail" type="text" accent="slate" autoFocus
          value={username} onChange={(e) => setUsername(e.target.value)}
          placeholder="nhanvien@vibeflow.com" required autoComplete="username"
        />
        <PasswordField
          id="admin-pass" label="Mật khẩu" accent="slate" placeholder="Nhập mật khẩu" required autoComplete="current-password"
          value={password} onChange={(e) => setPassword(e.target.value)}
          show={showPassword} onToggle={() => setShowPassword(!showPassword)}
        />
        <div className="pt-2">
          <SubmitButton variant="dark" loading={loading} loadingText="Đang xác thực...">Đăng nhập hệ thống</SubmitButton>
        </div>
      </form>

      <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between text-[13px]">
        <Link to="/" className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-900 transition">
          <Icon name="back" className="w-4 h-4" /> Về cửa hàng
        </Link>
        <Link to="/login" className="font-semibold text-slate-600 hover:text-slate-900 transition">
          Bạn là khách hàng?
        </Link>
      </div>
    </AuthShell>
  );
}
