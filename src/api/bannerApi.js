import axiosClient from './axiosClient';

/** Banner trang chủ — backend BannerController (/api/banner). Quản trị: chỉ ADMIN. */
const bannerApi = {
  getPublic: () => axiosClient.get('/banner/public'),
  getAll: () => axiosClient.get('/banner'),
  create: (data) => axiosClient.post('/banner', data),
  update: (id, data) => axiosClient.put(`/banner/${id}`, data),
  toggleTrangThai: (id) => axiosClient.patch(`/banner/${id}/trang-thai`),
  delete: (id) => axiosClient.delete(`/banner/${id}`),
  uploadAnh: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return axiosClient.post('/banner/upload-anh', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
};

export default bannerApi;
