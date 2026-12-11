import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import axiosClient from '../api/axiosClient';
import BillK80Modal from './BillK80Modal.jsx';
import Pagination from './Pagination.jsx';
import PosCustomerPicker from './PosCustomerPicker.jsx';
import MoneyInput from './MoneyInput';
import PosProductModal from './PosProductModal';
import AddressFields, { validateAddress } from './customer/components/customer/AddressForm.jsx';

// Địa chỉ backend để hiển thị ảnh (urlAnh dạng "/api/hinh-anh/file/xxx.jpg")
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';
const toSrc = (url) => (!url ? '' : url.startsWith('http') ? url : BASE_URL + url);
const fmtMoney = (v) => Number(v ?? 0).toLocaleString('vi-VN') + '₫';

// Giỏ hàng lưu theo phiên trình duyệt → chuyển tab / F5 không mất hóa đơn đang bán
const STORAGE_KEY = 'vibeflow_pos_bills';
// vnpay: { hoaDonId, maHoaDon, thanhTien, paymentUrl } khi đang chờ khách thanh toán VNPay
// khachHang: { id, hoTen, sdt, maKhachHang } | null (null = khách lẻ)
// giaoHang: null = khách nhận tại quầy; object = giao về nhà (xem emptyGiaoHang)
const emptyBill = () => ({ items: [], khachHang: null, maKhuyenMai: '', phuongThuc: 'TIEN_MAT', tienKhachDua: '', maGiaoDich: '', qr: null, vnpay: null, giaoHang: null });
// Đơn tại quầy giao về nhà. Khóa địa chỉ trùng với AddressFields (form địa chỉ dùng chung với trang khách).
// phiNhap: '' = dùng phí hệ thống tính; số = nhân viên nhập tay (vd 0 = miễn phí ship). thuHo: true = COD.
const emptyGiaoHang = (kh) => ({
  nguoiNhan: kh?.hoTen || '', sdt: kh?.sdt || '', tinhThanh: '', quanHuyen: '', phuongXa: '', diaChiChiTiet: '',
  ghiChu: '', phiNhap: '', thuHo: true,
});
// Số hóa đơn chờ tối đa được mở cùng lúc
const MAX_BILLS = 10;
// bills: { [số hóa đơn]: bill } — số hóa đơn là số nguyên dương, dùng làm nhãn "Hóa Đơn n"
const loadBills = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === 'object') {
      const ok = Object.entries(saved).filter(([k, b]) => Number(k) > 0 && b && Array.isArray(b.items));
      if (ok.length) return Object.fromEntries(ok.map(([k, b]) => [k, { ...emptyBill(), ...b }]));
    }
  } catch { /* bỏ qua */ }
  return { 1: emptyBill() };
};
const billIds = (bills) => Object.keys(bills).map(Number).sort((a, b) => a - b);

function useDebounced(value, delay = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), delay); return () => clearTimeout(t); }, [value, delay]);
  return v;
}

/**
 * Màn hình Bán hàng tại kho / tại quầy (POS).
 * Props:
 *   session — phiên đăng nhập hiện tại (dùng in tên thu ngân trên bill)
 */
