import { useCallback, useEffect, useMemo, useState } from 'react';
import thuocTinhApi, { KIEU_THUOC_TINH } from '../api/thuocTinhApi';
import danhMucApi from '../api/danhMucApi';

const inputCls =
  'w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#c6f500] transition';
const kieuLabel = (k) => KIEU_THUOC_TINH.find((x) => x.id === k)?.label || k;
const errMsg = (e, fb) => e?.response?.data?.message || e?.message || fb;

const EMPTY_TT = { tenThuocTinh: '', maThuocTinh: '', danhMucId: '', kieu: 'CHON_1', donVi: '', dungDeLoc: true, batBuoc: false, thuTu: '' };
const EMPTY_GT = { giaTri: '', maGiaTri: '', moTa: '', thuTu: '' };

function Modal({ title, onClose, onSave, saving, error, children }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-50 border border-slate-300 rounded-3xl max-w-md w-full shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h3 className="font-black text-sm uppercase text-slate-900">{title}</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold">✕</button>
        </div>
        <div className="p-6 space-y-3 text-xs max-h-[65vh] overflow-y-auto">
          {error && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600">⚠️ {error}</div>}
          {children}
        </div>
        <div className="px-6 pb-6 pt-4 flex gap-3 justify-end border-t border-slate-200">
          <button onClick={onClose} className="px-5 py-2.5 bg-slate-100 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-200">Hủy</button>
          <button onClick={onSave} disabled={saving}
            className="px-6 py-2.5 bg-[#c6f500] hover:bg-[#b0dc00] text-black font-black text-xs rounded-xl shadow disabled:opacity-50">
            {saving ? 'Đang lưu...' : '💾 Lưu'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Label({ children, required }) {
  return (
    <label className="block font-bold text-slate-700 uppercase mb-1.5">
      {children}{required && <span className="text-red-600"> *</span>}
    </label>
  );
}

/**
 * Quản lý thuộc tính theo môn: mỗi môn (danh mục) có bộ thuộc tính riêng + thuộc tính dùng chung.
 * Vd Bóng đá → Loại đinh / mặt sân (TF, FG, IC...), Chạy bộ → Mặt đường, Độ đệm, Drop (mm)...
 */
export default function AdminThuocTinh({ isAdmin }) {
  const [danhMucs, setDanhMucs] = useState([]);
  const [filter, setFilter] = useState('all'); // 'all' | 'chung' | id danh mục
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [ttModal, setTtModal] = useState(null); // { id?, ...form }
  const [gtModal, setGtModal] = useState(null); // { thuocTinh, id?, ...form }
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    danhMucApi.getAll().then((res) => setDanhMucs(Array.isArray(res) ? res : [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await thuocTinhApi.getQuanTri(typeof filter === 'number' ? filter : undefined);
      let list = Array.isArray(res) ? res : [];
      if (filter === 'chung') list = list.filter((t) => t.danhMucId == null);
      setItems(list);
    } catch (e) {
      setError(errMsg(e, 'Không tải được thuộc tính!'));
    } finally {
      setLoading(false);
    }
  }, [filter]);
  useEffect(() => { load(); }, [load]);

  const tenMon = (id) => (id == null ? 'Dùng chung' : danhMucs.find((d) => Number(d.id) === Number(id))?.tenDanhMuc || `#${id}`);
  const counts = useMemo(() => items.length, [items]);

  // ── Thuộc tính ──
  const openTt = (t) => {
    setFormError('');
    setTtModal(t
      ? { id: t.id, tenThuocTinh: t.tenThuocTinh, maThuocTinh: t.maThuocTinh, danhMucId: t.danhMucId ?? '',
          kieu: t.kieu, donVi: t.donVi || '', dungDeLoc: !!t.dungDeLoc, batBuoc: !!t.batBuoc, thuTu: t.thuTu ?? '' }
      : { ...EMPTY_TT, danhMucId: typeof filter === 'number' ? filter : '' });
  };
  const saveTt = async () => {
    const f = ttModal;
    if (!f.tenThuocTinh.trim()) return setFormError('Vui lòng nhập tên thuộc tính!');
    if (!f.maThuocTinh.trim()) return setFormError('Vui lòng nhập mã thuộc tính!');
    setSaving(true); setFormError('');
    try {
      const payload = {
        tenThuocTinh: f.tenThuocTinh.trim(),
        maThuocTinh: f.maThuocTinh.trim(),
        danhMucId: f.danhMucId === '' ? null : Number(f.danhMucId),
        kieu: f.kieu,
        donVi: f.kieu === 'SO' ? f.donVi.trim() || null : null,
        dungDeLoc: f.kieu === 'SO' ? false : f.dungDeLoc,
        batBuoc: f.batBuoc,
        thuTu: f.thuTu === '' ? null : Number(f.thuTu),
      };
      if (f.id) await thuocTinhApi.update(f.id, payload);
      else await thuocTinhApi.create(payload);
      setTtModal(null);
      await load();
    } catch (e) {
      setFormError(errMsg(e, 'Lưu thất bại!'));
    } finally {
      setSaving(false);
    }
  };
  const toggleTt = async (t) => {
    try { await thuocTinhApi.setStatus(t.id, t.trangThai === false); await load(); }
    catch (e) { setError(errMsg(e, 'Đổi trạng thái thất bại!')); }
  };

  // ── Giá trị ──
  const openGt = (thuocTinh, g) => {
    setFormError('');
    setGtModal(g
      ? { thuocTinh, id: g.id, giaTri: g.giaTri, maGiaTri: g.maGiaTri || '', moTa: g.moTa || '', thuTu: g.thuTu ?? '' }
      : { thuocTinh, ...EMPTY_GT });
  };
  const saveGt = async () => {
    const f = gtModal;
    if (!f.giaTri.trim()) return setFormError('Vui lòng nhập giá trị!');
    setSaving(true); setFormError('');
    try {
      const payload = {
        giaTri: f.giaTri.trim(),
        maGiaTri: f.maGiaTri.trim() || null,
        moTa: f.moTa.trim() || null,
        thuTu: f.thuTu === '' ? null : Number(f.thuTu),
      };
      if (f.id) await thuocTinhApi.updateGiaTri(f.id, payload);
      else await thuocTinhApi.createGiaTri(f.thuocTinh.id, payload);
      setGtModal(null);
      await load();
    } catch (e) {
      setFormError(errMsg(e, 'Lưu thất bại!'));
    } finally {
      setSaving(false);
    }
  };
  const toggleGt = async (g) => {
    try { await thuocTinhApi.setGiaTriStatus(g.id, g.trangThai === false); await load(); }
    catch (e) { setError(errMsg(e, 'Đổi trạng thái thất bại!')); }
  };

  const chip = (active) =>
    `px-3 py-1.5 rounded-xl text-xs font-bold transition ${
      active ? 'bg-slate-900 text-white' : 'bg-slate-50 border border-slate-200 text-slate-500 hover:text-slate-900'
    }`;

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500">
        Mỗi môn có bộ thuộc tính riêng (vd Bóng đá: loại đinh / mặt sân; Chạy bộ: mặt đường, độ đệm, drop).
        Thuộc tính <b>dùng chung</b> áp dụng cho mọi môn. Thuộc tính bật “Dùng để lọc” sẽ hiện trong bộ lọc web khách.
      </p>

      {/* Lọc theo môn */}
      <div className="flex flex-wrap gap-2 items-center">
        <button className={chip(filter === 'all')} onClick={() => setFilter('all')}>Tất cả</button>
        <button className={chip(filter === 'chung')} onClick={() => setFilter('chung')}>Dùng chung</button>
        {danhMucs.map((d) => (
          <button key={d.id} className={chip(filter === Number(d.id))} onClick={() => setFilter(Number(d.id))}>
            {d.tenDanhMuc}
          </button>
        ))}
        <span className="flex-1" />
        <button onClick={load} disabled={loading} title="Tải lại"
          className="px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-300 text-xs font-bold rounded-xl disabled:opacity-50">
          {loading ? '⏳' : '🔄'}
        </button>
        {isAdmin && (
          <button onClick={() => openTt(null)}
            className="px-4 py-2 bg-[#c6f500] hover:bg-[#b0dc00] text-black text-xs font-black rounded-xl shadow">
            ＋ Thêm thuộc tính
          </button>
        )}
      </div>
      {typeof filter === 'number' && (
        <p className="text-[11px] text-slate-400">Đang xem thuộc tính riêng của môn này + thuộc tính dùng chung.</p>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 text-xs flex gap-2">
          ⚠️ <span className="flex-1">{error}</span>
          <button onClick={() => setError('')} className="font-bold">✕</button>
        </div>
      )}

      {!loading && counts === 0 && (
        <div className="py-12 text-center text-xs text-slate-500 bg-white border border-slate-200 rounded-2xl">Chưa có thuộc tính nào.</div>
      )}

      <div className="space-y-3">
        {items.map((t) => {
          const off = t.trangThai === false;
          return (
            <div key={t.id} className={`bg-white border rounded-2xl p-4 text-xs ${off ? 'border-slate-200 opacity-60' : 'border-slate-200'}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-black text-sm text-slate-900">{t.tenThuocTinh}</span>
                <span className="font-mono text-lime-700">{t.maThuocTinh}</span>
                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                  t.danhMucId == null ? 'bg-violet-50 text-violet-700 border-violet-200' : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                }`}>{tenMon(t.danhMucId)}</span>
                <span className="px-2 py-0.5 rounded-full bg-slate-50 border border-slate-200 text-[10px] text-slate-600">
                  {kieuLabel(t.kieu)}{t.donVi ? ` (${t.donVi})` : ''}
                </span>
                {t.dungDeLoc && <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">Dùng để lọc</span>}
                {t.batBuoc && <span className="px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-[10px] font-bold text-red-600">Bắt buộc</span>}
                {off && <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-500">Đã ngừng dùng</span>}
                <span className="flex-1" />
                {isAdmin && (
                  <>
                    <button onClick={() => openTt(t)}
                      className="px-3 py-1.5 bg-slate-50 border border-slate-300 hover:border-[#c6f500] text-lime-700 text-[10px] font-bold rounded-lg">✏️ Sửa</button>
                    <button onClick={() => toggleTt(t)}
                      className="px-3 py-1.5 bg-slate-50 border border-slate-300 text-slate-600 text-[10px] font-bold rounded-lg">
                      {off ? 'Bật lại' : 'Ngừng dùng'}
                    </button>
                  </>
                )}
              </div>

              {t.kieu === 'SO' ? (
                <p className="mt-2 text-[11px] text-slate-500">Nhập số khi thêm sản phẩm{t.donVi ? ` (đơn vị ${t.donVi})` : ''}.</p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(t.giaTris || []).map((g) => {
                    const gOff = g.trangThai === false;
                    return (
                      <span key={g.id} title={g.moTa || ''}
                        className={`inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-lg border text-[11px] ${
                          gOff ? 'bg-slate-50 border-dashed border-slate-300 text-slate-400 line-through' : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}>
                        {g.giaTri}
                        {isAdmin && (
                          <>
                            <button onClick={() => openGt(t, g)} title="Sửa" className="px-1 hover:text-lime-700">✏️</button>
                            <button onClick={() => toggleGt(g)} title={gOff ? 'Bật lại' : 'Ngừng dùng'} className="px-1 hover:text-red-600">
                              {gOff ? '↺' : '✕'}
                            </button>
                          </>
                        )}
                      </span>
                    );
                  })}
                  {(t.giaTris || []).length === 0 && <span className="text-[11px] text-slate-400">Chưa có giá trị.</span>}
                  {isAdmin && (
                    <button onClick={() => openGt(t, null)}
                      className="px-2.5 py-1 rounded-lg border border-dashed border-slate-300 text-[11px] font-bold text-slate-500 hover:border-[#c6f500] hover:text-lime-700">
                      ＋ Thêm giá trị
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {ttModal && (
        <Modal title={ttModal.id ? '✏️ Sửa thuộc tính' : '➕ Thêm thuộc tính'} onClose={() => setTtModal(null)}
          onSave={saveTt} saving={saving} error={formError}>
          <div>
            <Label required>Tên thuộc tính</Label>
            <input autoFocus value={ttModal.tenThuocTinh} placeholder="Loại đinh / mặt sân, Độ đệm..."
              onChange={(e) => setTtModal({ ...ttModal, tenThuocTinh: e.target.value })} className={inputCls} />
          </div>
          <div>
            <Label required>Mã</Label>
            <input value={ttModal.maThuocTinh} placeholder="BD_MAT_SAN, CB_DEM..." maxLength={30}
              onChange={(e) => setTtModal({ ...ttModal, maThuocTinh: e.target.value.toUpperCase() })} className={`${inputCls} font-mono`} />
          </div>
          <div>
            <Label>Môn áp dụng</Label>
            <select value={ttModal.danhMucId} onChange={(e) => setTtModal({ ...ttModal, danhMucId: e.target.value })} className={inputCls}>
              <option value="">Dùng chung mọi môn</option>
              {danhMucs.map((d) => <option key={d.id} value={d.id}>{d.tenDanhMuc}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Kiểu</Label>
              <select value={ttModal.kieu} onChange={(e) => setTtModal({ ...ttModal, kieu: e.target.value })} className={inputCls}>
                {KIEU_THUOC_TINH.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
              </select>
            </div>
            {ttModal.kieu === 'SO' ? (
              <div>
                <Label>Đơn vị</Label>
                <input value={ttModal.donVi} placeholder="mm, g..." maxLength={20}
                  onChange={(e) => setTtModal({ ...ttModal, donVi: e.target.value })} className={inputCls} />
              </div>
            ) : (
              <div>
                <Label>Thứ tự</Label>
                <input type="number" value={ttModal.thuTu} placeholder="1, 2, 3..."
                  onChange={(e) => setTtModal({ ...ttModal, thuTu: e.target.value })} className={inputCls} />
              </div>
            )}
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" disabled={ttModal.kieu === 'SO'} checked={ttModal.kieu !== 'SO' && ttModal.dungDeLoc}
              onChange={(e) => setTtModal({ ...ttModal, dungDeLoc: e.target.checked })} className="w-4 h-4 accent-lime-600" />
            <span>Dùng để lọc ở web khách {ttModal.kieu === 'SO' && <i className="text-slate-400">(kiểu số không lọc)</i>}</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={ttModal.batBuoc}
              onChange={(e) => setTtModal({ ...ttModal, batBuoc: e.target.checked })} className="w-4 h-4 accent-lime-600" />
            <span>Bắt buộc nhập khi thêm / sửa sản phẩm</span>
          </label>
          {ttModal.id && <p className="text-[10px] text-slate-400">Thuộc tính đã có sản phẩm dùng thì không đổi được kiểu và môn.</p>}
        </Modal>
      )}

      {gtModal && (
        <Modal title={`${gtModal.id ? '✏️ Sửa' : '➕ Thêm'} giá trị — ${gtModal.thuocTinh.tenThuocTinh}`}
          onClose={() => setGtModal(null)} onSave={saveGt} saving={saving} error={formError}>
          <div>
            <Label required>Giá trị</Label>
            <input autoFocus value={gtModal.giaTri} placeholder="TF – Sân cỏ nhân tạo"
              onChange={(e) => setGtModal({ ...gtModal, giaTri: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Mã</Label>
              <input value={gtModal.maGiaTri} placeholder="TF" maxLength={30}
                onChange={(e) => setGtModal({ ...gtModal, maGiaTri: e.target.value.toUpperCase() })} className={`${inputCls} font-mono`} />
            </div>
            <div>
              <Label>Thứ tự</Label>
              <input type="number" value={gtModal.thuTu}
                onChange={(e) => setGtModal({ ...gtModal, thuTu: e.target.value })} className={inputCls} />
            </div>
          </div>
          <div>
            <Label>Mô tả (hiện khi khách rê chuột)</Label>
            <textarea rows={2} value={gtModal.moTa} maxLength={255} placeholder="Đinh dăm cao su, phổ biến cho sân 5-7 người"
              onChange={(e) => setGtModal({ ...gtModal, moTa: e.target.value })} className={`${inputCls} resize-none`} />
          </div>
        </Modal>
      )}
    </div>
  );
}
