import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuthStore, useOrderStore } from '../../../store';
import donHangApi from '../../../api/donHangApi';
import { toSrc } from '../utils';

/** HOA_DON.trang_thai (backend HoaDonService) → nhãn hiển thị cho khách */
export const ORDER_STATUS_LABEL = {
  0: 'Chờ thanh toán',
  1: 'Đã thanh toán',
  2: 'Đang chuẩn bị',
  3: 'Đang giao',
  4: 'Giao thất bại',
  5: 'Đã giao thành công',
  6: 'Đã hủy',
  7: 'Chờ xác nhận',
  8: 'Giao thất bại',
};

const pad = (n) => String(n).padStart(2, '0');
const formatDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())} - ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

/** HoaDonResponse → shape mà OrderCard / OrderDetailModal đang dùng */
export const mapServerOrder = (h) => ({
  id: h.maHoaDon,
  dbId: h.id,
  items: (h.chiTiet || []).map((c) => ({
    name: c.tenSanPham || 'Sản phẩm',
    size: c.kichThuoc,
    color: c.mauSac,
    qty: c.soLuong,
    price: Number(c.donGia) || 0,
    image: c.hinhAnh ? toSrc(c.hinhAnh) : null,
    code: c.maSanPham || '',
    productId: c.sanPhamId ?? null,
  })),
  image: (h.chiTiet || []).map((c) => c.hinhAnh).filter(Boolean).map(toSrc)[0] || null,
  lichSu: h.lichSu || [],
  online: h.loaiHoaDon === 'ONLINE',
  date: formatDate(h.ngayTao),
  total: Number(h.thanhTien) || 0,
  shippingFee: Number(h.phiVanChuyen) || 0,
  discount: Number(h.tienGiam) || 0,
  subtotal: Number(h.tongTien) || 0,
  recipientName: h.tenNguoiNhan,
  phone: h.sdtNguoiNhan,
  address: h.diaChiGiao,
  note: h.ghiChu,
  paymentMethod: h.phuongThucThanhToan,
  trangThai: h.trangThai,
  status: ORDER_STATUS_LABEL[h.trangThai] || 'Không rõ',
  cancelReason: null,
});

/**
 * Đơn hàng của khách đang đăng nhập — đọc từ backend (/api/don-hang/cua-toi).
 * Bộ lọc trạng thái vẫn lưu ở useOrderStore.orderFilter.
 */
export default function useOrders() {
  const session = useAuthStore((s) => s.session);
  const orderFilter = useOrderStore((s) => s.orderFilter);
  const setOrderFilter = useOrderStore((s) => s.setOrderFilter);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!session) { setOrders([]); return; }
    setLoading(true);
    setError('');
    try {
      const list = await donHangApi.cuaToi();
      setOrders((Array.isArray(list) ? list : []).map(mapServerOrder));
    } catch (e) {
      setError(e.message || 'Không tải được danh sách đơn hàng');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => { reload(); }, [reload]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderFilter === 'all') return true;
      if (orderFilter === 'Đã giao') return (o.status || '').includes('Đã giao');
      return o.status === orderFilter;
    });
  }, [orders, orderFilter]);

  /** Khách hủy đơn (chỉ khi còn "Chờ xác nhận"). Ném lỗi nếu backend từ chối. */
  const cancelOrder = async (order, reason) => {
    await donHangApi.huy(order.dbId, reason);
    await reload();
  };

  return { orders, filteredOrders, orderFilter, setOrderFilter, cancelOrder, reload, loading, error };
}
