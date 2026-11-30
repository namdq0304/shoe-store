import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import khuyenMaiApi from '../api/khuyenMaiApi';
import { formatVND } from '../components/customer/utils';
import gioHangApi  from '../api/GioHangApi.js';
import { getAccessToken } from '../api/authStorage';

// Có token = đã đăng nhập → giỏ lưu trên server; chưa đăng nhập → giỏ lưu trên máy (localStorage)
// (trước đây hàm này trả cứng `true` → khách vãng lai gọi API giỏ hàng bị 401 → không thêm được)
const isLoggedIn = () => !!getAccessToken();

// Loại giảm (khớp KhuyenMaiEntity): 1 = theo %, 2 = số tiền cố định
const LOAI_PHAN_TRAM = 1;

/**
 * Tiền giảm của voucher cho tạm tính — cùng công thức KhuyenMaiService.tinhTienGiam ở backend
 * (% làm tròn xuống, có trần; không vượt tạm tính). Chưa đạt đơn tối thiểu → 0.
 * Server vẫn tự tính lại khi đặt hàng; số ở đây chỉ để hiển thị.
 */
export function tinhTienGiamVoucher(voucher, subtotal) {
    if (!voucher || subtotal <= 0 || subtotal < Number(voucher.donToiThieu || 0)) return 0;
    let giam;
    if (Number(voucher.loaiGiam) === LOAI_PHAN_TRAM) {
        giam = Math.floor((subtotal * Number(voucher.giaTriGiam || 0)) / 100);
        if (voucher.giamToiDa != null && giam > Number(voucher.giamToiDa)) giam = Number(voucher.giamToiDa);
    } else {
        giam = Number(voucher.giaTriGiam || 0);
    }
    return Math.max(0, Math.min(giam, subtotal));
}

/** Mô tả ngắn: "Giảm 10% (tối đa 200.000₫) · Đơn từ 1.000.000₫" */
export function moTaVoucher(v) {
    if (!v) return '';
    const giam = Number(v.loaiGiam) === LOAI_PHAN_TRAM
        ? `Giảm ${Number(v.giaTriGiam)}%${v.giamToiDa != null ? ` (tối đa ${formatVND(Number(v.giamToiDa))})` : ''}`
        : `Giảm ${formatVND(Number(v.giaTriGiam))}`;
    return Number(v.donToiThieu) > 0 ? `${giam} · Đơn từ ${formatVND(Number(v.donToiThieu))}` : giam;
}

// Voucher lưu từ bản cũ (mã giả trong mockData: { code, discount, minOrder }) → bỏ
const voucherHopLe = (v) => (v && v.maKhuyenMai && v.loaiGiam != null ? v : null);

export function calculateCartTotals(cart = [], appliedVoucher = null) {
    const subtotal = cart.reduce(
        (sum, item) => sum + (Number(item?.product?.price) || 0) * (Number(item?.qty) || 1),
        0
    );
    const discountAmount = tinhTienGiamVoucher(appliedVoucher, subtotal);
    const total = Math.max(0, subtotal - discountAmount);
    const itemCount = cart.reduce((sum, item) => sum + (Number(item?.qty) || 0), 0);
    return { subtotal, discountAmount, total, itemCount };
}

// Chuyển 1 dòng từ server sang đúng shape mà UI đang dùng
const mapServerItem = (r) => ({
    id: r.id,                               // id dòng giỏ trên server
    chiTietSanPhamId: r.chiTietSanPhamId,
    product: {
        id: r.sanPhamId,
        name: r.tenSanPham,
        image: r.urlAnh,
        price: Number(r.donGia),
        // Giá gạch ngang hiện tại (nếu đang giảm giá)
        originalPrice: r.giaGoc != null ? Number(r.giaGoc) : null,
    },
    // Giá lúc thêm vào giỏ — khác giá hiện tại → hiện "giá đã thay đổi"
    priceWhenAdded: r.giaLucThem != null ? Number(r.giaLucThem) : null,
    size: r.kichThuoc,
    color: r.mauSac,
    qty: r.soLuong,
    tonKho: r.tonKho,
});

// Tìm biến thể (màu + size) -> chiTietSanPhamId
const findVariantId = (product, size, color) =>
    product?.variants?.find((v) => v.kichThuoc === size && v.mauSac === color)?.id ??
    product?.chiTietSanPhamId ??
    null;

