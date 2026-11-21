import { useEffect, useState } from 'react';
import axios from 'axios';
import { GIOI_TINH_OPTIONS } from '../constants';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const formatSo = (n) => {
  const v = Number(n);
  return Number.isInteger(v) ? String(v) : v.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
};

/**
 * Thông số giày thể thao của sản phẩm: thuộc tính theo môn (loại đinh, mặt đường, độ đệm, drop...)
 * + giới tính. Không có thông số nào → không hiện gì.
 */
export default function SportSpecs({ product, className = '' }) {
  const [thuocTinhs, setThuocTinhs] = useState([]);
  const id = product?.id;

  useEffect(() => {
    setThuocTinhs([]);
    if (!id) return;
    let alive = true;
    axios.get(`${BASE_URL}/san-pham/${id}/thuoc-tinh`)
      .then((r) => { if (alive) setThuocTinhs(Array.isArray(r.data) ? r.data : []); })
      .catch(() => {});
    return () => { alive = false; };
  }, [id]);

  const gioiTinh = GIOI_TINH_OPTIONS.find((g) => g.id === product?.gioiTinh)?.label || '';
  if (thuocTinhs.length === 0 && !gioiTinh) return null;

  return (
    <div className={`rounded-2xl border border-slate-200 bg-slate-50/60 p-3 ${className}`}>
      <p className="text-[11px] font-black uppercase tracking-wide text-slate-500 mb-2">Thông số</p>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        {thuocTinhs.map((t) => (
          <div key={t.id} className="flex gap-2 min-w-0">
            <dt className="text-slate-500 shrink-0">{t.tenThuocTinh}:</dt>
            <dd
              className="font-bold text-slate-800 min-w-0"
              title={(t.giaTris || []).map((g) => g.moTa).filter(Boolean).join(' • ')}
            >
              {t.kieu === 'SO'
                ? `${formatSo(t.giaTriSo)}${t.donVi ? ` ${t.donVi}` : ''}`
                : (t.giaTris || []).map((g) => g.giaTri).join(', ')}
            </dd>
          </div>
        ))}
        {gioiTinh && (
          <div className="flex gap-2">
            <dt className="text-slate-500">Giới tính:</dt>
            <dd className="font-bold text-slate-800">{gioiTinh}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
