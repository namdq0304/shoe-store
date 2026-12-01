import { useEffect, useMemo, useState } from 'react';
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

  const giaNhapMax = Math.max(0, ...variants
    .filter((v) => !mauSacId || String(v.mauSacId) === String(mauSacId))
    .map((v) => Number(v.giaNhap) || 0));
  const soBienThe = variants.filter((v) => !mauSacId || String(v.mauSacId) === String(mauSacId)).length;
  const PRESETS = ['Điều chỉnh theo giá nhập mới', 'Tăng giá theo thị trường', 'Giảm giá cố định', 'Sửa giá nhập sai'];

  const save = async () => {
    const ban = Number(giaBan);
    if (!giaBan || isNaN(ban) || ban <= 0) return setError('Giá bán phải lớn hơn 0!');
    if (giaNhapMax && ban < giaNhapMax) return setError(`Giá bán thấp hơn giá nhập cao nhất (${fmt(giaNhapMax)}) — không cho bán lỗ!`);
    if (!lyDo.trim()) return setError('Vui lòng nhập lý do đổi giá!');
    setSaving(true); setError('');
    try {
      const res = await chiTietSanPhamApi.doiGia({
        sanPhamId: product.id, mauSacId: mauSacId || null, giaBan: ban, lyDo: lyDo.trim(), giuGiaNhap: true,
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
        {giaNhapMax > 0 && <p className="text-[10px] text-slate-500 mt-1">Giá nhập cao nhất: {fmt(giaNhapMax)}</p>}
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
        ✔ Đơn hàng / hoá đơn đã tạo <b>giữ nguyên giá lúc mua</b>; thống kê doanh thu, lợi nhuận cũ không đổi.<br />
        ✔ Giỏ hàng của khách sẽ hiện thông báo “giá đã thay đổi”; khi đặt hàng với giá cũ, hệ thống yêu cầu khách xác nhận lại.<br />
        ✔ Giá nhập từng biến thể giữ nguyên. Mọi lần đổi đều ghi vào lịch sử giá.<br />
        💡 Giảm giá có thời hạn (Flash sale, 11.11...) hãy dùng mục <b>Sale sản phẩm</b> — hết hạn tự về giá cũ.
      </p>
    </Shell>
  );
}

/** Lịch sử đổi giá của sản phẩm (mọi biến thể) */
export function PriceHistoryModal({ product, onClose }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    chiTietSanPhamApi.lichSuGia(product.id)
      .then((r) => setRows(Array.isArray(r) ? r : []))
      .catch((e) => setError(errMsg(e, 'Không tải được lịch sử giá!')));
  }, [product.id]);

  const change = (cu, moi) => {
    const same = (cu == null && moi == null) || (cu != null && moi != null && Number(cu) === Number(moi));
    if (same) return <span className="text-slate-400">{fmt(moi)}</span>;
    const up = cu != null && moi != null && Number(moi) > Number(cu);
    return (
      <span className="whitespace-nowrap">
        <span className="text-slate-400 line-through mr-1">{fmt(cu)}</span>
        <span className={`font-bold ${cu == null ? 'text-slate-800' : up ? 'text-red-600' : 'text-emerald-600'}`}>
          {cu != null && moi != null ? (up ? '▲ ' : '▼ ') : ''}{fmt(moi)}
        </span>
      </span>
    );
  };

  return (
    <Shell wide title={`🕘 Lịch sử giá — ${product.tenSanPham || ''}`} onClose={onClose}>
      {error && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600">⚠️ {error}</div>}
      {rows === null && !error && <p className="text-slate-500">Đang tải...</p>}
      {rows?.length === 0 && <p className="text-slate-500">Chưa có lần đổi giá nào.</p>}
      {rows?.length > 0 && (
        <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="px-3 py-2">Thời gian</th>
                <th className="px-3 py-2">Biến thể</th>
                <th className="px-3 py-2 text-right">Giá bán</th>
                <th className="px-3 py-2 text-right">Giá nhập</th>
                <th className="px-3 py-2">Lý do</th>
                <th className="px-3 py-2">Người đổi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2 whitespace-nowrap text-slate-500">
                    {r.ngayThayDoi ? new Date(r.ngayThayDoi).toLocaleString('vi-VN') : '—'}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.tenMau} · {r.tenKichThuoc}</td>
                  <td className="px-3 py-2 text-right">{change(r.giaBanCu, r.giaBanMoi)}</td>
                  <td className="px-3 py-2 text-right">{change(r.giaNhapCu, r.giaNhapMoi)}</td>
                  <td className="px-3 py-2 text-slate-600">{r.lyDo || '—'}</td>
                  <td className="px-3 py-2 text-slate-500">{r.nguoiThayDoi || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}
