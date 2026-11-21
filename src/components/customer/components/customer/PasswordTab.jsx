import { useState } from 'react';
import { INPUT_CLS } from '../../constants';
import authApi from '../../../../api/authApi';

const MIN_LENGTH = 6;
const EMPTY = { current: '', next: '', confirm: '' };

function validate(f) {
  const e = {};
  if (!f.current) e.current = 'Vui lòng nhập mật khẩu hiện tại!';
  if (!f.next) e.next = 'Vui lòng nhập mật khẩu mới!';
  else if (f.next.length < MIN_LENGTH) e.next = `Mật khẩu mới cần ít nhất ${MIN_LENGTH} ký tự!`;
  else if (f.current && f.next === f.current) e.next = 'Mật khẩu mới phải khác mật khẩu hiện tại!';
  if (!f.confirm) e.confirm = 'Vui lòng nhập lại mật khẩu mới!';
  else if (f.next && f.confirm !== f.next) e.confirm = 'Mật khẩu nhập lại không khớp!';
  return e;
}

export default function PasswordTab() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [show, setShow] = useState(false);
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const set = (k) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [k]: value }));
    setErrors((er) => ({ ...er, [k]: undefined, ...(k === 'next' ? { confirm: undefined } : {}) }));
    setSuccess('');
    setSubmitError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const er = validate(form);
    setErrors(er);
    setSubmitError('');
    if (Object.keys(er).length) return;
    setSubmitting(true);
    try {
      // Server kiểm tra lại: mật khẩu hiện tại đúng, mật khẩu mới hợp lệ, nhập lại khớp
      const res = await authApi.changePassword({
        matKhauCu: form.current,
        matKhauMoi: form.next,
        xacNhanMatKhau: form.confirm,
      });
      setSuccess(res?.message || 'Đổi mật khẩu thành công!');
      setForm(EMPTY);
    } catch (err) {
      // Lỗi theo ô từ server → hiện ngay dưới ô tương ứng
      const se = err?.data?.errors || {};
      const mapped = {
        ...(se.matKhauCu && { current: se.matKhauCu }),
        ...(se.matKhauMoi && { next: se.matKhauMoi }),
        ...(se.xacNhanMatKhau && { confirm: se.xacNhanMatKhau }),
      };
      setErrors(mapped);
      if (!Object.keys(mapped).length) setSubmitError(err?.message || 'Không đổi được mật khẩu!');
    } finally {
      setSubmitting(false);
    }
  };

  // Báo khớp/không khớp ngay khi đang gõ ô nhập lại
  const confirmState =
    form.confirm && form.next ? (form.confirm === form.next ? 'match' : 'mismatch') : null;

  const field = (k, label, props = {}) => (
    <div>
      <label htmlFor={`pw-${k}`} className="block text-slate-600 mb-1 font-bold">
        {label} <span className="text-red-500">*</span>
      </label>
      <input
        id={`pw-${k}`}
        type={show ? 'text' : 'password'}
        value={form[k]}
        onChange={set(k)}
        aria-invalid={!!errors[k]}
        className={`${INPUT_CLS} ${errors[k] ? '!border-red-400' : ''}`}
        {...props}
      />
      {errors[k] && <p className="mt-1 text-[11px] text-red-600">{errors[k]}</p>}
    </div>
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="bg-white border border-slate-200 rounded-2xl p-6 text-xs space-y-4 max-w-md shadow-sm">
      <h3 className="font-black text-sm uppercase text-slate-900">Đổi Mật Khẩu Đăng Nhập</h3>
      <div className="space-y-3">
        {field('current', 'Mật khẩu hiện tại', { autoComplete: 'current-password' })}
        {field('next', 'Mật khẩu mới', { autoComplete: 'new-password', placeholder: `Ít nhất ${MIN_LENGTH} ký tự` })}
        <div>
          {field('confirm', 'Nhập lại mật khẩu mới', { autoComplete: 'new-password', placeholder: 'Nhập lại mật khẩu mới' })}
          {!errors.confirm && confirmState === 'match' && (
            <p className="mt-1 text-[11px] text-emerald-600 font-bold">✓ Mật khẩu khớp</p>
          )}
          {!errors.confirm && confirmState === 'mismatch' && (
            <p className="mt-1 text-[11px] text-amber-600">Mật khẩu nhập lại chưa khớp</p>
          )}
        </div>
        <label className="flex items-center gap-2 text-slate-600 cursor-pointer select-none">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="w-4 h-4 accent-indigo-600" />
          <span>Hiện mật khẩu</span>
        </label>
      </div>

      {success && (
        <p className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold">{success}</p>
      )}

      {submitError && (
        <p className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-600 font-bold">{submitError}</p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition text-xs disabled:opacity-60 disabled:cursor-wait"
      >
        {submitting ? 'Đang cập nhật…' : 'Cập Nhật Mật Khẩu'}
      </button>
    </form>
  );
}
