import axiosClient from '../api/axiosClient';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import hoaDonApi from '../api/hoaDonApi';
import OrderTimeline from './OrderTimeline';
import { useConfirm } from './ConfirmDialog';
import { toSrc } from './customer/utils';

const money = (value) => Number(value || 0).toLocaleString('vi-VN') + ' ₫';
const dateText = (value) => value ? new Date(value).toLocaleString('vi-VN') : '—';
const STATUS = {
  0: { label: 'Chờ thanh toán', cls: 'bg-amber-50 text-amber-700' },
  1: { label: 'Đã thanh toán', cls: 'bg-emerald-50 text-emerald-700' },
  2: { label: 'Đang chuẩn bị', cls: 'bg-blue-50 text-blue-700' },
  3: { label: 'Đang giao', cls: 'bg-violet-50 text-violet-700' },
  4: { label: 'Giao thất bại - Hoàn hàng', cls: 'bg-orange-50 text-orange-700' },
  5: { label: 'Hoàn thành', cls: 'bg-green-50 text-green-700' },
  6: { label: 'Đã hủy', cls: 'bg-slate-100 text-slate-600' },
  7: { label: 'Chờ xác nhận', cls: 'bg-rose-50 text-rose-700' },
  8: { label: 'Giao thất bại - Không hoàn hàng', cls: 'bg-red-50 text-red-700' },
};

/** Bước xử lý đơn online (khớp ONLINE_TIEP_THEO ở HoaDonService): trạng thái hiện tại → các nút */
const ONLINE_ACTIONS = {
  7: [{ to: 2, label: '✔ Xác nhận đơn', primary: true }],
  2: [{ to: 3, label: '🚚 Bàn giao vận chuyển', primary: true }],
  3: [
    { to: 5, label: '✅ Hoàn thành đơn', primary: true }, // hoàn thành = mặc định đã thu đủ tiền (server tự ghi nhận COD)
    { to: 4, label: '⚠️ Giao thất bại - Hoàn hàng' },      // trạng thái cuối: cộng lại tồn kho, không thao tác tiếp
    { to: 8, label: '❌ Giao thất bại - Không hoàn hàng' }, // trạng thái cuối: KHÔNG cộng lại tồn kho (hàng mất/hư)
  ],
};
/** Trạng thái kết thúc — không hủy / chuyển tiếp được nữa */
const KET_THUC = [4, 5, 6, 8];
/** Không cho hủy: đã kết thúc hoặc đơn đang giao (đã bàn giao vận chuyển) */
const khongDuocHuy = (x) => KET_THUC.includes(trangThaiHienThi(x)) || x?.trangThai === 3;
const lyDoKhongHuy = (x) => trangThaiHienThi(x) === 5 ? 'Hóa đơn đã hoàn thành — không thể hủy'
  : x?.trangThai === 4 ? 'Đơn đã giao thất bại & hoàn hàng — không thể hủy'
  : x?.trangThai === 8 ? 'Đơn đã giao thất bại (không hoàn hàng) — không thể hủy'
  : x?.trangThai === 3 ? 'Đơn đang giao — không thể hủy. Giao không được thì chọn "Giao thất bại"'
  : undefined;
const isOnline = (x) => x?.loaiHoaDon === 'ONLINE';
/** Đơn có giao hàng: online hoặc bán tại quầy giao về nhà (GIAO_HANG) — cùng luồng 2 → 3 → 5 / 4. */
const isGiaoHang = (x) => x?.loaiHoaDon === 'ONLINE' || x?.loaiHoaDon === 'GIAO_HANG';
/** Hóa đơn tại quầy thanh toán xong lưu trạng thái 3 (quy ước cũ) — hiển thị là Hoàn thành, không phải Đang giao. */
const trangThaiHienThi = (x) => (!isGiaoHang(x) && x?.trangThai === 3 ? 5 : x?.trangThai);

