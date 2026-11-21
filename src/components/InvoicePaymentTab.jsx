import axiosClient from '../api/axiosClient';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import hoaDonApi from '../api/hoaDonApi';

const money = (value) => Number(value || 0).toLocaleString('vi-VN') + ' ₫';
const dateText = (value) => value ? new Date(value).toLocaleString('vi-VN') : '—';
const STATUS = {
  0: { label: 'Chờ thanh toán', cls: 'bg-amber-50 text-amber-700' },
  1: { label: 'Đã thanh toán', cls: 'bg-emerald-50 text-emerald-700' },
  2: { label: 'Đang chuẩn bị', cls: 'bg-blue-50 text-blue-700' },
  3: { label: 'Đang giao', cls: 'bg-violet-50 text-violet-700' },
  4: { label: 'Giao thất bại', cls: 'bg-orange-50 text-orange-700' },
  5: { label: 'Hoàn thành', cls: 'bg-green-50 text-green-700' },
  6: { label: 'Đã hủy', cls: 'bg-slate-100 text-slate-600' },
  7: { label: 'Chờ xác nhận', cls: 'bg-rose-50 text-rose-700' },
};

/** Bước xử lý đơn online (khớp ONLINE_TIEP_THEO ở HoaDonService): trạng thái hiện tại → các nút */
const ONLINE_ACTIONS = {
  7: [{ to: 2, label: '✔ Xác nhận đơn', primary: true }],
  2: [{ to: 3, label: '🚚 Bàn giao vận chuyển', primary: true }],
  3: [{ to: 5, label: '✅ Giao thành công', primary: true }, { to: 4, label: '⚠️ Giao thất bại' }],
  4: [{ to: 3, label: '🔁 Giao lại', primary: true }],
};
const isOnline = (x) => x?.loaiHoaDon === 'ONLINE';

