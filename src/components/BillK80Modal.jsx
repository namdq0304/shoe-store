import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/**
 * Modal in hóa đơn nhiệt K80 — dùng chung cho màn bán hàng tại kho (sau thanh toán)
 * và tab Quản lý hóa đơn (in lại).
 * Props:
 *   bill    — dữ liệu bill từ API (/ban-hang/thanh-toan hoặc /ban-hang/hoa-don/{id}/bill); null → không hiển thị
 *   session — phiên đăng nhập (in tên thu ngân)
 *   onClose — đóng modal
 */
export default function BillK80Modal({ bill, session, onClose }) {
  const billRef = useRef(null);

  // Khổ giấy in = 80mm × chiều cao thật của bill (đo lúc in) → 1 trang vừa khít, không ra A4 / không thừa giấy.
  useEffect(() => {
    if (!bill) return undefined;
    const STYLE_ID = 'k80-page-size';
    const datKhoGiay = () => {
      const el = billRef.current;
      if (!el) return;
      // Đo ở độ rộng in (74mm ≈ 280px) để chiều cao khớp lúc in
      const oldW = el.style.width;
      el.style.width = '74mm';
      const px = el.scrollHeight;
      el.style.width = oldW;
      const mm = Math.ceil(px * 25.4 / 96) + 10;   // + lề trên/dưới 3mm và chút dư
      let tag = document.getElementById(STYLE_ID);
      if (!tag) { tag = document.createElement('style'); tag.id = STYLE_ID; document.head.appendChild(tag); }
      tag.textContent = `@media print { @page { size: 80mm ${mm}mm; margin: 3mm; } }`;
    };
    window.addEventListener('beforeprint', datKhoGiay); // cả khi bấm nút In hoặc Ctrl+P
    // Mở hộp thoại in sau khi modal bill render xong (chờ 1 nhịp để trình duyệt vẽ xong bill)
    const t = setTimeout(() => { if (billRef.current) { datKhoGiay(); window.print(); } }, 300);
    return () => {
      clearTimeout(t);
      window.removeEventListener('beforeprint', datKhoGiay);
      document.getElementById(STYLE_ID)?.remove();   // đóng bill → trả lại khổ in mặc định cho trang khác
    };
  }, [bill]);

  if (!bill) return null;

  // Render thẳng vào <body> (class k80-print-root): CSS @media print trong index.css
  // ẩn toàn bộ phần còn lại của trang → chỉ in tờ bill khổ 80mm.
  return createPortal(
    <div className="k80-print-root fixed inset-0 bg-black/70 flex items-center justify-center z-[200] p-4">
      <div className="k80-bill bg-white text-black rounded-2xl p-6 w-full max-w-sm font-mono text-[11px] leading-relaxed shadow-2xl"
           ref={billRef}>
        <div className="text-center space-y-0.5">
          <div className="text-base font-black tracking-tight italic">Vibe<span className="text-lime-600">Flow</span> Sneaker</div>
          <div>298 Cầu Giấy, Hà Nội</div>
          <div>Hotline: 0550000888</div>
          <div className="border-t border-dashed border-black my-2"></div>
          <div className="font-black uppercase text-xs">Hóa đơn bán hàng</div>
          <div>#{bill.maHoaDon}</div>
          <div>{new Date(bill.ngayTao).toLocaleString('vi-VN')}</div>
          <div>Thu ngân: {session?.hoTen || session?.name || '—'}</div>
          <div>Khách hàng: {bill.tenKhachHang ? `${bill.tenKhachHang}${bill.sdtKhachHang ? ` - ${bill.sdtKhachHang}` : ''}` : 'Khách lẻ'}</div>
        </div>
        <div className="border-t border-dashed border-black my-2"></div>
        {bill.danhSach.map((l, i) => (
          <div key={i} className="mb-1.5">
            <div className="font-bold">{l.tenSanPham}</div>
            <div className="flex justify-between">
              <span>{l.kichThuoc} • {l.mauSac} × {l.soLuong}</span>
              <span>{Number(l.thanhTien).toLocaleString('vi-VN')}₫</span>
            </div>
          </div>
        ))}
        <div className="border-t border-dashed border-black my-2"></div>
        <div className="flex justify-between"><span>Tạm tính:</span><span>{Number(bill.tongTien).toLocaleString('vi-VN')}₫</span></div>
        <div className="flex justify-between"><span>Giảm giá{bill.maKhuyenMai ? ` (${bill.maKhuyenMai})` : ''}:</span><span>-{Number(bill.tienGiam || 0).toLocaleString('vi-VN')}₫</span></div>
        {bill.giaoHang && (
          <div className="flex justify-between"><span>Phí vận chuyển:</span><span>{Number(bill.phiVanChuyen || 0).toLocaleString('vi-VN')}₫</span></div>
        )}
        <div className="flex justify-between font-black text-sm mt-1"><span>TỔNG CỘNG:</span><span>{Number(bill.thanhTien).toLocaleString('vi-VN')}₫</span></div>
        <div className="flex justify-between mt-1">
          <span>Thanh toán:</span><span className="font-bold">{bill.phuongThuc || '—'}</span>
        </div>
        {bill.tienKhachDua != null && (
          <div className="flex justify-between"><span>Khách đưa:</span><span>{Number(bill.tienKhachDua).toLocaleString('vi-VN')}₫</span></div>
        )}
        {bill.tienThoi != null && (
          <div className="flex justify-between"><span>Tiền thối:</span><span>{Number(bill.tienThoi).toLocaleString('vi-VN')}₫</span></div>
        )}
        {bill.maGiaoDich && (
          <div className="flex justify-between"><span>Mã GD:</span><span>{bill.maGiaoDich}</span></div>
        )}
        {bill.giaoHang && (
          <>
            <div className="border-t border-dashed border-black my-2"></div>
            <div className="font-black uppercase text-xs text-center">Giao hàng</div>
            <div>Người nhận: <b>{bill.tenNguoiNhan}</b> - {bill.sdtNguoiNhan}</div>
            <div>Địa chỉ: {bill.diaChiGiao}</div>
            {bill.ghiChu && <div>Ghi chú: {bill.ghiChu}</div>}
            <div className="flex justify-between font-black text-sm mt-1 border border-black px-1.5 py-0.5">
              <span>THU HỘ (COD):</span><span>{Number(bill.thuHo || 0).toLocaleString('vi-VN')}₫</span>
            </div>
          </>
        )}
        <div className="border-t border-dashed border-black my-2"></div>
        <div className="text-center space-y-0.5">
          <div>Cảm ơn quý khách — Hẹn gặp lại!</div>
          <div>Đổi trả trong 7 ngày với hóa đơn này</div>
          <div className="text-[9px] mt-1">--- VibeFlow POS System ---</div>
        </div>
      </div>
      <div className="absolute bottom-6 flex gap-3 print:hidden">
        <button onClick={() => window.print()} className="px-5 py-2.5 bg-[#c6f500] text-black font-black text-xs rounded-xl">🖨️ In Bill K80</button>
        <button onClick={onClose} className="px-5 py-2.5 bg-slate-100 text-slate-900 font-bold text-xs rounded-xl">Đóng</button>
      </div>
    </div>,
    document.body
  );
}
