import axiosClient from './axiosClient';

/** Sale theo từng sản phẩm (giảm % hoặc số tiền, có thời gian bắt đầu / kết thúc). */
const saleSanPhamApi = {
  theoSanPham: (sanPhamId) => axiosClient.get('/sale-san-pham', { params: { sanPhamId } }),
  /** { [sanPhamId]: sale đang chạy } */
  dangChay: () => axiosClient.get('/sale-san-pham/dang-chay'),
  tao: (data) => axiosClient.post('/sale-san-pham', data),
  sua: (id, data) => axiosClient.put(`/sale-san-pham/${id}`, data),
  batTat: (id, trangThai) => axiosClient.patch(`/sale-san-pham/${id}/trang-thai`, { trangThai }),
  ketThuc: (id) => axiosClient.post(`/sale-san-pham/${id}/ket-thuc`),
};

export default saleSanPhamApi;