export const useCartStore = create(
    persist(
        (set, get) => ({
            cart: [],
            voucherCode: '',
            appliedVoucher: null,
            loading: false,
            ...calculateCartTotals([], null),

            _setTotals: (totals) => set(totals),
            setVoucherCode: (code) => set({ voucherCode: code }),

            _setCart: (cart) =>
                set({ cart, ...calculateCartTotals(cart, get().appliedVoucher) }),

            // Lấy giỏ từ server (gọi sau khi đăng nhập hoặc khi mở app)
            fetchCart: async () => {
                if (!isLoggedIn()) return;
                set({ loading: true });
                try {
                    const rows = await gioHangApi.getAll();
                    get()._setCart(rows.map(mapServerItem));
                } catch (e) {
                    console.error('Không tải được giỏ hàng:', e.message);
                } finally {
                    set({ loading: false });
                }
            },

            // Gộp giỏ guest vào giỏ server ngay sau khi đăng nhập
            mergeGuestCart: async () => {
                if (!isLoggedIn()) return;
                const guestItems = get().cart.filter((i) => !i.id && i.chiTietSanPhamId);
                for (const i of guestItems) {
                    try {
                        await gioHangApi.add(i.chiTietSanPhamId, i.qty);
                    } catch (e) {
                        console.warn('Bỏ qua 1 sản phẩm khi gộp giỏ:', e.message);
                    }
                }
                await get().fetchCart();
            },

            // Gọi khi đăng xuất
            resetOnLogout: () =>
                set({ cart: [], voucherCode: '', appliedVoucher: null, ...calculateCartTotals([], null) }),

            // Trả về { ok, message } để UI hiện toast
            addToCart: async (product, size, color = product?.colors?.[0] || '') => {
                const variantId = product.variantId
                if (!variantId) return { ok: false, message: 'Vui lòng chọn màu và kích thước' };

                if (isLoggedIn()) {
                    try {
                        await gioHangApi.add(variantId, 1);
                        await get().fetchCart();
                        return { ok: true, message: 'Đã thêm vào giỏ hàng' };
                    } catch (e) {
                        return { ok: false, message: e.message };
                    }
                }

                // Guest: lưu local
                const cur = get().cart;
                const idx = cur.findIndex((i) => i.chiTietSanPhamId === variantId);
                const newCart =
                    idx > -1
                        ? cur.map((it, k) => (k === idx ? { ...it, qty: it.qty + 1 } : it))
                        : [...cur, { chiTietSanPhamId: variantId, product, size, color, qty: 1 }];
                get()._setCart(newCart);
                return { ok: true, message: 'Đã thêm vào giỏ hàng' };
            },

            updateQty: async (idx, delta) => {
                const item = get().cart[idx];
                if (!item) return { ok: false, message: 'Không tìm thấy sản phẩm' };
                const newQty = item.qty + delta;

                if (isLoggedIn() && item.id) {
                    try {
                        await gioHangApi.update(item.id, Math.max(0, newQty)); // 0 = xóa
                        await get().fetchCart();
                        return { ok: true };
                    } catch (e) {
                        return { ok: false, message: e.message };
                    }
                }

                const newCart = get()
                    .cart.map((it, k) => (k === idx ? { ...it, qty: newQty } : it))
                    .filter((it) => it.qty > 0);
                get()._setCart(newCart);
                return { ok: true };
            },

            removeFromCart: async (idx) => {
                const item = get().cart[idx];
                if (!item) return { ok: false };

                if (isLoggedIn() && item.id) {
                    try {
                        await gioHangApi.delete(item.id);
                        await get().fetchCart();
                        return { ok: true };
                    } catch (e) {
                        return { ok: false, message: e.message };
                    }
                }
                get()._setCart(get().cart.filter((_, k) => k !== idx));
                return { ok: true };
            },

            clearCart: async () => {
                if (isLoggedIn()) {
                    try { await gioHangApi.clear(); } catch (e) { console.error(e.message); }
                }
                set({ cart: [], voucherCode: '', appliedVoucher: null, ...calculateCartTotals([], null) });
            },

            /**
             * Kiểm tra mã với server (GET /khuyen-mai/kiem-tra: bật/tắt, thời hạn, lượt dùng, đơn tối thiểu).
             * code: tùy chọn — bấm chọn từ danh sách voucher thì truyền mã vào luôn.
             * Trả về { ok, message } để UI hiện thông báo.
             */
            applyVoucher: async (code) => {
                const ma = (code ?? get().voucherCode ?? '').trim().toUpperCase();
                if (!ma) return { ok: false, message: 'Vui lòng nhập mã giảm giá!' };
                const { subtotal, cart } = get();
                if (cart.length === 0) return { ok: false, message: 'Giỏ hàng đang trống!' };
                try {
                    const v = await khuyenMaiApi.kiemTra(ma, subtotal);
                    set({ voucherCode: v.maKhuyenMai, appliedVoucher: v, ...calculateCartTotals(get().cart, v) });
                    return {
                        ok: true,
                        message: `Đã áp dụng mã ${v.maKhuyenMai}: giảm ${formatVND(tinhTienGiamVoucher(v, subtotal))}`,
                    };
                } catch (e) {
                    return { ok: false, message: e.message || 'Mã giảm giá không hợp lệ!' };
                }
            },

            removeVoucher: () =>
                set({ voucherCode: '', appliedVoucher: null, ...calculateCartTotals(get().cart, null) }),
        }),
        {
            name: 'vibeflow_cart',
            storage: createJSONStorage(() => localStorage),
            partialize: (state) => ({
                cart: state.cart,
                voucherCode: state.voucherCode,
                appliedVoucher: state.appliedVoucher,
            }),
            onRehydrateStorage: () => (state) => {
                if (!state) return;
                const v = voucherHopLe(state.appliedVoucher);
                if (!v && state.appliedVoucher) state.removeVoucher?.();
                else state._setTotals?.(calculateCartTotals(state.cart || [], v));
            },
        }
    )
);

export default useCartStore;