/** onPrintBill(id): tùy chọn — in lại bill K80 (AdminPos truyền vào). */
export default function InvoicePaymentTab({ onPrintBill }) {
  const [invoices, setInvoices] = useState([]);
  const [methods, setMethods] = useState([]);
  const [selected, setSelected] = useState(null);
  const [payments, setPayments] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showPay, setShowPay] = useState(false);
  const [methodId, setMethodId] = useState('');
  const [amount, setAmount] = useState('');
  const [transactionCode, setTransactionCode] = useState('');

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
    hoaDonApi.getPaymentMethods().then((data) => {
      const list = Array.isArray(data) ? data : [];
      setMethods(list);
      if (list.length) setMethodId(String(list[0].id));
    }).catch((e) => setError(e.message || 'Không tải được hình thức thanh toán.'));
  }, [loadInvoices]);

  const filtered = useMemo(() => invoices.filter((x) => {
    const haystack = `${x.maHoaDon || ''} ${x.tenKhachHang || ''} ${x.tenNguoiNhan || ''} ${x.sdtNguoiNhan || ''}`.toLowerCase();
    const matchesSearch = !search || haystack.includes(search.toLowerCase());
    return matchesSearch && (statusFilter === 'all' || String(x.trangThai) === statusFilter);
  }), [invoices, search, statusFilter]);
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

  const refreshSelected = async (id) => {
    const [detail, history] = await Promise.all([hoaDonApi.getById(id), hoaDonApi.getPayments(id)]);
    setSelected(detail); setPayments(Array.isArray(history) ? history : []);
    await loadInvoices();
  };

  const openPayment = () => {
    if (!selected || Number(selected.conPhaiTra) <= 0) return;
    setAmount(String(selected.conPhaiTra));
    setTransactionCode('');
    setShowPay(true);
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    if (!methodId || Number(amount) <= 0) { setError('Vui lòng chọn hình thức và nhập số tiền hợp lệ.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      await hoaDonApi.pay(selected.id, {
        hinhThucThanhToanId: Number(methodId),
        soTien: Number(amount),
        maGiaoDich: transactionCode.trim() || null,
      });
      setShowPay(false); setNotice('Đã ghi nhận thanh toán.');
      await refreshSelected(selected.id);
    } catch (e2) { setError(e2.message || 'Thanh toán thất bại.'); }
    finally { setBusy(false); }
  };

  const cancelInvoice = async () => {
    if (!selected) return;
    let lyDo = 'Nhân viên hủy hóa đơn tại quầy';
    if (isOnline(selected)) {
      const input = window.prompt(`Lý do hủy đơn online ${selected.maHoaDon}:`, 'Hết hàng / không liên hệ được khách');
      if (input === null) return;
      lyDo = input.trim() || 'Nhân viên hủy đơn online';
    } else if (!window.confirm(`Bạn chắc chắn muốn hủy hóa đơn ${selected.maHoaDon}?`)) return;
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
    const ma = window.prompt(
      `Xác nhận đã nhận ${money(selected.thanhTien)} chuyển khoản cho đơn ${selected.maHoaDon}?\n` +
      'Nhập mã giao dịch ngân hàng (có thể để trống):', '');
    if (ma === null) return;
    setBusy(true); setError('');
    try {
      const updated = await axiosClient.post(`/hoa-don/${selected.id}/xac-nhan-chuyen-khoan`, { maGiaoDich: ma.trim() || null });
      await refreshSelected(updated.id); await loadInvoices();
      setNotice(`Đã xác nhận chuyển khoản đơn ${updated.maHoaDon} — đơn chuyển sang "Chờ xác nhận".`);
    } catch (e) { setError(e.message || 'Xác nhận chuyển khoản thất bại.'); }
    finally { setBusy(false); }
  };

  const changeStatus = async (nextStatus) => {
    if (!selected) return;
    setBusy(true); setError('');
    try {
      const updated = await hoaDonApi.updateStatus(selected.id, { trangThai: Number(nextStatus), lyDo: 'Cập nhật từ màn hình quản lý hóa đơn' });
      setSelected(updated); await loadInvoices();
      setNotice(`Đã chuyển ${updated.maHoaDon} sang "${STATUS[updated.trangThai]?.label || updated.trangThai}".`);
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
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Đã thanh toán / hoàn thành</p><p className="mt-1 text-2xl font-bold text-emerald-600">{invoices.filter(x => [1,5].includes(x.trangThai)).length}</p></div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row">
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm mã hóa đơn, tên khách, người nhận, SĐT..." className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400" />
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">Tất cả trạng thái</option>{Object.entries(STATUS).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Mã hóa đơn</th><th className="px-4 py-3">Loại</th><th className="px-4 py-3">Khách hàng</th><th className="px-4 py-3">Ngày tạo</th><th className="px-4 py-3 text-right">Tổng tiền</th><th className="px-4 py-3 text-right">Còn phải trả</th><th className="px-4 py-3">Trạng thái</th><th className="px-4 py-3">Chi tiết</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan="8" className="p-8 text-center text-slate-500">Đang tải hóa đơn...</td></tr> : filtered.length === 0 ? <tr><td colSpan="8" className="p-8 text-center text-slate-500">Không có hóa đơn phù hợp.</td></tr> : filtered.map(x => <tr key={x.id} className={`hover:bg-slate-50/70 ${x.trangThai === 7 ? 'bg-rose-50/40' : ''}`}><td className="px-4 py-3 font-mono font-semibold text-violet-700">{x.maHoaDon}</td><td className="px-4 py-3">{isOnline(x) ? <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700">🌐 Online</span> : <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">🏪 Tại quầy</span>}</td><td className="px-4 py-3">{x.tenKhachHang || 'Khách vãng lai'}{isOnline(x) && x.tenNguoiNhan && x.tenNguoiNhan !== x.tenKhachHang && <span className="block text-xs text-slate-500">Nhận: {x.tenNguoiNhan}</span>}</td><td className="px-4 py-3 text-slate-500">{dateText(x.ngayTao)}</td><td className="px-4 py-3 text-right font-semibold">{money(x.thanhTien)}</td><td className="px-4 py-3 text-right">{money(x.conPhaiTra)}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[x.trangThai]?.cls || 'bg-slate-100 text-slate-600'}`}>{STATUS[x.trangThai]?.label || 'Không rõ'}</span></td><td className="px-4 py-3"><button onClick={() => openDetail(x)} className="rounded-lg border border-violet-200 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-50">Xem</button></td></tr>)}
            </tbody>
          </table>
        </div>
      </div>

      {selected && <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs text-slate-500">Chi tiết hóa đơn</p><h2 className="text-xl font-bold text-slate-900">{selected.maHoaDon}</h2><p className="text-sm text-slate-500">{selected.tenKhachHang || 'Khách vãng lai'} · {dateText(selected.ngayTao)}</p></div><div className="flex flex-wrap gap-2"><button disabled={busy || selected.trangThai === 6 || Number(selected.conPhaiTra) <= 0 || (isOnline(selected) && selected.trangThai === 0)} onClick={openPayment} className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-40">Thanh toán</button><button disabled={busy || [5,6].includes(selected.trangThai)} onClick={cancelInvoice} className="rounded-xl border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40">Hủy hóa đơn</button>{onPrintBill && <button onClick={() => onPrintBill(selected.id)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">🖨️ In lại bill</button>}<button onClick={() => setSelected(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">Đóng</button></div></div>
        {isOnline(selected) && <div className="mt-4 grid gap-4 rounded-2xl border border-sky-100 bg-sky-50/50 p-4 text-sm md:grid-cols-2">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wide text-sky-700">🌐 Đơn online · Giao hàng</p>
            <p><span className="text-slate-500">Người nhận:</span> <b>{selected.tenNguoiNhan || '—'}</b> · {selected.sdtNguoiNhan ? <a href={`tel:${selected.sdtNguoiNhan}`} className="font-semibold text-violet-700 hover:underline">{selected.sdtNguoiNhan}</a> : '—'}</p>
            <p><span className="text-slate-500">Địa chỉ:</span> {selected.diaChiGiao || '—'}</p>
            <p><span className="text-slate-500">Thanh toán:</span> {selected.phuongThucThanhToan || '—'}</p>
            {selected.ghiChu && <p className="rounded-lg bg-white px-2 py-1 text-slate-700"><span className="text-slate-500">Ghi chú:</span> {selected.ghiChu}</p>}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-sky-700">Xử lý đơn</p>
            {ONLINE_ACTIONS[selected.trangThai] ? <div className="flex flex-wrap gap-2">
              {ONLINE_ACTIONS[selected.trangThai].map((a) => {
                const canPayFirst = a.to === 5 && Number(selected.conPhaiTra) > 0;
                return <button key={a.to} disabled={busy || canPayFirst} onClick={() => changeStatus(a.to)}
                  title={canPayFirst ? 'Ghi nhận tiền COD (nút Thanh toán) trước khi hoàn thành' : ''}
                  className={a.primary ? 'rounded-xl bg-sky-600 px-4 py-2 font-semibold text-white hover:bg-sky-700 disabled:opacity-40' : 'rounded-xl border border-orange-200 bg-white px-4 py-2 font-semibold text-orange-700 hover:bg-orange-50 disabled:opacity-40'}>{a.label}</button>;
              })}
            </div> : selected.trangThai === 0 ? (
              /vietqr|chuyển khoản/i.test(selected.phuongThucThanhToan || '') ? <div className="space-y-2">
                <button disabled={busy} onClick={confirmTransfer} className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-40">✔ Xác nhận đã nhận chuyển khoản</button>
                <p className="text-xs text-slate-600">Mở app ngân hàng, tìm giao dịch <b>{money(selected.thanhTien)}</b> với nội dung <b className="font-mono">{selected.maHoaDon}</b>. Đúng thì bấm xác nhận → đơn sang <b>Chờ xác nhận</b>.</p>
              </div> : <p className="text-xs text-slate-600">💳 Đang chờ khách thanh toán qua <b>VNPay</b>. Hệ thống tự cập nhật khi VNPay báo kết quả; quá hạn sẽ tự hủy và hoàn kho.</p>
            ) : <p className="text-slate-500">{selected.trangThai === 5 ? 'Đơn đã hoàn thành.' : selected.trangThai === 6 ? 'Đơn đã hủy (đã hoàn kho).' : '—'}</p>}
            {selected.trangThai === 3 && Number(selected.conPhaiTra) > 0 && <p className="text-xs text-amber-700">💵 Thu tiền COD khi giao xong: bấm <b>Thanh toán</b> để ghi nhận {money(selected.conPhaiTra)}, sau đó bấm <b>Giao thành công</b>.</p>}
            {selected.trangThai === 7 && <p className="text-xs text-slate-500">Kiểm tra hàng & thông tin người nhận rồi xác nhận. Không xử lý được thì bấm <b>Hủy hóa đơn</b> (tự hoàn kho).</p>}
          </div>
        </div>}
        <div className="overflow-x-auto"><table className="w-full min-w-[550px] text-sm"><thead className="text-xs text-slate-500"><tr><th className="py-3 text-left">Sản phẩm</th><th className="py-3 text-left">Mã chi tiết</th><th className="py-3 text-center">SL</th><th className="py-3 text-right">Đơn giá</th><th className="py-3 text-right">Thành tiền</th></tr></thead><tbody className="divide-y divide-slate-100">{(selected.chiTiet || []).map((item, i) => <tr key={item.id || i}><td className="py-3 font-medium">{item.tenSanPham} <span className="text-xs text-slate-500">{item.mauSac} / {item.kichThuoc}</span></td><td className="py-3 font-mono text-xs text-slate-500">{item.maChiTiet}</td><td className="py-3 text-center">{item.soLuong}</td><td className="py-3 text-right">{money(item.donGia)}</td><td className="py-3 text-right font-semibold">{money(item.thanhTien)}</td></tr>)}</tbody></table></div>
        <div className="mt-4 grid gap-2 border-t border-slate-100 pt-4 text-sm sm:ml-auto sm:max-w-sm"><div className="flex justify-between"><span className="text-slate-500">Tổng tiền</span><b>{money(selected.tongTien)}</b></div><div className="flex justify-between"><span className="text-slate-500">Giảm giá</span><b>- {money(selected.tienGiam)}</b></div>{isOnline(selected) && <div className="flex justify-between"><span className="text-slate-500">Phí vận chuyển</span><b>{money(selected.phiVanChuyen)}</b></div>}<div className="flex justify-between"><span className="text-slate-500">Đã thanh toán</span><b className="text-emerald-700">{money(selected.daThanhToan)}</b></div><div className="flex justify-between border-t pt-2 text-base"><b>Còn phải trả</b><b className="text-violet-700">{money(selected.conPhaiTra)}</b></div></div>
        <div className="mt-5 border-t border-slate-100 pt-4"><h3 className="mb-2 font-bold">Lịch sử thanh toán</h3>{payments.length ? <div className="space-y-2">{payments.map(p => <div key={p.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm"><span>{p.tenHinhThuc} · {dateText(p.ngayThanhToan)} {p.maGiaoDich ? `· ${p.maGiaoDich}` : ''}</span><b>{money(p.soTien)}</b></div>)}</div> : <p className="text-sm text-slate-500">Chưa có giao dịch thanh toán.</p>}</div>
        {selected.trangThai === 1 && !isOnline(selected) && <div className="mt-4 flex flex-wrap items-center gap-2 text-sm"><span className="text-slate-500">Cập nhật tiến độ:</span><select disabled={busy} onChange={e => changeStatus(e.target.value)} value={selected.trangThai} className="rounded-lg border border-slate-200 px-3 py-2"><option value="1">Đã thanh toán</option><option value="2">Đang chuẩn bị</option><option value="3">Đang giao</option><option value="5">Hoàn thành</option></select></div>}
      </div>}

      {showPay && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4"><form onSubmit={submitPayment} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-2xl"><div><h3 className="text-lg font-bold">Thanh toán hóa đơn</h3><p className="text-sm text-slate-500">{selected.maHoaDon} · Còn phải trả {money(selected.conPhaiTra)}</p></div><label className="block text-sm font-medium">Hình thức thanh toán<select required value={methodId} onChange={e => setMethodId(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5">{methods.map(m => <option key={m.id} value={m.id}>{m.tenHinhThuc}</option>)}</select></label><label className="block text-sm font-medium">Số tiền thanh toán<input required type="number" min="1" max={Number(selected.conPhaiTra)} step="1" value={amount} onChange={e => setAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label><label className="block text-sm font-medium">Mã giao dịch (nếu có)<input value={transactionCode} onChange={e => setTransactionCode(e.target.value)} placeholder="Ví dụ: GD001" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label><div className="flex justify-end gap-2"><button type="button" onClick={() => setShowPay(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">Đóng</button><button disabled={busy} className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Đang xử lý...' : 'Xác nhận thanh toán'}</button></div></form></div>}
    </div>
  );
}
