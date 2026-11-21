import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ConfirmDialog, Field, GhostButton, IconButton, KpiCard, PageHeader, PrimaryButton,
  SelectInput, Switch, TableStateRow, TextInput, Toast, useToast,
} from './admin/ui.jsx';
import bannerApi from '../api/bannerApi.js';
import { toSrc } from './customer/utils';
import { BANNER_GRADIENTS, KIEU_ANH_NEN, KIEU_ANH_SAN_PHAM, LINK_TYPES, bannerToSlide } from './bannerPresets';

/**
 * Quản lý banner trang chủ — tab "Quản Lý Banner" trong AdminPos (chỉ ADMIN).
 *  - Banner hiển thị khi: đang bật + trong khoảng ngày bắt đầu / kết thúc (để trống = không giới hạn).
 *  - Thứ tự nhỏ hiển thị trước.
 */
const MAX_FILE_MB = 5;

const emptyForm = () => ({
  tieuDe: '', moTa: '', nhan: '', chuNut: 'Xem ngay', urlAnh: '',
  kieuHienThi: KIEU_ANH_SAN_PHAM, mauNen: 'indigo', loaiLienKet: 'ALL', giaTriLienKet: '',
  thuTu: '0', ngayBatDau: '', ngayKetThuc: '', trangThai: true,
});

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '');

function tinhTrangThai(b, now = new Date()) {
  if (!b.trangThai) return { key: 'tat', label: 'Đã tắt', cls: 'bg-slate-100 text-slate-500' };
  if (b.ngayBatDau && now < new Date(b.ngayBatDau)) return { key: 'sap', label: 'Lên lịch', cls: 'bg-sky-500/10 text-sky-700' };
  if (b.ngayKetThuc && now >= new Date(b.ngayKetThuc)) return { key: 'het-han', label: 'Hết hạn', cls: 'bg-red-500/10 text-red-600' };
  return { key: 'dang-chay', label: 'Đang hiển thị', cls: 'bg-emerald-500/10 text-emerald-700' };
}

function validate(f) {
  const e = {};
  if (!f.tieuDe.trim()) e.tieuDe = 'Vui lòng nhập tiêu đề!';
  else if (f.tieuDe.trim().length > 150) e.tieuDe = 'Tiêu đề tối đa 150 ký tự!';
  if (f.moTa.length > 500) e.moTa = 'Mô tả tối đa 500 ký tự!';
  if (f.nhan.length > 60) e.nhan = 'Nhãn tối đa 60 ký tự!';
  if (f.chuNut.length > 60) e.chuNut = 'Chữ trên nút tối đa 60 ký tự!';
  if (!f.urlAnh) e.urlAnh = 'Vui lòng tải ảnh banner!';
  const v = f.giaTriLienKet.trim();
  if (['BRAND', 'GENDER', 'PRODUCT', 'URL'].includes(f.loaiLienKet) && !v) e.giaTriLienKet = 'Vui lòng nhập giá trị liên kết!';
  else if (f.loaiLienKet === 'PRODUCT' && !/^\d{1,9}$/.test(v)) e.giaTriLienKet = 'ID sản phẩm phải là số!';
  else if (f.loaiLienKet === 'GENDER' && !['nam', 'nu', 'unisex'].includes(v)) e.giaTriLienKet = 'Chỉ nhận: nam, nu, unisex';
  else if (f.loaiLienKet === 'URL' && !/^(\/|https?:\/\/)/.test(v)) e.giaTriLienKet = 'Phải bắt đầu bằng / hoặc http(s)://';
  if (f.thuTu !== '' && (!Number.isInteger(Number(f.thuTu)) || Number(f.thuTu) < 0 || Number(f.thuTu) > 9999)) e.thuTu = 'Thứ tự là số nguyên 0 – 9999!';
  if (f.ngayBatDau && f.ngayKetThuc && f.ngayKetThuc <= f.ngayBatDau) e.ngayKetThuc = 'Ngày kết thúc phải sau ngày bắt đầu!';
  return e;
}

