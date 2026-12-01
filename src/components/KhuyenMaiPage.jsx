import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ConfirmDialog, Field, GhostButton, Icon, IconButton, KpiCard, Modal, PageHeader, Pagination, PrimaryButton,
  SelectInput, Switch, TableStateRow, TextInput, Toast, useDebounced, useToast,
} from './admin/ui.jsx';
import khuyenMaiApi from '../api/khuyenMaiApi.js';
import MoneyInput from './MoneyInput';

/**
 * Quản lý khuyến mãi / voucher — tab "Khuyến mãi" trong AdminPos (chỉ ADMIN).
 *  - loaiGiam: 1 = giảm %, 2 = giảm số tiền. Giảm % có thể đặt "giảm tối đa".
 *  - Không xóa cứng (hóa đơn cũ còn tham chiếu) → bật / tắt.
 *  - Số lượt để trống = không giới hạn.
 */
const LOAI_PHAN_TRAM = 1;
const LOAI_SO_TIEN = 2;

const pad = (n) => String(n).padStart(2, '0');
const toInputDateTime = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fmtMoney = (v) => (v == null || v === '' ? '—' : `${Number(v).toLocaleString('vi-VN')}đ`);
const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');

const emptyForm = () => {
  const now = new Date();
  const end = new Date(now);
  end.setMonth(end.getMonth() + 1);
  return {
    maKhuyenMai: '', tenKhuyenMai: '', moTa: '', loaiGiam: LOAI_PHAN_TRAM, giaTriGiam: '', giamToiDa: '',
    donToiThieu: '0', soLuong: '', ngayBatDau: toInputDateTime(now), ngayKetThuc: toInputDateTime(end), trangThai: true,
  };
};

/** Trạng thái hiển thị tính từ dữ liệu (bật/tắt + thời gian + số lượt). */
function tinhTrangThai(km, now = new Date()) {
  if (!km.trangThai) return { key: 'tat', label: 'Đã tắt', cls: 'bg-slate-100 text-slate-500' };
  if (now < new Date(km.ngayBatDau)) return { key: 'sap', label: 'Sắp diễn ra', cls: 'bg-sky-500/10 text-sky-700' };
  if (now > new Date(km.ngayKetThuc)) return { key: 'het-han', label: 'Hết hạn', cls: 'bg-red-500/10 text-red-600' };
  if (km.soLuong != null && km.soLuongDaDung >= km.soLuong) return { key: 'het-luot', label: 'Hết lượt', cls: 'bg-amber-500/10 text-amber-700' };
  return { key: 'dang-chay', label: 'Đang chạy', cls: 'bg-emerald-500/10 text-emerald-700' };
}

const moTaGiam = (km) => (km.loaiGiam === LOAI_PHAN_TRAM
  ? `${Number(km.giaTriGiam)}%${km.giamToiDa ? ` (tối đa ${fmtMoney(km.giamToiDa)})` : ''}`
  : fmtMoney(km.giaTriGiam));

/** Tiền giảm cho 1 tổng tiền — cùng công thức backend (KhuyenMaiService.tinhTienGiam). */
function tinhTienGiam(f, tongTien) {
  const giaTri = Number(f.giaTriGiam) || 0;
  let giam = Number(f.loaiGiam) === LOAI_PHAN_TRAM ? Math.floor((tongTien * giaTri) / 100) : giaTri;
  if (Number(f.loaiGiam) === LOAI_PHAN_TRAM && f.giamToiDa !== '' && Number(f.giamToiDa) > 0) giam = Math.min(giam, Number(f.giamToiDa));
  return Math.max(0, Math.min(giam, tongTien));
}

