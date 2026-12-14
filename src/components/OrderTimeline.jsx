/**
 * Timeline trạng thái hóa đơn / đơn hàng — dùng chung cho admin (Quản lý hóa đơn) và khách (Đơn của tôi).
 *
 * props:
 *  - lichSu:     HoaDonResponse.lichSu [{ id, trangThaiCu, trangThaiMoi, tenTrangThai, lyDo, thoiGian, nguoiThucHien }] (tăng dần)
 *  - trangThai:  trạng thái hiện tại của đơn
 *  - online:     đơn online → hiện thanh tiến trình các bước giao hàng
 *  - showActor:  hiện tên nhân viên thực hiện (chỉ admin)
 *  - compact:    chữ nhỏ hơn (dùng trong modal của khách)
 *  - showSteps:  hiện thanh tiến trình (đơn online) / khung đã hủy — mặc định true
 *  - showList:   hiện danh sách lịch sử dạng dọc — mặc định true
 */

const STEP_FLOW = [
  { key: 'dat', label: 'Đặt hàng', icon: '🧾', match: () => true },
  { key: 'xn', label: 'Đã xác nhận', icon: '✔', match: (s) => s === 2 },
  { key: 'giao', label: 'Đang giao', icon: '🚚', match: (s) => s === 3 },
  { key: 'xong', label: 'Hoàn thành', icon: '✓', match: (s) => s === 5 },
];

/** Trạng thái hiện tại → số bước đã đi qua (0-based) trên STEP_FLOW */
const stepIndex = (tt) => ({ 0: 0, 7: 0, 1: 0, 2: 1, 3: 2, 4: 2, 8: 2, 5: 3 }[tt] ?? 0);

const DOT = {
  0: 'bg-amber-500', 1: 'bg-emerald-500', 2: 'bg-blue-500', 3: 'bg-violet-500',
  4: 'bg-orange-500', 5: 'bg-green-600', 6: 'bg-slate-400', 7: 'bg-rose-500',
  8: 'bg-red-600',
};

const fmt = (v) => {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
};

/** "hh:mm" + "dd/mm" cho nhãn dưới bước của thanh tiến trình */
const fmtNgan = (v) => {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  const p = (n) => String(n).padStart(2, '0');
  return [`${p(d.getHours())}:${p(d.getMinutes())}`, `${p(d.getDate())}/${p(d.getMonth() + 1)}`];
};

export default function OrderTimeline({ lichSu = [], trangThai, online = false, showActor = false, compact = false, showSteps = true, showList = true }) {
  const events = Array.isArray(lichSu) ? lichSu : [];
  const daHuy = trangThai === 6;
  const current = stepIndex(trangThai);
  const lyDoHuy = daHuy ? [...events].reverse().find((e) => e.trangThaiMoi === 6)?.lyDo : null;
  const giaoThatBai = trangThai === 4;
  const giaoThatBaiKhongHoan = trangThai === 8;
  // Lý do giao thất bại (bỏ tiền tố cũ "Giao thất bại - hoàn hàng:" nếu có); rỗng → không hiện
  const lyDoThatBai = giaoThatBai
    ? ([...events].reverse().find((e) => e.trangThaiMoi === 4)?.lyDo || '')
        .replace(/^giao thất bại\s*-\s*hoàn hàng:\s*/i, '').trim()
    : '';
  const lyDoThatBaiKhongHoan = giaoThatBaiKhongHoan
    ? ([...events].reverse().find((e) => e.trangThaiMoi === 8)?.lyDo || '')
        .replace(/^giao thất bại\s*-\s*không hoàn hàng:\s*/i, '').trim()
    : '';

  // Thời điểm đạt mỗi bước: bước "Đặt hàng" = sự kiện đầu tiên; các bước khác = lần gần nhất chuyển sang trạng thái đó
  const timeOf = (step, i) => {
    if (i === 0) return events[0]?.thoiGian;
    return [...events].reverse().find((e) => step.match(e.trangThaiMoi))?.thoiGian;
  };

  const text = compact ? 'text-[11px]' : 'text-sm';

  return (
    <div className="space-y-4">
      {showSteps && online && !daHuy && (
        <ol className="flex items-start" aria-label="Tiến trình đơn hàng">
          {STEP_FLOW.map((step, i) => {
            const done = i <= current;
            const active = i === current;
            const failed = active && (trangThai === 4 || trangThai === 8);
            const failedNoReturn = active && trangThai === 8;
            return (
              <li key={step.key} className="relative flex flex-1 flex-col items-center text-center">
                {i > 0 && (
                  <span className={`absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${i <= current ? 'bg-emerald-500' : 'bg-slate-200'}`} aria-hidden="true" />
                )}
                <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-black
                  ${failed ? 'border-orange-500 bg-orange-50 text-orange-600'
                    : done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-200 bg-white text-slate-400'}
                  ${active ? 'ring-4 ring-emerald-100' : ''}`}>
                  {failed ? '!' : step.icon}
                </span>
                <span className={`mt-1.5 px-0.5 font-bold leading-tight ${compact ? 'text-[10px]' : 'text-xs'} ${done ? 'text-slate-800' : 'text-slate-400'}`}>
                  {failed ? 'Giao thất bại' : step.label}
                </span>
                {done && fmtNgan(timeOf(step, i)) && (
                  <span className="mt-0.5 text-[10px] leading-tight text-slate-400">
                    {fmtNgan(timeOf(step, i))[0]}<br className="sm:hidden" /><span className="hidden sm:inline"> </span>{fmtNgan(timeOf(step, i))[1]}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {showSteps && (giaoThatBai || giaoThatBaiKhongHoan) && (
        <div className={`rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 ${text} text-orange-700`}>
          ⚠️ <span className="font-bold">Giao hàng thất bại</span>
          {(lyDoThatBai || lyDoThatBaiKhongHoan) && (
            <p className="mt-1"><span className="font-semibold">Lý do:</span> {lyDoThatBai || lyDoThatBaiKhongHoan}</p>
          )}
        </div>
      )}

      {showSteps && daHuy && (
        <div className={`rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 ${text} text-rose-700`}>
          ✕ Đơn đã bị hủy{lyDoHuy ? <> — <span className="text-rose-600">{lyDoHuy}</span></> : null}
        </div>
      )}

      {!showList ? null : events.length === 0 ? (
        <p className={`${text} text-slate-500`}>Chưa có lịch sử trạng thái.</p>
      ) : (
        <ol className="relative ml-2 border-l-2 border-slate-100">
          {[...events].reverse().map((e, i) => (
            <li key={e.id ?? i} className="relative pb-4 pl-5 last:pb-0">
              <span className={`absolute -left-[7px] top-1 h-3 w-3 rounded-full ring-4 ring-white ${DOT[e.trangThaiMoi] || 'bg-slate-300'} ${i === 0 ? 'scale-125' : ''}`} aria-hidden="true" />
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className={`${text} font-bold ${i === 0 ? 'text-slate-900' : 'text-slate-600'}`}>{e.tenTrangThai || '—'}</span>
                <span className="text-[11px] text-slate-400">{fmt(e.thoiGian)}</span>
              </div>
              {e.lyDo && <p className={`${compact ? 'text-[11px]' : 'text-xs'} mt-0.5 text-slate-500`}>{e.lyDo}</p>}
              {showActor && e.nguoiThucHien && <p className="mt-0.5 text-[11px] text-slate-400">👤 {e.nguoiThucHien}</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