const toPayload = (f) => ({
  tieuDe: f.tieuDe.trim(),
  moTa: f.moTa.trim() || null,
  nhan: f.nhan.trim() || null,
  chuNut: f.chuNut.trim() || null,
  urlAnh: f.urlAnh,
  kieuHienThi: Number(f.kieuHienThi),
  mauNen: f.mauNen,
  loaiLienKet: f.loaiLienKet,
  giaTriLienKet: f.giaTriLienKet.trim() || null,
  thuTu: f.thuTu === '' ? 0 : Number(f.thuTu),
  ngayBatDau: f.ngayBatDau ? `${f.ngayBatDau}:00` : null,
  ngayKetThuc: f.ngayKetThuc ? `${f.ngayKetThuc}:00` : null,
  trangThai: !!f.trangThai,
});

/** Xem trước banner y như trên trang chủ (thu nhỏ). */
function BannerPreview({ form }) {
  const s = bannerToSlide({ ...form, id: 'preview' });
  const text = (
    <div className="relative z-10 space-y-2 max-w-[60%]">
      {s.badge && <span className="inline-block px-2 py-0.5 rounded-full bg-white/15 text-white text-[9px] font-black uppercase border border-white/30">{s.badge}</span>}
      <p className="text-lg font-black italic uppercase text-white leading-tight break-words">{s.title || 'Tiêu đề banner'}</p>
      {s.subtitle && <p className="text-white/85 text-[10px] line-clamp-2">{s.subtitle}</p>}
      {s.cta && <span className="inline-block px-3 py-1.5 bg-white text-slate-900 font-black uppercase text-[9px] rounded-lg">{s.cta} ➔</span>}
    </div>
  );
  if (!form.urlAnh) {
    return <div className={`rounded-2xl bg-gradient-to-br ${s.gradient} p-5 min-h-[150px] flex items-center`}>{text}</div>;
  }
  return s.cover ? (
    <div className="relative rounded-2xl overflow-hidden min-h-[150px] p-5 flex items-center bg-slate-900">
      <img src={s.image} alt="" className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent" />
      {text}
    </div>
  ) : (
    <div className={`rounded-2xl bg-gradient-to-br ${s.gradient} p-5 min-h-[150px] flex items-center justify-between gap-3`}>
      {text}
      <img src={s.image} alt="" className="w-28 max-h-28 object-contain -rotate-12 drop-shadow-xl" />
    </div>
  );
}

