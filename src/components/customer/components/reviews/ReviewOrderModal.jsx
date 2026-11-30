import { useEffect, useRef, useState } from 'react';
import danhGiaApi from '../../../../api/danhGiaApi';
import { toSrc } from '../../utils';
import { StarDisplay, StarInput } from './Stars';

const MAX_IMG = 5;
const MAX_LEN = 2000;
const emptyForm = () => ({ soSao: 0, noiDung: '', hinhAnh: [], uploading: false, error: '' });

function ProductRow({ item, right }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-100 ring-1 ring-slate-200 shrink-0">
        {item.anhSanPham ? <img src={toSrc(item.anhSanPham)} alt="" className="w-full h-full object-cover" />
          : <div className="w-full h-full flex items-center justify-center text-xl text-slate-300">👟</div>}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-900 line-clamp-1">{item.tenSanPham}</p>
        {item.phanLoai && <p className="text-xs text-slate-500 mt-0.5">{item.phanLoai}</p>}
      </div>
      {right}
    </div>
  );
}

/** Form cho 1 sản phẩm: sao (bắt buộc) + bình luận + ảnh (tuỳ chọn). */
function ItemForm({ item, form, setForm }) {
  const fileRef = useRef(null);

  const addImages = async (files) => {
    const list = Array.from(files || []).slice(0, MAX_IMG - form.hinhAnh.length);
    if (!list.length) return;
    const tooBig = list.find((f) => f.size > 5 * 1024 * 1024);
    if (tooBig) { setForm({ error: `Ảnh "${tooBig.name}" lớn hơn 5MB` }); return; }
    setForm({ uploading: true, error: '' });
    try {
      const urls = await danhGiaApi.uploadAnh(list);
      setForm((f) => ({ hinhAnh: [...f.hinhAnh, ...urls].slice(0, MAX_IMG), uploading: false }));
    } catch (e) {
      setForm({ uploading: false, error: e.message || 'Tải ảnh thất bại' });
    }
  };

  return (
    <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-5">
      <ProductRow item={item} />

      <div className="py-2 rounded-xl bg-slate-50">
        <StarInput value={form.soSao} onChange={(v) => setForm({ soSao: v, error: '' })} />
      </div>

      <div>
        <label htmlFor={`bl-${item.hoaDonChiTietId}`} className="text-sm font-semibold text-slate-700">
          Bình luận <span className="font-normal text-slate-400">(không bắt buộc)</span>
        </label>
        <div className="relative mt-1.5">
          <textarea
            id={`bl-${item.hoaDonChiTietId}`} rows={4} maxLength={MAX_LEN} value={form.noiDung}
            onChange={(e) => setForm({ noiDung: e.target.value })}
            placeholder="Chất lượng, kích cỡ, cảm giác khi mang… chia sẻ để giúp người mua sau nhé!"
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 pb-7 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 resize-none transition"
          />
          <span className="absolute bottom-2.5 right-3 text-[11px] text-slate-400">{form.noiDung.length}/{MAX_LEN}</span>
        </div>
      </div>

      <div>
        <p className="text-sm font-semibold text-slate-700">
          Hình ảnh <span className="font-normal text-slate-400">(không bắt buộc, tối đa {MAX_IMG} ảnh)</span>
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {form.hinhAnh.map((u) => (
            <div key={u} className="relative w-20 h-20 rounded-xl overflow-hidden ring-1 ring-slate-200 group">
              <img src={toSrc(u)} alt="" className="w-full h-full object-cover" />
              <button type="button" aria-label="Xoá ảnh" onClick={() => setForm({ hinhAnh: form.hinhAnh.filter((x) => x !== u) })}
                className="absolute inset-0 bg-slate-900/50 text-white text-lg opacity-0 group-hover:opacity-100 transition">✕</button>
            </div>
          ))}
          {form.hinhAnh.length < MAX_IMG && (
            <button type="button" onClick={() => fileRef.current?.click()} disabled={form.uploading}
              className="w-20 h-20 rounded-xl border-2 border-dashed border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/50 text-slate-400 hover:text-indigo-600 flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition disabled:opacity-60">
              {form.uploading ? <span className="w-5 h-5 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" /> : (
                <>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.6-4.6a2 2 0 012.8 0L16 16m-2-2l1.6-1.6a2 2 0 012.8 0L20 14M14 8h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  Thêm ảnh
                </>
              )}
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden
            onChange={(e) => { addImages(e.target.files); e.target.value = ''; }} />
        </div>
      </div>

      {form.error && <p className="text-xs font-medium text-red-600">{form.error}</p>}
    </div>
  );
}

/** Đánh giá đã gửi. */
function ReviewedView({ item }) {
  const r = item.danhGia;
  return (
    <div className="p-5 rounded-2xl border border-emerald-100 bg-emerald-50/40 space-y-3">
      <ProductRow item={item} right={<span className="shrink-0 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">✓ Đã đánh giá</span>} />
      <StarDisplay value={r.soSao} size={18} />
      {r.noiDung && <p className="text-sm text-slate-700 whitespace-pre-line break-words">{r.noiDung}</p>}
      {r.hinhAnh?.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {r.hinhAnh.map((u) => <img key={u} src={toSrc(u)} alt="" className="w-16 h-16 rounded-xl object-cover ring-1 ring-slate-200" />)}
        </div>
      )}
      {r.phanHoiShop && (
        <div className="p-3 rounded-xl bg-white border border-indigo-100 text-sm">
          <p className="text-xs font-bold text-indigo-900">VibeFlow phản hồi</p>
          <p className="mt-0.5 text-slate-600 whitespace-pre-line">{r.phanHoiShop}</p>
        </div>
      )}
    </div>
  );
}

/**
 * Popup đánh giá các sản phẩm trong 1 đơn đã giao thành công.
 * Props: order (useOrders: dbId, id), onClose
 */
export default function ReviewOrderModal({ order, onClose }) {
  const [items, setItems] = useState(null);
  const [forms, setForms] = useState({}); // hoaDonChiTietId → form (chỉ sản phẩm chưa đánh giá)
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [doneMsg, setDoneMsg] = useState('');

  const load = (keep = {}) => {
    setLoadError('');
    danhGiaApi.getSanPhamCuaDon(order.dbId)
      .then((list) => {
        setItems(list || []);
        const f = {};
        (list || []).forEach((it) => { if (!it.danhGia) f[it.hoaDonChiTietId] = keep[it.hoaDonChiTietId] || emptyForm(); });
        setForms(f);
      })
      .catch((e) => setLoadError(e.message || 'Không tải được sản phẩm của đơn'));
  };
  useEffect(() => { load(); }, [order.dbId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !submitting && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose, submitting]);

  const patch = (id) => (p) => setForms((all) => {
    const cur = all[id];
    return { ...all, [id]: { ...cur, ...(typeof p === 'function' ? p(cur) : p) } };
  });

  const pending = (items || []).filter((it) => forms[it.hoaDonChiTietId]);
  const ready = pending.filter((it) => forms[it.hoaDonChiTietId].soSao > 0);
  const anyUploading = pending.some((it) => forms[it.hoaDonChiTietId].uploading);

  // Chỉ gửi những sản phẩm đã chọn sao; sản phẩm chưa chọn sao để đánh giá sau
  const submit = async () => {
    if (!ready.length) {
      pending.forEach((it) => patch(it.hoaDonChiTietId)({ error: 'Vui lòng chọn số sao' }));
      return;
    }
    setSubmitting(true);
    let ok = 0;
    const failed = {};
    for (const it of ready) {
      const id = it.hoaDonChiTietId;
      const f = forms[id];
      try {
        await danhGiaApi.create({ hoaDonChiTietId: id, soSao: f.soSao, noiDung: f.noiDung.trim(), hinhAnh: f.hinhAnh });
        ok++;
      } catch (e) {
        failed[id] = { ...f, error: e.message || 'Gửi đánh giá thất bại' };
      }
    }
    setSubmitting(false);
    if (ok) setDoneMsg(`Cảm ơn bạn đã đánh giá ${ok} sản phẩm!`);
    // Giữ lại form chưa gửi (chưa chọn sao) và form gửi lỗi
    const keep = { ...failed };
    pending.forEach((it) => { if (!ready.includes(it)) keep[it.hoaDonChiTietId] = forms[it.hoaDonChiTietId]; });
    load(keep);
  };

  return (
    <div className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-6" onClick={() => !submitting && onClose()}>
      <div className="w-full sm:max-w-xl max-h-[94vh] bg-slate-50 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <header className="px-6 py-5 bg-white border-b border-slate-100 flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-black text-slate-900">Đánh giá sản phẩm</h3>
            <p className="text-xs text-slate-400 mt-0.5">Đơn hàng <span className="font-mono">#{order.id}</span></p>
          </div>
          <button type="button" onClick={onClose} disabled={submitting} aria-label="Đóng"
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition">✕</button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {doneMsg && (
            <div className="p-4 rounded-2xl bg-emerald-500 text-white text-sm font-semibold flex items-center gap-2 shadow-sm">
              <span className="text-lg">🎉</span>{doneMsg}
            </div>
          )}
          {loadError ? (
            <p className="py-10 text-center text-sm text-red-600">{loadError}</p>
          ) : items === null ? (
            <div className="py-14 flex justify-center"><span className="w-7 h-7 border-[3px] border-indigo-400 border-t-transparent rounded-full animate-spin" /></div>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">Đơn hàng không có sản phẩm nào.</p>
          ) : (
            items.map((it) => (forms[it.hoaDonChiTietId]
              ? <ItemForm key={it.hoaDonChiTietId} item={it} form={forms[it.hoaDonChiTietId]} setForm={patch(it.hoaDonChiTietId)} />
              : <ReviewedView key={it.hoaDonChiTietId} item={it} />))
          )}
        </div>

        <footer className="px-5 py-4 bg-white border-t border-slate-100 flex items-center gap-3">
          {pending.length > 0 ? (
            <>
              <p className="flex-1 text-xs text-slate-400">{ready.length}/{pending.length} sản phẩm đã chọn sao</p>
              <button type="button" onClick={onClose} disabled={submitting}
                className="h-11 px-5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition">Để sau</button>
              <button type="button" onClick={submit} disabled={submitting || anyUploading}
                className="h-11 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-lg shadow-indigo-600/20 transition disabled:opacity-60">
                {submitting ? 'Đang gửi…' : 'Gửi đánh giá'}
              </button>
            </>
          ) : (
            <button type="button" onClick={onClose}
              className="w-full h-11 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition">Đóng</button>
          )}
        </footer>
      </div>
    </div>
  );
}
