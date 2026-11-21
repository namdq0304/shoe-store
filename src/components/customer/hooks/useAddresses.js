import { useCallback, useEffect, useState } from 'react';
import diaChiApi from '../../../api/diaChiApi';

/** Tải + thao tác sổ địa chỉ của khách đang đăng nhập. enabled=false (chưa đăng nhập) → không gọi API. */
export default function useAddresses(enabled = true) {
  const [addresses, setAddresses] = useState([]);
  // Đã đăng nhập thì coi như đang tải ngay từ lần render đầu (tránh UI hiểu nhầm "chưa có địa chỉ")
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!enabled) { setAddresses([]); setLoading(false); return []; }
    setLoading(true);
    setError('');
    try {
      const list = await diaChiApi.getAll();
      const arr = Array.isArray(list) ? list : [];
      setAddresses(arr);
      return arr;
    } catch (e) {
      setError(e.message || 'Không tải được sổ địa chỉ');
      return [];
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => { reload(); }, [reload]);

  const save = async (id, data) => {
    const payload = {
      ...data,
      nguoiNhan: data.nguoiNhan.trim(),
      sdt: data.sdt.trim(),
      quanHuyen: (data.quanHuyen || '').trim() || null,
    };
    const saved = id ? await diaChiApi.update(id, payload) : await diaChiApi.create(payload);
    await reload();
    return saved;
  };
  const remove = async (id) => { await diaChiApi.delete(id); await reload(); };
  const setDefault = async (id) => { await diaChiApi.setDefault(id); await reload(); };

  return { addresses, loading, error, reload, save, remove, setDefault };
}