function validate(f) {
  const e = {};
  const ma = f.maKhuyenMai.trim();
  if (!ma) e.maKhuyenMai = 'Vui lòng nhập mã khuyến mãi!';
  else if (ma.length > 50) e.maKhuyenMai = 'Mã tối đa 50 ký tự!';
  else if (!/^[A-Za-z0-9_-]+$/.test(ma)) e.maKhuyenMai = "Mã chỉ gồm chữ, số, '-' và '_' (không dấu, không khoảng trắng)!";
  if (!f.tenKhuyenMai.trim()) e.tenKhuyenMai = 'Vui lòng nhập tên khuyến mãi!';
  else if (f.tenKhuyenMai.trim().length > 255) e.tenKhuyenMai = 'Tên tối đa 255 ký tự!';
  const giaTri = Number(f.giaTriGiam);
  if (f.giaTriGiam === '' || !(giaTri > 0)) e.giaTriGiam = 'Giá trị giảm phải lớn hơn 0!';
  else if (Number(f.loaiGiam) === LOAI_PHAN_TRAM && giaTri > 100) e.giaTriGiam = 'Giảm theo % không được quá 100!';
  if (Number(f.loaiGiam) === LOAI_PHAN_TRAM && f.giamToiDa !== '' && !(Number(f.giamToiDa) > 0)) e.giamToiDa = 'Giảm tối đa phải lớn hơn 0!';
  if (f.donToiThieu !== '' && Number(f.donToiThieu) < 0) e.donToiThieu = 'Đơn tối thiểu không được âm!';
  if (Number(f.loaiGiam) === LOAI_SO_TIEN && f.donToiThieu !== '' && Number(f.donToiThieu) > 0 && giaTri > Number(f.donToiThieu))
    e.giaTriGiam = 'Số tiền giảm không nên lớn hơn đơn tối thiểu!';
  if (f.soLuong !== '' && (!Number.isInteger(Number(f.soLuong)) || Number(f.soLuong) < 0)) e.soLuong = 'Số lượt phải là số nguyên ≥ 0!';
  if (!f.ngayBatDau) e.ngayBatDau = 'Chọn ngày bắt đầu!';
  if (!f.ngayKetThuc) e.ngayKetThuc = 'Chọn ngày kết thúc!';
  else if (f.ngayBatDau && f.ngayKetThuc <= f.ngayBatDau) e.ngayKetThuc = 'Ngày kết thúc phải sau ngày bắt đầu!';
  return e;
}

