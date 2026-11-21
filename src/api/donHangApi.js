import axiosClient from './axiosClient';

/** Đơn hàng online của khách đang đăng nhập — backend DonHangController (/api/don-hang). */
const donHangApi = {
  /** Đặt hàng từ giỏ trên server. Body: { diaChiId } hoặc { tenNguoiNhan, sdtNguoiNhan, diaChiGiao }, + ghiChu, phuongThucThanhToan */
  /** Trả { donHang, thanhToan } — thanhToan: null (COD) | { paymentUrl } (VNPay) | { qrUrl, soTien, maThamChieu, ... } (VietQR) */
  datHang: (data) => axiosClient.post('/don-hang', data),
  /** Trạng thái thanh toán trước của đơn: { trangThai: CHO|THANH_CONG|THAT_BAI|KHONG_CAN, phuongThuc, qrUrl?, hanThanhToan, ... } */
  thanhToan: (id) => axiosClient.get(`/don-hang/${id}/thanh-toan`),
  /** Thanh toán lại đơn chờ thanh toán: phuongThuc VNPAY | VIETQR → { paymentUrl } | { qrUrl, ... } */
  thanhToanLai: (id, phuongThuc) => axiosClient.post(`/don-hang/${id}/thanh-toan-lai`, { phuongThuc }),
  /** SANDBOX (chỉ khi backend bật thanh-toan.sandbox): giả lập ngân hàng báo đã nhận tiền VietQR */
  sandboxChuyenKhoan: (id) => axiosClient.post(`/don-hang/${id}/sandbox/chuyen-khoan`),
  /** Cấu hình thanh toán công khai: { sandbox, vnpaySandbox, vnpayDaCauHinh, vnpayTheTest?, ... } */
  cauHinhThanhToan: () => axiosClient.get('/thanh-toan/cau-hinh'),
  thanhToanTheoMa: (ma) => axiosClient.get(`/don-hang/ma/${encodeURIComponent(ma)}/thanh-toan`),
  cuaToi: () => axiosClient.get('/don-hang/cua-toi'),
  huy: (id, lyDo) => axiosClient.post(`/don-hang/${id}/huy`, { lyDo }),
};

export default donHangApi;
