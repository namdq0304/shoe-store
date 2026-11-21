import axiosClient from './axiosClient';

/**
 * Thuộc tính theo môn (THUOC_TINH / GIA_TRI_THUOC_TINH / SAN_PHAM_THUOC_TINH).
 * Kiểu: CHON_1 (chọn 1), CHON_NHIEU (chọn nhiều), SO (nhập số, có đơn vị).
 */
const thuocTinhApi = {
  /** Thuộc tính đang dùng của môn + dùng chung, kèm giá trị. chiLoc = chỉ thuộc tính hiện ở bộ lọc. */
  getByDanhMuc: (danhMucId, { chiLoc = false } = {}) =>
    axiosClient.get('/thuoc-tinh', { params: { ...(danhMucId ? { danhMucId } : {}), chiLoc } }),

  /** Màn admin: cả thuộc tính / giá trị đã ngừng dùng. Không truyền danhMucId = mọi môn. */
  getQuanTri: (danhMucId) =>
    axiosClient.get('/thuoc-tinh/quan-tri', { params: danhMucId ? { danhMucId } : undefined }),

  create: (data) => axiosClient.post('/thuoc-tinh', data),
  update: (id, data) => axiosClient.put(`/thuoc-tinh/${id}`, data),
  setStatus: (id, trangThai) => axiosClient.patch(`/thuoc-tinh/${id}/trang-thai`, { trangThai }),

  createGiaTri: (thuocTinhId, data) => axiosClient.post(`/thuoc-tinh/${thuocTinhId}/gia-tri`, data),
  updateGiaTri: (id, data) => axiosClient.put(`/thuoc-tinh/gia-tri/${id}`, data),
  setGiaTriStatus: (id, trangThai) => axiosClient.patch(`/thuoc-tinh/gia-tri/${id}/trang-thai`, { trangThai }),

  /** Thuộc tính đã gán cho sản phẩm (public) */
  getCuaSanPham: (sanPhamId) => axiosClient.get(`/san-pham/${sanPhamId}/thuoc-tinh`),

  /** Ghi đè thuộc tính sản phẩm: [{ thuocTinhId, giaTriIds: [], giaTriSo }] */
  saveCuaSanPham: (sanPhamId, items) => axiosClient.put(`/san-pham/${sanPhamId}/thuoc-tinh`, items),
};

export const KIEU_THUOC_TINH = [
  { id: 'CHON_1', label: 'Chọn 1 giá trị' },
  { id: 'CHON_NHIEU', label: 'Chọn nhiều giá trị' },
  { id: 'SO', label: 'Nhập số' },
];

export default thuocTinhApi;
