import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';

/**
 * Bộ component giao diện dùng chung cho các trang xác thực (khách hàng + nhân viên).
 * Chỉ lo phần hiển thị — logic gọi API nằm ở AuthLogin / AdminLogin.
 */

// ── Icon (stroke, 24x24) ────────────────────────────────────────────────────
const P = {
  mail: 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
  lock: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z',
  user: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
  phone: 'M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z',
  eye: 'M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z',
  eyeOff: 'M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18',
  alert: 'M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z',
  check: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
  x: 'M6 18L18 6M6 6l12 12',
  arrow: 'M14 5l7 7m0 0l-7 7m7-7H3',
  back: 'M10 19l-7-7m0 0l7-7m-7 7h18',
  shield: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
  truck: 'M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0',
  gift: 'M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7',
  refresh: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15',
  chart: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
  cart: 'M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z',
  box: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
};

export function Icon({ name, className = 'w-4 h-4' }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={P[name]} />
    </svg>
  );
}

export function Spinner({ className = 'w-4 h-4' }) {
  return (
    <svg className={`animate-spin ${className}`} fill="none" viewBox="0 0 24 24" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

export function Logo({ dark = false, to = '/' }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group">
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center transition group-hover:rotate-[-6deg] ${dark ? 'bg-[#c6f500]' : 'bg-slate-900'}`}>
        <svg className="w-5 h-5" viewBox="0 0 40 40" fill="none">
          <path d="M8 12L15 28L22 12" stroke={dark ? '#0f172a' : '#ffffff'} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M14 26C18 31 24 32 30 14" stroke={dark ? '#0f172a' : '#c6f500'} strokeWidth="4.5" strokeLinecap="round" />
        </svg>
      </span>
      <span className="text-xl font-black italic tracking-tight">
        <span className={dark ? 'text-white' : 'text-slate-900'}>Vibe</span>
        <span className={dark ? 'text-[#c6f500]' : 'text-lime-600'}>Flow</span>
      </span>
    </Link>
  );
}

// ── Ô nhập liệu ────────────────────────────────────────────────────────────
const inputBase =
  'peer w-full h-12 bg-slate-50 border rounded-xl text-sm text-slate-900 placeholder-slate-400 ' +
  'focus:outline-none focus:bg-white focus:ring-4 transition disabled:opacity-60';

export function Field({
  id, label, icon, error, hint, required, right, accent = 'lime', className = '', ...inputProps
}) {
  const ring = accent === 'slate'
    ? 'focus:border-slate-900 focus:ring-slate-900/10'
    : 'focus:border-lime-500 focus:ring-[#c6f500]/30';
  const border = error ? 'border-red-400 bg-red-50/40' : 'border-slate-200 hover:border-slate-300';
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="block text-[13px] font-semibold text-slate-700 mb-1.5">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      <div className="relative">
        {icon && (
          <span className={`absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none ${error ? 'text-red-400' : 'text-slate-400'}`}>
            <Icon name={icon} />
          </span>
        )}
        <input
          id={id}
          aria-invalid={!!error}
          className={`${inputBase} ${ring} ${border} ${icon ? 'pl-10' : 'pl-4'} ${right ? 'pr-11' : 'pr-4'}`}
          {...inputProps}
        />
        {right && <span className="absolute inset-y-0 right-0 flex items-center pr-1.5">{right}</span>}
      </div>
      {error
        ? <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1"><Icon name="alert" className="w-3.5 h-3.5 shrink-0" />{error}</p>
        : hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

/** Ô mật khẩu có nút ẩn/hiện + cảnh báo Caps Lock. */
export function PasswordField({ show, onToggle, ...props }) {
  const [caps, setCaps] = useState(false);
  const checkCaps = (e) => setCaps(!!e.getModifierState?.('CapsLock'));
  return (
    <div>
      <Field
        type={show ? 'text' : 'password'}
        icon="lock"
        onKeyUp={checkCaps}
        onKeyDown={checkCaps}
        onBlur={() => setCaps(false)}
        right={onToggle && (
          <button
            type="button" onClick={onToggle} tabIndex={-1}
            aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <Icon name={show ? 'eyeOff' : 'eye'} />
          </button>
        )}
        {...props}
      />
      {caps && (
        <p className="mt-1.5 text-xs text-amber-600 flex items-center gap-1">
          <Icon name="alert" className="w-3.5 h-3.5" /> Caps Lock đang bật
        </p>
      )}
    </div>
  );
}

/** Thanh đánh giá độ mạnh mật khẩu (chỉ mang tính gợi ý, không chặn submit). */
export function PasswordStrength({ value }) {
  if (!value) return null;
  let score = 0;
  if (value.length >= 6) score++;
  if (value.length >= 10) score++;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score++;
  if (/\d/.test(value)) score++;
  if (/[^A-Za-z0-9]/.test(value)) score++;
  const level = value.length < 6 ? 0 : Math.min(3, Math.max(1, score - 1));
  const meta = [
    { label: 'Quá ngắn', color: 'bg-red-500', text: 'text-red-600' },
    { label: 'Yếu', color: 'bg-orange-400', text: 'text-orange-600' },
    { label: 'Khá', color: 'bg-yellow-400', text: 'text-yellow-700' },
    { label: 'Mạnh', color: 'bg-lime-500', text: 'text-lime-700' },
  ][level];
  return (
    <div className="mt-2 flex items-center gap-2">
      <div className="flex-1 grid grid-cols-3 gap-1">
        {[1, 2, 3].map((i) => (
          <span key={i} className={`h-1 rounded-full transition-colors ${i <= Math.max(level, value ? 1 : 0) ? meta.color : 'bg-slate-200'}`} />
        ))}
      </div>
      <span className={`text-[11px] font-semibold w-14 text-right ${meta.text}`}>{meta.label}</span>
    </div>
  );
}

/** Ô OTP 6 ký tự dạng từng ô, hỗ trợ dán cả mã. value: chuỗi số. */
export function OtpInput({ value, onChange, error, id = 'otp', autoFocus = true }) {
  const refs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  const setAt = (i, ch) => {
    const arr = digits.slice();
    arr[i] = ch;
    onChange(arr.join('').slice(0, 6));
  };
  const handleChange = (i) => (e) => {
    const raw = e.target.value.replace(/\D/g, '');
    if (!raw) { setAt(i, ''); return; }
    if (raw.length > 1) { // dán / autofill nhiều số
      const merged = (digits.slice(0, i).join('') + raw).slice(0, 6);
      onChange(merged);
      refs.current[Math.min(merged.length, 5)]?.focus();
      return;
    }
    setAt(i, raw);
    if (i < 5) refs.current[i + 1]?.focus();
  };
  const handleKey = (i) => (e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      e.preventDefault();
      setAt(i - 1, '');
      refs.current[i - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
    else if (e.key === 'ArrowRight' && i < 5) refs.current[i + 1]?.focus();
  };
  const handlePaste = (e) => {
    const txt = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!txt) return;
    e.preventDefault();
    onChange(txt);
    refs.current[Math.min(txt.length, 5)]?.focus();
  };

  return (
    <div>
      <div className="flex justify-between gap-2" onPaste={handlePaste}>
        {digits.map((d, i) => (
          <input
            key={i}
            id={i === 0 ? id : undefined}
            ref={(el) => { refs.current[i] = el; }}
            type="text" inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'}
            maxLength={6} value={d} autoFocus={autoFocus && i === 0}
            onChange={handleChange(i)} onKeyDown={handleKey(i)} onFocus={(e) => e.target.select()}
            aria-label={`Chữ số OTP thứ ${i + 1}`}
            className={`w-full aspect-square max-w-[52px] text-center text-xl font-black rounded-xl border bg-white focus:outline-none focus:ring-4 transition
              ${error ? 'border-red-400' : d ? 'border-lime-500' : 'border-slate-200'} focus:border-lime-500 focus:ring-[#c6f500]/30`}
          />
        ))}
      </div>
      {error && <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1"><Icon name="alert" className="w-3.5 h-3.5" />{error}</p>}
    </div>
  );
}

