import { useEffect, useMemo, useState } from 'react';
import { INPUT_CLS } from '../../constants';
import diaGioiApi from '../../../../api/diaGioiApi';
import SearchSelect, { normalizeVi } from './SearchSelect';

const SDT_REGEX = /^0\d{9}$/;

export const emptyAddress = (session) => ({
  nguoiNhan: session?.name || '',
  sdt: session?.phone || '',
  tinhThanh: '',
  quanHuyen: '',
  phuongXa: '',
  diaChiChiTiet: '',
  macDinh: false,
});

export function validateAddress(f) {
  const e = {};
  if (!f.nguoiNhan.trim()) e.nguoiNhan = 'Vui lòng nhập tên người nhận!';
  else if (f.nguoiNhan.trim().length > 100) e.nguoiNhan = 'Tối đa 100 ký tự!';
  if (!f.sdt.trim()) e.sdt = 'Vui lòng nhập số điện thoại!';
  else if (!SDT_REGEX.test(f.sdt.trim())) e.sdt = 'SĐT gồm 10 số, bắt đầu bằng 0!';
  if (!f.tinhThanh.trim()) e.tinhThanh = 'Vui lòng chọn Tỉnh / Thành phố!';
  if (!f.phuongXa.trim()) e.phuongXa = 'Vui lòng chọn Phường / Xã!';
  if (!f.diaChiChiTiet.trim()) e.diaChiChiTiet = 'Vui lòng nhập số nhà, tên đường!';
  return e;
}

/** Ghép địa chỉ thành 1 dòng (giống diaChiDayDu backend trả về). */
export const formatAddress = (a) =>
  a?.diaChiDayDu || [a?.diaChiChiTiet, a?.phuongXa, a?.quanHuyen, a?.tinhThanh].filter((x) => x && x.trim()).join(', ');

/**
 * Các ô nhập địa chỉ — dùng chung cho Sổ địa chỉ và form Thanh toán.
 * Theo địa giới hành chính mới (từ 07/2025): Tỉnh/Thành → Phường/Xã; Quận/Huyện không bắt buộc.
 * Tỉnh/Phường chọn từ danh sách (src/api/diaGioiApi.js); không tải được danh sách thì cho nhập tay.
 */