export default function BanHangTaiKho({ session }) {
  // ── Hóa đơn chờ (nhiều tab, mỗi tab có giỏ + KM + thanh toán riêng) ──────
  const [bills, setBills] = useState(loadBills);
  const ids = billIds(bills);
  const [activeBillTab, setActiveBillTab] = useState(() => {
    const saved = Number(sessionStorage.getItem(STORAGE_KEY + '_active'));
    return saved && bills[saved] ? saved : billIds(bills)[0];
  });
  // Tab đang chọn không còn (vừa đóng) → chọn tab đầu tiên
  const activeId = bills[activeBillTab] ? activeBillTab : ids[0];
  const cur = bills[activeId];
  const patchBill = useCallback((patch) => {
    setBills((prev) => {
      const b = prev[activeId];
      if (!b) return prev;
      const next = typeof patch === 'function' ? patch(b) : { ...b, ...patch };
      return { ...prev, [activeId]: next };
    });
  }, [activeId]);
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(bills));
      sessionStorage.setItem(STORAGE_KEY + '_active', String(activeId));
    } catch { /* bỏ qua */ }
  }, [bills, activeId]);

  // Tạo hóa đơn chờ mới: lấy số nhỏ nhất còn trống → nhãn luôn gọn (Hóa Đơn 1, 2, 3...)
  const taoHoaDonMoi = () => {
    if (ids.length >= MAX_BILLS) { alert(`Chỉ được mở tối đa ${MAX_BILLS} hóa đơn chờ cùng lúc!`); return; }
    let n = 1;
    while (bills[n]) n += 1;
    setBills((prev) => ({ ...prev, [n]: emptyBill() }));
    setActiveBillTab(n);
  };

  const dongHoaDon = (n) => {
    const b = bills[n];
    if (!b) return;
    if (b.vnpay) { alert(`Hóa đơn ${n} đang chờ thanh toán VNPay — hãy hủy giao dịch trước khi đóng!`); return; }
    if (b.items.length && !window.confirm(`Hóa đơn ${n} đang có ${b.items.length} sản phẩm. Đóng và bỏ hóa đơn này?`)) return;
    if (ids.length === 1) { setBills({ [n]: emptyBill() }); return; } // luôn giữ ít nhất 1 hóa đơn
    const pos = ids.indexOf(n);
    const rest = ids.filter((x) => x !== n);
    setBills((prev) => { const next = { ...prev }; delete next[n]; return next; });
    if (activeId === n) setActiveBillTab(rest[Math.min(pos, rest.length - 1)]);
  };

  // ── Lưới sản phẩm: lọc + phân trang ở backend ────────────────────────────
  const [posSearch, setPosSearch] = useState('');
  const q = useDebounced(posSearch.trim());
  const [danhMucId, setDanhMucId] = useState('');
  const [thuongHieuId, setThuongHieuId] = useState('');
  const [conHang, setConHang] = useState(true);
  const [dangSale, setDangSale] = useState(false); // chỉ sản phẩm đang có sale
  // Lọc nâng cao: size / màu / giá (cùng 1 biến thể) + đối tượng (giới tính)
  const [showAdv, setShowAdv] = useState(false);
  const [kichThuocId, setKichThuocId] = useState('');
  const [mauSacId, setMauSacId] = useState('');
  const [gioiTinh, setGioiTinh] = useState('');
  const [giaTu, setGiaTu] = useState('');
  const [giaDen, setGiaDen] = useState('');
  const giaTuQ = useDebounced(giaTu, 500);
  const giaDenQ = useDebounced(giaDen, 500);
  const soLocNangCao = [kichThuocId, mauSacId, gioiTinh, giaTu, giaDen].filter(Boolean).length;
  const [kichThuocs, setKichThuocs] = useState([]);
  const [mauSacs, setMauSacs] = useState([]);
  const [chatLieus, setChatLieus] = useState([]);
  const [xuatXus, setXuatXus] = useState([]);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [posProducts, setPosProducts] = useState([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [posLoading, setPosLoading] = useState(false);
  const [posError, setPosError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [danhMucs, setDanhMucs] = useState([]);
  const [thuongHieus, setThuongHieus] = useState([]);
  const searchRef = useRef(null);

  const [bienTheModal, setBienTheModal] = useState(null); // sản phẩm đang chọn biến thể
  const [bill, setBill] = useState(null);                 // dữ liệu bill sau thanh toán (modal in)
  const [dangXuLy, setDangXuLy] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);  // modal xác nhận tạo hóa đơn

  // Danh mục / thương hiệu cho bộ lọc
  useEffect(() => {
    axiosClient.get('/danh-muc').then((r) => setDanhMucs((Array.isArray(r) ? r : []).filter((x) => x.trangThai !== false))).catch(() => {});
    axiosClient.get('/thuong-hieu').then((r) => setThuongHieus((Array.isArray(r) ? r : []).filter((x) => x.trangThai !== false))).catch(() => {});
    const dangDung = (r) => (Array.isArray(r) ? r : []).filter((x) => x.trangThai !== false);
    axiosClient.get('/kich-thuoc').then((r) => setKichThuocs(dangDung(r).sort((a, b) => parseFloat(a.tenKichThuoc) - parseFloat(b.tenKichThuoc)))).catch(() => {});
    axiosClient.get('/mau-sac').then((r) => setMauSacs(dangDung(r))).catch(() => {});
    axiosClient.get('/chat-lieu').then((r) => setChatLieus(dangDung(r))).catch(() => {});
    axiosClient.get('/xuat-xu').then((r) => setXuatXus(Array.isArray(r) ? r : [])).catch(() => {});
  }, []);

  // Đổi bộ lọc → về trang đầu
  useEffect(() => { setPage(0); }, [q, danhMucId, thuongHieuId, conHang, dangSale, kichThuocId, mauSacId, gioiTinh, giaTuQ, giaDenQ, pageSize]);

  useEffect(() => {
    let alive = true;
    setPosLoading(true);
    setPosError('');
    axiosClient.get('/ban-hang/san-pham', {
      params: {
        q, page, size: pageSize, conHang,
        dangSale: dangSale || undefined,
        danhMucId: danhMucId || undefined,
        thuongHieuId: thuongHieuId || undefined,
        kichThuocId: kichThuocId || undefined,
        mauSacId: mauSacId || undefined,
        gioiTinh: gioiTinh === '' ? undefined : gioiTinh,
        minPrice: giaTuQ || undefined,
        maxPrice: giaDenQ || undefined,
      },
    })
      .then((res) => {
        if (!alive) return;
        setPosProducts(Array.isArray(res.content) ? res.content : []);
        setTotalPages(res.totalPages || 0);
        setTotalElements(res.totalElements || 0);
      })
      .catch((err) => { if (alive) setPosError(err.message || 'Không tải được sản phẩm!'); })
      .finally(() => { if (alive) setPosLoading(false); });
    return () => { alive = false; };
  }, [q, page, pageSize, danhMucId, thuongHieuId, conHang, dangSale, kichThuocId, mauSacId, gioiTinh, giaTuQ, giaDenQ, reloadKey]);

  // ── Tiền ─────────────────────────────────────────────────────────────────
  const billSubtotal = cur.items.reduce((sum, item) => sum + item.donGia * item.qty, 0);

  // Khuyến mãi khả dụng theo tạm tính (backend tính tiền giảm — FE chỉ hiển thị)
  const debouncedSubtotal = useDebounced(billSubtotal, 300);
  const [khuyenMais, setKhuyenMais] = useState([]);
  useEffect(() => {
    let alive = true;
    axiosClient.get('/khuyen-mai/kha-dung', { params: { tongTien: debouncedSubtotal } })
      .then((r) => { if (alive) setKhuyenMais(Array.isArray(r) ? r : []); })
      .catch(() => { if (alive) setKhuyenMais([]); });
    return () => { alive = false; };
  }, [debouncedSubtotal, reloadKey]);

  const kmChon = khuyenMais.find((k) => k.maKhuyenMai === cur.maKhuyenMai);
  // Mã đã chọn không còn đủ điều kiện (vd bớt hàng) → bỏ chọn
  useEffect(() => {
    if (cur.maKhuyenMai && khuyenMais.length && (!kmChon || !kmChon.duDieuKien)) patchBill({ maKhuyenMai: '' });
  }, [khuyenMais]); // eslint-disable-line react-hooks/exhaustive-deps

  const tienGiam = kmChon && kmChon.duDieuKien
    ? Math.min(Number(kmChon.tienGiam || 0), billSubtotal) : 0;

  // ── Giao về nhà: ước tính phí ship (server tính lại khi tạo đơn) ─────────
  const gh = cur.giaoHang;
  const thuHo = !!gh?.thuHo;
  const soDoi = cur.items.reduce((s, x) => s + x.qty, 0);
  const [phiInfo, setPhiInfo] = useState(null);   // { phiVanChuyen, moTa, thoiGianDuKien, mienPhi } | null
  const [phiLoading, setPhiLoading] = useState(false);
  const phiKey = gh && gh.tinhThanh.trim() ? `${gh.tinhThanh}|${gh.phuongXa}|${billSubtotal}|${soDoi}` : '';
  const debouncedPhiKey = useDebounced(phiKey, 400);
  useEffect(() => {
    if (!debouncedPhiKey) { setPhiInfo(null); return undefined; }
    const [tinhThanh, phuongXa, tienHang, sd] = debouncedPhiKey.split('|');
    let alive = true;
    setPhiLoading(true);
    axiosClient.get('/ban-hang/phi-van-chuyen', { params: { tinhThanh, phuongXa, tienHang, soDoi: Math.max(1, Number(sd)) } })
      .then((r) => { if (alive) setPhiInfo(r); })
      .catch(() => { if (alive) setPhiInfo(null); })
      .finally(() => { if (alive) setPhiLoading(false); });
    return () => { alive = false; };
  }, [debouncedPhiKey]);
  const phiTuDong = phiKey && phiKey === debouncedPhiKey && phiInfo ? Number(phiInfo.phiVanChuyen || 0) : null;
  const phiShip = !gh ? 0 : gh.phiNhap !== '' ? Number(gh.phiNhap) || 0 : (phiTuDong ?? 0);
  const patchGiaoHang = (patch) => patchBill((b) => ({ ...b, giaoHang: b.giaoHang ? { ...b.giaoHang, ...patch } : b.giaoHang, qr: null }));
  const batTatGiaoHang = (on) => patchBill((b) => ({
    ...b, qr: null,
    giaoHang: on ? (b.giaoHang || emptyGiaoHang(b.khachHang)) : null,
  }));

  const billTotal = Math.max(0, billSubtotal - tienGiam) + phiShip;
  const tienThoi = cur.phuongThuc === 'TIEN_MAT' && cur.tienKhachDua !== '' && Number(cur.tienKhachDua) >= billTotal
    ? Number(cur.tienKhachDua) - billTotal : null;
  const qrHopLe = cur.qr && Number(cur.qr.soTien) === Math.round(billTotal);

  // ── Biến thể ─────────────────────────────────────────────────────────────
  // Mở hộp thông tin sản phẩm + chọn biến thể (PosProductModal tự tải biến thể, ảnh, chi tiết)
  const openBienThe = (sp) => setBienTheModal(sp);

  // ── Giữ chỗ tồn kho giả lập ─────────────────────────────────────────────
  // Hóa đơn chờ chỉ nằm ở trình duyệt (chưa trừ kho thật) → cộng số lượng đã chọn ở MỌI hóa đơn chờ
  // rồi trừ vào tồn hiển thị, để Hóa đơn 2, 3... thấy đúng số còn lại và không bán vượt tồn.
  // Hóa đơn đang chờ VNPay đã được backend trừ kho thật → không tính lại.
  const giuCho = useMemo(() => {
    const bienThe = {}, sanPham = {};
    Object.values(bills).forEach((b) => {
      if (b.vnpay) return;
      b.items.forEach((it) => {
        bienThe[it.chiTietId] = (bienThe[it.chiTietId] || 0) + it.qty;
        if (it.sanPhamId != null) sanPham[it.sanPhamId] = (sanPham[it.sanPhamId] || 0) + it.qty;
      });
    });
    return { bienThe, sanPham };
  }, [bills]);
  /** Số lượng biến thể đang được giữ ở các hóa đơn chờ KHÁC hóa đơn đang mở. */
  const giuOBillKhac = (chiTietId) =>
    (giuCho.bienThe[chiTietId] || 0) - (cur.vnpay ? 0 : (cur.items.find((x) => x.chiTietId === chiTietId)?.qty || 0));
  /** Tối đa có thể bán trong hóa đơn đang mở = tồn thật − phần hóa đơn khác đang giữ. */
  const toiDaChoBill = (chiTietId, tonKho) => Math.max(0, Number(tonKho || 0) - giuOBillKhac(chiTietId));
  const baoVuotTon = (chiTietId, tonKho) => {
    const khac = giuOBillKhac(chiTietId);
    alert(khac > 0
      ? `Vượt quá tồn kho! Tồn ${tonKho}, các hóa đơn chờ khác đang giữ ${khac} → hóa đơn này tối đa ${Math.max(0, tonKho - khac)}.`
      : 'Vượt quá tồn kho!');
  };

  const addToBill = (bt, sp = bienTheModal) => {
    if (cur.vnpay) { alert('Hóa đơn đang chờ thanh toán VNPay — hãy hủy giao dịch hoặc dùng Hóa đơn khác!'); return; }
    if (bt.soLuong <= 0) { alert('Biến thể này đã hết hàng!'); return; }
    if (!Number(bt.giaBan)) { alert('Biến thể này chưa có giá bán!'); return; }
    const toiDa = toiDaChoBill(bt.id, bt.soLuong);
    patchBill((b) => {
      const idx = b.items.findIndex((x) => x.chiTietId === bt.id);
      const dangCo = idx >= 0 ? b.items[idx].qty : 0;
      if (dangCo + 1 > toiDa) { baoVuotTon(bt.id, bt.soLuong); return b; }
      if (idx >= 0) {
        const items = b.items.map((x, i) => (i === idx ? { ...x, qty: x.qty + 1, tonKho: bt.soLuong } : x));
        return { ...b, items };
      }
      return {
        ...b,
        items: [...b.items, {
          chiTietId: bt.id,
          maChiTiet: bt.maChiTiet,
          sanPhamId: sp?.id ?? null,
          maSanPham: sp?.maSanPham || '',
          tenSanPham: sp?.tenSanPham || '',
          tenMau: bt.tenMau,
          tenKichThuoc: bt.tenKichThuoc,
          donGia: Number(bt.giaBan ?? 0),
          qty: 1,
          tonKho: bt.soLuong,
        }],
      };
    });
  };

  const handleRemovePosItem = (idx) => patchBill((b) => ({ ...b, items: b.items.filter((_, i) => i !== idx) }));

  const handleUpdatePosQty = (idx, delta) => {
    patchBill((b) => {
      const item = b.items[idx];
      const newQty = item.qty + delta;
      if (newQty <= 0) return { ...b, items: b.items.filter((_, i) => i !== idx) };
      if (delta > 0 && newQty > toiDaChoBill(item.chiTietId, item.tonKho)) { baoVuotTon(item.chiTietId, item.tonKho); return b; }
      return { ...b, items: b.items.map((x, i) => (i === idx ? { ...x, qty: newQty } : x)) };
    });
  };

  // ── VietQR ───────────────────────────────────────────────────────────────
  const taoMaQr = async () => {
    if (billTotal <= 0) { alert('Hóa đơn chưa có tiền cần thu!'); return; }
    setQrLoading(true);
    try {
      const qr = await axiosClient.post('/ban-hang/vietqr', { soTien: Math.round(billTotal) });
      patchBill({ qr, maGiaoDich: qr.maThamChieu });
    } catch (err) {
      alert(err.message || 'Không tạo được mã QR!');
    } finally {
      setQrLoading(false);
    }
  };

  // ── VNPay: tạo giao dịch → mở cổng VNPay → hỏi trạng thái mỗi 3 giây ────
  const moCuaSoVnPay = (url) => {
    const w = window.open(url, 'vnpay_pos', 'width=1100,height=820');
    if (!w) alert('Trình duyệt chặn cửa sổ bật lên. Bấm "Mở trang VNPay" để mở lại.');
    return w;
  };

  const taoGiaoDichVnPay = async () => {
    // Mở cửa sổ ngay trong lúc bấm (tránh bị chặn popup), gán link sau khi backend trả về
    const w = window.open('', 'vnpay_pos', 'width=1100,height=820');
    setDangXuLy(true);
    try {
      const res = await axiosClient.post('/ban-hang/vnpay/tao-thanh-toan', {
        items: cur.items.map((x) => ({ chiTietId: x.chiTietId, soLuong: x.qty })),
        maKhuyenMai: cur.maKhuyenMai || null,
        khachHangId: cur.khachHang?.id ?? null,
        giaoHang: giaoHangPayload(),
      });
      patchBill({ vnpay: res });
      setReloadKey((k) => k + 1); // backend đã trừ kho thật → tải lại tồn
      if (w) w.location.href = res.paymentUrl; else moCuaSoVnPay(res.paymentUrl);
    } catch (err) {
      if (w) w.close();
      alert(err.message || 'Không tạo được giao dịch VNPay!');
    } finally {
      setDangXuLy(false);
    }
  };

  const huyGiaoDichVnPay = async () => {
    if (!cur.vnpay || !window.confirm(`Hủy giao dịch VNPay của hóa đơn ${cur.vnpay.maHoaDon}? Hàng sẽ được hoàn kho.`)) return;
    try {
      await axiosClient.post(`/ban-hang/vnpay/${cur.vnpay.hoaDonId}/huy`);
      patchBill({ vnpay: null });
      setReloadKey((k) => k + 1);
    } catch (err) {
      alert(err.message || 'Không hủy được giao dịch!');
    }
  };

  // Hỏi trạng thái mọi hóa đơn đang chờ VNPay (kể cả tab không mở)
  const choVnPay = ids.filter((n) => bills[n].vnpay).map((n) => `${n}:${bills[n].vnpay.hoaDonId}`).join(',');
  useEffect(() => {
    if (!choVnPay) return undefined;
    let dangHoi = false;
    const hoi = async () => {
      if (dangHoi) return;
      dangHoi = true;
      try {
        for (const cap of choVnPay.split(',')) {
          const [tab, hoaDonId] = cap.split(':');
          let res;
          try { res = await axiosClient.get(`/ban-hang/vnpay/${hoaDonId}/trang-thai`); } catch { continue; }
          if (res.trangThai === 'THANH_CONG') {
            setBills((prev) => (prev[tab] ? { ...prev, [tab]: emptyBill() } : prev));
            setBill(res.bill);
            setReloadKey((k) => k + 1);
          } else if (res.trangThai === 'THAT_BAI') {
            // Giữ nguyên giỏ để thu ngân chọn cách thanh toán khác; hàng đã được backend hoàn kho
            setBills((prev) => (prev[tab] ? { ...prev, [tab]: { ...prev[tab], vnpay: null } } : prev));
            setReloadKey((k) => k + 1);
            alert(`Hóa đơn ${tab}: thanh toán VNPay không thành công hoặc đã hết hạn. Giỏ hàng vẫn được giữ.`);
          }
        }
      } finally {
        dangHoi = false;
      }
    };
    const t = setInterval(hoi, 3000);
    hoi();
    return () => clearInterval(t);
  }, [choVnPay]);

  // ── Thanh toán: kiểm tra → modal xác nhận → lưu hóa đơn + mở modal in bill K80 ──
  const handlePosCheckout = () => {
    if (dangXuLy || cur.vnpay || confirmOpen) return;
    if (cur.items.length === 0) { alert('Hóa đơn trống!'); return; }
    if (gh) {
      const loi = Object.values(validateAddress(gh));
      if (loi.length) { alert(`Thông tin giao hàng: ${loi[0]}`); return; }
      if (gh.phiNhap === '' && phiTuDong == null) { alert(phiLoading ? 'Đang tính phí vận chuyển, vui lòng đợi giây lát!' : 'Chưa tính được phí vận chuyển — kiểm tra lại địa chỉ hoặc nhập phí tay.'); return; }
    }
    if (thuHo) { setConfirmOpen(true); return; } // COD: shipper thu khi giao, không kiểm tiền tại quầy
    if (cur.phuongThuc === 'TIEN_MAT' && (cur.tienKhachDua === '' || Number(cur.tienKhachDua) < billTotal)) {
      alert('Khách đưa chưa đủ tiền!'); return;
    }
    if (cur.phuongThuc === 'CHUYEN_KHOAN') {
      if (!cur.maGiaoDich.trim()) { alert('Vui lòng tạo mã QR hoặc nhập mã giao dịch!'); return; }
      if (cur.qr && !qrHopLe) { alert('Số tiền đã thay đổi — vui lòng tạo lại mã QR!'); return; }
    }
    setConfirmOpen(true);
  };

  /** Phần giao hàng gửi lên server (null = nhận tại quầy). */
  const giaoHangPayload = () => (gh ? {
    tenNguoiNhan: gh.nguoiNhan.trim(), sdtNguoiNhan: gh.sdt.trim(),
    tinhThanh: gh.tinhThanh.trim(), phuongXa: gh.phuongXa.trim(), diaChiChiTiet: gh.diaChiChiTiet.trim(),
    ghiChu: gh.ghiChu.trim() || null,
    phiVanChuyen: gh.phiNhap !== '' ? Number(gh.phiNhap) || 0 : null,
    thuHo: !!gh.thuHo,
  } : null);

  const xacNhanTaoHoaDon = async () => {
    setConfirmOpen(false);
    if (cur.phuongThuc === 'VNPAY' && !thuHo) { await taoGiaoDichVnPay(); return; }
    setDangXuLy(true);
    try {
      const res = await axiosClient.post('/ban-hang/thanh-toan', {
        items: cur.items.map((x) => ({ chiTietId: x.chiTietId, soLuong: x.qty })),
        phuongThuc: thuHo ? 'TIEN_MAT' : cur.phuongThuc,
        maKhuyenMai: cur.maKhuyenMai || null,
        tienKhachDua: !thuHo && cur.phuongThuc === 'TIEN_MAT' ? Number(cur.tienKhachDua) : null,
        maGiaoDich: !thuHo && cur.phuongThuc === 'CHUYEN_KHOAN' ? cur.maGiaoDich.trim() : null,
        khachHangId: cur.khachHang?.id ?? null,
        giaoHang: giaoHangPayload(),
      });
      setBill(res); // axiosClient đã unwrap response.data
      patchBill(emptyBill());
      setReloadKey((k) => k + 1); // tải lại tồn kho + khuyến mãi
    } catch (err) {
      alert(err.message || 'Thanh toán thất bại!');
    } finally {
      setDangXuLy(false);
    }
  };

  // ── Phím tắt: F2 tìm kiếm, F9 thanh toán ─────────────────────────────────
  const checkoutRef = useRef(handlePosCheckout);
  checkoutRef.current = handlePosCheckout;
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'F2' || e.key === 'F3') { e.preventDefault(); searchRef.current?.focus(); searchRef.current?.select(); }
      if (e.key === 'F9') { e.preventDefault(); checkoutRef.current(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Enter trong ô tìm: nếu khớp đúng 1 sản phẩm (vd quét mã vạch) → mở luôn bảng biến thể
  const onSearchKeyDown = (e) => {
    if (e.key === 'Enter' && posProducts.length === 1 && q === posSearch.trim()) openBienThe(posProducts[0]);
  };

  const selectCls = 'bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#c6f500]';

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
        <div className="lg:col-span-2 space-y-4">
          {/* ── Bộ lọc ── */}
          <div className="flex flex-wrap gap-2">
            <input
              ref={searchRef}
              type="text"
              placeholder="[F2] Tìm tên giày, mã SP hoặc quét mã chi tiết..."
              value={posSearch}
              onChange={(e) => setPosSearch(e.target.value)}
              onKeyDown={onSearchKeyDown}
              className="flex-1 min-w-[200px] bg-white border border-slate-200 rounded-2xl px-4 py-3 text-xs text-slate-900 focus:outline-none focus:border-[#c6f500]"
            />
            <select value={danhMucId} onChange={(e) => setDanhMucId(e.target.value)} className={selectCls}>
              <option value="">Tất cả danh mục</option>
              {danhMucs.map((d) => <option key={d.id} value={d.id}>{d.tenDanhMuc}</option>)}
            </select>
            <select value={thuongHieuId} onChange={(e) => setThuongHieuId(e.target.value)} className={selectCls}>
              <option value="">Tất cả thương hiệu</option>
              {thuongHieus.map((t) => <option key={t.id} value={t.id}>{t.tenThuongHieu}</option>)}
            </select>
            <label className="flex items-center gap-1.5 text-xs text-slate-700 px-2 cursor-pointer select-none">
              <input type="checkbox" checked={conHang} onChange={(e) => setConHang(e.target.checked)} className="accent-lime-600" />
              Chỉ còn hàng
            </label>
            <button
              type="button"
              onClick={() => setDangSale((v) => !v)}
              aria-pressed={dangSale}
              title="Chỉ hiện sản phẩm có sale đang chạy"
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold transition whitespace-nowrap ${
                dangSale ? 'bg-red-500 border-red-500 text-white' : 'bg-white border-slate-200 text-slate-700 hover:border-red-300 hover:text-red-600'
              }`}
            >
              🏷️ Đang sale
            </button>
            <button
              type="button"
              onClick={() => setShowAdv((v) => !v)}
              aria-expanded={showAdv}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold transition whitespace-nowrap ${
                showAdv || soLocNangCao ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
              }`}
            >
              ⚙️ Lọc nâng cao{soLocNangCao ? ` (${soLocNangCao})` : ''} {showAdv ? '▴' : '▾'}
            </button>
          </div>

          {showAdv && (
            <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <select value={kichThuocId} onChange={(e) => setKichThuocId(e.target.value)} className={selectCls} aria-label="Lọc theo size">
                <option value="">Mọi size</option>
                {kichThuocs.map((k) => <option key={k.id} value={k.id}>Size {k.tenKichThuoc}</option>)}
              </select>
              <select value={mauSacId} onChange={(e) => setMauSacId(e.target.value)} className={selectCls} aria-label="Lọc theo màu">
                <option value="">Mọi màu</option>
                {mauSacs.map((m) => <option key={m.id} value={m.id}>{m.tenMau}</option>)}
              </select>
              <select value={gioiTinh} onChange={(e) => setGioiTinh(e.target.value)} className={selectCls} aria-label="Lọc theo đối tượng">
                <option value="">Mọi đối tượng</option>
                <option value="0">Nam</option>
                <option value="1">Nữ</option>
                <option value="3">Trẻ em</option>
              </select>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-500">Giá</span>
                <MoneyInput value={giaTu} onChange={(e) => setGiaTu(e.target.value)} placeholder="từ" className={`${selectCls} w-28`} aria-label="Giá từ" />
                <span className="text-slate-400">–</span>
                <MoneyInput value={giaDen} onChange={(e) => setGiaDen(e.target.value)} placeholder="đến" className={`${selectCls} w-28`} aria-label="Giá đến" />
              </div>
              {mauSacId && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <span className="w-3 h-3 rounded-full border border-slate-300" style={{ background: mauSacs.find((m) => String(m.id) === String(mauSacId))?.maHex || '#888' }} />
                  size + màu + giá phải cùng 1 biến thể
                </span>
              )}
              {soLocNangCao > 0 && (
                <button type="button" onClick={() => { setKichThuocId(''); setMauSacId(''); setGioiTinh(''); setGiaTu(''); setGiaDen(''); }}
                  className="ml-auto text-xs font-bold text-red-600 hover:underline">Bỏ lọc nâng cao</button>
              )}
            </div>
          )}

          <div className="flex justify-between text-[11px] text-slate-500">
            <span>{posLoading ? 'Đang tải sản phẩm...' : `${totalElements} sản phẩm`}</span>
            {(posSearch || danhMucId || thuongHieuId || !conHang || dangSale || soLocNangCao > 0) && (
              <button
                onClick={() => { setPosSearch(''); setDanhMucId(''); setThuongHieuId(''); setConHang(true); setDangSale(false);
                  setKichThuocId(''); setMauSacId(''); setGioiTinh(''); setGiaTu(''); setGiaDen(''); }}
                className="font-bold text-lime-700 hover:underline"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>

          {posError && <div className="text-red-600 text-xs">{posError}</div>}
          {!posLoading && !posError && posProducts.length === 0 && (
            <div className="py-12 text-center text-slate-500 text-xs bg-white border border-slate-200 rounded-2xl">Không có sản phẩm phù hợp.</div>
          )}

          <div className={`grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 ${posLoading ? 'opacity-60' : ''}`}>
            {posProducts.map((p) => (
              <div
                key={p.id}
                onClick={() => openBienThe(p)}
                className={`bg-white border rounded-2xl p-2.5 cursor-pointer transition flex flex-col justify-between ${
                  p.conHang ? 'border-slate-200 hover:border-[#c6f500]' : 'border-slate-200 opacity-60'
                }`}
              >
                <div className="relative">
                  {p.urlAnhChinh
                    ? <img src={toSrc(p.urlAnhChinh)} alt={p.tenSanPham} className="w-full aspect-square rounded-xl object-cover bg-slate-50 mb-2" />
                    : <div className="w-full aspect-square rounded-xl bg-slate-50 mb-2 flex items-center justify-center text-4xl">👟</div>}
                  {!p.conHang && <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-black uppercase">Hết hàng</span>}
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 font-mono">{p.maSanPham}</div>
                  <h4 className="font-bold text-xs text-slate-900 line-clamp-1" title={p.tenSanPham}>{p.tenSanPham}</h4>
                  <div className="flex justify-between items-center mt-1 gap-1">
                    <span className="font-black text-xs text-lime-700">
                      {fmtMoney(p.giaBan)}{Number(p.giaMax) > Number(p.giaBan) ? '+' : ''}
                    </span>
                    <span className={`text-[10px] shrink-0 ${giuCho.sanPham[p.id] ? 'text-amber-600 font-bold' : 'text-slate-500'}`}
                      title={giuCho.sanPham[p.id] ? `Tồn kho ${p.tongTonKho ?? 0}, đang giữ trong hóa đơn chờ ${giuCho.sanPham[p.id]}` : undefined}>
                      Tồn: {Math.max(0, (p.tongTonKho ?? 0) - (giuCho.sanPham[p.id] || 0))}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            pageSize={pageSize}
            loading={posLoading}
            onPage={setPage}
            onPageSize={setPageSize}
          />
        </div>

        {/* POS Bill Panel */}
        {/* Dính theo màn hình khi cuộn lưới SP; cao tối đa = màn hình; nút thanh toán luôn ở đáy */}
        <div className="bg-white border border-slate-200 rounded-3xl flex flex-col h-fit lg:sticky lg:top-0 lg:self-start lg:max-h-[calc(100vh-7rem)] overflow-hidden print:hidden">
          <div className="flex-1 min-h-0 overflow-y-auto p-5 pb-3">
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 mb-3">
              {ids.map((n) => {
                const b = bills[n];
                const active = activeId === n;
                return (
                  <div
                    key={n}
                    className={`flex items-center rounded-xl text-xs font-bold transition ${active ? 'bg-[#c6f500] text-black' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}
                  >
                    <button onClick={() => setActiveBillTab(n)} className="pl-3 pr-1 py-1.5" title={b.vnpay ? 'Đang chờ VNPay' : ''}>
                      {b.vnpay && '⏳ '}Hóa Đơn {n} ({b.items.length})
                    </button>
                    <button
                      onClick={() => dongHoaDon(n)}
                      title={`Đóng hóa đơn ${n}`}
                      className={`pr-2 pl-1 py-1.5 hover:text-red-600 ${active ? 'text-black/60' : 'text-slate-400'}`}
                    >
                      ✕
                    </button>
                  </div>
                );
              })}
              <button
                onClick={taoHoaDonMoi}
                disabled={ids.length >= MAX_BILLS}
                title={ids.length >= MAX_BILLS ? `Tối đa ${MAX_BILLS} hóa đơn chờ` : 'Tạo hóa đơn chờ mới'}
                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-dashed border-slate-300 text-slate-600 hover:border-[#c6f500] hover:text-black disabled:opacity-40 disabled:cursor-not-allowed"
              >
                + Tạo hóa đơn
              </button>
            </div>

            <div className={`space-y-2 max-h-[32vh] overflow-y-auto ${cur.vnpay ? "pointer-events-none opacity-60" : ""}`}>
              {cur.items.length === 0 ? (
                <div className="py-8 text-center text-slate-500 text-xs">Hóa đơn đang trống. Click giày bên trái để thêm!</div>
              ) : (
                cur.items.map((item, idx) => (
                  <div key={item.chiTietId} className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="min-w-0">
                        <span className="font-bold text-slate-900 line-clamp-1">{item.tenSanPham}</span>
                        {(item.maSanPham || item.maChiTiet) && (
                          <span className="block font-mono text-[10px] text-violet-700">
                            {[item.maSanPham, item.maChiTiet].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </span>
                      <button onClick={() => handleRemovePosItem(idx)} className="text-slate-500 hover:text-red-600 font-bold ml-2">✕</button>
                    </div>
                    <div className="flex justify-between text-slate-500 text-[11px]">
                      <span>Size: {item.tenKichThuoc} • {item.tenMau}</span>
                      <span className="font-bold text-lime-700">{(item.donGia * item.qty).toLocaleString('vi-VN')}₫</span>
                    </div>
                    <div className="flex items-center space-x-2 pt-1">
                      <button onClick={() => handleUpdatePosQty(idx, -1)} className="w-5 h-5 bg-white rounded text-slate-900">-</button>
                      <span className="font-bold">{item.qty}</span>
                      <button onClick={() => handleUpdatePosQty(idx, 1)} className="w-5 h-5 bg-white rounded text-slate-900">+</button>
                      <span className="text-[10px] text-slate-400"
                        title="Số tối đa bán được trong hóa đơn này (tồn kho trừ phần các hóa đơn chờ khác đang giữ)">
                        / tối đa {toiDaChoBill(item.chiTietId, item.tonKho)}
                        {giuOBillKhac(item.chiTietId) > 0 && <span className="text-amber-600"> · HĐ khác giữ {giuOBillKhac(item.chiTietId)}</span>}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

          <div className="border-t border-slate-200 pt-4 mt-4">
            {/* ── Khách hàng: tìm theo SĐT / tên, thêm nhanh khách mới; để trống = khách lẻ ── */}
            <div className="mb-3">
              <label className="block text-xs text-slate-700 font-bold mb-1.5">Khách hàng:</label>
              <PosCustomerPicker value={cur.khachHang} disabled={!!cur.vnpay}
                onChange={(k) => patchBill((b) => ({
                  ...b, khachHang: k,
                  giaoHang: b.giaoHang && k && !b.giaoHang.nguoiNhan && !b.giaoHang.sdt
                    ? { ...b.giaoHang, nguoiNhan: k.hoTen || '', sdt: k.sdt || '' } : b.giaoHang,
                }))} />
            </div>

            {/* ── Giao về nhà ── */}
            <div className="mb-3">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
                <input type="checkbox" checked={!!gh} disabled={!!cur.vnpay} onChange={(e) => batTatGiaoHang(e.target.checked)} className="w-4 h-4 accent-lime-600" />
                🚚 Giao hàng về nhà
              </label>
              {gh && (
                <div className="mt-2 space-y-3 rounded-xl border border-sky-200 bg-sky-50/50 p-3 text-xs">
                  <AddressFields value={gh} onChange={(v) => patchGiaoHang(v)} showDefault={false} idPrefix={`pos-gh-${activeId}`} />
                  <div>
                    <label className="block text-slate-600 font-bold mb-1">Ghi chú giao hàng</label>
                    <input value={gh.ghiChu} onChange={(e) => patchGiaoHang({ ghiChu: e.target.value })} maxLength={255} disabled={!!cur.vnpay}
                      placeholder="VD: giao giờ hành chính, gọi trước khi giao" className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs" />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-600">Phí vận chuyển</span>
                    <span className="text-right">
                      {phiLoading ? <span className="text-slate-400">Đang tính...</span>
                        : phiTuDong != null ? <span className="text-slate-700">Hệ thống: <b>{phiTuDong ? fmtMoney(phiTuDong) : 'Miễn phí'}</b>{phiInfo?.moTa ? <span className="text-slate-400"> · {phiInfo.moTa} · {phiInfo.thoiGianDuKien}</span> : null}</span>
                        : <span className="text-slate-400">{gh.tinhThanh ? 'Chưa tính được' : 'Chọn tỉnh để tính'}</span>}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-slate-600 cursor-pointer select-none">
                      <input type="checkbox" checked={gh.phiNhap !== ''} disabled={!!cur.vnpay}
                        onChange={(e) => patchGiaoHang({ phiNhap: e.target.checked ? String(phiTuDong ?? 0) : '' })} className="w-3.5 h-3.5 accent-lime-600" />
                      Nhập phí tay (vd miễn phí ship)
                    </label>
                    {gh.phiNhap !== '' && (
                      <MoneyInput value={gh.phiNhap} onChange={(e) => patchGiaoHang({ phiNhap: e.target.value })} disabled={!!cur.vnpay}
                        className="w-28 bg-white border border-slate-200 rounded px-2 py-0.5 text-right text-xs" />
                    )}
                  </div>
                  <div>
                    <p className="font-bold text-slate-600 mb-1">Thu tiền</p>
                    <div className="grid grid-cols-2 gap-2">
                      {[{ v: true, label: '📦 Thu hộ khi giao (COD)' }, { v: false, label: '💵 Khách trả tại quầy' }].map((o) => (
                        <button key={String(o.v)} type="button" disabled={!!cur.vnpay} onClick={() => patchGiaoHang({ thuHo: o.v })}
                          className={`py-2 rounded-xl text-[11px] font-bold border transition ${gh.thuHo === o.v ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'}`}>
                          {o.label}
                        </button>
                      ))}
                    </div>
                    {thuHo && <p className="mt-1 text-[11px] text-sky-700">Shipper thu <b>{fmtMoney(billTotal)}</b> khi giao. Hệ thống ghi nhận tiền khi đơn được chuyển sang Hoàn thành.</p>}
                  </div>
                </div>
              )}
            </div>
            <div className="text-xs space-y-1.5">
              <div className="flex justify-between text-slate-500">
                <span>Tạm tính hàng:</span>
                <span>{billSubtotal.toLocaleString('vi-VN')}₫</span>
              </div>

              {/* ── Khuyến mãi (backend tính tiền giảm) ── */}
              <div className="space-y-1">
                <div className="flex justify-between items-center text-slate-500 gap-2">
                  <span className="shrink-0">Khuyến mãi:</span>
                  <select
                    value={cur.maKhuyenMai}
                    onChange={(e) => patchBill({ maKhuyenMai: e.target.value, qr: null })}
                    disabled={cur.items.length === 0 || !!cur.vnpay}
                    className="min-w-0 flex-1 max-w-[190px] bg-white border border-slate-200 rounded px-1.5 py-0.5 text-xs text-slate-900 disabled:opacity-50"
                  >
                    <option value="">— Không dùng —</option>
                    {khuyenMais.map((k) => (
                      <option key={k.id} value={k.maKhuyenMai} disabled={!k.duDieuKien}>
                        {k.maKhuyenMai} · {k.tenKhuyenMai}{k.duDieuKien ? '' : ` (đơn từ ${fmtMoney(k.donToiThieu)})`}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Giảm giá:</span>
                  <span className="text-lime-700 font-bold">{tienGiam > 0 ? `-${fmtMoney(tienGiam)}` : '0₫'}</span>
                </div>
              </div>

              {gh && (
                <div className="flex justify-between text-slate-500">
                  <span>Phí vận chuyển:</span>
                  <span>{phiShip ? fmtMoney(phiShip) : '0₫'}</span>
                </div>
              )}

              {/* ── Phương thức thanh toán (COD: shipper thu khi giao → ẩn) ── */}
              {!thuHo && (<>
              <div className="pt-2">
                <label className="block text-slate-700 font-bold mb-1.5">Phương thức thanh toán:</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'TIEN_MAT', label: '💵 Tiền mặt' },
                    { id: 'CHUYEN_KHOAN', label: '🏦 Chuyển khoản' },
                    { id: 'VNPAY', label: '💳 VNPay' },
                  ].map((pt) => (
                    <button
                      key={pt.id}
                      disabled={!!cur.vnpay}
                      onClick={() => patchBill({ phuongThuc: pt.id })}
                      className={`py-2 rounded-xl text-xs font-bold border transition disabled:cursor-not-allowed ${
                        cur.phuongThuc === pt.id
                          ? 'bg-[#c6f500] text-black border-[#c6f500]'
                          : 'bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {pt.label}
                    </button>
                  ))}
                </div>
              </div>

              {cur.phuongThuc === 'VNPAY' ? (
                cur.vnpay ? (
                  <div className="mt-1 rounded-xl border border-blue-200 bg-blue-50 p-3 space-y-2 text-[11px] text-slate-700">
                    <div className="flex items-center gap-2 font-bold text-blue-700">
                      <span className="inline-block w-3 h-3 rounded-full border-2 border-blue-600 border-t-transparent animate-spin"></span>
                      Đang chờ khách thanh toán VNPay...
                    </div>
                    <div>Hóa đơn <span className="font-mono font-bold">{cur.vnpay.maHoaDon}</span> · {fmtMoney(cur.vnpay.thanhTien)}</div>
                    <div className="text-slate-500">Hàng đã được giữ. Thanh toán xong, bill tự in. Link hết hạn sau {cur.vnpay.hetHanPhut || 15} phút.</div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button onClick={() => moCuaSoVnPay(cur.vnpay.paymentUrl)}
                              className="py-1.5 rounded-lg bg-white border border-blue-300 font-bold text-blue-700 hover:bg-blue-100">
                        ↗ Mở trang VNPay
                      </button>
                      <button onClick={huyGiaoDichVnPay}
                              className="py-1.5 rounded-lg bg-white border border-red-200 font-bold text-red-600 hover:bg-red-50">
                        Hủy giao dịch
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="pt-1 text-[11px] text-slate-500">
                    Bấm thanh toán để mở cổng VNPay (QR, thẻ ATM, thẻ quốc tế). Thẻ test: NCB · 9704198526191432198 · NGUYEN VAN A · 07/15 · OTP 123456.
                  </p>
                )
              ) : cur.phuongThuc === 'TIEN_MAT' ? (
                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between items-center text-slate-500">
                    <span>Khách đưa:</span>
                    <MoneyInput
                      placeholder="0"
                      value={cur.tienKhachDua}
                      onChange={(e) => patchBill({ tienKhachDua: e.target.value })}
                      className="w-28 bg-white border border-slate-200 rounded px-2 py-0.5 text-right text-xs text-slate-900"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1 justify-end">
                    {[billTotal, 100000, 200000, 500000, 1000000].filter((v, i, a) => v > 0 && a.indexOf(v) === i && v >= billTotal).slice(0, 4).map((v) => (
                      <button key={v} onClick={() => patchBill({ tienKhachDua: String(v) })}
                              className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-[10px] text-slate-700 hover:border-[#c6f500]">
                        {v === billTotal ? 'Đủ tiền' : fmtMoney(v)}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Tiền thối lại:</span>
                    <span className={`font-bold ${tienThoi !== null ? 'text-lime-700' : 'text-slate-400'}`}>
                      {tienThoi !== null ? fmtMoney(tienThoi) : '—'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 pt-1">
                  {/* ── VietQR ── */}
                  {cur.qr && (
                    <div className={`rounded-xl border p-2 text-center ${qrHopLe ? 'border-slate-200' : 'border-amber-300 bg-amber-50'}`}>
                      <img src={cur.qr.qrUrl} alt="Mã QR chuyển khoản" className="mx-auto w-36 h-36 object-contain bg-white" />
                      <div className="mt-1 text-[11px] text-slate-700">
                        <div className="font-bold">{cur.qr.tenTaiKhoan}</div>
                        <div>STK {cur.qr.soTaiKhoan} · {fmtMoney(cur.qr.soTien)}</div>
                        <div>Nội dung: <span className="font-mono font-bold">{cur.qr.maThamChieu}</span></div>
                      </div>
                      {!qrHopLe && <div className="mt-1 text-[11px] font-bold text-amber-700">Số tiền đã đổi — hãy tạo lại mã QR</div>}
                    </div>
                  )}
                  <button
                    onClick={taoMaQr}
                    disabled={qrLoading || billTotal <= 0}
                    className="w-full py-2 rounded-xl text-xs font-bold border border-slate-300 bg-white hover:border-[#c6f500] disabled:opacity-50"
                  >
                    {qrLoading ? 'Đang tạo mã...' : cur.qr ? '↻ Tạo lại mã QR VietQR' : '▦ Tạo mã QR VietQR'}
                  </button>
                  <div className="flex justify-between items-center text-slate-500">
                    <span>Mã giao dịch:</span>
                    <input
                      type="text"
                      placeholder="Nội dung CK / mã GD"
                      value={cur.maGiaoDich}
                      onChange={(e) => patchBill({ maGiaoDich: e.target.value })}
                      className="w-36 bg-white border border-slate-200 rounded px-2 py-0.5 text-right text-xs text-slate-900"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">Kiểm tra app ngân hàng đã nhận đúng số tiền & nội dung rồi mới bấm thanh toán.</p>
                </div>
              )}
              </>)}

            </div>
          </div>
          </div>

          {/* Đáy cột: tổng tiền + nút thanh toán — luôn hiển thị, không phải cuộn */}
          <div className="shrink-0 border-t border-slate-200 bg-white px-5 py-4 space-y-3">
            <div className="flex justify-between text-base font-black text-slate-900">
              <span>{thuHo ? 'Thu hộ khi giao:' : 'Khách Cần Trả:'}</span>
              <span className="text-lime-700">{fmtMoney(billTotal)}</span>
            </div>
            <button
              onClick={handlePosCheckout}
              disabled={dangXuLy || cur.items.length === 0 || !!cur.vnpay}
              className="w-full py-3.5 bg-[#c6f500] hover:bg-[#b0dc00] disabled:opacity-50 text-black font-black uppercase text-xs rounded-xl shadow-lg transition"
            >
              {dangXuLy ? 'Đang xử lý...' : cur.vnpay ? 'Đang chờ VNPay...'
                : thuHo ? '[F9] Tạo đơn giao hàng (COD)'
                : cur.phuongThuc === 'VNPAY' ? '[F9] Thanh toán qua VNPay'
                : gh ? '[F9] Thanh toán & tạo đơn giao' : '[F9] Thanh Toán & In Bill K80'}
            </button>
          </div>
        </div>
      </div>

      {/* ── MODAL: THÔNG TIN SẢN PHẨM + CHỌN BIẾN THỂ ── */}
      {bienTheModal && (
        <PosProductModal
          sp={bienTheModal}
          loc={{ kichThuocId, mauSacId }}
          lookups={{ chatLieus, xuatXus }}
          giuCho={giuCho.bienThe}
          onPick={(bt, sp) => addToBill(bt, sp)}
          onClose={() => setBienTheModal(null)}
        />
      )}

      {/* ── MODAL: BILL K80 — in hóa đơn sau thanh toán ── */}
      <BillK80Modal bill={bill} session={session} onClose={() => setBill(null)} />

      {confirmOpen && (
        <ConfirmTaoHoaDon
          soHoaDon={activeId}
          bill={cur}
          subtotal={billSubtotal}
          tienGiam={tienGiam}
          total={billTotal}
          tienThoi={tienThoi}
          phiShip={phiShip}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={xacNhanTaoHoaDon}
        />
      )}
    </>
  );
}

const TEN_PHUONG_THUC = { TIEN_MAT: '💵 Tiền mặt', CHUYEN_KHOAN: '🏦 Chuyển khoản', VNPAY: '💳 VNPay' };

/** Modal xác nhận trước khi tạo hóa đơn tại quầy. Enter = xác nhận, Esc = quay lại. */
function ConfirmTaoHoaDon({ soHoaDon, bill, subtotal, tienGiam, total, tienThoi, phiShip = 0, onCancel, onConfirm }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel(); }
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); onConfirm(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onCancel, onConfirm]);

  const soLuong = bill.items.reduce((s, x) => s + x.qty, 0);
  const gh = bill.giaoHang;
  const cod = !!gh?.thuHo;
  const vnpay = bill.phuongThuc === 'VNPAY' && !cod;
  const row = 'flex justify-between gap-3';

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="confirm-hd-title" className="w-full max-w-md rounded-2xl bg-white p-5 text-xs shadow-2xl">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-lime-100 text-lg">🧾</span>
          <div>
            <h2 id="confirm-hd-title" className="text-base font-black text-slate-900">Xác nhận tạo hóa đơn</h2>
            <p className="text-slate-500">Hóa đơn {soHoaDon} · {bill.items.length} mặt hàng · {soLuong} sản phẩm</p>
          </div>
        </div>

        <div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto pr-1">
          {bill.items.map((x, i) => (
            <div key={i} className={row}>
              <span className="min-w-0 text-slate-700">
                <span className="line-clamp-1 font-semibold">{x.tenSanPham}</span>
                {(x.maSanPham || x.maChiTiet) && (
                  <span className="block font-mono text-[10px] text-violet-700">{[x.maSanPham, x.maChiTiet].filter(Boolean).join(' · ')}</span>
                )}
                <span className="text-[11px] text-slate-400">Size {x.tenKichThuoc} • {x.tenMau} × {x.qty}</span>
              </span>
              <span className="shrink-0 font-semibold">{fmtMoney(x.donGia * x.qty)}</span>
            </div>
          ))}
        </div>

        <div className="mt-3 space-y-1.5 rounded-xl bg-slate-50 p-3">
          <div className={row}>
            <span className="text-slate-500">Khách hàng</span>
            <b className="text-right">{bill.khachHang ? `${bill.khachHang.hoTen} · ${bill.khachHang.sdt}` : 'Khách lẻ'}</b>
          </div>
          <div className={row}><span className="text-slate-500">Tạm tính</span><span>{fmtMoney(subtotal)}</span></div>
          {tienGiam > 0 && (
            <div className={row}>
              <span className="text-slate-500">Giảm giá{bill.maKhuyenMai ? ` (${bill.maKhuyenMai})` : ''}</span>
              <span className="text-emerald-600">-{fmtMoney(tienGiam)}</span>
            </div>
          )}
          {gh && (
            <>
              <div className={row}><span className="text-slate-500">Giao tới</span>
                <span className="text-right"><b>{gh.nguoiNhan} · {gh.sdt}</b><br />{[gh.diaChiChiTiet, gh.phuongXa, gh.tinhThanh].filter(Boolean).join(', ')}</span>
              </div>
              <div className={row}><span className="text-slate-500">Phí vận chuyển</span><span>{phiShip ? fmtMoney(phiShip) : 'Miễn phí'}</span></div>
            </>
          )}
          <div className={row}><span className="text-slate-500">Thanh toán</span><b>{cod ? '📦 Thu hộ khi giao (COD)' : TEN_PHUONG_THUC[bill.phuongThuc] || bill.phuongThuc}</b></div>
          {!cod && bill.phuongThuc === 'TIEN_MAT' && (
            <>
              <div className={row}><span className="text-slate-500">Khách đưa</span><span>{fmtMoney(bill.tienKhachDua)}</span></div>
              {tienThoi != null && <div className={row}><span className="text-slate-500">Tiền thối</span><b className="text-amber-600">{fmtMoney(tienThoi)}</b></div>}
            </>
          )}
          {!cod && bill.phuongThuc === 'CHUYEN_KHOAN' && (
            <div className={row}><span className="text-slate-500">Mã giao dịch</span><span className="font-mono">{bill.maGiaoDich}</span></div>
          )}
          <div className={`${row} border-t border-slate-200 pt-2 text-sm`}><b>Tổng cộng</b><b className="text-lime-700">{fmtMoney(total)}</b></div>
        </div>

        {cod && <p className="mt-2 rounded-lg bg-sky-50 px-3 py-2 text-sky-800">Đơn chuyển sang <b>Đang chuẩn bị</b>. Shipper thu <b>{fmtMoney(total)}</b> khi giao; theo dõi ở Quản lý hóa đơn.</p>}
        {!cod && gh && <p className="mt-2 rounded-lg bg-sky-50 px-3 py-2 text-sky-800">Khách trả đủ tại quầy. Đơn chuyển sang <b>Đang chuẩn bị</b> để giao.</p>}
        {!cod && bill.phuongThuc === 'CHUYEN_KHOAN' && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-amber-800">Kiểm tra đã nhận đủ <b>{fmtMoney(total)}</b> chuyển khoản trước khi xác nhận.</p>
        )}
        {vnpay && <p className="mt-2 rounded-lg bg-sky-50 px-3 py-2 text-sky-800">Sau khi xác nhận, cổng VNPay sẽ mở để khách thanh toán.</p>}

        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onCancel} className="flex-1 rounded-xl border border-slate-200 py-2.5 font-bold text-slate-600 hover:bg-slate-50">Quay lại (Esc)</button>
          <button type="button" autoFocus onClick={onConfirm} className="flex-1 rounded-xl bg-lime-600 py-2.5 font-bold text-white hover:bg-lime-700">
            {vnpay ? 'Xác nhận & mở VNPay' : gh ? 'Xác nhận tạo đơn giao' : 'Xác nhận tạo hóa đơn'} (Enter)
          </button>
        </div>
      </div>
    </div>
  );
}
