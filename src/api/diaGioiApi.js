/**
 * Danh mục địa giới hành chính Việt Nam theo địa giới mới (từ 07/2025: 34 tỉnh/thành, 2 cấp Tỉnh → Phường/Xã).
 * Nguồn thứ 3: https://provinces.open-api.vn (API v2, public, cho phép CORS).
 *
 * Cố ý dùng fetch thường, KHÔNG dùng axiosClient: axiosClient gắn token đăng nhập, không được gửi sang bên thứ 3.
 * Dữ liệu ít thay đổi → cache trong bộ nhớ + localStorage 7 ngày.
 */
const BASE_URL = 'https://provinces.open-api.vn/api/v2';
const CACHE_PREFIX = 'vf_diagioi_v2:';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const memory = new Map();

function readCache(key) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const { at, data } = JSON.parse(raw);
    if (Date.now() - at > CACHE_TTL_MS) return null;
    return data;
  } catch {
    return null;
  }
}

function writeCache(key, data) {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ at: Date.now(), data }));
  } catch {
    // localStorage đầy / bị chặn → chỉ dùng cache bộ nhớ
  }
}

async function cached(key, loader) {
  if (memory.has(key)) return memory.get(key);
  const stored = readCache(key);
  if (stored) {
    const p = Promise.resolve(stored);
    memory.set(key, p);
    return p;
  }
  const p = loader().then((data) => {
    writeCache(key, data);
    return data;
  });
  memory.set(key, p);
  p.catch(() => memory.delete(key)); // lỗi mạng → lần sau gọi lại
  return p;
}

async function getJson(path) {
  const res = await fetch(BASE_URL + path, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Không tải được dữ liệu địa giới (HTTP ${res.status})`);
  return res.json();
}

const diaGioiApi = {
  /** [{ code, name }] — 34 tỉnh/thành */
  getProvinces: () =>
    cached('provinces', async () => {
      const list = await getJson('/p/');
      return (Array.isArray(list) ? list : []).map((p) => ({ code: p.code, name: p.name }));
    }),

  /** [{ code, name }] — phường/xã của 1 tỉnh */
  getWards: (provinceCode) =>
    cached(`wards:${provinceCode}`, async () => {
      const p = await getJson(`/p/${provinceCode}?depth=2`);
      return (p?.wards || [])
        .map((w) => ({ code: w.code, name: w.name }))
        .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    }),
};

export default diaGioiApi;
