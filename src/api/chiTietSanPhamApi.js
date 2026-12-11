import axiosClient from './axiosClient';

const chiTietSanPhamApi = {
    getBySanPham: (sanPhamId, params) => axiosClient.get(`/chi-tiet-san-pham/san-pham/${sanPhamId}`, { params }),
    /** Bật / tắt bán biến thể (thay cho xoá) */
    doiTrangThai: (id, trangThai) => axiosClient.patch(`/chi-tiet-san-pham/${id}/trang-thai`, { trangThai }),
    // create, update, delete: bạn bổ sung sau
    createBulk: (data) => axiosClient.post('/chi-tiet-san-pham/bulk', data),
    update: (id, data) => axiosClient.put(`/chi-tiet-san-pham/${id}`, data),
    delete: (id) => axiosClient.delete(`/chi-tiet-san-pham/${id}`),
    /** Đổi giá hàng loạt: { sanPhamId, mauSacId?, giaBan, giaGoc?, lyDo } */
    doiGia: (data) => axiosClient.put('/chi-tiet-san-pham/doi-gia', data),
    /** Lịch sử đổi giá của sản phẩm */
};

export default chiTietSanPhamApi;