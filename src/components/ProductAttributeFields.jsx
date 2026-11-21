/**
 * Ô nhập thuộc tính theo môn trong form sản phẩm (admin).
 *
 * Props:
 *   defs    — thuộc tính áp dụng cho danh mục: [{ id, tenThuocTinh, kieu, donVi, batBuoc, giaTris: [{id, giaTri, moTa}] }]
 *   values  — { [thuocTinhId]: { giaTriIds: number[], giaTriSo: string } }
 *   onChange(next) — giá trị mới
 *   loading, missing (Set id thuộc tính bắt buộc còn trống → tô đỏ)
 */
export default function ProductAttributeFields({ defs, values, onChange, loading, missing = new Set() }) {
    if (loading) return <p className="text-[11px] text-slate-400">Đang tải thuộc tính...</p>;
    if (!defs.length) return <p className="text-[11px] text-slate-400">Danh mục này chưa có thuộc tính riêng.</p>;

    const get = (id) => values[id] || { giaTriIds: [], giaTriSo: '' };
    const set = (id, patch) => onChange({ ...values, [id]: { ...get(id), ...patch } });

    const toggle = (t, gid) => {
        const cur = get(t.id).giaTriIds;
        if (t.kieu === 'CHON_1') set(t.id, { giaTriIds: cur.includes(gid) ? [] : [gid] });
        else set(t.id, { giaTriIds: cur.includes(gid) ? cur.filter((x) => x !== gid) : [...cur, gid] });
    };

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {defs.map((t) => {
                const v = get(t.id);
                const bad = missing.has(t.id);
                return (
                    <div key={t.id} className={`rounded-xl border p-3 bg-white ${bad ? 'border-red-400' : 'border-slate-200'}`}>
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="font-bold text-slate-700 uppercase">
                                {t.tenThuocTinh}{t.batBuoc && <span className="text-red-600"> *</span>}
                            </span>
                            <span className="text-[10px] text-slate-400">
                                {t.danhMucId == null ? 'Dùng chung' : ''}
                                {t.kieu === 'CHON_NHIEU' ? ' · chọn nhiều' : ''}
                            </span>
                        </div>

                        {t.kieu === 'SO' ? (
                            <div className="flex items-center gap-2">
                                <input
                                    type="number" min="0" step="0.1"
                                    value={v.giaTriSo}
                                    onChange={(e) => set(t.id, { giaTriSo: e.target.value })}
                                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-[#c6f500] transition"
                                    placeholder="Để trống nếu không rõ"
                                />
                                {t.donVi && <span className="text-slate-500 shrink-0">{t.donVi}</span>}
                            </div>
                        ) : (
                            <div className="flex flex-wrap gap-1.5">
                                {(t.giaTris || []).map((g) => {
                                    const on = v.giaTriIds.includes(g.id);
                                    return (
                                        <button
                                            key={g.id}
                                            type="button"
                                            title={g.moTa || ''}
                                            aria-pressed={on}
                                            onClick={() => toggle(t, g.id)}
                                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                                                on ? 'bg-[#c6f500] border-[#b0dc00] text-black'
                                                   : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-400'
                                            }`}
                                        >
                                            {g.giaTri}
                                        </button>
                                    );
                                })}
                                {(t.giaTris || []).length === 0 && (
                                    <span className="text-[11px] text-slate-400">Chưa có giá trị — thêm ở Quản lý thuộc tính</span>
                                )}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

/** values → payload PUT /san-pham/{id}/thuoc-tinh (bỏ ô trống) */
export function toAttributePayload(defs, values) {
    return defs.map((t) => {
        const v = values[t.id] || {};
        if (t.kieu === 'SO') {
            return v.giaTriSo === '' || v.giaTriSo == null ? null : { thuocTinhId: t.id, giaTriSo: Number(v.giaTriSo) };
        }
        return v.giaTriIds?.length ? { thuocTinhId: t.id, giaTriIds: v.giaTriIds } : null;
    }).filter(Boolean);
}

/** Thuộc tính bắt buộc chưa nhập → Set id */
export function missingRequired(defs, values) {
    return new Set(defs.filter((t) => {
        if (!t.batBuoc) return false;
        const v = values[t.id] || {};
        return t.kieu === 'SO' ? (v.giaTriSo === '' || v.giaTriSo == null) : !v.giaTriIds?.length;
    }).map((t) => t.id));
}

/** Thuộc tính đã lưu của sản phẩm (GET /san-pham/{id}/thuoc-tinh) → values */
export function fromSavedAttributes(list = []) {
    const out = {};
    list.forEach((t) => {
        out[t.id] = {
            giaTriIds: (t.giaTris || []).map((g) => g.id),
            giaTriSo: t.giaTriSo != null ? String(t.giaTriSo) : '',
        };
    });
    return out;
}
