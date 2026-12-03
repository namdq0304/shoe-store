import React, { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Modal xác nhận dùng chung (thay cho window.confirm / window.prompt).
 *
 * Dùng:
 *   const { confirm, dialog, isOpen } = useConfirm();
 *   const kq = await confirm({ title, message, warning, tone, confirmText, input: { label, defaultValue, placeholder } });
 *   if (!kq) return;            // bấm Hủy / Esc / click nền
 *   kq.value                     // nội dung ô nhập (nếu có input)
 *   ...và render {dialog} trong JSX.
 *
 * tone: 'primary' (mặc định) | 'danger' | 'warning' | 'success'
 */
const TONE = {
  primary: { icon: '❓', ring: 'bg-violet-50 text-violet-600', btn: 'bg-violet-600 hover:bg-violet-700' },
  danger: { icon: '🗑️', ring: 'bg-rose-50 text-rose-600', btn: 'bg-rose-600 hover:bg-rose-700' },
  warning: { icon: '⚠️', ring: 'bg-orange-50 text-orange-600', btn: 'bg-orange-600 hover:bg-orange-700' },
  success: { icon: '✅', ring: 'bg-emerald-50 text-emerald-600', btn: 'bg-emerald-600 hover:bg-emerald-700' },
};

export function ConfirmDialog({ options, onClose }) {
  const { title = 'Xác nhận', message, warning, tone = 'primary', icon,
    confirmText = 'Xác nhận', cancelText = 'Hủy bỏ', input } = options;
  const t = TONE[tone] || TONE.primary;
  const [value, setValue] = useState(input?.defaultValue ?? '');
  const inputRef = useRef(null);
  const okRef = useRef(null);

  useEffect(() => {
    (input ? inputRef.current : okRef.current)?.focus();
    if (input) inputRef.current?.select();
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(null); }
    };
    window.addEventListener('keydown', onKey, true); // capture: chặn Esc không lọt xuống modal chi tiết phía sau
    return () => window.removeEventListener('keydown', onKey, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (e) => { e?.preventDefault(); onClose({ value: value.trim() }); };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(null); }}>
      <form role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" onSubmit={submit}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start gap-4">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl ${t.ring}`}>{icon || t.icon}</div>
          <div className="min-w-0 flex-1">
            <h3 id="confirm-title" className="text-lg font-bold text-slate-900">{title}</h3>
            {message && <div className="mt-1.5 text-sm leading-relaxed text-slate-600">{message}</div>}
            {warning && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">⚠️ {warning}</p>}
          </div>
        </div>

        {input && (
          <label className="mt-4 block">
            <span className="text-sm font-semibold text-slate-700">{input.label}</span>
            <textarea ref={inputRef} rows={input.rows || 2} value={value} maxLength={input.maxLength || 255}
              onChange={(e) => setValue(e.target.value)} placeholder={input.placeholder}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) submit(e); }}
              className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100" />
            {input.hint && <span className="mt-1 block text-xs text-slate-400">{input.hint}</span>}
          </label>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={() => onClose(null)}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">{cancelText}</button>
          <button ref={okRef} type="submit"
            className={`rounded-xl px-4 py-2 text-sm font-semibold text-white ${t.btn}`}>{confirmText}</button>
        </div>
      </form>
    </div>
  );
}

/** Hook: confirm(options) → Promise<{ value } | null> */
export function useConfirm() {
  const [state, setState] = useState(null); // { id, options }
  const resolveRef = useRef(null);
  const confirm = useCallback((options) => new Promise((resolve) => {
    resolveRef.current?.(null); // đang mở hộp khác → coi như hủy hộp cũ
    resolveRef.current = resolve;
    setState({ id: Date.now(), options });
  }), []);
  const close = useCallback((result) => {
    const resolve = resolveRef.current;
    resolveRef.current = null;
    setState(null);
    resolve?.(result);
  }, []);
  const dialog = state ? <ConfirmDialog key={state.id} options={state.options} onClose={close} /> : null;
  return { confirm, dialog, isOpen: !!state };
}

export default ConfirmDialog;
