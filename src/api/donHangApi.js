import axiosClient from './axiosClient';

/** Đơn hàng online của khách đang đăng nhập — backend DonHangController (/api/don-hang). */
const donHangApi = {
  /** Đặt hàng từ giỏ trên server. Body: { diaChiId } hoặc { tenNguoiNhan, sdtNguoiNhan, diaChiGiao }, + ghiChu, phuongThucThanhToan */
  datHang: (data) => axiosClient.post('/don-hang', data),
  cuaToi: () => axiosClient.get('/don-hang/cua-toi'),
  huy: (id, lyDo) => axiosClient.post(`/don-hang/${id}/huy`, { lyDo }),
};

export default donHangApi;
