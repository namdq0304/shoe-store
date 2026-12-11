import { useEffect } from 'react';

/**
 * Bật bộ chữ riêng của khu quản trị (class `admin-ui` trên <body>, xem src/index.css).
 * Gắn lên body chứ không lên div gốc để modal/portal cũng dùng chung font.
 */
export default function useAdminFont() {
  useEffect(() => {
    document.body.classList.add('admin-ui');
    return () => document.body.classList.remove('admin-ui');
  }, []);
}
