import { useMemo, useState } from 'react';
import chiTietSanPhamApi from '../api/chiTietSanPhamApi';
import MoneyInput from './MoneyInput';

const fmt = (v) => (v != null ? Number(v).toLocaleString('vi-VN') + '₫' : '—');
const errMsg = (e, fb) => e?.response?.data?.message || e?.message || fb;
const inputCls =
  'w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#c6f500] transition';


function Shell({ title, onClose, children, footer, wide }) {
  return (
    <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className={`bg-slate-50 border border-slate-300 rounded-3xl w-full ${wide ? 'max-w-4xl' : 'max-w-md'} max-h-[90vh] flex flex-col shadow-2xl`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h3 className="font-black text-sm uppercase text-slate-900">{title}</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold">✕</button>
        </div>
        <div className="p-6 overflow-y-auto text-xs space-y-3">{children}</div>
        {footer && <div className="px-6 pb-5 pt-3 border-t border-slate-200 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

/**
 * Đổi GIÁ BÁN hàng loạt cho mọi biến thể của sản phẩm (hoặc 1 màu). Giá nhập từng biến thể giữ nguyên.
 * Muốn giảm giá có thời hạn → dùng "Sale sản phẩm". Hoá đơn đã tạo giữ nguyên giá lúc mua.
 */
export function BulkPriceModal({ product, variants, onClose, onDone }) {
  const colors = useMemo(() => {
    const m = new Map();
    variants.forEach((v) => m.set(v.mauSacId, v.tenMau));
    return [...m.entries()].map(([id, ten]) => ({ id, ten }));
  }, [variants]);
  const first = variants[0] || {};
  const [mauSacId, setMauSacId] = useState('');
  const [giaBan, setGiaBan] = useState(first.giaBan != null ? String(first.giaBan) : '');
  const [lyDo, setLyDo] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const soBienThe = variants.filter((v) => !mauSacId || String(v.mauSacId) === String(mauSacId)).length;
  const PRESETS = ['Tăng giá theo thị trường', 'Giảm giá cố định', 'Điều chỉnh theo mùa', 'Sửa giá bán sai'];

  const save = async () => {
    const ban = Number(giaBan);
    if (!giaBan || isNaN(ban) || ban <= 0) return setError('Giá bán phải lớn hơn 0!');
    if (!lyDo.trim()) return setError('Vui lòng nhập lý do đổi giá!');
    setSaving(true); setError('');
    try {
      const res = await chiTietSanPhamApi.doiGia({
        sanPhamId: product.id, mauSacId: mauSacId || null, giaBan: ban, lyDo: lyDo.trim(),
      });
      await onDone?.(res?.message);
      onClose();
    } catch (e) {
      setError(errMsg(e, 'Đổi giá thất bại!'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Shell title="💲 Đổi giá hàng loạt" onClose={onClose} footer={(
      <>
        <button onClick={onClose} className="px-5 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl">Hủy</button>
        <button onClick={save} disabled={saving}
          className="px-6 py-2.5 bg-[#c6f500] hover:bg-[#b0dc00] text-black font-black rounded-xl disabled:opacity-50">
          {saving ? 'Đang lưu...' : `Áp dụng cho ${soBienThe} biến thể`}
        </button>
      </>
    )}>
      {error && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600">⚠️ {error}</div>}
      <div>
        <label className="block font-bold text-slate-700 uppercase mb-1">Áp dụng cho</label>
        <select value={mauSacId} onChange={(e) => setMauSacId(e.target.value)} className={inputCls}>
          <option value="">Tất cả màu ({variants.length} biến thể)</option>
          {colors.map((c) => <option key={c.id} value={c.id}>Màu {c.ten}</option>)}
        </select>
      </div>
      <div>
        <label className="block font-bold text-slate-700 uppercase mb-1">Giá bán mới *</label>
        <MoneyInput value={giaBan} onChange={(e) => setGiaBan(e.target.value)} className={inputCls} />
      </div>
      <div>
        <label className="block font-bold text-slate-700 uppercase mb-1">Lý do *</label>
        <input value={lyDo} onChange={(e) => setLyDo(e.target.value)} maxLength={255} placeholder="VD: Sale 11.11" className={inputCls} />
        <div className="flex flex-wrap gap-1.5 mt-2">
          {PRESETS.map((t) => (
            <button key={t} type="button" onClick={() => setLyDo(t)}
              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-600">{t}</button>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-slate-500 leading-relaxed">
        ✔ Đơn hàng / hoá đơn đã tạo <b>giữ nguyên giá lúc mua</b>; thống kê doanh thu cũ không đổi.<br />
        ✔ Giỏ hàng của khách sẽ hiện thông báo “giá đã thay đổi”; khi đặt hàng với giá cũ, hệ thống yêu cầu khách xác nhận lại.<br />
        💡 Giảm giá có thời hạn (Flash sale, 11.11...) hãy dùng mục <b>Sale sản phẩm</b> — hết hạn tự về giá cũ.
      </p>
    </Shell>
  );
}
