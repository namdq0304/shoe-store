import { useEffect, useState } from 'react';
import danhGiaApi from '../../../../api/danhGiaApi';
import { toSrc } from '../../utils';
import { StarDisplay } from './Stars';

const PAGE_SIZE = 5;

const AVATAR_BG = [
  'from-indigo-500 to-violet-500', 'from-sky-500 to-cyan-500', 'from-emerald-500 to-teal-500',
  'from-amber-500 to-orange-500', 'from-rose-500 to-pink-500',
];

const relTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return 'Vừa xong';
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} ngày trước`;
  return d.toLocaleDateString('vi-VN');
};

function Lightbox({ images, index, onClose, onIndex }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onIndex((index + 1) % images.length);
      if (e.key === 'ArrowLeft') onIndex((index - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, images.length, onClose, onIndex]);
  const nav = 'absolute top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/25 text-white text-2xl backdrop-blur transition';
  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/90 flex items-center justify-center p-4" onClick={onClose}>
      <img src={toSrc(images[index])} alt="" className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
      {images.length > 1 && (
        <>
          <button type="button" aria-label="Ảnh trước" className={`${nav} left-4`} onClick={(e) => { e.stopPropagation(); onIndex((index - 1 + images.length) % images.length); }}>‹</button>
          <button type="button" aria-label="Ảnh sau" className={`${nav} right-4`} onClick={(e) => { e.stopPropagation(); onIndex((index + 1) % images.length); }}>›</button>
        </>
      )}
      <button type="button" aria-label="Đóng" onClick={onClose} className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/25 text-white">✕</button>
      <span className="absolute bottom-5 px-3 py-1 rounded-full bg-white/10 text-white/80 text-xs">{index + 1} / {images.length}</span>
    </div>
  );
}

function ReviewCard({ r }) {
  const [lb, setLb] = useState(-1);
  const name = r.tenKhachHang || 'Khách hàng';
  const initials = name.trim().split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase();
  const bg = AVATAR_BG[(r.id || 0) % AVATAR_BG.length];

  return (
    <article className="p-5 rounded-2xl border border-slate-100 bg-white hover:border-slate-200 hover:shadow-sm transition">
      <header className="flex items-start gap-3">
        <div className={`w-10 h-10 shrink-0 rounded-full bg-gradient-to-br ${bg} text-white text-sm font-bold flex items-center justify-center`}>
          {initials || '?'}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <p className="font-semibold text-sm text-slate-900 truncate">{name}</p>
            <time className="text-xs text-slate-400" title={r.ngayTao ? new Date(r.ngayTao).toLocaleString('vi-VN') : ''}>{relTime(r.ngayTao)}</time>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <StarDisplay value={r.soSao} size={14} />
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              Đã mua hàng
            </span>
            {r.phanLoai && <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[11px] text-slate-500">{r.phanLoai}</span>}
          </div>
        </div>
      </header>

      {r.noiDung && <p className="mt-3 text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words">{r.noiDung}</p>}

      {r.hinhAnh?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {r.hinhAnh.map((u, i) => (
            <button key={u} type="button" onClick={() => setLb(i)}
              className="w-20 h-20 rounded-xl overflow-hidden ring-1 ring-slate-200 hover:ring-2 hover:ring-indigo-400 transition">
              <img src={toSrc(u)} alt={`Ảnh đánh giá ${i + 1}`} loading="lazy" className="w-full h-full object-cover hover:scale-105 transition duration-300" />
            </button>
          ))}
        </div>
      )}

      {r.phanHoiShop && (
        <div className="mt-4 flex gap-3 p-4 rounded-xl bg-indigo-50/70 border border-indigo-100">
          <div className="w-8 h-8 shrink-0 rounded-lg bg-slate-900 flex items-center justify-center">
            <svg className="w-4 h-4" viewBox="0 0 40 40" fill="none" aria-hidden="true">
              <path d="M8 12L15 28L22 12" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M14 26C18 31 24 32 30 14" stroke="#c6f500" strokeWidth="5" strokeLinecap="round" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-indigo-900">VibeFlow phản hồi <span className="font-normal text-indigo-400">· {relTime(r.ngayPhanHoi)}</span></p>
            <p className="mt-1 text-sm text-slate-700 whitespace-pre-line break-words">{r.phanHoiShop}</p>
          </div>
        </div>
      )}

      {lb >= 0 && <Lightbox images={r.hinhAnh} index={lb} onIndex={setLb} onClose={() => setLb(-1)} />}
    </article>
  );
}

/**
 * Khối "Đánh giá sản phẩm" ở trang chi tiết: tổng quan (điểm TB + thanh từng mức sao, bấm để lọc)
 * và danh sách bình luận ("Xem thêm" để tải tiếp).
 */
export default function ProductReviews({ sanPhamId, onSummary }) {
  const [summary, setSummary] = useState(null);
  const [soSao, setSoSao] = useState(null);
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!sanPhamId) return;
    danhGiaApi.getTongQuan(sanPhamId)
      .then((s) => { setSummary(s); onSummary?.(s); })
      .catch(() => setSummary(null));
  }, [sanPhamId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!sanPhamId) return;
    let huy = false;
    setLoading(true); setError('');
    danhGiaApi.getBySanPham(sanPhamId, { page, size: PAGE_SIZE, ...(soSao ? { soSao } : {}) })
      .then((d) => {
        if (huy) return;
        setItems((cur) => (page === 1 ? d.content : [...cur, ...d.content]));
        setTotalPages(d.totalPages);
      })
      .catch((e) => !huy && setError(e.message || 'Không tải được đánh giá'))
      .finally(() => !huy && setLoading(false));
    return () => { huy = true; };
  }, [sanPhamId, soSao, page]);

  const chonSao = (s) => { setSoSao(s === soSao ? null : s); setPage(1); };
  const tong = summary?.tongSo || 0;
  const diem = summary?.diemTrungBinh || 0;

  return (
    <section id="danh-gia" className="mt-12 scroll-mt-24">
      <div className="flex items-end justify-between gap-4 mb-5">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900">Đánh giá sản phẩm</h2>
          <p className="mt-1 text-sm text-slate-500">Nhận xét thật từ khách hàng đã mua sản phẩm này</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-[300px_1fr] gap-6 items-start">
        {/* Tổng quan */}
        <aside className="lg:sticky lg:top-24 p-6 rounded-3xl bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-lg">
          <div className="flex items-end gap-2">
            <span className="text-5xl font-black leading-none">{tong ? diem.toFixed(1) : '–'}</span>
            <span className="pb-1 text-slate-400 text-sm">/ 5</span>
          </div>
          <StarDisplay value={diem} size={20} className="mt-3" />
          <p className="mt-2 text-sm text-slate-400">{tong ? `${tong} đánh giá` : 'Chưa có đánh giá'}</p>

          <div className="mt-6 space-y-2">
            {[5, 4, 3, 2, 1].map((s) => {
              const n = summary?.theoSao?.[s] ?? 0;
              const pct = tong ? Math.round((n * 100) / tong) : 0;
              const active = soSao === s;
              return (
                <button key={s} type="button" onClick={() => chonSao(s)} disabled={!n && !active}
                  className={`w-full flex items-center gap-3 px-2 py-1.5 -mx-2 rounded-lg text-xs transition disabled:opacity-40 disabled:cursor-default
                    ${active ? 'bg-white/15' : 'hover:bg-white/10'}`}>
                  <span className="w-7 flex items-center gap-0.5 font-semibold">{s}<span className="text-amber-400">★</span></span>
                  <span className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                    <span className="block h-full rounded-full bg-amber-400 transition-all duration-500" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="w-8 text-right text-slate-400">{n}</span>
                </button>
              );
            })}
          </div>

          {soSao && (
            <button type="button" onClick={() => chonSao(soSao)} className="mt-4 w-full h-9 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition">
              Bỏ lọc {soSao} sao ✕
            </button>
          )}
          <p className="mt-5 pt-4 border-t border-white/10 text-[11px] leading-relaxed text-slate-400">
            Chỉ khách đã mua và nhận hàng thành công mới có thể đánh giá — vào <b className="text-slate-200">Đơn mua</b> để đánh giá.
          </p>
        </aside>

        {/* Danh sách */}
        <div className="space-y-3">
          {soSao && <p className="text-sm text-slate-500">Đang xem đánh giá <b className="text-slate-800">{soSao} sao</b></p>}

          {error ? (
            <div className="p-8 rounded-2xl border border-red-100 bg-red-50 text-center text-sm text-red-600">{error}</div>
          ) : !loading && items.length === 0 ? (
            <div className="p-12 rounded-3xl border-2 border-dashed border-slate-200 text-center">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-50 flex items-center justify-center text-2xl">💬</div>
              <p className="mt-4 font-semibold text-slate-800">{tong ? 'Không có đánh giá phù hợp' : 'Chưa có đánh giá nào'}</p>
              <p className="mt-1 text-sm text-slate-500">{tong ? 'Thử chọn mức sao khác nhé.' : 'Hãy là người đầu tiên chia sẻ cảm nhận về sản phẩm này.'}</p>
            </div>
          ) : (
            items.map((r) => <ReviewCard key={r.id} r={r} />)
          )}

          {loading && (
            <div className="space-y-3">
              {[0, 1].map((i) => (
                <div key={i} className="p-5 rounded-2xl border border-slate-100 animate-pulse flex gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-100" />
                  <div className="flex-1 space-y-2"><div className="h-3 w-40 bg-slate-100 rounded" /><div className="h-3 w-24 bg-slate-100 rounded" /><div className="h-10 bg-slate-100 rounded" /></div>
                </div>
              ))}
            </div>
          )}

          {!loading && page < totalPages && (
            <button type="button" onClick={() => setPage(page + 1)}
              className="w-full h-11 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition">
              Xem thêm đánh giá
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
