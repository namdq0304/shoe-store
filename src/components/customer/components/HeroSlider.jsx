import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * Slider banner trang chủ.
 * slide: { id, badge, title, subtitle, cta, image, gradient, cover?, filter?, href? }
 *  - cover = true  → ảnh phủ toàn banner, chữ nằm trên lớp phủ tối
 *  - filter        → mở catalog với bộ lọc (onNavigate)
 *  - href          → đường dẫn nội bộ (/...) hoặc link ngoài (http...)
 *  - cta rỗng      → không hiện nút
 */
export default function HeroSlider({ slides, onNavigate, interval = 5000 }) {
    const navigate = useNavigate();
    const [index, setIndex] = useState(0);
    const [paused, setPaused] = useState(false);
    const touchStartX = useRef(null);
    const count = slides.length;
    const current = count ? index % count : 0;

    const go = (i) => setIndex((i + count) % count);

    // Danh sách slide đổi (vd. tải xong banner từ server) → quay về slide đầu
    useEffect(() => { setIndex(0); }, [count]);

    // Tự chuyển slide; đổi index (kể cả bấm tay) sẽ đặt lại bộ đếm
    useEffect(() => {
        if (paused || count < 2) return;
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
        const t = setTimeout(() => setIndex((i) => (i + 1) % count), interval);
        return () => clearTimeout(t);
    }, [index, paused, count, interval]);

    const onTouchStart = (e) => { touchStartX.current = e.touches[0].clientX; };
    const onTouchEnd = (e) => {
        if (touchStartX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchStartX.current;
        if (Math.abs(dx) > 50) go(dx < 0 ? current + 1 : current - 1);
        touchStartX.current = null;
    };

    const handleCta = (s) => {
        if (s.href) {
            if (/^https?:\/\//.test(s.href)) window.open(s.href, '_blank', 'noopener,noreferrer');
            else navigate(s.href);
            return;
        }
        onNavigate({ filter: s.filter || {} });
    };

    if (!count) return null;

    return (
        <section
            aria-roledescription="carousel"
            aria-label="Banner khuyến mãi"
            className="relative overflow-hidden rounded-3xl shadow-xl group"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
        >
            <div
                className="flex transition-transform duration-700 ease-out"
                style={{ transform: `translateX(-${current * 100}%)` }}
            >
                {slides.map((s, i) => {
                    const text = (
                        <div className="space-y-4 max-w-xl z-10 relative">
                            {s.badge && (
                                <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-white text-xs font-black uppercase tracking-wider border border-white/30">
                                    {s.badge}
                                </span>
                            )}
                            <h2 className="text-4xl sm:text-5xl font-black italic uppercase tracking-tight text-white leading-tight break-words">
                                {s.title}
                            </h2>
                            {s.subtitle && <p className="text-white/85 text-xs sm:text-sm">{s.subtitle}</p>}
                            {s.cta && (
                                <button
                                    tabIndex={i === current ? 0 : -1}
                                    onClick={() => handleCta(s)}
                                    className="px-6 py-3 bg-white hover:bg-slate-50 text-slate-900 font-black uppercase text-xs rounded-xl transition shadow-lg"
                                >
                                    {s.cta} ➔
                                </button>
                            )}
                        </div>
                    );

                    if (s.cover) {
                        return (
                            <div key={s.id} aria-hidden={i !== current}
                                className="relative w-full shrink-0 min-h-[360px] p-8 sm:p-14 flex items-center bg-slate-900">
                                <img src={s.image} alt="" loading={i === 0 ? 'eager' : 'lazy'}
                                    className="absolute inset-0 w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent" />
                                {text}
                            </div>
                        );
                    }
                    return (
                        <div
                            key={s.id}
                            aria-hidden={i !== current}
                            className={`w-full shrink-0 bg-gradient-to-br ${s.gradient} p-8 sm:p-14 min-h-[360px] flex flex-col md:flex-row items-center justify-between gap-8`}
                        >
                            {text}
                            <img
                                src={s.image}
                                alt={s.title}
                                loading={i === 0 ? 'eager' : 'lazy'}
                                className="w-full max-w-sm md:max-w-md max-h-72 object-contain transform -rotate-12 hover:rotate-0 transition duration-500 drop-shadow-2xl z-10"
                            />
                        </div>
                    );
                })}
            </div>

            {count > 1 && (
                <>
                    <button
                        onClick={() => go(current - 1)}
                        aria-label="Slide trước"
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/40 text-white font-bold backdrop-blur opacity-0 group-hover:opacity-100 focus:opacity-100 transition"
                    >
                        ‹
                    </button>
                    <button
                        onClick={() => go(current + 1)}
                        aria-label="Slide sau"
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/40 text-white font-bold backdrop-blur opacity-0 group-hover:opacity-100 focus:opacity-100 transition"
                    >
                        ›
                    </button>

                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center space-x-2">
                        {slides.map((s, i) => (
                            <button
                                key={s.id}
                                onClick={() => go(i)}
                                aria-label={`Đến slide ${i + 1}`}
                                aria-current={i === current}
                                className={`h-2.5 rounded-full transition-all ${i === current ? 'w-8 bg-white' : 'w-2.5 bg-white/50 hover:bg-white/80'}`}
                            />
                        ))}
                    </div>
                </>
            )}
        </section>
    );
}