export default function AddressFields({ value, onChange, errors = {}, showDefault = true, idPrefix = 'addr' }) {
  const [provinces, setProvinces] = useState([]);
  const [wards, setWards] = useState([]);
  const [loadingProvinces, setLoadingProvinces] = useState(true);
  const [loadingWards, setLoadingWards] = useState(false);
  const [sourceError, setSourceError] = useState('');

  useEffect(() => {
    let alive = true;
    diaGioiApi.getProvinces()
      .then((list) => { if (alive) setProvinces(list); })
      .catch((e) => { if (alive) setSourceError(e.message || 'lỗi mạng'); })
      .finally(() => { if (alive) setLoadingProvinces(false); });
    return () => { alive = false; };
  }, []);

  // Tìm mã tỉnh theo tên đang lưu (địa chỉ trong DB chỉ lưu tên)
  const province = useMemo(
    () => provinces.find((p) => normalizeVi(p.name) === normalizeVi(value.tinhThanh)),
    [provinces, value.tinhThanh]
  );
  const provinceCode = province?.code;
  const staleProvince = !!value.tinhThanh && provinces.length > 0 && !province;

  useEffect(() => {
    if (!provinceCode) { setWards([]); return undefined; }
    let alive = true;
    setLoadingWards(true);
    diaGioiApi.getWards(provinceCode)
      .then((list) => { if (alive) setWards(list); })
      .catch((e) => { if (alive) setSourceError(e.message || 'lỗi mạng'); })
      .finally(() => { if (alive) setLoadingWards(false); });
    return () => { alive = false; };
  }, [provinceCode]);

  const set =(k) => (e) => onChange({ ...value, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const err = (k) => errors[k] && <p className="mt-1 text-[11px] text-red-600">{errors[k]}</p>;
  const cls = (k) => `${INPUT_CLS} ${errors[k] ? '!border-red-400' : ''}`;
  const id = (k) => `${idPrefix}-${k}`;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor={id('nguoiNhan')} className="block text-slate-600 font-bold mb-1">Họ tên người nhận <span className="text-red-500">*</span></label>
          <input id={id('nguoiNhan')} value={value.nguoiNhan} onChange={set('nguoiNhan')} maxLength={100} autoComplete="name" className={cls('nguoiNhan')} />
          {err('nguoiNhan')}
        </div>
        <div>
          <label htmlFor={id('sdt')} className="block text-slate-600 font-bold mb-1">Số điện thoại <span className="text-red-500">*</span></label>
          <input id={id('sdt')} value={value.sdt} onChange={set('sdt')} inputMode="numeric" maxLength={10} autoComplete="tel" placeholder="0987654321" className={cls('sdt')} />
          {err('sdt')}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor={id('tinhThanh')} className="block text-slate-600 font-bold mb-1">Tỉnh / Thành phố <span className="text-red-500">*</span></label>
          <SearchSelect
            id={id('tinhThanh')}
            value={value.tinhThanh}
            options={provinces}
            loading={loadingProvinces}
            freeText={!!sourceError}
            invalid={!!errors.tinhThanh}
            placeholder={sourceError ? 'Nhập Tỉnh / Thành phố' : 'Chọn Tỉnh / Thành phố'}
            onSelect={(p) => {
              // Đổi tỉnh → phường cũ không còn đúng
              if (p.name !== value.tinhThanh) onChange({ ...value, tinhThanh: p.name, phuongXa: '' });
            }}
            onFreeText={(t) => onChange({ ...value, tinhThanh: t })}
          />
          {err('tinhThanh')}
        </div>
        <div>
          <label htmlFor={id('phuongXa')} className="block text-slate-600 font-bold mb-1">Phường / Xã <span className="text-red-500">*</span></label>
          <SearchSelect
            id={id('phuongXa')}
            value={value.phuongXa}
            options={wards}
            loading={loadingWards}
            freeText={!!sourceError}
            disabled={!sourceError && !provinceCode}
            invalid={!!errors.phuongXa}
            placeholder={
              sourceError ? 'Nhập Phường / Xã' : provinceCode ? 'Chọn Phường / Xã' : 'Chọn Tỉnh / Thành phố trước'
            }
            onSelect={(w) => onChange({ ...value, phuongXa: w.name })}
            onFreeText={(t) => onChange({ ...value, phuongXa: t })}
          />
          {err('phuongXa')}
        </div>
      </div>
      {sourceError && (
        <p className="text-[11px] text-amber-600">
          ⚠️ Không tải được danh sách Tỉnh / Phường ({sourceError}). Bạn có thể nhập tay.
        </p>
      )}
      {!sourceError && staleProvince && (
        <p className="text-[11px] text-amber-600">
          ⚠️ “{value.tinhThanh}” không có trong danh sách địa giới mới, vui lòng chọn lại Tỉnh / Thành phố.
        </p>
      )}
      {/* Quận/Huyện chỉ còn ở địa chỉ cũ (trước 07/2025): giữ để xem/sửa, địa chỉ mới không cần */}
      {value.quanHuyen && (
        <div>
          <label htmlFor={id('quanHuyen')} className="block text-slate-600 font-bold mb-1">Quận / Huyện (địa chỉ cũ, không bắt buộc)</label>
          <input id={id('quanHuyen')} value={value.quanHuyen || ''} onChange={set('quanHuyen')} maxLength={100} className={cls('quanHuyen')} />
        </div>
      )}
      <div>
        <label htmlFor={id('diaChiChiTiet')} className="block text-slate-600 font-bold mb-1">Số nhà, tên đường <span className="text-red-500">*</span></label>
        <input id={id('diaChiChiTiet')} value={value.diaChiChiTiet} onChange={set('diaChiChiTiet')} maxLength={255} autoComplete="street-address" placeholder="VD: 128 Phố Huế" className={cls('diaChiChiTiet')} />
        {err('diaChiChiTiet')}
      </div>
      {showDefault && (
        <label className="flex items-center gap-2 text-slate-600 cursor-pointer select-none">
          <input type="checkbox" checked={!!value.macDinh} onChange={set('macDinh')} className="w-4 h-4 accent-indigo-600" />
          <span>Đặt làm địa chỉ mặc định</span>
        </label>
      )}
    </div>
  );
}