/** onPrintBill(id): tùy chọn — in lại bill K80 (AdminPos truyền vào). */
export default function InvoicePaymentTab({ onPrintBill }) {
  const [invoices, setInvoices] = useState([]);
  const [selected, setSelected] = useState(null);
  const [payments, setPayments] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const { confirm, dialog: confirmDialog, isOpen: confirmOpen } = useConfirm();

  const loadInvoices = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const data = await hoaDonApi.getAll();
      setInvoices(Array.isArray(data) ? data : []);
    } catch (e) { setError(e.message || 'Không tải được danh sách hóa đơn.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const filtered = useMemo(() => invoices.filter((x) => {
    const haystack = `${x.maHoaDon || ''} ${x.tenKhachHang || ''} ${x.tenNguoiNhan || ''} ${x.sdtNguoiNhan || ''}`.toLowerCase();
    const matchesSearch = !search || haystack.includes(search.toLowerCase());
    return matchesSearch && (statusFilter === 'all' || String(trangThaiHienThi(x)) === statusFilter);
  }), [invoices, search, statusFilter]);

  // ── Phân trang (phía client) ──
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  useEffect(() => { setPage(1); }, [search, statusFilter, pageSize]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = useMemo(
    () => filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filtered, currentPage, pageSize],
  );
  // Số trang hiển thị: 1 … (trang hiện tại ±1) … cuối
  const pageNumbers = useMemo(() => {
    const keep = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
    const out = [];
    for (let i = 1; i <= totalPages; i += 1) {
      if (keep.has(i)) out.push(i);
      else if (out[out.length - 1] !== '…') out.push('…');
    }
    return out;
  }, [currentPage, totalPages]);
  const choXacNhan = invoices.filter((x) => x.trangThai === 7).length;

  const openDetail = async (invoice) => {
    setSelected(invoice); setError('');
    try {
      const [detail, history] = await Promise.all([
        hoaDonApi.getById(invoice.id), hoaDonApi.getPayments(invoice.id),
      ]);
      setSelected(detail); setPayments(Array.isArray(history) ? history : []);
    } catch (e) { setError(e.message || 'Không tải được chi tiết hóa đơn.'); }
  };

  const closeDetail = useCallback(() => { setSelected(null); setPayments([]); setShowPay(false); }, []);

  // Esc: đóng modal thanh toán trước (nếu đang mở), sau đó mới đóng modal chi tiết; khóa cuộn trang nền
  useEffect(() => {
    if (!selected) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape' || confirmOpen) return; // đang mở modal xác nhận → Esc chỉ đóng modal đó
      closeDetail();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prevOverflow; };
  }, [selected, closeDetail, confirmOpen]);

  const refreshSelected = async (id) => {
    const [detail, history] = await Promise.all([hoaDonApi.getById(id), hoaDonApi.getPayments(id)]);
    setSelected(detail); setPayments(Array.isArray(history) ? history : []);
    await loadInvoices();
  };

  const cancelInvoice = async () => {
    if (!selected) return;
    const online = isGiaoHang(selected);
    const kq = await confirm({
      tone: 'danger',
      title: 'Hủy hóa đơn',
      message: <>Bạn chắc chắn muốn hủy {isOnline(selected) ? 'đơn online' : online ? 'đơn giao hàng' : 'hóa đơn'} <b className="font-mono text-slate-900">{selected.maHoaDon}</b>?</>,
      warning: online && !isOnline(selected) && Number(selected.daThanhToan || 0) > 0
        ? 'Hàng sẽ được cộng lại vào kho. Khách đã trả tiền tại quầy — nhớ hoàn tiền cho khách. Hóa đơn đã hủy không thể khôi phục.'
        : 'Hàng sẽ được cộng lại vào kho. Hóa đơn đã hủy không thể khôi phục.',
      confirmText: 'Hủy hóa đơn',
      cancelText: 'Không',
      input: online ? { label: 'Lý do hủy', defaultValue: 'Hết hàng / không liên hệ được khách', placeholder: 'Nhập lý do hủy đơn…' } : undefined,
    });
    if (!kq) return;
    const lyDo = online ? (kq.value || (isOnline(selected) ? 'Nhân viên hủy đơn online' : 'Nhân viên hủy đơn giao hàng')) : 'Nhân viên hủy hóa đơn tại quầy';
    setBusy(true); setError('');
    try {
      await hoaDonApi.cancel(selected.id, lyDo);
      setNotice('Đã hủy hóa đơn và cập nhật tồn kho.');
      await refreshSelected(selected.id);
    } catch (e) { setError(e.message || 'Không thể hủy hóa đơn.'); }
    finally { setBusy(false); }
  };

  // Đơn online VietQR: shop đối chiếu app ngân hàng (đúng số tiền + nội dung = mã đơn) rồi xác nhận
  const confirmTransfer = async () => {
    if (!selected) return;
    const kq = await confirm({
      tone: 'success',
      title: 'Xác nhận đã nhận chuyển khoản',
      message: <>Đã nhận <b className="text-slate-900">{money(selected.thanhTien)}</b> chuyển khoản cho đơn <b className="font-mono text-slate-900">{selected.maHoaDon}</b>?</>,
      warning: 'Chỉ xác nhận khi đã thấy giao dịch đúng số tiền và nội dung trong app ngân hàng.',
      confirmText: 'Xác nhận đã nhận',
      input: { label: 'Mã giao dịch ngân hàng', placeholder: 'Có thể để trống', rows: 1 },
    });
    if (!kq) return;
    setBusy(true); setError('');
    try {
      const updated = await axiosClient.post(`/hoa-don/${selected.id}/xac-nhan-chuyen-khoan`, { maGiaoDich: kq.value || null });
      await refreshSelected(updated.id); await loadInvoices();
      setNotice(`Đã xác nhận chuyển khoản đơn ${updated.maHoaDon} — đơn chuyển sang "Chờ xác nhận".`);
    } catch (e) { setError(e.message || 'Xác nhận chuyển khoản thất bại.'); }
    finally { setBusy(false); }
  };

  const changeStatus = async (nextStatus) => {
    if (!selected) return;
    let lyDo = 'Cập nhật từ màn hình quản lý hóa đơn';
    const ma = <b className="font-mono text-slate-900">{selected.maHoaDon}</b>;
    
    // Trạng thái 4: Giao thất bại - Hoàn hàng
    if (Number(nextStatus) === 4) {
      const kq = await confirm({
        tone: 'warning',
        title: 'Giao thất bại - Hoàn hàng',
        message: <>Xác nhận đơn {ma} giao không thành công?</>,
        warning: 'Hàng sẽ được hoàn về kho (cộng lại số lượng) và đơn KHÔNG thao tác được nữa.',
        confirmText: 'Xác nhận giao thất bại',
        input: { label: 'Lý do', defaultValue: 'Khách không nhận hàng / không liên lạc được', placeholder: 'Để trống nếu không muốn ghi lý do' },
      });
      if (!kq) return;
      lyDo = kq.value.slice(0, 255) || null;
    } 
    // Trạng thái 8: Giao thất bại - Không hoàn hàng
    else if (Number(nextStatus) === 8) {
      const kq = await confirm({
        tone: 'danger',
        title: 'Giao thất bại - Không hoàn hàng',
        message: <>Xác nhận đơn {ma} giao thất bại và hàng KHÔNG hoàn lại?</>,
        warning: 'Hàng sẽ KHÔNG được cộng lại vào kho (do mất/hư/khách không trả). Đơn KHÔNG thao tác được nữa.',
        confirmText: 'Xác nhận',
        input: { label: 'Lý do', defaultValue: 'Hàng bị mất/hư trong quá trình giao', placeholder: 'Nhập lý do (bắt buộc)' },
      });
      if (!kq) return;
      lyDo = kq.value.slice(0, 255) || null;
    } 
    else {
      const tu = STATUS[trangThaiHienThi(selected)]?.label || selected.trangThai;
      const den = STATUS[Number(nextStatus)]?.label || nextStatus;
      const kq = await confirm({
        tone: Number(nextStatus) === 5 ? 'success' : 'primary',
        title: 'Chuyển trạng thái đơn',
        message: <>Chuyển đơn {ma} từ <b className="text-slate-900">"{tu}"</b> sang <b className="text-slate-900">"{den}"</b>?</>,
        warning: Number(nextStatus) === 5 ? 'Đơn hoàn thành sẽ không thể hủy hay thay đổi nữa.'
          : Number(nextStatus) === 3 ? 'Đơn đang giao sẽ KHÔNG hủy được nữa.' : undefined,
        confirmText: `Chuyển sang "${den}"`,
      });
      if (!kq) return;
    }
    setBusy(true); setError('');
    try {
      const updated = await hoaDonApi.updateStatus(selected.id, { trangThai: Number(nextStatus), lyDo });
      setSelected(updated); await loadInvoices();
      setNotice(`Đã chuyển ${updated.maHoaDon} sang "${STATUS[trangThaiHienThi(updated)]?.label || updated.trangThai}".`);
    } catch (e) { setError(e.message || 'Cập nhật trạng thái thất bại.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-xs font-bold uppercase tracking-wider text-violet-600">Bán hàng & thu ngân</p><h1 className="mt-1 text-2xl font-bold text-slate-900">Quản lý hóa đơn</h1><p className="mt-1 text-sm text-slate-500">Dữ liệu được tải trực tiếp từ hệ thống.</p></div>
        <button onClick={loadInvoices} disabled={loading} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">↻ Làm mới</button>
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button type="button" onClick={() => setStatusFilter(statusFilter === '7' ? 'all' : '7')}
          className={`rounded-2xl border p-4 text-left transition ${statusFilter === '7' ? 'border-rose-300 bg-rose-50' : 'border-slate-200 bg-white hover:border-rose-200'}`}>
          <p className="text-xs text-slate-500">Đơn online chờ xác nhận</p>
          <p className="mt-1 text-2xl font-bold text-rose-600">{choXacNhan}</p>
          {choXacNhan > 0 && <p className="text-[11px] text-rose-500 mt-0.5">{statusFilter === '7' ? 'Bấm để xem tất cả' : 'Bấm để lọc'}</p>}
        </button>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Tổng hóa đơn</p><p className="mt-1 text-2xl font-bold">{invoices.length}</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Chờ thanh toán</p><p className="mt-1 text-2xl font-bold text-amber-600">{invoices.filter(x => x.trangThai === 0).length}</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Đã thanh toán / hoàn thành</p><p className="mt-1 text-2xl font-bold text-emerald-600">{invoices.filter(x => [1,5].includes(trangThaiHienThi(x))).length}</p></div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row">
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm mã hóa đơn, tên khách, người nhận, SĐT..." className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400" />
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">Tất cả trạng thái</option>{Object.entries(STATUS).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Mã hóa đơn</th><th className="px-4 py-3">Loại</th><th className="px-4 py-3">Khách hàng</th><th className="px-4 py-3">Ngày tạo</th><th className="px-4 py-3 text-right">Tổng tiền</th><th className="px-4 py-3">Trạng thái</th><th className="px-4 py-3">Chi tiết</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan="7" className="p-8 text-center text-slate-500">Đang tải hóa đơn...</td></tr> : paged.length === 0 ? <tr><td colSpan="7" className="p-8 text-center text-slate-500">Không có hóa đơn phù hợp.</td></tr> : paged.map(x => <tr key={x.id} className={`hover:bg-slate-50/70 ${x.trangThai === 7 ? 'bg-rose-50/40' : ''}`}><td className="px-4 py-3 font-mono font-semibold text-violet-700">{x.maHoaDon}</td><td className="px-4 py-3">{isOnline(x) ? <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700">🌐 Online</span> : x.loaiHoaDon === 'GIAO_HANG' ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">🚚 Quầy · Giao</span> : <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">🏪 Tại quầy</span>}</td><td className="px-4 py-3">{x.tenKhachHang || 'Khách vãng lai'}{isOnline(x) && x.tenNguoiNhan && x.tenNguoiNhan !== x.tenKhachHang && <span className="block text-xs text-slate-500">Nhận: {x.tenNguoiNhan}</span>}</td><td className="px-4 py-3 text-slate-500">{dateText(x.ngayTao)}</td><td className="px-4 py-3 text-right font-semibold">{money(x.thanhTien)}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[trangThaiHienThi(x)]?.cls || 'bg-slate-100 text-slate-600'}`}>{STATUS[trangThaiHienThi(x)]?.label || 'Không rõ'}</span></td><td className="px-4 py-3"><button onClick={() => openDetail(x)} className="rounded-lg border border-violet-200 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-50">Xem</button></td></tr>)}
            </tbody>
          </table>
        </div>
        {!loading && filtered.length > 0 && (
          <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-slate-500">
              <span>Hiển thị {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filtered.length)} / {filtered.length} hóa đơn</span>
              <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="rounded-lg border border-slate-200 px-2 py-1 text-sm" aria-label="Số hóa đơn mỗi trang">
                {[10, 20, 50].map((n) => <option key={n} value={n}>{n} / trang</option>)}
              </select>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => setPage(currentPage - 1)} disabled={currentPage === 1}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40">‹ Trước</button>
              {pageNumbers.map((n, i) => n === '…'
                ? <span key={`gap-${i}`} className="px-2 text-slate-400">…</span>
                : <button key={n} onClick={() => setPage(n)} aria-current={n === currentPage ? 'page' : undefined}
                    className={`min-w-[36px] rounded-lg px-3 py-1.5 font-semibold ${n === currentPage ? 'bg-violet-600 text-white' : 'border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{n}</button>)}
              <button onClick={() => setPage(currentPage + 1)} disabled={currentPage === totalPages}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40">Sau ›</button>
            </div>
          </div>
        )}
      </div>

      {selected && <div className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-slate-950/50 p-4 sm:py-10" onMouseDown={e => { if (e.target === e.currentTarget) closeDetail(); }}>
      <div role="dialog" aria-modal="true" className="relative w-full max-w-5xl rounded-2xl bg-white p-4 shadow-2xl sm:p-6">
        {error && <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
        {notice && <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div>}
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs text-slate-500">Chi tiết hóa đơn</p><h2 className="text-xl font-bold text-slate-900">{selected.maHoaDon}</h2><p className="text-sm text-slate-500">{selected.tenKhachHang || 'Khách vãng lai'} · {dateText(selected.ngayTao)}</p></div><div className="flex flex-wrap gap-2"><button disabled={busy || khongDuocHuy(selected)} onClick={cancelInvoice} title={lyDoKhongHuy(selected)} className="rounded-xl border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40">Hủy hóa đơn</button>{onPrintBill && <button onClick={() => onPrintBill(selected.id)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">🖨️ In lại bill</button>}<button onClick={closeDetail} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">Đóng</button></div></div>
        {isGiaoHang(selected) && <div className="mt-4 grid gap-4 rounded-2xl border border-sky-100 bg-sky-50/50 p-4 text-sm md:grid-cols-2">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wide text-sky-700">{isOnline(selected) ? '🌐 Đơn online · Giao hàng' : '🚚 Bán tại quầy · Giao về nhà'}</p>
            <p><span className="text-slate-500">Người nhận:</span> <b>{selected.tenNguoiNhan || '—'}</b> · {selected.sdtNguoiNhan ? <a href={`tel:${selected.sdtNguoiNhan}`} className="font-semibold text-violet-700 hover:underline">{selected.sdtNguoiNhan}</a> : '—'}</p>
            <p><span className="text-slate-500">Địa chỉ:</span> {selected.diaChiGiao || '—'}</p>
            <p><span className="text-slate-500">Thanh toán:</span> {selected.phuongThucThanhToan || '—'}</p>
            {selected.ghiChu && <p className="rounded-lg bg-white px-2 py-1 text-slate-700"><span className="text-slate-500">Ghi chú:</span> {selected.ghiChu}</p>}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-sky-700">Xử lý đơn</p>
            {ONLINE_ACTIONS[selected.trangThai] ? <div className="flex flex-wrap gap-2">
              {ONLINE_ACTIONS[selected.trangThai].map((a) => {
                return <button key={a.to} disabled={busy} onClick={() => changeStatus(a.to)}
                  className={a.primary ? 'rounded-xl bg-sky-600 px-4 py-2 font-semibold text-white hover:bg-sky-700 disabled:opacity-40' : 'rounded-xl border border-orange-200 bg-white px-4 py-2 font-semibold text-orange-700 hover:bg-orange-50 disabled:opacity-40'}>{a.label}</button>;
              })}
            </div> : selected.trangThai === 0 ? (
              /vietqr|chuyển khoản/i.test(selected.phuongThucThanhToan || '') ? <div className="space-y-2">
                <button disabled={busy} onClick={confirmTransfer} className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-40">✔ Xác nhận đã nhận chuyển khoản</button>
                <p className="text-xs text-slate-600">Mở app ngân hàng, tìm giao dịch <b>{money(selected.thanhTien)}</b> với nội dung <b className="font-mono">{selected.maHoaDon}</b>. Đúng thì bấm xác nhận → đơn sang <b>Chờ xác nhận</b>.</p>
              </div> : <p className="text-xs text-slate-600">💳 Đang chờ khách thanh toán qua <b>VNPay</b>. Hệ thống tự cập nhật khi VNPay báo kết quả; quá hạn sẽ tự hủy và hoàn kho.</p>
            ) : <p className="text-slate-500">{trangThaiHienThi(selected) === 5 ? 'Đơn đã hoàn thành.' : selected.trangThai === 6 ? 'Đơn đã hủy (đã hoàn kho).' : selected.trangThai === 4 ? 'Đơn giao thất bại — hàng đã hoàn về kho, không thao tác tiếp được.' : '—'}</p>}
            {isGiaoHang(selected) && selected.trangThai === 3 && Number(selected.conPhaiTra) > 0 && <p className="text-xs text-slate-600">💵 Bấm <b>Hoàn thành đơn</b> khi đã giao xong — hệ thống tự ghi nhận đã thu tiền (COD).</p>}
            {selected.trangThai === 7 && <p className="text-xs text-slate-500">Kiểm tra hàng & thông tin người nhận rồi xác nhận. Không xử lý được thì bấm <b>Hủy hóa đơn</b> (tự hoàn kho).</p>}
          </div>
        </div>}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-xs text-slate-500"><tr>
              <th className="py-3 text-left">Sản phẩm</th><th className="py-3 text-left">Mã sản phẩm</th>
              <th className="py-3 text-center">SL</th><th className="py-3 text-right">Đơn giá</th><th className="py-3 text-right">Thành tiền</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {(selected.chiTiet || []).map((item, i) => (
                <tr key={item.id || i}>
                  <td className="py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                        {item.hinhAnh
                          ? <img src={toSrc(item.hinhAnh)} alt={item.tenSanPham} className="h-full w-full object-cover" loading="lazy" />
                          : <div className="flex h-full w-full items-center justify-center text-xl text-slate-300">👟</div>}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900">{item.tenSanPham}</p>
                        <p className="text-xs text-slate-500">{[item.mauSac, item.kichThuoc && `Size ${item.kichThuoc}`].filter(Boolean).join(' · ')}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3">
                    <p className="font-mono text-xs font-semibold text-violet-700">{item.maSanPham || '—'}</p>
                    {item.maChiTiet && <p className="font-mono text-[11px] text-slate-400">{item.maChiTiet}</p>}
                  </td>
                  <td className="py-3 text-center">{item.soLuong}</td>
                  <td className="py-3 text-right">{money(item.donGia)}</td>
                  <td className="py-3 text-right font-semibold">{money(item.thanhTien)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 grid gap-2 border-t border-slate-100 pt-4 text-sm sm:ml-auto sm:max-w-sm">
          <div className="flex justify-between"><span className="text-slate-500">Tổng tiền hàng</span><b>{money(selected.tongTien)}</b></div>
          <div className="flex justify-between"><span className="text-slate-500">Giảm giá (Khuyến mãi)</span><b className="text-emerald-600">− {money(selected.tienGiam)}</b></div>
          {isGiaoHang(selected) && <div className="flex justify-between"><span className="text-slate-500">Phí vận chuyển</span><b className="text-orange-600">+ {money(selected.phiVanChuyen)}</b></div>}
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
            <span>Thành tiền</span>
            <span className="text-amber-600">{money(selected.thanhTien)}</span>
          </div>
          <div className="flex justify-between pt-1 text-xs">
            <span className="text-slate-500">Đã thanh toán</span>
            <b className="text-emerald-700">{money(selected.daThanhToan)}</b>
          </div>
          {Number(selected.conPhaiTra || 0) > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Còn phải trả</span>
              <b className="text-rose-600">{money(selected.conPhaiTra)}</b>
            </div>
          )}
        </div>
        <div className="mt-5 border-t border-slate-100 pt-4">
          <h3 className="mb-3 font-bold">Lịch sử trạng thái</h3>
          <OrderTimeline lichSu={selected.lichSu} trangThai={selected.trangThai} online={isGiaoHang(selected)} showActor />
        </div>
        <div className="mt-5 border-t border-slate-100 pt-4"><h3 className="mb-2 font-bold">Lịch sử thanh toán</h3>{payments.length ? <div className="space-y-2">{payments.map(p => <div key={p.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm"><span>{p.tenHinhThuc} · {dateText(p.ngayThanhToan)} {p.maGiaoDich ? `· ${p.maGiaoDich}` : ''}</span><b>{money(p.soTien)}</b></div>)}</div> : <p className="text-sm text-slate-500">Chưa có giao dịch thanh toán.</p>}</div>
        {selected.trangThai === 1 && !isGiaoHang(selected) && <div className="mt-4 flex flex-wrap items-center gap-2 text-sm"><span className="text-slate-500">Cập nhật tiến độ:</span><select disabled={busy} onChange={e => changeStatus(e.target.value)} value={selected.trangThai} className="rounded-lg border border-slate-200 px-3 py-2"><option value="1">Đã thanh toán</option><option value="2">Đang chuẩn bị</option><option value="3">Đang giao</option><option value="5">Hoàn thành</option></select></div>}
      </div>
      </div>}

      {confirmDialog}
    </div>
  );
}
