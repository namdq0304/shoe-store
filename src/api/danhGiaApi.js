import axiosClient from './axiosClient';

/** Đánh giá sản phẩm (sao + bình luận + ảnh) — backend DanhGiaController (/api/danh-gia). */
const danhGiaApi = {
  // ── Công khai ──
  /** params: { soSao, page, size } */
  getBySanPham: (sanPhamId, params) => axiosClient.get(`/danh-gia/san-pham/${sanPhamId}`, { params }),
  getTongQuan: (sanPhamId) => axiosClient.get(`/danh-gia/san-pham/${sanPhamId}/tong-quan`),
  getTongQuanNhieu: (ids) => axiosClient.get('/danh-gia/tong-quan', { params: { ids: ids.join(',') } }),

  // ── Khách hàng ──
  uploadAnh: (files) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f));
    return axiosClient.post('/danh-gia/anh', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  getSanPhamCuaDon: (hoaDonId) => axiosClient.get(`/danh-gia/don-hang/${hoaDonId}`),
  create: (data) => axiosClient.post('/danh-gia', data),

  // ── Quản trị ──
  /** params: { soSao, daPhanHoi, page, size } */
  getQuanTri: (params) => axiosClient.get('/danh-gia/quan-tri', { params }),
  getSoChuaPhanHoi: () => axiosClient.get('/danh-gia/quan-tri/chua-phan-hoi'),
  phanHoi: (id, noiDung) => axiosClient.put(`/danh-gia/${id}/phan-hoi`, { noiDung }),
  xoaPhanHoi: (id) => axiosClient.delete(`/danh-gia/${id}/phan-hoi`),
};

export default danhGiaApi;
