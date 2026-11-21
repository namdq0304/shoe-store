import { useCallback, useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import chiTietSanPhamApi from '../api/chiTietSanPhamApi';
import danhMucApi from '../api/danhMucApi';
import thuongHieuApi from '../api/thuongHieuApi';
import mauSacApi from '../api/mauSacApi';
import kichThuocApi from '../api/kichThuocApi';
import Pagination from './Pagination';
import { toSrc } from './customer/utils';

const fmt = (v) => (v != null ? Number(v).toLocaleString('vi-VN') + '₫' : '—');
const errMsg = (e, fb) => e?.response?.data?.message || e?.message || fb;
const selCls = 'bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#c6f500]';
const cellInput = 'bg-white border border-slate-300 rounded-lg px-2 py-1 text-right text-slate-900 focus:outline-none focus:border-[#c6f500]';

const EMPTY_FILTER = {
  q: '', danhMucId: '', thuongHieuId: '', mauSacId: '', kichThuocId: '', tonKho: '',
  giaMin: '', giaMax: '', chuaCoGia: false, sort: 'moi_nhat',
};
const TON_KHO = [
  { id: '', label: 'Tất cả' },
  { id: 'het', label: 'Hết hàng' },
  { id: 'sap_het', label: 'Sắp hết' },
  { id: 'con', label: 'Còn hàng' },
];
const SORTS = [
  { id: 'moi_nhat', label: 'Mới thêm' },
  { id: 'ton_tang', label: 'Tồn kho tăng dần' },
  { id: 'ton_giam', label: 'Tồn kho giảm dần' },
  { id: 'gia_tang', label: 'Giá bán tăng dần' },
  { id: 'gia_giam', label: 'Giá bán giảm dần' },
  { id: 'ten', label: 'Tên sản phẩm A→Z' },
];

/**
 * Quản lý biến thể (màu × size) của MỌI sản phẩm trên 1 màn: lọc theo sản phẩm / danh mục / hãng /
 * màu / size / tình trạng kho / khoảng giá; sửa nhanh tồn kho, giá nhập, giá bán ngay trên dòng.
 */
export default function AdminBienThe({ isAdmin }) {
  const [filter, setFilter] = useState(EMPTY_FILTER);
  const [qDebounced, setQDebounced] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState({ content: [], totalPages: 0, totalElements: 0, tongQuan: null });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [opt, setOpt] = useState({ danhMucs: [], brands: [], colors: [], sizes: [] });
  const [editId, setEditId] = useState(null);
  const [edit, setEdit] = useState({ soLuong: '', giaNhap: '', giaBan: '' });
  const [saving, setSaving] = useState(false);

  // Danh sách cho các ô lọc
  useEffect(() => {
    Promise.allSettled([danhMucApi.getAll(), thuongHieuApi.getAll(), mauSacApi.getAll(), kichThuocApi.getAll()])
      .then(([d, b, c, s]) => setOpt({
        danhMucs: d.status === 'fulfilled' && Array.isArray(d.value) ? d.value : [],
        brands: b.status === 'fulfilled' && Array.isArray(b.value) ? b.value : [],
        colors: c.status === 'fulfilled' && Array.isArray(c.value) ? c.value : [],
        sizes: s.status === 'fulfilled' && Array.isArray(s.value)
          ? [...s.value].sort((x, y) => parseFloat(x.tenKichThuoc) - parseFloat(y.tenKichThuoc)) : [],
      }));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { setQDebounced(filter.q.trim()); setPage(0); }, 400);
    return () => clearTimeout(t);
  }, [filter.q]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const f = filter;
      const params = {
        q: qDebounced, page, size: pageSize, sort: f.sort,
        danhMucId: f.danhMucId || undefined, thuongHieuId: f.thuongHieuId || undefined,
        mauSacId: f.mauSacId || undefined, kichThuocId: f.kichThuocId || undefined,
        tonKho: f.tonKho || undefined, giaMin: f.giaMin || undefined, giaMax: f.giaMax || undefined,
        chuaCoGia: f.chuaCoGia || undefined, conBan: true,
      };
      const res = await axiosClient.get('/chi-tiet-san-pham/quan-ly', { params });
      setData({
        content: Array.isArray(res?.content) ? res.content : [],
        totalPages: res?.totalPages ?? 0,
        totalElements: res?.totalElements ?? 0,
        tongQuan: res?.tongQuan || null,
      });
    } catch (e) {
      setError(errMsg(e, 'Không tải được danh sách biến thể!'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qDebounced, page, pageSize, filter.danhMucId, filter.thuongHieuId, filter.mauSacId, filter.kichThuocId,
      filter.tonKho, filter.giaMin, filter.giaMax, filter.chuaCoGia, filter.sort]);
  useEffect(() => { load(); }, [load]);

  const setF = (k, v) => { setFilter((f) => ({ ...f, [k]: v })); if (k !== 'q') setPage(0); };
  const coLoc = JSON.stringify({ ...filter, sort: 'moi_nhat' }) !== JSON.stringify(EMPTY_FILTER);

  // ── Sửa nhanh trên dòng ──
  const startEdit = (r) => {
    setEditId(r.id);
    setEdit({ soLuong: String(r.soLuong ?? 0), giaNhap: r.giaNhap != null ? String(r.giaNhap) : '', giaBan: r.giaBan != null ? String(r.giaBan) : '' });
  };
  const saveEdit = async (r) => {
    const sl = Number(edit.soLuong);
    if (edit.soLuong === '' || !Number.isInteger(sl) || sl < 0) return setError('Số lượng phải là số nguyên ≥ 0');
    const ban = edit.giaBan === '' ? null : Number(edit.giaBan);
    const nhap = isAdmin ? (edit.giaNhap === '' ? null : Number(edit.giaNhap)) : r.giaNhap;
    if (ban == null || isNaN(ban) || ban <= 0) return setError('Giá bán phải lớn hơn 0');
    if (nhap != null && (isNaN(nhap) || nhap < 0)) return setError('Giá nhập không hợp lệ');
    if (nhap != null && nhap > ban) return setError('Giá nhập không được lớn hơn giá bán');
    const doiGia = ban !== (r.giaBan == null ? null : Number(r.giaBan)) || (isAdmin && nhap !== (r.giaNhap == null ? null : Number(r.giaNhap)));
    let lyDo = null;
    if (doiGia) {
      lyDo = window.prompt('Lý do đổi giá (lưu vào lịch sử giá):', 'Điều chỉnh giá');
      if (lyDo === null) return;
    }
    setSaving(true); setError('');
    try {
      await chiTietSanPhamApi.update(r.id, { soLuong: sl, giaBan: ban, giaNhap: nhap, lyDo });
      setEditId(null);
      setNotice(`Đã cập nhật ${r.maChiTiet}`);
      await load();
    } catch (e) {
      setError(errMsg(e, 'Cập nhật thất bại!'));
    } finally {
      setSaving(false);
    }
  };

  const tq = data.tongQuan;
  const card = (label, value, sub, onClick, active, cls = 'text-slate-900') => (
    <button type="button" onClick={onClick} disabled={!onClick}
      className={`text-left bg-white border rounded-2xl p-4 transition ${active ? 'border-[#c6f500] ring-2 ring-[#c6f500]/40' : 'border-slate-200'} ${onClick ? 'hover:border-slate-300' : 'cursor-default'}`}>
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`text-2xl font-black ${cls}`}>{value}</div>
      {sub && <div className="text-[11px] text-slate-500">{sub}</div>}
    </button>
  );
  const cols = isAdmin ? 10 : 9;

  return (
    <div className="space-y-5">
      <div className="pb-3 border-b border-slate-200">
        <h2 className="text-lg font-black uppercase text-slate-900">Quản Lý Biến Thể</h2>
        <p className="text-xs text-slate-500 mt-0.5">Mọi biến thể (màu × size) của sản phẩm đang bán — lọc, xem tồn kho và sửa nhanh giá / số lượng.</p>
      </div>

      {/* Tổng quan kho — bấm để lọc */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {card('Tổng biến thể', tq ? tq.tongBienThe : '…', null, () => setF('tonKho', ''), filter.tonKho === '')}
        {card('Hết hàng', tq ? tq.hetHang : '…', 'Bấm để lọc', () => setF('tonKho', 'het'), filter.tonKho === 'het', 'text-red-600')}
        {card(`Sắp hết (≤ ${tq?.nguongSapHet ?? 5})`, tq ? tq.sapHet : '…', 'Bấm để lọc', () => setF('tonKho', 'sap_het'), filter.tonKho === 'sap_het', 'text-amber-600')}
        {card('Tổng tồn kho', tq ? `${Number(tq.tongTon).toLocaleString('vi-VN')} đôi` : '…', null, null, false)}
        {isAdmin && card('Giá trị tồn (giá nhập)', tq ? fmt(tq.giaTriTonTheoGiaNhap) : '…', null, null, false, 'text-sky-700')}
      </div>

      {/* Bộ lọc */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-2">
          <input value={filter.q} onChange={(e) => setF('q', e.target.value)}
            placeholder="🔍 Tìm tên sản phẩm, mã sản phẩm hoặc mã biến thể..."
            className={`${selCls} flex-1`} />
          <select value={filter.sort} onChange={(e) => setF('sort', e.target.value)} className={selCls} aria-label="Sắp xếp">
            {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <button onClick={load} disabled={loading} title="Tải lại"
            className="px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-300 text-xs font-bold rounded-xl disabled:opacity-50">{loading ? '⏳' : '🔄'}</button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <select value={filter.danhMucId} onChange={(e) => setF('danhMucId', e.target.value)} className={selCls}>
            <option value="">Tất cả danh mục</option>
            {opt.danhMucs.map((d) => <option key={d.id} value={d.id}>{d.tenDanhMuc}</option>)}
          </select>
          <select value={filter.thuongHieuId} onChange={(e) => setF('thuongHieuId', e.target.value)} className={selCls}>
            <option value="">Tất cả thương hiệu</option>
            {opt.brands.map((b) => <option key={b.id} value={b.id}>{b.tenThuongHieu}</option>)}
          </select>
          <select value={filter.mauSacId} onChange={(e) => setF('mauSacId', e.target.value)} className={selCls}>
            <option value="">Tất cả màu</option>
            {opt.colors.map((c) => <option key={c.id} value={c.id}>{c.tenMau}</option>)}
          </select>
          <select value={filter.kichThuocId} onChange={(e) => setF('kichThuocId', e.target.value)} className={selCls}>
            <option value="">Tất cả size</option>
            {opt.sizes.map((s) => <option key={s.id} value={s.id}>Size {s.tenKichThuoc}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-slate-50 border border-slate-200 rounded-xl p-1">
            {TON_KHO.map((t) => (
              <button key={t.id} onClick={() => setF('tonKho', t.id)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${filter.tonKho === t.id ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900'}`}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span>Giá bán</span>
            <input type="number" min="0" value={filter.giaMin} onChange={(e) => setF('giaMin', e.target.value)} placeholder="từ" className={`${selCls} w-28`} />
            <span>–</span>
            <input type="number" min="0" value={filter.giaMax} onChange={(e) => setF('giaMax', e.target.value)} placeholder="đến" className={`${selCls} w-28`} />
          </div>
          <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
            <input type="checkbox" checked={filter.chuaCoGia} onChange={(e) => setF('chuaCoGia', e.target.checked)} className="w-4 h-4 accent-lime-600" />
            Thiếu giá nhập / giá bán
          </label>
          <span className="flex-1" />
          {coLoc && (
            <button onClick={() => { setFilter(EMPTY_FILTER); setPage(0); }} className="text-xs font-bold text-indigo-600 hover:underline">Xoá lọc</button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 text-xs flex gap-2">
          ⚠️ <span className="flex-1">{error}</span>
          <button onClick={() => setError('')} className="font-bold">✕</button>
        </div>
      )}
      {notice && (
        <div className="p-2.5 rounded-xl bg-[#c6f500]/10 border border-[#c6f500]/40 text-lime-700 text-xs flex gap-2">
          <span className="flex-1">✔ {notice}</span>
          <button onClick={() => setNotice('')} className="font-bold">✕</button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wide">
            <tr>
              <th className="px-3 py-3 font-bold">Sản phẩm</th>
              <th className="px-3 py-3 font-bold">Mã biến thể</th>
              <th className="px-3 py-3 font-bold">Màu</th>
              <th className="px-3 py-3 font-bold text-center">Size</th>
              <th className="px-3 py-3 font-bold text-center">Tồn kho</th>
              {isAdmin && <th className="px-3 py-3 font-bold text-right">Giá nhập</th>}
              <th className="px-3 py-3 font-bold text-right">Giá bán</th>
              <th className="px-3 py-3 font-bold text-right">Khách trả</th>
              <th className="px-3 py-3 font-bold text-right">Lãi / đôi</th>
              <th className="px-3 py-3 font-bold text-center">Sửa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && data.content.length === 0 && (
              <tr><td colSpan={cols} className="px-4 py-10 text-center text-slate-500">Đang tải...</td></tr>
            )}
            {!loading && data.content.length === 0 && (
              <tr><td colSpan={cols} className="px-4 py-10 text-center text-slate-500">Không có biến thể phù hợp bộ lọc.</td></tr>
            )}
            {data.content.map((r) => {
              const editing = editId === r.id;
              const khachTra = r.giaSale ?? r.giaBan;
              const lai = isAdmin && khachTra != null && r.giaNhap != null ? Number(khachTra) - Number(r.giaNhap) : null;
              return (
                <tr key={r.id} className="hover:bg-slate-50/50">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2 min-w-[200px]">
                      {r.urlAnh
                        ? <img src={toSrc(r.urlAnh)} alt="" className="w-10 h-10 rounded-lg object-cover bg-slate-50 shrink-0" />
                        : <div className="w-10 h-10 rounded-lg bg-slate-50 flex items-center justify-center shrink-0">👟</div>}
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 line-clamp-1">{r.tenSanPham}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{r.maSanPham}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-500 whitespace-nowrap">{r.maChiTiet}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <span className="inline-block w-2.5 h-2.5 rounded-full mr-1.5 align-middle border border-slate-300" style={{ background: r.maHex || '#888' }} />
                    {r.tenMau}
                  </td>
                  <td className="px-3 py-2 text-center font-bold text-slate-900">{r.tenKichThuoc}</td>
                  <td className="px-3 py-2 text-center">
                    {editing ? (
                      <input type="number" min="0" autoFocus value={edit.soLuong} onChange={(e) => setEdit({ ...edit, soLuong: e.target.value })}
                        className={`${cellInput} w-16 text-center`} />
                    ) : (
                      <span className={`px-2 py-0.5 rounded-lg font-black ${
                        r.soLuong === 0 ? 'bg-red-500/15 text-red-600'
                          : r.soLuong <= (tq?.nguongSapHet ?? 5) ? 'bg-amber-400/15 text-amber-600'
                            : 'bg-[#c6f500]/15 text-lime-700'}`}>{r.soLuong}</span>
                    )}
                  </td>
                  {isAdmin && (
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      {editing
                        ? <input type="number" min="0" value={edit.giaNhap} onChange={(e) => setEdit({ ...edit, giaNhap: e.target.value })} className={`${cellInput} w-28`} />
                        : <span className={r.giaNhap == null ? 'text-red-500 font-bold' : 'text-sky-700'}>{r.giaNhap == null ? 'Chưa có' : fmt(r.giaNhap)}</span>}
                    </td>
                  )}
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {editing
                      ? <input type="number" min="0" value={edit.giaBan} onChange={(e) => setEdit({ ...edit, giaBan: e.target.value })}
                          onKeyDown={(e) => e.key === 'Enter' && saveEdit(r)} className={`${cellInput} w-28`} />
                      : <span className={r.giaBan == null ? 'text-red-500 font-bold' : 'font-bold text-slate-800'}>{r.giaBan == null ? 'Chưa có' : fmt(r.giaBan)}</span>}
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {r.giaSale != null ? (
                      <span title={r.tenSale || ''}>
                        <span className="font-black text-red-600">{fmt(r.giaSale)}</span>
                        <span className="block text-[10px] text-red-400">🏷️ {r.tenSale}</span>
                      </span>
                    ) : <span className="text-slate-400">{fmt(r.giaBan)}</span>}
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {lai == null ? <span className="text-slate-300">—</span>
                      : <span className={lai < 0 ? 'text-red-600 font-bold' : 'text-emerald-700'}>{fmt(lai)}</span>}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex justify-center gap-1">
                      {editing ? (
                        <>
                          <button disabled={saving} onClick={() => saveEdit(r)} className="px-2.5 py-1 bg-[#c6f500] text-black text-[10px] font-black rounded-lg disabled:opacity-50">💾</button>
                          <button disabled={saving} onClick={() => setEditId(null)} className="px-2.5 py-1 bg-slate-100 text-slate-700 text-[10px] font-bold rounded-lg">Hủy</button>
                        </>
                      ) : (
                        <button disabled={!isAdmin || saving} onClick={() => startEdit(r)} title={isAdmin ? 'Sửa nhanh' : 'Chỉ admin được sửa'}
                          className="px-2.5 py-1 bg-slate-50 hover:bg-[#c6f500]/10 border border-slate-300 text-lime-700 text-[10px] font-bold rounded-lg disabled:opacity-40">✏️</button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {data.totalElements > 0 && (
        <>
          <p className="text-[11px] text-slate-400 text-right">{data.totalElements} biến thể</p>
          <Pagination page={page} totalPages={data.totalPages} pageSize={pageSize} loading={loading}
            onPage={setPage} onPageSize={(n) => { setPageSize(n); setPage(0); }} />
        </>
      )}
    </div>
  );
}
