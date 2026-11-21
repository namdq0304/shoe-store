import { useEffect, useState } from 'react';
import ModalShell from '../modals/ModalShell';
import AddressFields, { emptyAddress, formatAddress, validateAddress } from './AddressForm';
import useAddresses from '../../hooks/useAddresses';
import phiVanChuyenApi from '../../../../api/phiVanChuyenApi';

/** Phí ship dự kiến cho 1 đôi tới địa chỉ này (chưa xét freeship) */
function ShipEstimate({ diaChiId }) {
  const [r, setR] = useState(null);
  useEffect(() => {
    let alive = true;
    phiVanChuyenApi.uocTinh({ diaChiId, theoGio: false }).then((x) => alive && setR(x)).catch(() => {});
    return () => { alive = false; };
  }, [diaChiId]);
  if (!r) return null;
  return (
    <p className="text-[11px] text-slate-500">
      🚚 Phí ship dự kiến: <b className="text-slate-700">{Number(r.phiGoc).toLocaleString('vi-VN')}₫</b> · {r.moTa} · {r.thoiGianDuKien}
      {Number(r.nguongMienPhi) > 0 && <span className="text-emerald-600"> · Freeship đơn từ {Number(r.nguongMienPhi).toLocaleString('vi-VN')}₫</span>}
    </p>
  );
}

const MAX = 10;

/** Tab "Sổ Địa Chỉ" trong trang tài khoản khách hàng. */
export default function AddressBookTab({ session }) {
  const { addresses, loading, error, reload, save, remove, setDefault } = useAddresses(!!session);
  const [editing, setEditing] = useState(null); // null | { id?, form }
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null); // { ok, text }

  const flash = (ok, text) => { setMessage({ ok, text }); setTimeout(() => setMessage(null), 3000); };

  const openAdd = () => { setErrors({}); setEditing({ form: { ...emptyAddress(session), macDinh: addresses.length === 0 } }); };
  const openEdit = (a) => {
    setErrors({});
    setEditing({ id: a.id, form: {
      nguoiNhan: a.nguoiNhan, sdt: a.sdt, tinhThanh: a.tinhThanh || '', quanHuyen: a.quanHuyen || '',
      phuongXa: a.phuongXa || '', diaChiChiTiet: a.diaChiChiTiet || '', macDinh: a.macDinh,
    } });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const er = validateAddress(editing.form);
    setErrors(er);
    if (Object.keys(er).length) return;
    setSaving(true);
    try {
      await save(editing.id, editing.form);
      flash(true, editing.id ? 'Đã cập nhật địa chỉ!' : 'Đã thêm địa chỉ mới!');
      setEditing(null);
    } catch (err) {
      if (err?.data?.errors) setErrors(err.data.errors);
      flash(false, err.message || 'Lưu địa chỉ thất bại!');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (a) => {
    if (!window.confirm(`Xóa địa chỉ "${formatAddress(a)}"?`)) return;
    try { await remove(a.id); flash(true, 'Đã xóa địa chỉ!'); }
    catch (err) { flash(false, err.message || 'Xóa thất bại!'); }
  };

  const handleDefault = async (a) => {
    try { await setDefault(a.id); flash(true, 'Đã đặt làm địa chỉ mặc định!'); }
    catch (err) { flash(false, err.message || 'Thao tác thất bại!'); }
  };

  if (!session) {
    return <div className="bg-white border border-slate-200 rounded-2xl p-6 text-xs text-slate-500">Vui lòng đăng nhập để quản lý sổ địa chỉ.</div>;
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-black text-sm uppercase text-slate-900">Sổ Địa Chỉ Nhận Hàng</h3>
          <p className="text-slate-500 mt-0.5">Lưu tối đa {MAX} địa chỉ để chọn nhanh khi đặt hàng.</p>
        </div>
        <button onClick={openAdd} disabled={addresses.length >= MAX}
          className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition disabled:opacity-50 disabled:cursor-not-allowed shrink-0">
          + Thêm địa chỉ
        </button>
      </div>

      {message && (
        <div role="status" className={`p-3 rounded-xl border ${message.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-red-50 border-red-200 text-red-600'}`}>
          {message.text}
        </div>
      )}

      {loading && addresses.length === 0 ? (
        <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="h-24 rounded-2xl bg-slate-100 animate-pulse" />)}</div>
      ) : error ? (
        <div className="bg-white border border-red-200 rounded-2xl p-6 text-center text-red-600 space-y-2">
          <p>{error}</p>
          <button onClick={reload} className="font-bold underline">Thử lại</button>
        </div>
      ) : addresses.length === 0 ? (
        <div className="py-12 text-center text-slate-400 bg-white rounded-2xl border border-dashed border-slate-300">
          Bạn chưa lưu địa chỉ nào. Bấm <b>“+ Thêm địa chỉ”</b> để bắt đầu.
        </div>
      ) : (
        <ul className="space-y-3">
          {addresses.map((a) => (
            <li key={a.id} className={`bg-white border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${a.macDinh ? 'border-indigo-300 ring-1 ring-indigo-100' : 'border-slate-200'}`}>
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-black text-slate-900">{a.nguoiNhan}</span>
                  <span className="text-slate-300">|</span>
                  <span className="text-slate-600">{a.sdt}</span>
                  {a.macDinh && <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-200 text-[10px] font-bold">Mặc định</span>}
                </div>
                <p className="text-slate-600 break-words">{formatAddress(a)}</p>
                <ShipEstimate diaChiId={a.id} key={`${a.id}-${a.tinhThanh}-${a.phuongXa}`} />
              </div>
              <div className="flex items-center gap-3 shrink-0 font-bold">
                <button onClick={() => openEdit(a)} className="text-indigo-600 hover:underline">Sửa</button>
                {!a.macDinh && <button onClick={() => handleDefault(a)} className="text-slate-600 hover:underline">Đặt mặc định</button>}
                <button onClick={() => handleDelete(a)} className="text-red-500 hover:underline">Xóa</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <ModalShell onClose={() => !saving && setEditing(null)} maxWidth="max-w-lg">
          <form onSubmit={handleSave} noValidate className="space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-black text-sm uppercase text-slate-900">{editing.id ? 'Sửa địa chỉ' : 'Thêm địa chỉ mới'}</h3>
              <button type="button" onClick={() => setEditing(null)} aria-label="Đóng" className="text-slate-400 hover:text-slate-700 font-bold">✕</button>
            </div>
            <AddressFields value={editing.form} errors={errors} idPrefix="book"
              onChange={(form) => { setEditing((x) => ({ ...x, form })); setErrors({}); }} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600 hover:bg-slate-50">Hủy</button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold disabled:opacity-50">
                {saving ? 'Đang lưu...' : 'Lưu địa chỉ'}
              </button>
            </div>
          </form>
        </ModalShell>
      )}
    </div>
  );
}
