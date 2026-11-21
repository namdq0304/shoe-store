// Dùng chung cho trang quản trị banner (BannerPage) và slider trang chủ (HeroSlider).
import { toSrc } from './customer/utils';

export const BANNER_GRADIENTS = {
  indigo:  { label: 'Tím than',  cls: 'from-indigo-600 via-violet-600 to-indigo-800' },
  rose:    { label: 'Đỏ cam',    cls: 'from-rose-600 via-red-500 to-orange-500' },
  pink:    { label: 'Hồng',      cls: 'from-fuchsia-600 via-pink-500 to-rose-500' },
  emerald: { label: 'Xanh lá',   cls: 'from-emerald-600 via-teal-500 to-cyan-600' },
  amber:   { label: 'Vàng cam',  cls: 'from-amber-500 via-orange-500 to-red-500' },
  slate:   { label: 'Đen xám',   cls: 'from-slate-900 via-slate-800 to-slate-700' },
};

export const KIEU_ANH_SAN_PHAM = 1;
export const KIEU_ANH_NEN = 2;

export const LINK_TYPES = [
  { id: 'NONE',    label: 'Không có nút bấm' },
  { id: 'ALL',     label: 'Tất cả sản phẩm' },
  { id: 'SALE',    label: 'Sản phẩm đang sale' },
  { id: 'BRAND',   label: 'Theo thương hiệu',  placeholder: 'Tên thương hiệu, vd: Jordan' },
  { id: 'GENDER',  label: 'Theo giới tính',    placeholder: 'nam | nu | unisex' },
  { id: 'PRODUCT', label: 'Một sản phẩm (ID)', placeholder: 'ID sản phẩm, vd: 12' },
  { id: 'URL',     label: 'Đường dẫn tùy ý',   placeholder: '/gio-hang hoặc https://...' },
];

/** Banner từ API → slide cho HeroSlider. */
export function bannerToSlide(b) {
  const loai = b.loaiLienKet || 'NONE';
  const v = b.giaTriLienKet || '';
  let filter = null;
  let href = null;
  if (loai === 'ALL') filter = {};
  else if (loai === 'SALE') filter = { sale: true };
  else if (loai === 'BRAND') filter = { brand: v };
  else if (loai === 'GENDER') filter = { gender: v };
  else if (loai === 'PRODUCT') href = `/san-pham/${v}`;
  else if (loai === 'URL') href = v;
  return {
    id: `banner-${b.id}`,
    badge: b.nhan,
    title: b.tieuDe,
    subtitle: b.moTa,
    cta: loai === 'NONE' ? null : (b.chuNut || 'Xem ngay'),
    filter,
    href,
    image: toSrc(b.urlAnh),
    gradient: (BANNER_GRADIENTS[b.mauNen] || BANNER_GRADIENTS.indigo).cls,
    cover: Number(b.kieuHienThi) === KIEU_ANH_NEN,
  };
}
