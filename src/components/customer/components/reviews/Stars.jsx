import { useId, useState } from 'react';

export const STAR_COLOR = '#f59e0b';
export const STAR_LABELS = { 1: 'Rất tệ', 2: 'Không hài lòng', 3: 'Bình thường', 4: 'Hài lòng', 5: 'Tuyệt vời' };

const STAR_PATH = 'M12 2.6l2.83 5.74 6.33.92-4.58 4.47 1.08 6.3L12 17.05l-5.66 2.98 1.08-6.3L2.84 9.26l6.33-.92L12 2.6z';

function StarIcon({ fill = 1, size = 16, empty = '#e2e8f0' }) {
  const id = `star${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const pct = Math.round(Math.max(0, Math.min(1, fill)) * 100);
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={id}>
          <stop offset={`${pct}%`} stopColor={STAR_COLOR} />
          <stop offset={`${pct}%`} stopColor={empty} />
        </linearGradient>
      </defs>
      <path d={STAR_PATH} fill={`url(#${id})`} />
    </svg>
  );
}

/** Sao chỉ đọc — hỗ trợ lẻ (4.6). */
export function StarDisplay({ value = 0, size = 16, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} aria-label={`${value} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((i) => <StarIcon key={i} size={size} fill={value - (i - 1)} />)}
    </span>
  );
}

/** Chọn 1..5 sao, rê chuột để xem trước. */
export function StarInput({ value, onChange, size = 34 }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value || 0;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Chọn số sao">
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i} type="button" role="radio" aria-checked={value === i} aria-label={`${i} sao`}
            onMouseEnter={() => setHover(i)} onClick={() => onChange(i)}
            className="p-0.5 rounded-md transition-transform duration-150 hover:scale-110 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <StarIcon size={size} fill={i <= shown ? 1 : 0} />
          </button>
        ))}
      </div>
      <span className={`h-5 text-sm font-semibold transition ${shown ? 'text-amber-600' : 'text-slate-400'}`}>
        {shown ? STAR_LABELS[shown] : 'Chạm để chọn số sao'}
      </span>
    </div>
  );
}
