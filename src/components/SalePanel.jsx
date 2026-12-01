import { useCallback, useEffect, useMemo, useState } from 'react';
import saleSanPhamApi from '../api/saleSanPhamApi';
import MoneyInput from './MoneyInput';

const fmt = (v) => (v != null ? Number(v).toLocaleString('vi-VN') + '₫' : '—');
const errMsg = (e, fb) => e?.response?.data?.message || e?.message || fb;
const inputCls =
  'w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#c6f500] transition';

// "2026-11-22T08:00:00" ↔ giá trị input datetime-local
const toInput = (d) => {
  const x = d instanceof Date ? d : new Date(d);
  const p = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`;
};
const showDate = (d) => (d ? new Date(d).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '—');

const TINH_TRANG = {
  DANG_CHAY: { label: 'Đang chạy', cls: 'bg-red-50 text-red-600 border-red-200' },
  SAP_DIEN_RA: { label: 'Sắp diễn ra', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  DA_KET_THUC: { label: 'Đã kết thúc', cls: 'bg-slate-100 text-slate-500 border-slate-200' },
  DA_TAT: { label: 'Đã tắt', cls: 'bg-slate-100 text-slate-400 border-slate-200' },
};

/** Áp sale như backend (làm tròn 1.000đ) để xem trước */
const apDung = (gia, loai, giaTri) => {
  const g = Number(gia), v = Number(giaTri);
  if (!g || !v) return g;
  const sau = loai === 1 ? (g * (100 - v)) / 100 : g - v;
  return Math.max(0, Math.round(sau / 1000) * 1000);
};

/**
 * Sale theo sản phẩm: áp cho mọi biến thể, có thời hạn; hết hạn tự về giá bán gốc.
 * Như Shopee "Chương trình khuyến mãi của shop" cho từng sản phẩm.
 */
export default function SalePanel({ product, variants = [], isAdmin, onChanged }) {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null); // null = đóng; { id?, ... }
  const [saving, setSaving] = useState(false);

  const giaBan = useMemo(() => variants.map((v) => Number(v.giaBan)).filter((x) => x > 0).sort((a, b) => a - b), [variants]);
  const giaNhapMax = useMemo(() => Math.max(0, ...variants.map((v) => Number(v.giaNhap) || 0)), [variants]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await saleSanPhamApi.theoSanPham(product.id);
      setList(Array.isArray(r) ? r : []);
    } catch (e) {
      setError(errMsg(e, 'Không tải được danh sách sale!'));
    } finally {
      setLoading(false);
    }
  }, [product.id]);
  useEffect(() => { load(); }, [load]);

  const openNew = () => {
    const now = new Date();
    const end = new Date(now.getTime() + 7 * 86400000);
    setError('');
    setForm({ tenChuongTrinh: '', loaiGiam: 1, giaTriGiam: '', ngayBatDau: toInput(now), ngayKetThuc: toInput(end) });
  };
  const openEdit = (s) => {
    setError('');
    setForm({ id: s.id, tenChuongTrinh: s.tenChuongTrinh, loaiGiam: s.loaiGiam, giaTriGiam: String(Number(s.giaTriGiam)),
      ngayBatDau: toInput(s.ngayBatDau), ngayKetThuc: toInput(s.ngayKetThuc) });
  };

  const run = async (fn, okMsg) => {
    setSaving(true); setError('');
    try {
      await fn();
      setForm(null);
      await load();
      await onChanged?.(okMsg);
    } catch (e) {
      setError(errMsg(e, 'Thao tác thất bại!'));
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    const f = form;
    if (!f.tenChuongTrinh.trim()) return setError('Vui lòng nhập tên chương trình!');
    const v = Number(f.giaTriGiam);
    if (!v || v <= 0) return setError('Giá trị giảm phải lớn hơn 0!');
    if (f.loaiGiam === 1 && v > 90) return setError('Giảm tối đa 90%!');
    if (!f.ngayBatDau || !f.ngayKetThuc || f.ngayKetThuc <= f.ngayBatDau) return setError('Ngày kết thúc phải sau ngày bắt đầu!');
    const body = { sanPhamId: product.id, tenChuongTrinh: f.tenChuongTrinh.trim(), loaiGiam: f.loaiGiam, giaTriGiam: v,
      ngayBatDau: f.ngayBatDau, ngayKetThuc: f.ngayKetThuc };
    return run(() => (f.id ? saleSanPhamApi.sua(f.id, body) : saleSanPhamApi.tao(body)), f.id ? 'Đã cập nhật sale' : 'Đã tạo sale');
  };

  // Xem trước giá
  const preview = form && giaBan.length > 0 && Number(form.giaTriGiam) > 0 ? {
    min: giaBan[0], max: giaBan[giaBan.length - 1],
    sauMin: apDung(giaBan[0], form.loaiGiam, form.giaTriGiam),
    sauMax: apDung(giaBan[giaBan.length - 1], form.loaiGiam, form.giaTriGiam),
  } : null;
  const loLo = preview && giaNhapMax > 0 && variants.some((x) => x.giaNhap && apDung(x.giaBan, form.loaiGiam, form.giaTriGiam) < Number(x.giaNhap));

  const PRESET = ['Flash Sale', 'Sale cuối tuần', 'Sale 11.11', 'Xả hàng cuối mùa'];
  // Quy tắc chặt (khớp backend): mỗi sản phẩm tối đa 1 sale chưa kết thúc (đang chạy / sắp diễn ra / đang tắt chưa hết hạn)
  const saleChuaKetThuc = list.find((s) => new Date(s.ngayKetThuc) > new Date());

  return (
    <div className="px-6 pb-5">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-xs font-black uppercase text-slate-700">🏷️ Sale sản phẩm</h4>
        {isAdmin && !form && (
          <button onClick={openNew} disabled={variants.length === 0 || !!saleChuaKetThuc}
            title={variants.length === 0 ? 'Thêm biến thể trước'
              : saleChuaKetThuc ? 'Mỗi sản phẩm chỉ được 1 sale — hãy bấm ⏹ Kết thúc ở sale hiện tại trước' : ''}
            className="px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white text-[11px] font-black rounded-lg transition disabled:opacity-40">
            ＋ Tạo sale
          </button>
        )}
      </div>

      {isAdmin && !form && saleChuaKetThuc && (
        <p className="mb-2 text-[11px] text-slate-500">
          ℹ️ Mỗi sản phẩm chỉ được 1 sale. Đang có “<b>{saleChuaKetThuc.tenChuongTrinh}</b>” chưa kết thúc — bấm <b>⏹ Kết thúc</b> nếu muốn tạo sale mới.
        </p>
      )}

      {error && (
        <div className="mb-2 p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 text-[11px] flex gap-2">
          <span className="flex-1">{error}</span>
          <button onClick={() => setError('')} className="font-bold">✕</button>
        </div>
      )}

      {form && (
        <div className="mb-3 p-4 rounded-xl border border-red-200 bg-red-50/40 space-y-3 text-xs">
          <div className="font-black uppercase text-slate-700">{form.id ? 'Sửa sale' : 'Tạo sale mới'}</div>
          <div>
            <label className="block font-bold text-slate-600 mb-1">Tên chương trình *</label>
            <input value={form.tenChuongTrinh} maxLength={150} onChange={(e) => setForm({ ...form, tenChuongTrinh: e.target.value })}
              placeholder="VD: Flash Sale cuối tuần" className={inputCls} />
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {PRESET.map((t) => (
                <button key={t} type="button" onClick={() => setForm({ ...form, tenChuongTrinh: t })}
                  className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-600 hover:border-red-300">{t}</button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-600 mb-1">Kiểu giảm</label>
              <div className="flex bg-white border border-slate-300 rounded-xl p-1">
                {[[1, 'Giảm %'], [2, 'Giảm số tiền']].map(([k, t]) => (
                  <button key={k} type="button" onClick={() => setForm({ ...form, loaiGiam: k })}
                    className={`flex-1 py-1.5 rounded-lg font-bold transition ${form.loaiGiam === k ? 'bg-red-500 text-white' : 'text-slate-500'}`}>{t}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">{form.loaiGiam === 1 ? 'Phần trăm giảm (%) *' : 'Số tiền giảm (₫) *'}</label>
              {form.loaiGiam === 1 ? (
                <input type="number" min="0" max="90" value={form.giaTriGiam} onChange={(e) => setForm({ ...form, giaTriGiam: e.target.value })}
                  placeholder="15" className={inputCls} />
              ) : (
                <MoneyInput value={form.giaTriGiam} onChange={(e) => setForm({ ...form, giaTriGiam: e.target.value })}
                  placeholder="200000" className={inputCls} />
              )}
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Bắt đầu *</label>
              <input type="datetime-local" value={form.ngayBatDau} onChange={(e) => setForm({ ...form, ngayBatDau: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Kết thúc *</label>
              <input type="datetime-local" value={form.ngayKetThuc} onChange={(e) => setForm({ ...form, ngayKetThuc: e.target.value })} className={inputCls} />
            </div>
          </div>

          {preview && (
            <div className={`p-3 rounded-xl border ${loLo ? 'bg-amber-50 border-amber-200' : 'bg-white border-slate-200'}`}>
              <span className="text-slate-500">Khách sẽ thấy: </span>
              <span className="text-base font-black text-red-600">
                {fmt(preview.sauMin)}{preview.sauMax !== preview.sauMin ? ` – ${fmt(preview.sauMax)}` : ''}
              </span>
              <span className="ml-2 text-slate-400 line-through">
                {fmt(preview.min)}{preview.max !== preview.min ? ` – ${fmt(preview.max)}` : ''}
              </span>
              {loLo && <p className="mt-1 text-[11px] text-amber-700 font-bold">⚠ Có biến thể sẽ bán dưới giá nhập — hệ thống sẽ không cho lưu.</p>}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button onClick={() => setForm(null)} disabled={saving} className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-lg">Hủy</button>
            <button onClick={save} disabled={saving}
              className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white font-black rounded-lg disabled:opacity-50">
              {saving ? 'Đang lưu...' : form.id ? '💾 Lưu' : '🏷️ Tạo sale'}
            </button>
          </div>
        </div>
      )}

      <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
            <tr>
              <th className="px-3 py-2">Chương trình</th>
              <th className="px-3 py-2 text-right">Giảm</th>
              <th className="px-3 py-2 text-right">Giá khách trả</th>
              <th className="px-3 py-2">Thời gian</th>
              <th className="px-3 py-2 text-center">Tình trạng</th>
              {isAdmin && <th className="px-3 py-2 text-center">Thao tác</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && <tr><td colSpan={6} className="px-3 py-4 text-center text-slate-500">Đang tải...</td></tr>}
            {!loading && list.length === 0 && (
              <tr><td colSpan={6} className="px-3 py-4 text-center text-slate-400">Chưa có chương trình sale nào.</td></tr>
            )}
            {list.map((s) => {
              const tt = TINH_TRANG[s.tinhTrang] || TINH_TRANG.DA_KET_THUC;
              const conHieuLuc = s.tinhTrang === 'DANG_CHAY' || s.tinhTrang === 'SAP_DIEN_RA';
              return (
                <tr key={s.id}>
                  <td className="px-3 py-2 font-bold text-slate-800">{s.tenChuongTrinh}</td>
                  <td className="px-3 py-2 text-right font-black text-red-600 whitespace-nowrap">
                    {s.loaiGiam === 1 ? `−${Number(s.giaTriGiam)}%` : `−${fmt(s.giaTriGiam)}`}
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {s.giaSauMin != null ? (
                      <>
                        <span className="font-bold text-slate-800">{fmt(s.giaSauMin)}{s.giaSauMax !== s.giaSauMin ? ` – ${fmt(s.giaSauMax)}` : ''}</span>
                        <span className="block text-[10px] text-slate-400 line-through">{fmt(s.giaTruocMin)}{s.giaTruocMax !== s.giaTruocMin ? ` – ${fmt(s.giaTruocMax)}` : ''}</span>
                      </>
                    ) : '—'}
                  </td>
                  <td className="px-3 py-2 text-slate-500 whitespace-nowrap">{showDate(s.ngayBatDau)} → {showDate(s.ngayKetThuc)}</td>
                  <td className="px-3 py-2 text-center">
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${tt.cls}`}>{tt.label}</span>
                  </td>
                  {isAdmin && (
                    <td className="px-3 py-2">
                      <div className="flex justify-center gap-1">
                        {conHieuLuc && (
                          <button disabled={saving} onClick={() => openEdit(s)}
                            className="px-2 py-1 bg-slate-50 border border-slate-300 rounded-lg text-[10px] font-bold text-lime-700">✏️</button>
                        )}
                        {(conHieuLuc || (s.tinhTrang === 'DA_TAT' && new Date(s.ngayKetThuc) > new Date())) && (
                          <button disabled={saving}
                            onClick={() => window.confirm(`Kết thúc ngay "${s.tenChuongTrinh}"? Giá sẽ về giá bán gốc.`)
                              && run(() => saleSanPhamApi.ketThuc(s.id), 'Đã kết thúc sale')}
                            className="px-2 py-1 bg-slate-50 border border-slate-300 rounded-lg text-[10px] font-bold text-red-600">⏹ Kết thúc</button>
                        )}
                        {s.tinhTrang === 'DA_TAT' && new Date(s.ngayKetThuc) > new Date() && (
                          <button disabled={saving} onClick={() => run(() => saleSanPhamApi.batTat(s.id, true), 'Đã bật lại sale')}
                            className="px-2 py-1 bg-slate-50 border border-slate-300 rounded-lg text-[10px] font-bold text-slate-600">▶ Bật lại</button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-1.5 text-[10px] text-slate-400">
        Sale áp cho mọi biến thể, giá làm tròn 1.000đ. Hết hạn / kết thúc → tự về giá bán gốc. Đơn đã đặt giữ nguyên giá lúc mua.
      </p>
    </div>
  );
}
