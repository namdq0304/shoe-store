import axiosClient from './axiosClient';

/**
 * API Khuyến mãi / voucher — base /api/khuyen-mai (backend KhuyenMaiController)
 * Quản trị (CRUD, bật/tắt): chỉ ADMIN. kha-dung / kiem-tra: ADMIN + NHAN_VIEN (màn POS).
 */
const khuyenMaiApi = {
  getAll: () => axiosClient.get('/khuyen-mai'),
  getById: (id) => axiosClient.get(`/khuyen-mai/${id}`),
  create: (data) => axiosClient.post('/khuyen-mai', data),
  update: (id, data) => axiosClient.put(`/khuyen-mai/${id}`, data),
  toggleTrangThai: (id) => axiosClient.patch(`/khuyen-mai/${id}/trang-thai`),
  khaDung: (tongTien) => axiosClient.get('/khuyen-mai/kha-dung', { params: { tongTien } }),
  kiemTra: (ma, tongTien) => axiosClient.get('/khuyen-mai/kiem-tra', { params: { ma, tongTien } }),
};

export default khuyenMaiApi;
