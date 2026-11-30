import React, { useCallback, useEffect, useState } from 'react';
import danhGiaApi from '../api/danhGiaApi';
import { toSrc } from './customer/utils';
import { StarDisplay } from './customer/components/reviews/Stars';
import { PageHeader, GhostButton, Pagination, Toast, useToast, Icon } from './admin/ui';

const fmt = (iso) => (iso ? new Date(iso).toLocaleString('vi-VN', { hour12: false, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

const MAU_REPLY = [
  'Cảm ơn bạn đã tin tưởng và ủng hộ VibeFlow! Hẹn gặp lại bạn ở những đơn hàng tiếp theo nhé ❤️',
  'VibeFlow rất tiếc vì trải nghiệm chưa tốt. Bạn vui lòng nhắn tin cho shop để được hỗ trợ đổi size / đổi trả nhanh nhất nhé!',
];

function ReviewRow({ r, onChanged, toast }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(r.phanHoiShop || '');
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(null);

  const save = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      onChanged(await danhGiaApi.phanHoi(r.id, text.trim()));
      toast('Đã gửi phản hồi');
      setOpen(false);
    } catch (e) {
      toast(e.message || 'Gửi phản hồi thất bại', 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('Xoá phản hồi này?')) return;
    setBusy(true);
    try {
      onChanged(await danhGiaApi.xoaPhanHoi(r.id));
      setText('');
      toast('Đã xoá phản hồi');
    } catch (e) {
      toast(e.message || 'Xoá thất bại', 'error');
    } finally {
      setBusy(false);
    }
  };

  const tone = r.soSao >= 4 ? 'bg-emerald-50 text-emerald-700' : r.soSao === 3 ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-600';

  return (
    <article className="p-5 rounded-2xl bg-white border border-slate-200 hover:shadow-sm transition">
      {/* Sản phẩm + trạng thái */}
      <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
        <div className="w-11 h-11 rounded-lg overflow-hidden bg-slate-100 ring-1 ring-slate-200 shrink-0">
          {r.anhSanPham ? <img src={toSrc(r.anhSanPham)} alt="" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center">👟</div>}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate">{r.tenSanPham}</p>
          <p className="text-xs text-slate-400">
            {r.phanLoai}{r.maHoaDon && <> · Đơn <span className="font-mono">#{r.maHoaDon}</span></>}
          </p>
        </div>
        <span className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold ${r.phanHoiShop ? 'bg-slate-100 text-slate-500' : 'bg-[#c6f500] text-black'}`}>
          {r.phanHoiShop ? 'Đã phản hồi' : 'Chưa phản hồi'}
        </span>
      </div>

      {/* Bình luận */}
      <div className="pt-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-sm font-semibold text-slate-800">{r.tenKhachHang}</span>
          <StarDisplay value={r.soSao} size={15} />
          <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${tone}`}>{r.soSao} sao</span>
          <span className="ml-auto text-xs text-slate-400">{fmt(r.ngayTao)}</span>
        </div>
        {r.noiDung
          ? <p className="mt-2 text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words">{r.noiDung}</p>
          : <p className="mt-2 text-sm text-slate-400 italic">Khách chỉ chấm sao, không viết bình luận.</p>}
        {r.hinhAnh?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {r.hinhAnh.map((u) => (
              <button key={u} type="button" onClick={() => setZoom(u)} className="w-16 h-16 rounded-lg overflow-hidden ring-1 ring-slate-200 hover:ring-2 hover:ring-[#c6f500] transition">
                <img src={toSrc(u)} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Phản hồi */}
      {open ? (
        <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap gap-2">
            {MAU_REPLY.map((m, i) => (
              <button key={i} type="button" onClick={() => setText(m)}
                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-600 hover:border-slate-400 transition">
                Mẫu {i + 1}: {i === 0 ? 'Cảm ơn' : 'Xin lỗi & hỗ trợ'}
              </button>
            ))}
          </div>
          <textarea rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} autoFocus
            placeholder="Viết phản hồi tới khách hàng…"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:border-slate-900 focus:ring-4 focus:ring-slate-900/5" />
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400">{text.length}/1000</span>
            <button type="button" onClick={() => { setOpen(false); setText(r.phanHoiShop || ''); }} className="ml-auto h-9 px-4 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/60">Huỷ</button>
            <button type="button" disabled={busy || !text.trim()} onClick={save}
              className="h-9 px-5 rounded-xl bg-[#c6f500] hover:bg-[#b0dc00] text-black text-xs font-bold disabled:opacity-50 transition">
              {busy ? 'Đang gửi…' : 'Gửi phản hồi'}
            </button>
          </div>
        </div>
      ) : r.phanHoiShop ? (
        <div className="mt-4 p-4 rounded-xl bg-slate-900 text-white">
          <div className="flex items-center gap-2">
            <p className="text-xs font-bold text-[#c6f500]">Shop đã phản hồi</p>
            <span className="text-[11px] text-slate-400">{fmt(r.ngayPhanHoi)}</span>
            <div className="ml-auto flex gap-1">
              <button type="button" onClick={() => setOpen(true)} className="px-2 py-1 rounded-md text-[11px] text-slate-300 hover:bg-white/10">Sửa</button>
              <button type="button" onClick={remove} disabled={busy} className="px-2 py-1 rounded-md text-[11px] text-slate-300 hover:bg-white/10">Xoá</button>
            </div>
          </div>
          <p className="mt-1.5 text-sm text-slate-200 whitespace-pre-line break-words">{r.phanHoiShop}</p>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)}
          className="mt-4 inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition">
          <Icon name="chat" className="w-3.5 h-3.5" /> Phản hồi
        </button>
      )}

      {zoom && (
        <div className="fixed inset-0 z-[100] bg-slate-950/85 flex items-center justify-center p-4" onClick={() => setZoom(null)}>
          <img src={toSrc(zoom)} alt="" className="max-h-[85vh] max-w-full rounded-2xl" />
        </div>
      )}
    </article>
  );
}

const TABS = [
  { v: 'false', l: 'Chưa phản hồi' },
  { v: 'true', l: 'Đã phản hồi' },
  { v: '', l: 'Tất cả' },
];

/** Xem bình luận đánh giá của khách và phản hồi (ADMIN, NHAN_VIEN). */
export default function DanhGiaPage() {
  const [toast, showToast] = useToast();
  const [daPhanHoi, setDaPhanHoi] = useState('false');
  const [soSao, setSoSao] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [data, setData] = useState({ content: [], totalElements: 0, totalPages: 0 });
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [chuaPhanHoi, setChuaPhanHoi] = useState(0);

  const loadCount = useCallback(() => {
    danhGiaApi.getSoChuaPhanHoi().then((r) => setChuaPhanHoi(r?.soLuong ?? 0)).catch(() => {});
  }, []);

  const load = useCallback(() => {
    setState('loading');
    const params = { page, size };
    if (daPhanHoi !== '') params.daPhanHoi = daPhanHoi;
    if (soSao !== '') params.soSao = soSao;
    danhGiaApi.getQuanTri(params)
      .then((d) => { setData(d); setState('ok'); })
      .catch((e) => { setError(e.message || 'Lỗi tải dữ liệu'); setState('error'); });
  }, [daPhanHoi, soSao, page, size]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadCount(); }, [loadCount]);

  const replace = (u) => {
    setData((d) => ({ ...d, content: d.content.map((x) => (x.id === u.id ? u : x)) }));
    loadCount();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Đánh giá sản phẩm"
        subtitle="Xem bình luận của khách hàng và phản hồi."
        action={<GhostButton icon="refresh" onClick={() => { load(); loadCount(); }}>Làm mới</GhostButton>}
      />

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="inline-flex p-1 rounded-xl bg-slate-100">
          {TABS.map((t) => (
            <button key={t.v} type="button" onClick={() => { setDaPhanHoi(t.v); setPage(1); }}
              className={`h-9 px-4 rounded-lg text-xs font-bold transition flex items-center gap-2 ${daPhanHoi === t.v ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
              {t.l}
              {t.v === 'false' && chuaPhanHoi > 0 && (
                <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#c6f500] text-black text-[10px] leading-5">{chuaPhanHoi}</span>
              )}
            </button>
          ))}
        </div>
        <select value={soSao} onChange={(e) => { setSoSao(e.target.value); setPage(1); }}
          className="sm:ml-auto h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:border-slate-900">
          <option value="">Tất cả số sao</option>
          {[5, 4, 3, 2, 1].map((s) => <option key={s} value={s}>{s} sao</option>)}
        </select>
      </div>

      {state === 'loading' ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-40 rounded-2xl bg-white border border-slate-200 animate-pulse" />)}</div>
      ) : state === 'error' ? (
        <div className="py-14 rounded-2xl bg-white border border-slate-200 text-center text-sm text-red-600 space-y-3">
          <p>{error}</p>
          <GhostButton icon="refresh" onClick={load}>Thử lại</GhostButton>
        </div>
      ) : data.content.length === 0 ? (
        <div className="py-16 rounded-2xl bg-white border border-slate-200 flex flex-col items-center gap-2 text-slate-500">
          <Icon name="chat" className="w-9 h-9 text-slate-300" />
          <p className="text-sm font-semibold">{daPhanHoi === 'false' ? 'Đã phản hồi hết đánh giá 🎉' : 'Chưa có đánh giá nào'}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {data.content.map((r) => <ReviewRow key={r.id} r={r} onChanged={replace} toast={showToast} />)}
        </div>
      )}

      {state === 'ok' && data.totalElements > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <Pagination page={page} size={size} totalElements={data.totalElements} totalPages={data.totalPages}
            unit="đánh giá" onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />
        </div>
      )}
      <Toast toast={toast} />
    </div>
  );
}