export default function BannerPage() {
  const [list, setList] = useState([]);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [toast, showToast] = useToast();

  const reload = useCallback(() => {
    setState('loading');
    bannerApi.getAll()
      .then((r) => { setList(Array.isArray(r) ? r : []); setState('ready'); })
      .catch((e) => { setError(e.message || 'Không tải được danh sách banner'); setState('error'); });
  }, []);
  useEffect(() => { reload(); }, [reload]);

  const rows = useMemo(() => {
    const now = new Date();
    return list.map((b) => ({ ...b, _tt: tinhTrangThai(b, now) }));
  }, [list]);
  const stats = useMemo(() => ({
    tong: rows.length,
    dangChay: rows.filter((b) => b._tt.key === 'dang-chay').length,
    lenLich: rows.filter((b) => b._tt.key === 'sap').length,
    khac: rows.filter((b) => b._tt.key === 'tat' || b._tt.key === 'het-han').length,
  }), [rows]);

  // ── Form thêm / sửa ───────────────────────────────────────────────────────
  const [modal, setModal] = useState(null); // null | { mode: 'add' } | { mode: 'edit', b }
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const openAdd = () => {
    const maxThuTu = list.reduce((m, b) => Math.max(m, b.thuTu || 0), -1);
    setForm({ ...emptyForm(), thuTu: String(maxThuTu + 1) });
    setErrors({});
    setModal({ mode: 'add' });
  };
  const openEdit = (b) => {
    setForm({
      tieuDe: b.tieuDe || '', moTa: b.moTa || '', nhan: b.nhan || '', chuNut: b.chuNut || '', urlAnh: b.urlAnh || '',
      kieuHienThi: b.kieuHienThi || KIEU_ANH_SAN_PHAM, mauNen: b.mauNen || 'indigo',
      loaiLienKet: b.loaiLienKet || 'NONE', giaTriLienKet: b.giaTriLienKet || '',
      thuTu: String(b.thuTu ?? 0),
      ngayBatDau: (b.ngayBatDau || '').slice(0, 16), ngayKetThuc: (b.ngayKetThuc || '').slice(0, 16),
      trangThai: !!b.trangThai,
    });
    setErrors({});
    setModal({ mode: 'edit', b });
  };
  const closeModal = () => { if (!saving && !uploading) setModal(null); };
  const setF = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: undefined })); };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      setErrors((x) => ({ ...x, urlAnh: 'Chỉ chấp nhận ảnh JPG, PNG, WEBP, GIF!' })); return;
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setErrors((x) => ({ ...x, urlAnh: `Ảnh tối đa ${MAX_FILE_MB}MB!` })); return;
    }
    setUploading(true);
    try {
      const res = await bannerApi.uploadAnh(file);
      setForm((f) => ({ ...f, urlAnh: res.url }));
      setErrors((x) => ({ ...x, urlAnh: undefined }));
    } catch (err) {
      setErrors((x) => ({ ...x, urlAnh: err.message || 'Tải ảnh thất bại!' }));
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      if (modal.mode === 'add') await bannerApi.create(toPayload(form));
      else await bannerApi.update(modal.b.id, toPayload(form));
      showToast(modal.mode === 'add' ? 'Đã thêm banner!' : 'Đã cập nhật banner!');
      setModal(null);
      reload();
    } catch (err) {
      if (err?.data?.errors) setErrors(err.data.errors);
      showToast(err.message || 'Lưu banner thất bại!', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (b) => {
    try {
      const updated = await bannerApi.toggleTrangThai(b.id);
      setList((l) => l.map((x) => (x.id === b.id ? updated : x)));
      showToast(updated.trangThai ? 'Đã bật banner' : 'Đã tắt banner');
    } catch (err) {
      showToast(err.message || 'Thao tác thất bại!', 'error');
    }
  };

  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const handleDelete = async () => {
    setDeleteLoading(true);
    try {
      await bannerApi.delete(deleting.id);
      showToast('Đã xóa banner!');
      setDeleting(null);
      reload();
    } catch (err) {
      showToast(err.message || 'Xóa thất bại!', 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  const linkType = LINK_TYPES.find((t) => t.id === form.loaiLienKet);
  const needValue = ['BRAND', 'GENDER', 'PRODUCT', 'URL'].includes(form.loaiLienKet);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quản lý banner"
        subtitle="Banner slider trên trang chủ cửa hàng online. Thứ tự nhỏ hiển thị trước; chưa có banner nào đang chạy thì trang chủ dùng banner mẫu."
        action={<PrimaryButton icon="plus" onClick={openAdd}>Thêm banner</PrimaryButton>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Tổng banner" value={state === 'ready' ? stats.tong : null} icon="store" />
        <KpiCard label="Đang hiển thị" value={state === 'ready' ? stats.dangChay : null} icon="check" tone="green" highlight />
        <KpiCard label="Lên lịch" value={state === 'ready' ? stats.lenLich : null} icon="clock" tone="lime" />
        <KpiCard label="Đã tắt / hết hạn" value={state === 'ready' ? stats.khac : null} icon="x" tone="red" />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm min-w-[760px]">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3 text-left font-bold w-16">Thứ tự</th>
              <th className="px-4 py-3 text-left font-bold">Banner</th>
              <th className="px-4 py-3 text-left font-bold">Liên kết</th>
              <th className="px-4 py-3 text-left font-bold">Thời gian</th>
              <th className="px-4 py-3 text-left font-bold">Trạng thái</th>
              <th className="px-4 py-3 text-right font-bold">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {state !== 'ready' || rows.length === 0 ? (
              <TableStateRow colSpan={6} state={state === 'ready' ? 'empty' : state} error={error} onRetry={reload}
                emptyText="Chưa có banner nào — bấm “Thêm banner” để tạo." />
            ) : rows.map((b) => {
              const lk = LINK_TYPES.find((t) => t.id === b.loaiLienKet);
              return (
                <tr key={b.id} className="border-t border-slate-200/80 hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-mono font-bold text-slate-700">{b.thuTu}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-24 h-14 shrink-0 rounded-lg overflow-hidden bg-gradient-to-br ${(BANNER_GRADIENTS[b.mauNen] || BANNER_GRADIENTS.indigo).cls} flex items-center justify-center`}>
                        <img src={toSrc(b.urlAnh)} alt="" className={b.kieuHienThi === KIEU_ANH_NEN ? 'w-full h-full object-cover' : 'max-h-12 object-contain'} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate max-w-[260px]">{b.tieuDe}</p>
                        <p className="text-xs text-slate-500 truncate max-w-[260px]">{b.nhan || b.moTa || '—'}</p>
                        <p className="text-[10px] text-slate-400">{b.kieuHienThi === KIEU_ANH_NEN ? 'Ảnh phủ toàn banner' : 'Ảnh sản phẩm + nền màu'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <p className="font-semibold">{lk?.label || b.loaiLienKet}</p>
                    {b.giaTriLienKet && <p className="text-slate-400 truncate max-w-[160px]">{b.giaTriLienKet}</p>}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                    <p>Từ: {fmtDate(b.ngayBatDau) || 'ngay khi bật'}</p>
                    <p>Đến: {fmtDate(b.ngayKetThuc) || 'không giới hạn'}</p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Switch checked={!!b.trangThai} onChange={() => handleToggle(b)} label={b.trangThai ? 'Tắt banner' : 'Bật banner'} />
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap ${b._tt.cls}`}>{b._tt.label}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <IconButton icon="pencil" label="Sửa banner" onClick={() => openEdit(b)} />
                      <IconButton icon="x" label="Xóa banner" tone="danger" onClick={() => setDeleting(b)} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ── Modal thêm / sửa (rộng hơn Modal chung để có chỗ xem trước) ── */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onMouseDown={closeModal}>
          <form role="dialog" aria-modal="true" aria-labelledby="banner-modal-title" noValidate
            onMouseDown={(e) => e.stopPropagation()}
            onSubmit={(e) => { e.preventDefault(); handleSave(); }}
            className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-300 bg-white shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 id="banner-modal-title" className="text-base font-bold text-slate-900">{modal.mode === 'add' ? 'Thêm banner' : 'Sửa banner'}</h2>
              <IconButton icon="x" label="Đóng" onClick={closeModal} />
            </div>

            <div className="px-5 py-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-5 gap-6">
              <div className="lg:col-span-3 space-y-4">
                <Field id="bn-tieuDe" label="Tiêu đề" required error={errors.tieuDe}>
                  <TextInput id="bn-tieuDe" value={form.tieuDe} onChange={setF('tieuDe')} maxLength={150} error={errors.tieuDe} placeholder="VD: Air Jordan" />
                </Field>
                <Field id="bn-moTa" label="Mô tả ngắn" error={errors.moTa}>
                  <TextInput id="bn-moTa" value={form.moTa} onChange={setF('moTa')} maxLength={500} error={errors.moTa} placeholder="Huyền thoại sân bóng rổ..." />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field id="bn-nhan" label="Nhãn nhỏ" error={errors.nhan}>
                    <TextInput id="bn-nhan" value={form.nhan} onChange={setF('nhan')} maxLength={60} error={errors.nhan} placeholder="⚡ Hàng mới về" />
                  </Field>
                  <Field id="bn-chuNut" label="Chữ trên nút" error={errors.chuNut}>
                    <TextInput id="bn-chuNut" value={form.chuNut} onChange={setF('chuNut')} maxLength={60} error={errors.chuNut}
                      disabled={form.loaiLienKet === 'NONE'} placeholder="Xem ngay" />
                  </Field>
                </div>

                <Field id="bn-anh" label="Ảnh banner" required error={errors.urlAnh}
                  help={`JPG/PNG/WEBP/GIF, tối đa ${MAX_FILE_MB}MB. Kiểu "ảnh sản phẩm" nên dùng PNG nền trong suốt; kiểu "ảnh phủ" nên dùng ảnh ngang ~1600×600.`}>
                  <div className="flex items-center gap-3">
                    <GhostButton icon="plus" onClick={() => fileRef.current?.click()} disabled={uploading}>
                      {uploading ? 'Đang tải ảnh...' : form.urlAnh ? 'Đổi ảnh' : 'Chọn ảnh'}
                    </GhostButton>
                    {form.urlAnh && <img src={toSrc(form.urlAnh)} alt="" className="h-10 w-16 object-cover rounded-md border border-slate-200" />}
                    <input id="bn-anh" ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={handleFile} />
                  </div>
                </Field>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field id="bn-kieu" label="Kiểu hiển thị" required>
                    <SelectInput id="bn-kieu" value={form.kieuHienThi} onChange={(e) => setForm((f) => ({ ...f, kieuHienThi: Number(e.target.value) }))}>
                      <option value={KIEU_ANH_SAN_PHAM}>Ảnh sản phẩm + nền màu</option>
                      <option value={KIEU_ANH_NEN}>Ảnh phủ toàn banner</option>
                    </SelectInput>
                  </Field>
                  <Field id="bn-mau" label="Màu nền">
                    <SelectInput id="bn-mau" value={form.mauNen} onChange={setF('mauNen')} disabled={Number(form.kieuHienThi) === KIEU_ANH_NEN}>
                      {Object.entries(BANNER_GRADIENTS).map(([k, g]) => <option key={k} value={k}>{g.label}</option>)}
                    </SelectInput>
                  </Field>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field id="bn-lk" label="Khi bấm nút" required>
                    <SelectInput id="bn-lk" value={form.loaiLienKet}
                      onChange={(e) => { setForm((f) => ({ ...f, loaiLienKet: e.target.value, giaTriLienKet: '' })); setErrors((x) => ({ ...x, giaTriLienKet: undefined })); }}>
                      {LINK_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </SelectInput>
                  </Field>
                  {needValue && (
                    <Field id="bn-lkv" label="Giá trị liên kết" required error={errors.giaTriLienKet}>
                      {form.loaiLienKet === 'GENDER' ? (
                        <SelectInput id="bn-lkv" value={form.giaTriLienKet} onChange={setF('giaTriLienKet')} error={errors.giaTriLienKet}>
                          <option value="">— Chọn —</option>
                          <option value="nam">Nam</option>
                          <option value="nu">Nữ</option>
                          <option value="unisex">Unisex</option>
                        </SelectInput>
                      ) : (
                        <TextInput id="bn-lkv" value={form.giaTriLienKet} onChange={setF('giaTriLienKet')} maxLength={500}
                          error={errors.giaTriLienKet} placeholder={linkType?.placeholder} />
                      )}
                    </Field>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Field id="bn-thuTu" label="Thứ tự" error={errors.thuTu}>
                    <TextInput id="bn-thuTu" type="number" min={0} max={9999} value={form.thuTu} onChange={setF('thuTu')} error={errors.thuTu} />
                  </Field>
                  <Field id="bn-bd" label="Bắt đầu (tùy chọn)">
                    <TextInput id="bn-bd" type="datetime-local" value={form.ngayBatDau} onChange={setF('ngayBatDau')} />
                  </Field>
                  <Field id="bn-kt" label="Kết thúc (tùy chọn)" error={errors.ngayKetThuc}>
                    <TextInput id="bn-kt" type="datetime-local" value={form.ngayKetThuc} onChange={setF('ngayKetThuc')} error={errors.ngayKetThuc} />
                  </Field>
                </div>

                <div className="flex items-center gap-3">
                  <Switch checked={form.trangThai} onChange={(v) => setForm((f) => ({ ...f, trangThai: v }))} labelledBy="bn-tt-label" />
                  <span id="bn-tt-label" className="text-sm text-slate-700">{form.trangThai ? 'Bật — hiển thị trên trang chủ' : 'Tắt — tạm ẩn'}</span>
                </div>
              </div>

              <div className="lg:col-span-2 space-y-2">
                <p className="text-xs font-medium text-slate-500">Xem trước</p>
                <BannerPreview form={form} />
                <p className="text-[11px] text-slate-400">Bản xem trước thu nhỏ; trên trang chủ banner cao ~360px và tự chuyển sau 5 giây.</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-slate-200">
              <GhostButton onClick={closeModal} disabled={saving || uploading}>Hủy</GhostButton>
              <PrimaryButton type="submit" disabled={saving || uploading}>{saving ? 'Đang lưu...' : 'Lưu banner'}</PrimaryButton>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={!!deleting}
        title="Xóa banner?"
        description={deleting ? `Banner “${deleting.tieuDe}” sẽ bị xóa vĩnh viễn cùng ảnh của nó. Muốn ẩn tạm thời, hãy tắt banner thay vì xóa.` : ''}
        confirmText="Xóa banner"
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => !deleteLoading && setDeleting(null)}
      />
      <Toast toast={toast} />
    </div>
  );
}
