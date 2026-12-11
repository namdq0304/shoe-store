import { useEffect, useMemo, useState } from 'react';
import axiosClient from '../api/axiosClient';
import HtmlContent from './customer/components/HtmlContent';

const fmtMoney = (v) => Number(v ?? 0).toLocaleString('vi-VN') + '₫';
const GIOI_TINH = { 0: 'Nam', 1: 'Nữ', 2: 'Unisex', 3: 'Trẻ em' };

/**
 * Màn Bán tại quầy — xem thông tin sản phẩm (không hiện ảnh) + chọn biến thể (màu → size) để thêm vào hóa đơn.
 * props:
 *   sp        — dòng sản phẩm từ lưới POS (giaBan, giaMax, giaGoc, tenSale, tongTonKho...)
 *   loc       — { mauSacId, kichThuocId } đang lọc → chọn sẵn màu, đánh dấu size khớp
 *   lookups   — { chatLieus, xuatXus } để hiện tên
 *   onPick(bt, sp) — thêm biến thể vào hóa đơn; onClose
 */
export default function PosProductModal({ sp, loc = {}, lookups = {}, giuCho = {}, onPick, onClose }) {
  // Tồn hiển thị = tồn thật − số đang giữ trong các hóa đơn chờ (giả lập, xem BanHangTaiKho)
  const ton = (v) => Math.max(0, (v.soLuong || 0) - (giuCho[v.id] || 0));
  const [variants, setVariants] = useState([]);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mau, setMau] = useState(null);       // mauSacId đang chọn
  const [daThem, setDaThem] = useState(null); // biến thể vừa thêm (phản hồi nhanh)

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      axiosClient.get(`/ban-hang/san-pham/${sp.id}/bien-the`).catch(() => []),
      axiosClient.get(`/san-pham/${sp.id}`).catch(() => null),
    ]).then(([vs, d]) => {
      if (!alive) return;
      const list = Array.isArray(vs) ? vs : [];
      setVariants(list);
      setDetail(d);
      // Màu chọn sẵn: màu đang lọc → màu đầu tiên còn hàng → màu đầu tiên
      const coMau = (id) => list.some((v) => String(v.mauSacId) === String(id));
      const firstCon = list.find((v) => ton(v) > 0 && Number(v.giaBan));
      setMau(loc.mauSacId && coMau(loc.mauSacId) ? Number(loc.mauSacId) : (firstCon || list[0])?.mauSacId ?? null);
    }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp.id]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Gom biến thể theo màu
  const mauList = useMemo(() => {
    const m = new Map();
    variants.forEach((v) => {
      if (!m.has(v.mauSacId)) m.set(v.mauSacId, { id: v.mauSacId, ten: v.tenMau, hex: v.maHex, ton: 0 });
      m.get(v.mauSacId).ton += ton(v);
    });
    return [...m.values()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variants, giuCho]);
  const sizeList = useMemo(() => variants
    .filter((v) => v.mauSacId === mau)
    .sort((a, b) => parseFloat(a.tenKichThuoc) - parseFloat(b.tenKichThuoc)), [variants, mau]);

  const tongTon = variants.reduce((s, v) => s + ton(v), 0);
  const giaMin = sp.giaBan, giaMax = sp.giaMax;
  const giaText = !Number(giaMin) ? 'Chưa có giá'
    : Number(giaMax) && Number(giaMax) !== Number(giaMin) ? `${Number(giaMin).toLocaleString('vi-VN')} – ${fmtMoney(giaMax)}` : fmtMoney(giaMin);
  const tenChatLieu = lookups.chatLieus?.find((x) => String(x.id) === String(detail?.chatLieuId))?.tenChatLieu;
  const tenXuatXu = lookups.xuatXus?.find((x) => String(x.id) === String(detail?.xuatXuId))?.tenXuatXu;

  const pick = (bt) => {
    onPick(bt, sp);
    setDaThem(bt.id);
    setTimeout(() => setDaThem((x) => (x === bt.id ? null : x)), 1200);
  };

  const row = 'flex justify-between gap-3 py-1 border-b border-slate-100 last:border-0';

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-3 sm:p-4 print:hidden" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={sp.tenSanPham}
        className="bg-white border border-slate-200 rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden text-xs">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3 border-b border-slate-100">
          <div className="min-w-0">
            <h3 className="font-black text-sm uppercase text-slate-900 line-clamp-2">{sp.tenSanPham}</h3>
            <p className="font-mono text-[11px] text-slate-400 mt-0.5">{sp.maSanPham}</p>
          </div>
          <button onClick={onClose} aria-label="Đóng" className="w-9 h-9 -mr-2 shrink-0 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-red-600 font-bold">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto grid md:grid-cols-2 gap-5 p-5">
          {/* ── Cột trái: ảnh + thông tin ── */}
          <div className="space-y-3 min-w-0">
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
              <div className="flex flex-wrap items-baseline gap-2 mb-2">
                <span className="text-base font-black text-lime-700">{giaText}</span>
                {sp.giaGoc && <span className="text-[11px] text-slate-400 line-through">{fmtMoney(sp.giaGoc)}</span>}
                {sp.tenSale && <span className="px-2 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-black">🏷️ {sp.tenSale}</span>}
              </div>
              <div className={row}><span className="text-slate-500">Thương hiệu</span><b>{detail?.tenThuongHieu || '—'}</b></div>
              <div className={row}><span className="text-slate-500">Danh mục</span><b>{detail?.tenDanhMuc || '—'}</b></div>
              <div className={row}><span className="text-slate-500">Chất liệu</span><b>{tenChatLieu || '—'}</b></div>
              <div className={row}><span className="text-slate-500">Xuất xứ</span><b>{tenXuatXu || '—'}</b></div>
              <div className={row}><span className="text-slate-500">Đối tượng</span><b>{GIOI_TINH[detail?.gioiTinh ?? 2] || '—'}</b></div>
              <div className={row}><span className="text-slate-500">Tổng tồn kho</span>
                <b className={tongTon === 0 ? 'text-red-600' : tongTon <= 10 ? 'text-amber-600' : 'text-lime-700'}>{loading ? '…' : `${tongTon} đôi`}</b></div>
            </div>

            {detail?.moTa && (
              <div>
                <p className="font-bold text-slate-700 mb-1">Mô tả</p>
                <div className="text-slate-600 leading-relaxed max-h-60 overflow-y-auto pr-1">
                  <HtmlContent html={detail.moTa} />
                </div>
              </div>
            )}
          </div>

          {/* ── Cột phải: chọn màu → size ── */}
          <div className="space-y-4 min-w-0">
            {loading ? (
              <div className="text-slate-500 py-10 text-center">Đang tải biến thể...</div>
            ) : variants.length === 0 ? (
              <div className="text-slate-500 py-10 text-center">Sản phẩm chưa có biến thể đang bán.</div>
            ) : (
              <>
                <div>
                  <p className="font-bold text-slate-700 mb-2">Màu sắc <span className="font-normal text-slate-400">({mauList.length})</span></p>
                  <div className="flex flex-wrap gap-2">
                    {mauList.map((m) => (
                      <button key={m.id} type="button" onClick={() => setMau(m.id)} aria-pressed={mau === m.id}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border font-bold transition ${
                          mau === m.id ? 'border-lime-500 bg-lime-50 text-slate-900 ring-2 ring-lime-200' : 'border-slate-200 bg-white text-slate-700 hover:border-lime-400'
                        } ${m.ton === 0 ? 'opacity-50' : ''}`}>
                        <span className="w-3.5 h-3.5 rounded-full border border-slate-300" style={{ background: m.hex || '#888' }} />
                        {m.ten}
                        <span className="text-[10px] font-normal text-slate-400">({m.ton})</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="font-bold text-slate-700 mb-2">Size — bấm để thêm vào hóa đơn</p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {sizeList.map((bt) => {
                      const conLai = ton(bt);
                      const dangGiu = giuCho[bt.id] || 0;
                      const khongBan = conLai <= 0 || !Number(bt.giaBan);
                      const khopLoc = loc.kichThuocId && String(bt.kichThuocId) === String(loc.kichThuocId);
                      return (
                        <button key={bt.id} type="button" disabled={khongBan} onClick={() => pick(bt)}
                          title={khongBan ? (conLai <= 0 ? (dangGiu > 0 ? `Hết — ${dangGiu} đôi đang nằm trong hóa đơn chờ` : 'Hết hàng') : 'Chưa có giá') : `Thêm ${bt.tenMau} – size ${bt.tenKichThuoc}`}
                          className={`relative p-2 rounded-xl border text-center transition ${
                            khongBan ? 'border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed'
                              : daThem === bt.id ? 'border-lime-500 bg-lime-100'
                                : `border-slate-200 bg-white hover:border-lime-500 hover:bg-lime-50 ${khopLoc ? 'ring-2 ring-amber-300' : ''}`
                          }`}>
                          <div className="text-sm font-black">{bt.tenKichThuoc}</div>
                          <div className={`text-[10px] ${conLai <= 0 ? 'text-red-500' : dangGiu > 0 ? 'text-amber-600' : 'text-slate-500'}`}>{conLai <= 0 ? 'Hết' : `Tồn ${conLai}`}</div>
                          <div className="text-[10px] font-bold text-lime-700">{Number(bt.giaBan) ? fmtMoney(bt.giaBan) : '—'}</div>
                          {bt.giaGoc && Number(bt.giaGoc) > Number(bt.giaBan) && <div className="text-[9px] text-slate-400 line-through">{fmtMoney(bt.giaGoc)}</div>}
                          {daThem === bt.id && <span className="absolute -top-2 -right-2 px-1.5 rounded-full bg-lime-600 text-white text-[10px] font-black">+1</span>}
                        </button>
                      );
                    })}
                  </div>
                  {loc.kichThuocId && <p className="mt-2 text-[10px] text-slate-400">Viền vàng = size đang lọc.</p>}
                </div>

                <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                  💡 Bấm nhiều lần để tăng số lượng, chọn màu khác để thêm tiếp. Bấm <b>Xong</b> khi chọn xong.
                </p>
              </>
            )}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-100 flex justify-end">
          <button onClick={onClose} className="px-5 py-2.5 rounded-xl bg-[#c6f500] text-black font-black">Xong</button>
        </div>
      </div>
    </div>
  );
}
