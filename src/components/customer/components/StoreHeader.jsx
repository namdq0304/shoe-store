import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import CategoryNav from './CategoryNav';
import MobileMenu from './MobileMenu';

const ACCOUNT_ITEMS = [
  { subTab: 'orders', icon: '📦', label: 'Đơn hàng của tôi' },
  { subTab: 'profile', icon: '👤', label: 'Thông tin cá nhân' },
  { subTab: 'address', icon: '📍', label: 'Sổ địa chỉ' },
  { subTab: 'password', icon: '🔒', label: 'Đổi mật khẩu' },
];

/** Avatar + tên tài khoản; bấm vào mở menu (đơn hàng, hồ sơ, địa chỉ, mật khẩu, đăng xuất). */
function AccountMenu({ session, onLogout }) {
  const navigate = useNavigate();
  const wrapRef = useRef(null);
  const [open, setOpen] = useState(false);
  const initial = (session?.name || 'U').trim().charAt(0).toUpperCase();

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const go = (subTab) => {
    setOpen(false);
    // Trang chủ đọc state này để mở tab Tài khoản đúng mục
    navigate('/', { state: { activeTab: 'customer', subTab } });
  };

  const handleLogout = () => {
    setOpen(false);
    if (window.confirm('Bạn có chắc muốn đăng xuất?')) onLogout?.();
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex items-center gap-1.5 p-1.5 pr-2 rounded-xl text-xs font-bold text-slate-700 transition ${open ? 'bg-slate-100' : 'hover:bg-slate-100'}`}
      >
        <span className="w-7 h-7 rounded-full bg-indigo-600 text-white font-black text-xs flex items-center justify-center">
          {initial}
        </span>
        <span className="hidden lg:inline max-w-[140px] truncate">{session?.name || 'Tài Khoản'}</span>
        <span aria-hidden="true" className={`text-[9px] text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}>▼</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 bg-white shadow-xl py-2 text-xs z-50"
        >
          <div className="px-4 pb-3 mb-1 border-b border-slate-100 flex items-center gap-3">
            <span className="w-10 h-10 shrink-0 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-black text-sm flex items-center justify-center">
              {initial}
            </span>
            <span className="min-w-0">
              <span className="block font-black text-slate-900 truncate">{session?.name || 'Tài Khoản'}</span>
              {session?.email && <span className="block text-[11px] text-slate-500 truncate">{session.email}</span>}
            </span>
          </div>
          {ACCOUNT_ITEMS.map((it) => (
            <button
              key={it.subTab}
              type="button"
              role="menuitem"
              onClick={() => go(it.subTab)}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-left font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition"
            >
              <span aria-hidden="true" className="w-4 text-center">{it.icon}</span>
              {it.label}
            </button>
          ))}
          <div className="my-1 border-t border-slate-100" />
          <button
            type="button"
            role="menuitem"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-left font-bold text-red-600 hover:bg-red-50 transition"
          >
            <span aria-hidden="true" className="w-4 text-center">⎋</span>
            Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
}

export default function StoreHeader({
                                      activeTab, onChangeTab, menu, onNavigate,
                                      searchQuery, onSearch,
                                      session, isStaff, onLogout,
                                      cartCount, onOpenCart,
                                    }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm">
        <div className="px-4 sm:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <button
                onClick={() => setMobileOpen((v) => !v)}
                className="md:hidden w-9 h-9 rounded-xl bg-slate-100 text-slate-700 font-bold"
                aria-label="Mở menu"
                aria-expanded={mobileOpen}
            >
              {mobileOpen ? '✕' : '☰'}
            </button>

            <div onClick={() => onChangeTab('home')} className="flex items-center space-x-2.5 cursor-pointer">
              <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center">
                <svg className="w-5 h-5" viewBox="0 0 40 40" fill="none">
                  <path d="M8 12L15 28L22 12" stroke="#FFFFFF" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M14 26C18 31 24 32 30 14" stroke="#c7d2fe" strokeWidth="4.5" strokeLinecap="round" />
                </svg>
              </div>
              <span className="text-2xl font-black italic tracking-tight">
              <span className="text-slate-800">Vibe</span><span className="text-indigo-600">Flow</span>
            </span>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <input
                type="text"
                placeholder="Tìm Jordan, Nike, size..."
                value={searchQuery}
                onChange={(e) => onSearch(e.target.value)}
                className="hidden sm:block w-48 lg:w-64 bg-slate-100 border border-slate-300 text-xs px-3.5 py-1.5 rounded-full text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 transition"
            />

            {isStaff && (
                <Link
                    to="/admin"
                    className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-violet-50 border border-violet-200 hover:border-violet-400 text-xs font-bold text-violet-600 transition"
                    title="Mở Bàn Làm Việc Quản Trị & Thu Ngân POS"
                >
                  <span>🛡️</span>
                  <span className="hidden md:inline">Quản Trị POS</span>
                </Link>
            )}

            {session ? (
                <AccountMenu session={session} onLogout={onLogout} />
            ) : (
                <Link to="/login" className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-extrabold uppercase tracking-wide hover:bg-indigo-700 transition shadow-indigo">
                  Đăng Nhập
                </Link>
            )}

            <button onClick={onOpenCart} aria-label="Mở giỏ hàng" className="relative p-2.5 rounded-full bg-slate-100 border border-slate-300 hover:border-indigo-400 text-slate-600 hover:text-indigo-600 transition">
              🛒
              {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-indigo-600 text-white font-black text-[10px] w-5 h-5 rounded-full flex items-center justify-center">
                {cartCount}
              </span>
              )}
            </button>
          </div>
        </div>

        <CategoryNav menu={menu} activeTab={activeTab} onNavigate={onNavigate} />

        {mobileOpen && (
            <MobileMenu
                menu={menu}
                searchQuery={searchQuery}
                onSearch={(v) => { onSearch(v); }}
                onNavigate={onNavigate}
                onClose={() => setMobileOpen(false)}
            />
        )}
      </header>
  );
}