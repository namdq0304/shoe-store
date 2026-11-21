import axiosClient from './axiosClient';

/**
 * Ước tính phí vận chuyển (bảng phí theo vùng của shop, hoặc báo giá GHN nếu shop bật).
 * params: { diaChiId } | { tinhThanh, phuongXa }, theoGio (true = tính theo giỏ hàng + freeship)
 * Trả: { phiVanChuyen, phiGoc, mienPhi, nguon, vung, moTa, thoiGianDuKien, khoiLuongGram, nguongMienPhi, canMuaThem }
 */
const phiVanChuyenApi = {
  uocTinh: (params) => axiosClient.get('/phi-van-chuyen/uoc-tinh', { params }),
};

export default phiVanChuyenApi;
