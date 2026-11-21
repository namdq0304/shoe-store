import axiosClient from './axiosClient';

/** Sổ địa chỉ của khách hàng đang đăng nhập — backend DiaChiController (/api/dia-chi). */
const diaChiApi = {
  getAll: () => axiosClient.get('/dia-chi'),
  create: (data) => axiosClient.post('/dia-chi', data),
  update: (id, data) => axiosClient.put(`/dia-chi/${id}`, data),
  setDefault: (id) => axiosClient.patch(`/dia-chi/${id}/mac-dinh`),
  delete: (id) => axiosClient.delete(`/dia-chi/${id}`),
};

export default diaChiApi;
