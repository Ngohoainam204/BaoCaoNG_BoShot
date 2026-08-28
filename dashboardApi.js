const DEFAULT_METHOD = "ql_cong_viec_htmp.api.baocaong_boshot.api.get_quality_dashboard";
const frappeBaseUrl = String(import.meta.env.VITE_FRAPPE_BASE_URL || "").replace(/\/$/, "");

export const QUALITY_DASHBOARD_API_URL =
  import.meta.env.VITE_QUALITY_DASHBOARD_API_URL ||
  `${frappeBaseUrl}/api/method/${DEFAULT_METHOD}`;

export const EMPTY_QUALITY_DASHBOARD = Object.freeze({
  top_ng: Object.freeze([]),
  top_bo_shot: Object.freeze([]),
  top_ng_by_product: Object.freeze([]),
  top_bo_shot_by_product: Object.freeze([]),
  bo_shot_without_production: Object.freeze([]),
  totals: Object.freeze({ ng: null, bo_shot: null }),
  period: null,
  updated_at: "",
});

const normalizeItem = (item, fallbackCode = "") => {
  const maSanPham = String(item?.ma_san_pham ?? fallbackCode);
  return {
    ma_san_pham: maSanPham,
    ten_san_pham: String(item?.ten_san_pham || maSanPham),
    quantity: Number(item?.quantity) || 0,
    total_production: Number(item?.total_production) || 0,
    rate: Number(item?.rate) || 0,
  };
};

const normalizeRateItems = (items) =>
  (Array.isArray(items) ? items : [])
    .map((item) => normalizeItem(item))
    .filter((item) => item.ma_san_pham && item.total_production > 0)
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 10);

const normalizeQuantityItems = (items) =>
  (Array.isArray(items) ? items : [])
    .map((item) => ({
      ...normalizeItem(item),
      rate: null,
      is_without_production: true,
    }))
    .filter((item) => item.ma_san_pham)
    .sort((a, b) => b.quantity - a.quantity);

const normalizeTotal = (item) =>
  item && typeof item === "object"
    ? { ...normalizeItem(item, "Tổng"), ma_san_pham: "Tổng", ten_san_pham: "Tổng", is_total: true }
    : null;

const normalizeResponse = (payload) => {
  const data = payload?.message ?? payload;
  return {
    top_ng: normalizeRateItems(data?.top_ng),
    top_bo_shot: normalizeRateItems(data?.top_bo_shot),
    top_ng_by_product: normalizeRateItems(data?.top_ng_by_product),
    top_bo_shot_by_product: normalizeRateItems(data?.top_bo_shot_by_product),
    bo_shot_without_production: normalizeQuantityItems(data?.bo_shot_without_production),
    totals: {
      ng: normalizeTotal(data?.totals?.ng),
      bo_shot: normalizeTotal(data?.totals?.bo_shot),
    },
    period: data?.period ?? null,
    updated_at: String(data?.updated_at ?? ""),
  };
};

/**
 * Request: { from_date: "YYYY-MM-DD", to_date: "YYYY-MM-DD" }
 * Mỗi item: { ma_san_pham, ten_san_pham, quantity, total_production, rate }.
 * top_bo_shot.quantity là số sản phẩm bỏ (pcs), backend đã tính từ shot × cavity.
 * rate là số phần trăm (ví dụ 1.25 nghĩa là 1,25%).
 */
export async function getQualityDashboard(filters, { signal } = {}) {
  const response = await fetch(QUALITY_DASHBOARD_API_URL, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(filters),
    signal,
  });

  if (!response.ok) throw new Error(`Không thể tải dữ liệu (HTTP ${response.status})`);
  return normalizeResponse(await response.json());
}