export default function KhuyenMaiPage() {
  const [list, setList] = useState([]);
  const [state, setState] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const [toast, showToast] = useToast();

  const reload = useCallback(() => {
    setState('loading');
    khuyenMaiApi.getAll()
      .then((r) => { setList(Array.isArray(r) ? r : []); setState('ready'); })
      .catch((e) => { setError(e.message || 'Không tải được danh sách khuyến mãi'); setState('error'); });
  }, []);
  useEffect(() => { reload(); }, [reload]);

  // ── Lọc + phân trang (phía client — số lượng voucher nhỏ) ────────────────────
  const [q, setQ] = useState('');
  const debouncedQ = useDebounced(q);
  const [loc, setLoc] = useState({ trangThai: '', loaiGiam: '' });
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  useEffect(() => { setPage(1); }, [debouncedQ, loc, size]);

  const rows = useMemo(() => {
    const now = new Date();
    const kw = debouncedQ.trim().toLowerCase();
    return list
      .map((km) => ({ ...km, _tt: tinhTrangThai(km, now) }))
      .filter((km) => !kw || km.maKhuyenMai.toLowerCase().includes(kw) || (km.tenKhuyenMai || '').toLowerCase().includes(kw))
      .filter((km) => !loc.trangThai || km._tt.key === loc.trangThai)
      .filter((km) => !loc.loaiGiam || String(km.loaiGiam) === loc.loaiGiam);
  }, [list, debouncedQ, loc]);

  const totalPages = Math.max(1, Math.ceil(rows.length / size));
  const pageRows = rows.slice((page - 1) * size, page * size);

  const stats = useMemo(() => {
    const now = new Date();
    const dem = { tong: list.length, 'dang-chay': 0, sap: 0, ketThuc: 0 };
    list.forEach((km) => {
      const k = tinhTrangThai(km, now).key;
      if (k === 'dang-chay') dem['dang-chay'] += 1;
      else if (k === 'sap') dem.sap += 1;
      else dem.ketThuc += 1;
    });
    dem.luotDung = list.reduce((s, km) => s + (km.soLuongDaDung || 0), 0);
    return dem;
  }, [list]);

  // ── Modal thêm / sửa ───────────────────────────────────────────────────────
  const [modal, setModal] = useState(null); // null | { mode: 'add' } | { mode: 'edit', km }
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const openAdd = () => { setForm(emptyForm()); setErrors({}); setModal({ mode: 'add' }); };
  const openEdit = (km) => {
    setForm({
      maKhuyenMai: km.maKhuyenMai, tenKhuyenMai: km.tenKhuyenMai || '', moTa: km.moTa || '',
      loaiGiam: km.loaiGiam, giaTriGiam: String(Number(km.giaTriGiam)),
      giamToiDa: km.giamToiDa == null ? '' : String(Number(km.giamToiDa)),
      donToiThieu: String(Number(km.donToiThieu || 0)), soLuong: km.soLuong == null ? '' : String(km.soLuong),
      ngayBatDau: (km.ngayBatDau || '').slice(0, 16), ngayKetThuc: (km.ngayKetThuc || '').slice(0, 16),
      trangThai: !!km.trangThai,
    });
    setErrors({});
    setModal({ mode: 'edit', km });
  };
  const closeModal = () => !saving && setModal(null);
  const setField = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((er) => ({ ...er, [k]: undefined })); };

  const submit = async () => {
    const v = validate(form);
    if (modal?.mode === 'edit' && form.soLuong !== '' && Number(form.soLuong) < (modal.km.soLuongDaDung || 0)) {
      v.soLuong = `Không được nhỏ hơn số lượt đã dùng (${modal.km.soLuongDaDung})!`;
    }
    setErrors(v);
    if (Object.keys(v).length) return;
    const phanTram = Number(form.loaiGiam) === LOAI_PHAN_TRAM;
    const payload = {
      maKhuyenMai: form.maKhuyenMai.trim().toUpperCase(),
      tenKhuyenMai: form.tenKhuyenMai.trim(),
      moTa: form.moTa.trim() || null,
      loaiGiam: Number(form.loaiGiam),
      giaTriGiam: Number(form.giaTriGiam),
      giamToiDa: phanTram && form.giamToiDa !== '' ? Number(form.giamToiDa) : null,
      donToiThieu: form.donToiThieu === '' ? 0 : Number(form.donToiThieu),
      soLuong: form.soLuong === '' ? null : Number(form.soLuong),
      ngayBatDau: form.ngayBatDau,
      ngayKetThuc: form.ngayKetThuc,
      trangThai: form.trangThai,
    };
    setSaving(true);
    try {
      if (modal.mode === 'add') {
        await khuyenMaiApi.create(payload);
        showToast(`Đã thêm khuyến mãi ${payload.maKhuyenMai}`);
      } else {
        await khuyenMaiApi.update(modal.km.id, payload);
        showToast(`Đã cập nhật khuyến mãi ${payload.maKhuyenMai}`);
      }
      setModal(null);
      reload();
    } catch (err) {
      if (err?.data?.errors) setErrors(err.data.errors);
      else if (err?.status === 409) setErrors({ maKhuyenMai: err.message });
      else if (/ngày kết thúc/i.test(err?.message || '')) setErrors({ ngayKetThuc: err.message });
      else if (/số lượng/i.test(err?.message || '')) setErrors({ soLuong: err.message });
      else showToast(err.message || 'Lưu thất bại', 'error');
    } finally {
      setSaving(false);
    }
  };

  // ── Bật / tắt ──────────────────────────────────────────────────────────────
  const [confirm, setConfirm] = useState(null);
  const [toggling, setToggling] = useState(false);
  const doToggle = async () => {
    const km = confirm;
    setToggling(true);
    try {
      await khuyenMaiApi.toggleTrangThai(km.id);
      showToast(km.trangThai ? `Đã tắt khuyến mãi ${km.maKhuyenMai}` : `Đã bật khuyến mãi ${km.maKhuyenMai}`);
      setConfirm(null);
      reload();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setToggling(false);
    }
  };

  const phanTram = Number(form.loaiGiam) === LOAI_PHAN_TRAM;
  const viDuTong = Math.max(Number(form.donToiThieu) || 0, 1000000);
  const cols = 9;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quản lý khuyến mãi"
        subtitle="Tạo mã giảm giá cho quầy POS: giảm theo % hoặc số tiền, giới hạn thời gian, đơn tối thiểu và số lượt dùng."
        action={<PrimaryButton icon="plus" onClick={openAdd}>Thêm khuyến mãi</PrimaryButton>}
      />

      <section aria-label="Thống kê khuyến mãi" className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard label="Tổng khuyến mãi" value={stats.tong} icon="tag" hint="Tất cả mã đã tạo" />
        <KpiCard label="Đang chạy" value={stats['dang-chay']} icon="check" tone="green" highlight hint="Đang áp dụng được ở POS" />
        <KpiCard label="Sắp diễn ra" value={stats.sap} icon="clock" tone="lime" hint="Chưa tới ngày bắt đầu" />
        <KpiCard label="Lượt đã dùng" value={stats.luotDung} icon="receipt" hint={`${stats.ketThuc} mã đã tắt / hết hạn / hết lượt`} />
      </section>

      <section aria-labelledby="km-table-title" className="rounded-2xl overflow-hidden border border-slate-200 bg-white">
        <div className="flex items-center justify-between px-5 pt-5">
          <h2 id="km-table-title" className="text-base font-bold text-slate-900">Danh sách khuyến mãi</h2>
          <p className="text-xs text-slate-500">Kết quả: <b className="text-slate-800 font-mono">{rows.length}</b> mã</p>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center gap-3 px-5 py-4">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"><Icon name="search" /></span>
            <label htmlFor="km-q" className="sr-only">Tìm khuyến mãi</label>
            <TextInput id="km-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo mã hoặc tên…" className="pl-9" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="km-tt" className="text-xs text-slate-500">Trạng thái</label>
            <SelectInput id="km-tt" value={loc.trangThai} onChange={(e) => setLoc((l) => ({ ...l, trangThai: e.target.value }))} className="w-36">
              <option value="">Tất cả</option>
              <option value="dang-chay">Đang chạy</option>
              <option value="sap">Sắp diễn ra</option>
              <option value="het-han">Hết hạn</option>
              <option value="het-luot">Hết lượt</option>
              <option value="tat">Đã tắt</option>
            </SelectInput>
            <label htmlFor="km-loai" className="text-xs text-slate-500">Loại</label>
            <SelectInput id="km-loai" value={loc.loaiGiam} onChange={(e) => setLoc((l) => ({ ...l, loaiGiam: e.target.value }))} className="w-32">
              <option value="">Tất cả</option>
              <option value="1">Giảm %</option>
              <option value="2">Giảm tiền</option>
            </SelectInput>
            <GhostButton icon="refresh" onClick={() => { setQ(''); setLoc({ trangThai: '', loaiGiam: '' }); reload(); }}>Đặt lại</GhostButton>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <caption className="sr-only">Danh sách khuyến mãi</caption>
            <thead className="bg-slate-50/60 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Mã</th>
                <th scope="col" className="px-4 py-3 font-semibold">Tên</th>
                <th scope="col" className="px-4 py-3 font-semibold">Mức giảm</th>
                <th scope="col" className="px-4 py-3 font-semibold text-right">Đơn tối thiểu</th>
                <th scope="col" className="px-4 py-3 font-semibold text-center">Lượt dùng</th>
                <th scope="col" className="px-4 py-3 font-semibold">Thời gian</th>
                <th scope="col" className="px-4 py-3 font-semibold">Tình trạng</th>
                <th scope="col" className="px-4 py-3 font-semibold text-center">Bật / tắt</th>
                <th scope="col" className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {state !== 'ready' || pageRows.length === 0 ? (
                <TableStateRow colSpan={cols} state={state === 'ready' ? 'empty' : state} error={error} onRetry={reload}
                  emptyText="Chưa có khuyến mãi phù hợp" />
              ) : pageRows.map((km) => (
                <tr key={km.id} className={`border-t border-slate-200/80 hover:bg-slate-50/60 ${km._tt.key === 'dang-chay' ? '' : 'text-slate-500'}`}>
                  <td className="px-4 py-3 font-mono font-bold text-slate-900">{km.maKhuyenMai}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{km.tenKhuyenMai}</div>
                    {km.moTa && <div className="text-xs text-slate-500 line-clamp-1">{km.moTa}</div>}
                  </td>
                  <td className="px-4 py-3 font-semibold text-lime-700 whitespace-nowrap">{moTaGiam(km)}</td>
                  <td className="px-4 py-3 text-right font-mono whitespace-nowrap">{Number(km.donToiThieu) > 0 ? fmtMoney(km.donToiThieu) : 'Không'}</td>
                  <td className="px-4 py-3 text-center font-mono whitespace-nowrap">
                    {km.soLuongDaDung}/{km.soLuong == null ? '∞' : km.soLuong}
                  </td>
                  <td className="px-4 py-3 text-xs whitespace-nowrap">
                    <div>{fmtDateTime(km.ngayBatDau)}</div>
                    <div className="text-slate-500">→ {fmtDateTime(km.ngayKetThuc)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${km._tt.cls}`}>{km._tt.label}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-center">
                      <Switch checked={!!km.trangThai} onChange={() => setConfirm(km)}
                        label={`${km.trangThai ? 'Tắt' : 'Bật'} khuyến mãi ${km.maKhuyenMai}`} />
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <IconButton icon="pencil" label={`Sửa khuyến mãi ${km.maKhuyenMai}`} onClick={() => openEdit(km)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {state === 'ready' && rows.length > 0 && (
          <Pagination page={page} size={size} totalElements={rows.length} totalPages={totalPages}
            unit="khuyến mãi" onPage={setPage} onSize={setSize} />
        )}
      </section>

      <Modal open={!!modal} onClose={closeModal} onSubmit={submit}
        title={modal?.mode === 'edit' ? `Cập nhật khuyến mãi ${modal.km.maKhuyenMai}` : 'Thêm khuyến mãi'}
        footer={<>
          <GhostButton onClick={closeModal} disabled={saving}>Hủy</GhostButton>
          <PrimaryButton type="submit" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu'}</PrimaryButton>
        </>}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field id="km-ma" label="Mã khuyến mãi" required error={errors.maKhuyenMai}
            help={modal?.mode === 'edit' && modal.km.soLuongDaDung > 0 ? 'Mã đã được dùng — đổi mã sẽ không ảnh hưởng hóa đơn cũ' : 'Thu ngân chọn mã này ở POS. Tự viết hoa.'}>
            <TextInput id="km-ma" autoFocus maxLength={50} value={form.maKhuyenMai}
              onChange={(e) => { setForm((f) => ({ ...f, maKhuyenMai: e.target.value.toUpperCase().replace(/\s/g, '') })); setErrors((er) => ({ ...er, maKhuyenMai: undefined })); }}
              placeholder="VD: GIAM10" error={errors.maKhuyenMai} className="font-mono uppercase" aria-required="true" />
          </Field>
          <Field id="km-ten" label="Tên khuyến mãi" required error={errors.tenKhuyenMai}>
            <TextInput id="km-ten" maxLength={255} value={form.tenKhuyenMai} onChange={setField('tenKhuyenMai')}
              placeholder="VD: Giảm 10% cuối tuần" error={errors.tenKhuyenMai} aria-required="true" />
          </Field>

          <fieldset className="sm:col-span-2">
            <legend className="mb-1.5 block text-xs font-medium text-slate-500">Loại giảm <span className="text-red-600">*</span></legend>
            <div className="grid grid-cols-2 gap-2">
              {[[LOAI_PHAN_TRAM, 'Giảm theo %', 'VD: 10% giá trị đơn'], [LOAI_SO_TIEN, 'Giảm số tiền', 'VD: giảm thẳng 50.000đ']].map(([val, text, sub]) => (
                <label key={val} className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2.5 text-sm transition ${
                  Number(form.loaiGiam) === val ? 'border-[#c6f500] bg-[#c6f500]/10' : 'border-slate-200 hover:border-slate-300'}`}>
                  <input type="radio" name="loaiGiam" className="mt-0.5 h-4 w-4 accent-[#c6f500]" checked={Number(form.loaiGiam) === val}
                    onChange={() => { setForm((f) => ({ ...f, loaiGiam: val })); setErrors((er) => ({ ...er, giaTriGiam: undefined, giamToiDa: undefined })); }} />
                  <span><span className="font-semibold text-slate-900">{text}</span><span className="block text-xs text-slate-500">{sub}</span></span>
                </label>
              ))}
            </div>
          </fieldset>

          <Field id="km-gt" label={phanTram ? 'Phần trăm giảm (%)' : 'Số tiền giảm (đ)'} required error={errors.giaTriGiam}>
            {phanTram ? (
              <TextInput id="km-gt" type="number" min="0" max={100} step="0.01"
                value={form.giaTriGiam} onChange={setField('giaTriGiam')} placeholder="10"
                error={errors.giaTriGiam} className="font-mono" aria-required="true" />
            ) : (
              <MoneyInput as={TextInput} id="km-gt"
                value={form.giaTriGiam} onChange={setField('giaTriGiam')} placeholder="50000"
                error={errors.giaTriGiam} className="font-mono" aria-required="true" />
            )}
          </Field>
          {phanTram ? (
            <Field id="km-max" label="Giảm tối đa (đ)" error={errors.giamToiDa} help="Để trống = không giới hạn">
              <MoneyInput as={TextInput} id="km-max" value={form.giamToiDa} onChange={setField('giamToiDa')}
                placeholder="100000" error={errors.giamToiDa} className="font-mono" />
            </Field>
          ) : <div className="hidden sm:block" />}

          <Field id="km-min" label="Đơn tối thiểu (đ)" error={errors.donToiThieu} help="0 = đơn nào cũng dùng được">
            <MoneyInput as={TextInput} id="km-min" value={form.donToiThieu} onChange={setField('donToiThieu')}
              placeholder="0" error={errors.donToiThieu} className="font-mono" />
          </Field>
          <Field id="km-sl" label="Tổng số lượt" error={errors.soLuong}
            help={modal?.mode === 'edit' ? `Đã dùng ${modal.km.soLuongDaDung} lượt · để trống = không giới hạn` : 'Để trống = không giới hạn'}>
            <TextInput id="km-sl" type="number" min="0" step="1" value={form.soLuong} onChange={setField('soLuong')}
              placeholder="Không giới hạn" error={errors.soLuong} className="font-mono" />
          </Field>

          <Field id="km-bd" label="Bắt đầu" required error={errors.ngayBatDau}>
            <TextInput id="km-bd" type="datetime-local" value={form.ngayBatDau} onChange={setField('ngayBatDau')}
              error={errors.ngayBatDau} className="font-mono" aria-required="true" />
          </Field>
          <Field id="km-kt" label="Kết thúc" required error={errors.ngayKetThuc}>
            <TextInput id="km-kt" type="datetime-local" value={form.ngayKetThuc} min={form.ngayBatDau} onChange={setField('ngayKetThuc')}
              error={errors.ngayKetThuc} className="font-mono" aria-required="true" />
          </Field>

          <div className="sm:col-span-2">
            <Field id="km-mota" label="Mô tả">
              <textarea id="km-mota" rows={2} value={form.moTa} onChange={setField('moTa')} placeholder="Điều kiện, ghi chú cho thu ngân…"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#c6f500] focus:outline-none focus:ring-2 focus:ring-[#c6f500]/30" />
            </Field>
          </div>

          <div className="sm:col-span-2 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3">
            <div>
              <p id="km-tt-label" className="text-sm font-medium text-slate-900">Kích hoạt</p>
              <p id="km-tt-desc" className="text-xs text-slate-500">
                {form.trangThai ? 'Bật — dùng được ở POS khi trong thời gian áp dụng' : 'Tắt — POS không thấy mã này'}
              </p>
            </div>
            <Switch checked={form.trangThai} onChange={(v) => setForm((f) => ({ ...f, trangThai: v }))} labelledBy="km-tt-label" describedBy="km-tt-desc" />
          </div>

          {Number(form.giaTriGiam) > 0 && (
            <p className="sm:col-span-2 flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-sky-700 bg-sky-500/10">
              <Icon name="info" />
              Ví dụ: đơn <b className="font-mono">{fmtMoney(viDuTong)}</b> → giảm <b className="font-mono">{fmtMoney(tinhTienGiam(form, viDuTong))}</b>,
              khách trả <b className="font-mono">{fmtMoney(viDuTong - tinhTienGiam(form, viDuTong))}</b>
            </p>
          )}
        </div>
      </Modal>

      <ConfirmDialog open={!!confirm} loading={toggling} onCancel={() => !toggling && setConfirm(null)} onConfirm={doToggle}
        tone={confirm?.trangThai ? 'danger' : 'primary'} icon={confirm?.trangThai ? 'alert' : 'check'}
        title={confirm && `${confirm.trangThai ? 'Tắt' : 'Bật'} khuyến mãi ${confirm.maKhuyenMai}?`}
        description={confirm?.trangThai
          ? 'Thu ngân sẽ không chọn được mã này ở POS nữa. Hóa đơn đã dùng mã vẫn giữ nguyên.'
          : 'Mã sẽ dùng được ở POS nếu đang trong thời gian áp dụng và còn lượt.'}
        confirmText={confirm?.trangThai ? 'Tắt' : 'Bật'} />

      <Toast toast={toast} />
    </div>
  );
}