// ── Thông báo ──────────────────────────────────────────────────────────────
export function Alert({ type = 'error', children, onClose }) {
  if (!children) return null;
  const s = type === 'error'
    ? 'bg-red-50 border-red-200 text-red-700'
    : 'bg-lime-50 border-lime-200 text-lime-800';
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`mb-5 p-3.5 rounded-xl border text-[13px] flex items-start gap-2.5 animate-fadeIn ${s}`}>
      <Icon name={type === 'error' ? 'alert' : 'check'} className="w-5 h-5 shrink-0" />
      <span className="flex-1 leading-5">{children}</span>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Đóng" className="shrink-0 opacity-60 hover:opacity-100">
          <Icon name="x" />
        </button>
      )}
    </div>
  );
}

// ── Nút ────────────────────────────────────────────────────────────────────
export function SubmitButton({ loading, loadingText, children, variant = 'lime', disabled, ...rest }) {
  const v = variant === 'dark'
    ? 'bg-slate-900 hover:bg-slate-800 text-white shadow-slate-900/20'
    : 'bg-[#c6f500] hover:bg-[#b4e000] text-slate-900 shadow-lime-500/30';
  return (
    <button
      type="submit" disabled={loading || disabled}
      className={`group w-full h-12 rounded-xl font-bold text-sm shadow-lg transition active:scale-[0.99]
        flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed ${v}`}
      {...rest}
    >
      {loading ? <><Spinner /><span>{loadingText}</span></> : (
        <>
          <span>{children}</span>
          <Icon name="arrow" className="w-4 h-4 transition group-hover:translate-x-0.5" />
        </>
      )}
    </button>
  );
}

