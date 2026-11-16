import React, { useEffect, useRef, useState } from 'react';

/**
 * Nút "Đăng nhập với Google" — Google Identity Services (https://developers.google.com/identity/gsi/web).
 * Google trả về credential (ID token) → gửi lên backend /auth/customer/google để xác minh.
 *
 * Cấu hình: shoe-store/.env → VITE_GOOGLE_CLIENT_ID=<OAuth Client ID loại Web application>
 * (cùng Client ID với google.client-id ở backend; Authorized JavaScript origins phải có http://localhost:3000)
 *
 * Props: onCredential(credential) — gọi khi người dùng chọn tài khoản Google; disabled.
 */
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const GSI_SRC = 'https://accounts.google.com/gsi/client';

let gsiPromise = null;
function loadGsi() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gsiPromise) {
    gsiPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = GSI_SRC;
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => { gsiPromise = null; reject(new Error('Không tải được Google Sign-In')); };
      document.head.appendChild(s);
    });
  }
  return gsiPromise;
}

export default function GoogleLoginButton({ onCredential, disabled }) {
  const boxRef = useRef(null);
  const cbRef = useRef(onCredential);
  cbRef.current = onCredential;
  const [loi, setLoi] = useState('');

  useEffect(() => {
    if (!CLIENT_ID) return undefined;
    let huy = false;
    loadGsi()
      .then(() => {
        if (huy || !boxRef.current) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (resp) => cbRef.current?.(resp.credential),
          ux_mode: 'popup',
          cancel_on_tap_outside: true,
        });
        boxRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(boxRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          locale: 'vi',
          width: Math.min(boxRef.current.offsetWidth || 360, 400),
        });
      })
      .catch((e) => !huy && setLoi(e.message));
    return () => { huy = true; };
  }, []);

  if (!CLIENT_ID) {
    return (
      <button type="button" disabled
        title="Thêm VITE_GOOGLE_CLIENT_ID vào shoe-store/.env để bật đăng nhập Google"
        className="w-full py-3 rounded-full border border-slate-200 bg-slate-50 text-xs font-bold text-slate-400 cursor-not-allowed">
        Đăng nhập với Google (chưa cấu hình)
      </button>
    );
  }

  return (
    <div className={disabled ? 'pointer-events-none opacity-50' : ''}>
      <div ref={boxRef} className="flex justify-center min-h-[44px]" />
      {loi && <p className="mt-1 text-center text-[11px] text-red-600">{loi}</p>}
    </div>
  );
}