export function TextButton({ className = '', ...props }) {
  return (
    <button
      type="button"
      className={`text-[13px] font-semibold text-lime-700 hover:text-lime-800 hover:underline underline-offset-2 disabled:text-slate-400 disabled:no-underline disabled:cursor-not-allowed ${className}`}
      {...props}
    />
  );
}

export function Divider({ children = 'hoặc' }) {
  return (
    <div className="flex items-center gap-3 text-xs text-slate-400">
      <span className="h-px flex-1 bg-slate-200" />{children}<span className="h-px flex-1 bg-slate-200" />
    </div>
  );
}

/** Tab chuyển kiểu "segmented control". */
export function SegmentedTabs({ value, onChange, items }) {
  const idx = Math.max(0, items.findIndex((it) => it.value === value));
  return (
    <div className="relative grid grid-cols-2 p-1 bg-slate-100 rounded-xl mb-6" role="tablist">
      <span
        className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] bg-white rounded-lg shadow-sm transition-transform duration-300 ease-out"
        style={{ transform: `translateX(${idx * 100}%)` }}
      />
      {items.map((it) => (
        <button
          key={it.value} type="button" role="tab" aria-selected={value === it.value}
          onClick={() => onChange(it.value)}
          className={`relative z-10 h-10 text-sm font-semibold transition ${value === it.value ? 'text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

// ── Khung trang 2 cột ──────────────────────────────────────────────────────
/**
 * Bố cục trang xác thực: cột trái = panel thương hiệu (ẩn trên mobile), cột phải = form.
 * panel: { eyebrow, title, desc, features: [{icon, title, desc}], image, dark }
 */
export function AuthShell({ panel, topRight, footer, children }) {
  return (
    <div className="min-h-screen bg-white text-slate-900 flex selection:bg-[#c6f500] selection:text-black">
      {/* Panel thương hiệu */}
      <aside className="hidden lg:flex lg:w-[46%] xl:w-1/2 relative overflow-hidden bg-slate-950 text-white">
        {panel.image && (
          <img src={panel.image} alt="" className="absolute inset-0 w-full h-full object-cover opacity-40 scale-105" />
        )}
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-950/80 to-slate-900/30" />
        <div className="absolute -top-40 -right-40 w-[28rem] h-[28rem] rounded-full bg-[#c6f500]/20 blur-[120px]" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-[#c6f500]/10 blur-[100px]" />
        {/* lưới chấm trang trí */}
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '22px 22px' }}
        />

        <div className="relative z-10 flex flex-col justify-between w-full p-10 xl:p-14">
          <Logo dark />

          <div className="max-w-md">
            {panel.eyebrow && (
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#c6f500] text-xs font-bold uppercase tracking-wider backdrop-blur">
                <span className="w-1.5 h-1.5 rounded-full bg-[#c6f500] animate-pulse" />{panel.eyebrow}
              </span>
            )}
            <h2 className="mt-5 text-4xl xl:text-5xl font-black leading-[1.05] tracking-tight">{panel.title}</h2>
            {panel.desc && <p className="mt-4 text-slate-300 text-[15px] leading-relaxed">{panel.desc}</p>}

            {panel.features?.length > 0 && (
              <ul className="mt-9 space-y-4">
                {panel.features.map((f) => (
                  <li key={f.title} className="flex items-start gap-3.5">
                    <span className="w-10 h-10 shrink-0 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center text-[#c6f500]">
                      <Icon name={f.icon} className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="font-semibold text-sm">{f.title}</p>
                      <p className="text-slate-400 text-[13px]">{f.desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="text-xs text-slate-500">© {new Date().getFullYear()} VibeFlow Sneakers. Bảo lưu mọi quyền.</p>
        </div>
      </aside>

      {/* Cột form */}
      <main className="flex-1 flex flex-col min-h-screen relative">
        <div className="absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-[#c6f500]/10 to-transparent pointer-events-none lg:hidden" />
        <header className="relative z-10 flex items-center justify-between px-5 sm:px-8 py-5">
          <span className="lg:invisible"><Logo /></span>
          {topRight}
        </header>

        <div className="relative z-10 flex-1 flex items-center justify-center px-5 sm:px-8 pb-10">
          <div className="w-full max-w-[420px]">{children}</div>
        </div>

        {footer && <footer className="relative z-10 px-5 sm:px-8 pb-6 text-center text-xs text-slate-400">{footer}</footer>}
      </main>
    </div>
  );
}

export function FullPageSpinner() {
  return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <Spinner className="w-6 h-6 text-lime-500" />
    </div>
  );
}
