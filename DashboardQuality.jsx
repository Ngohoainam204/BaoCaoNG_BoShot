import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { faChartColumn } from "@fortawesome/free-solid-svg-icons";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Title,
  Tooltip,
} from "chart.js";
import ChartDataLabels from "chartjs-plugin-datalabels";
import { Bar } from "react-chartjs-2";
import { Link } from "react-router-dom";
import { EMPTY_QUALITY_DASHBOARD, getQualityDashboard } from "./dashboardApi";
import "./dashboardQuality.css";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  ChartDataLabels,
);

const REFRESH_INTERVAL_MS = 60000;
const numberFormatter = new Intl.NumberFormat("vi-VN");
const rateFormatter = new Intl.NumberFormat("vi-VN", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
const pad = (value) => String(value).padStart(2, "0");
const formatLocalDate = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

function getIsoWeekValue(date) {
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = target.getDay() || 7;
  target.setDate(target.getDate() + 4 - day);
  const yearStart = new Date(target.getFullYear(), 0, 1);
  const week = Math.ceil(((target - yearStart) / 86400000 + 1) / 7);
  return `${target.getFullYear()}-W${pad(week)}`;
}

function getWeekRange(weekValue) {
  const match = /^(\d{4})-W(\d{2})$/.exec(weekValue);
  if (!match) return null;
  const year = Number(match[1]);
  const week = Number(match[2]);
  const januaryFourth = new Date(year, 0, 4);
  const monday = new Date(
    year,
    0,
    4 - ((januaryFourth.getDay() || 7) - 1) + (week - 1) * 7,
  );
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return {
    from_date: formatLocalDate(monday),
    to_date: formatLocalDate(sunday),
  };
}

function resolveDateRange(filters) {
  if (filters.period_type === "day" && filters.date)
    return { from_date: filters.date, to_date: filters.date };
  if (filters.period_type === "week") return getWeekRange(filters.week);
  if (filters.period_type === "month" && /^\d{4}-\d{2}$/.test(filters.month)) {
    const [year, month] = filters.month.split("-").map(Number);
    return {
      from_date: `${filters.month}-01`,
      to_date: formatLocalDate(new Date(year, month, 0)),
    };
  }
  if (filters.period_type === "year" && /^\d{4}$/.test(filters.year)) {
    return {
      from_date: `${filters.year}-01-01`,
      to_date: `${filters.year}-12-31`,
    };
  }
  if (
    filters.period_type === "custom" &&
    filters.from_date &&
    filters.to_date &&
    filters.from_date <= filters.to_date
  ) {
    return { from_date: filters.from_date, to_date: filters.to_date };
  }
  return null;
}

const now = new Date();
const today = formatLocalDate(now);
const initialFilters = {
  period_type: "day",
  date: today,
  week: getIsoWeekValue(now),
  month: today.slice(0, 7),
  year: today.slice(0, 4),
  from_date: today,
  to_date: today,
};

export const qualityDashboardRoute = Object.freeze({
  path: "/bao-cao-ng-bo-shot",
  label: "Báo cáo NG & bỏ shot",
  icon: faChartColumn,
  element: <DashboardQuality />,
});

function PeriodInput({ filters, onChange }) {
  if (filters.period_type === "day")
    return (
      <label>
        <span>Ngày sản xuất</span>
        <input
          required
          type="date"
          name="date"
          value={filters.date}
          onChange={onChange}
        />
      </label>
    );
  if (filters.period_type === "week")
    return (
      <label>
        <span>Tuần</span>
        <input
          required
          type="week"
          name="week"
          value={filters.week}
          onChange={onChange}
        />
      </label>
    );
  if (filters.period_type === "month")
    return (
      <label>
        <span>Tháng</span>
        <input
          required
          type="month"
          name="month"
          value={filters.month}
          onChange={onChange}
        />
      </label>
    );
  if (filters.period_type === "year")
    return (
      <label>
        <span>Năm</span>
        <input
          required
          type="number"
          name="year"
          min="2000"
          max="2100"
          value={filters.year}
          onChange={onChange}
        />
      </label>
    );
  return (
    <>
      <label>
        <span>Từ ngày</span>
        <input
          required
          type="date"
          name="from_date"
          value={filters.from_date}
          max={filters.to_date}
          onChange={onChange}
        />
      </label>
      <label>
        <span>Đến ngày</span>
        <input
          required
          type="date"
          name="to_date"
          value={filters.to_date}
          min={filters.from_date}
          onChange={onChange}
        />
      </label>
    </>
  );
}

function DashboardFilters({
  filters,
  refreshing,
  validationError,
  onChange,
  onSubmit,
}) {
  return (
    <div className="quality-filter-panel">
      <form className="quality-filters" onSubmit={onSubmit}>
        <label>
          <span>Kiểu thời gian</span>
          <select
            name="period_type"
            value={filters.period_type}
            onChange={onChange}
          >
            <option value="day">Theo ngày</option>
            <option value="week">Theo tuần</option>
            <option value="month">Theo tháng</option>
            {/* <option value="year">Theo năm</option> */}
            <option value="custom">Khoảng ngày</option>
          </select>
        </label>
        <PeriodInput filters={filters} onChange={onChange} />
        <button type="submit" disabled={refreshing}>
          {refreshing ? "Đang cập nhật..." : "Làm mới"}
        </button>
      </form>
      {validationError ? (
        <p className="quality-filter-error" role="alert">
          {validationError}
        </p>
      ) : null}
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div className="quality-skeleton" aria-label="Đang tải biểu đồ">
      <i />
      <i />
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}

function TopProductQualityChart({
  title,
  data,
  total,
  supplementalData = [],
  quantityLabel,
  rateLabel,
  barColor,
}) {
  const [sortBy, setSortBy] = useState("rate");
  const sortedData = useMemo(
    () =>
      [...data].sort((a, b) => {
        const primaryDifference =
          sortBy === "quantity" ? b.quantity - a.quantity : b.rate - a.rate;
        return (
          primaryDifference ||
          b.rate - a.rate ||
          b.quantity - a.quantity ||
          a.ma_san_pham.localeCompare(b.ma_san_pham)
        );
      }),
    [data, sortBy],
  );
  const displayData = useMemo(() => {
    const remainingSlots = Math.max(0, 10 - sortedData.length);
    const items = [
      ...sortedData.slice(0, 10),
      ...supplementalData.slice(0, remainingSlots),
    ];
    return total ? [...items, total] : items;
  }, [sortedData, supplementalData, total]);
  const displayedProductCount = Math.min(
    10,
    sortedData.length + supplementalData.length,
  );
  const chartData = useMemo(
    () => ({
      labels: displayData.map((item) => item.ma_san_pham),
      datasets: [
        {
          type: "bar",
          label: quantityLabel,
          data: displayData.map((item) => item.quantity),
          backgroundColor: displayData.map((item) =>
            item.is_total
              ? "rgba(124, 58, 237, 0.82)"
              : item.is_without_production
                ? "rgba(100, 116, 139, 0.78)"
                : barColor,
          ),
          borderRadius: 5,
          maxBarThickness: 48,
          yAxisID: "yQuantity",
          order: 2,
          datalabels: {
            display: true,
            anchor: "center",
            align: "center",
            offset: 0,
            color: "#111827",
            font: { family: "Arial, sans-serif", size: 10.5, weight: "700" },
            textStrokeColor: "rgba(255, 255, 255, .85)",
            textStrokeWidth: 2,
            formatter: (value) =>
              value !== null && value !== undefined
                ? `${numberFormatter.format(value)} pcs`
                : "",
          },
        },
        {
          type: "line",
          label: rateLabel,
          data: displayData.map((item) => item.rate),
          borderColor: "#dc2626",
          backgroundColor: "#dc2626",
          borderWidth: 3,
          pointBackgroundColor: "#fff",
          pointBorderColor: "#dc2626",
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6,
          tension: 0.25,
          yAxisID: "yRate",
          order: 1,
          datalabels: {
            display: true,
            anchor: "center",
            align: (context) => {
              const item = displayData[context.dataIndex];
              const quantityScale = context.chart.scales.yQuantity;
              const rateScale = context.chart.scales.yRate;
              if (!item || !quantityScale || !rateScale) return "top";
              const barTop = quantityScale.getPixelForValue(item.quantity);
              const barBase = quantityScale.getPixelForValue(0);
              const quantityLabelPosition = (barTop + barBase) / 2;
              const ratePointPosition = rateScale.getPixelForValue(item.rate);
              return ratePointPosition <= quantityLabelPosition
                ? "top"
                : "bottom";
            },
            offset: (context) => {
              const item = displayData[context.dataIndex];
              const quantityScale = context.chart.scales.yQuantity;
              const rateScale = context.chart.scales.yRate;
              if (!item || !quantityScale || !rateScale) return 8;
              const barTop = quantityScale.getPixelForValue(item.quantity);
              const barBase = quantityScale.getPixelForValue(0);
              const quantityLabelPosition = (barTop + barBase) / 2;
              const rateLabelPosition = rateScale.getPixelForValue(item.rate);
              const distance = Math.abs(
                quantityLabelPosition - rateLabelPosition,
              );
              if (distance < 20) return 20;
              if (distance < 34) return 14;
              return 8;
            },
            clamp: true,
            color: "#dc2626",
            font: { family: "Arial, sans-serif", size: 10.5, weight: "700" },
            textStrokeColor: "#ffffff",
            textStrokeWidth: 2,
            formatter: (value) =>
              value !== null && value !== undefined
                ? `${rateFormatter.format(value)}%`
                : "",
          },
        },
      ],
    }),
    [barColor, displayData, quantityLabel, rateLabel],
  );
  const options = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      devicePixelRatio: 2,
      interaction: { intersect: false, mode: "index" },
      layout: { padding: { top: 18, right: 4, bottom: 0, left: 4 } },
      plugins: {
        legend: {
          display: true,
          position: "top",
          labels: {
            usePointStyle: true,
            color: "#253047",
            font: { family: "Arial, sans-serif", size: 12, weight: "600" },
            padding: 14,
          },
        },
        tooltip: {
          callbacks: {
            title: (items) =>
              displayData[items[0]?.dataIndex]?.ma_san_pham ?? "",
            label: (context) => {
              const item = displayData[context.dataIndex];
              if (context.dataset.yAxisID === "yRate")
                return `${rateLabel}: ${rateFormatter.format(item?.rate ?? 0)}%`;
              return `${quantityLabel}: ${numberFormatter.format(item?.quantity ?? 0)} pcs`;
            },
            afterBody: (items) => {
              const item = displayData[items[0]?.dataIndex];
              return [
                `Tên: ${item?.ten_san_pham || item?.ma_san_pham || "—"}`,
                item?.is_without_production
                  ? "Chưa có sản lượng"
                  : `Tổng sản xuất: ${numberFormatter.format(item?.total_production ?? 0)} pcs`,
              ];
            },
          },
        },
        datalabels: {
          clip: false,
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { color: "#94a3b8" },
          ticks: {
            color: "#334155",
            font: { family: "Arial, sans-serif", size: 11, weight: "600" },
            padding: 6,
            autoSkip: false,
            maxRotation: 45,
            minRotation: 30,
            callback(value) {
              return this.getLabelForValue(value);
            },
          },
        },
        yQuantity: {
          type: "linear",
          position: "left",
          beginAtZero: true,
          grace: "12%",
          grid: { color: "rgba(148, 163, 184, .28)" },
          border: { color: "#94a3b8" },
          ticks: {
            color: "#334155",
            font: { family: "Arial, sans-serif", size: 11, weight: "600" },
            precision: 0,
            callback: (value) => numberFormatter.format(value),
          },
          title: {
            display: true,
            color: "#1e293b",
            font: { family: "Arial, sans-serif", size: 12, weight: "700" },
            text: "Số lượng (pcs)",
          },
        },
        yRate: {
          type: "linear",
          position: "right",
          beginAtZero: true,
          grace: "12%",
          border: { color: "#94a3b8" },
          ticks: {
            color: "#991b1b",
            font: { family: "Arial, sans-serif", size: 11, weight: "600" },
            callback: (value) => `${rateFormatter.format(value)}%`,
          },
          title: {
            display: true,
            color: "#991b1b",
            font: { family: "Arial, sans-serif", size: 12, weight: "700" },
            text: "Tỷ lệ (%)",
          },
          grid: { drawOnChartArea: false },
        },
      },
    }),
    [displayData, quantityLabel, rateLabel],
  );
  return (
    <section className="quality-card">
      <div className="quality-card__heading">
        <h2>{title}</h2>
        <div className="quality-card__actions">
          <label className="quality-sort-control">
            <span>Sắp xếp</span>
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
              aria-label={`Sắp xếp ${title}`}
            >
              <option value="rate">Theo tỷ lệ</option>
              <option value="quantity">Theo số lượng</option>
            </select>
          </label>
          <span className="quality-top-badge">Top {displayedProductCount}</span>
        </div>
      </div>
      <div className="quality-chart">
        <Bar
          data={chartData}
          options={options}
          plugins={[ChartDataLabels]}
          aria-label={title}
          role="img"
        />
      </div>
    </section>
  );
}

function formatUpdatedAt(value) {
  if (!value) return "";
  const parsed = new Date(String(value).replace(" ", "T"));
  return Number.isNaN(parsed.getTime())
    ? String(value)
    : dateTimeFormatter.format(parsed);
}

function formatPeriodDateTime(value) {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(
      String(value || ""),
    );
  if (!match) return String(value || "");
  const [, year, month, day, hour = "00", minute = "00", second = "00"] = match;
  return `${hour}:${minute}:${second} ${day}/${month}/${year}`;
}

export default function DashboardQuality() {
  const initialRange = resolveDateRange(initialFilters);
  const [filters, setFilters] = useState(initialFilters);
  const [appliedRange, setAppliedRange] = useState(initialRange);
  const [data, setData] = useState(EMPTY_QUALITY_DASHBOARD);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [validationError, setValidationError] = useState("");
  const requestControllerRef = useRef(null);

  const loadDashboard = useCallback(
    async ({ background = false } = {}) => {
      requestControllerRef.current?.abort();
      const controller = new AbortController();
      requestControllerRef.current = controller;
      if (background) setRefreshing(true);
      else setInitialLoading(true);
      try {
        const result = await getQualityDashboard(appliedRange, {
          signal: controller.signal,
        });
        setData(result);
        setError("");
      } catch (requestError) {
        if (requestError.name !== "AbortError")
          setError(requestError.message || "Đã có lỗi khi tải dữ liệu");
      } finally {
        if (!controller.signal.aborted) {
          setInitialLoading(false);
          setRefreshing(false);
        }
      }
    },
    [appliedRange],
  );

  useEffect(() => {
    loadDashboard();
    const intervalId = window.setInterval(
      () => loadDashboard({ background: true }),
      REFRESH_INTERVAL_MS,
    );
    return () => {
      window.clearInterval(intervalId);
      requestControllerRef.current?.abort();
    };
  }, [loadDashboard]);

  const handleChange = useCallback((event) => {
    const { name, value } = event.target;
    setFilters((current) => ({ ...current, [name]: value }));
    setValidationError("");
  }, []);
  const handleSubmit = useCallback(
    (event) => {
      event.preventDefault();
      const range = resolveDateRange(filters);
      if (!range) {
        setValidationError("Vui lòng chọn khoảng thời gian hợp lệ.");
        return;
      }
      setValidationError("");
      if (
        range.from_date === appliedRange.from_date &&
        range.to_date === appliedRange.to_date
      )
        loadDashboard({ background: true });
      else setAppliedRange(range);
    },
    [appliedRange, filters, loadDashboard],
  );

  const isEmpty =
    !data.top_ng.length &&
    !data.top_bo_shot.length &&
    !data.top_ng_by_product.length &&
    !data.top_bo_shot_by_product.length &&
    !data.bo_shot_without_production.length;
  const updatedAt = formatUpdatedAt(data.updated_at);
  const periodFrom = formatPeriodDateTime(
    data.period?.from || appliedRange.from_date,
  );
  const periodTo = formatPeriodDateTime(
    data.period?.to || appliedRange.to_date,
  );
  return (
    <main className="quality-dashboard">
      <header className="quality-header">
        <div className="quality-heading">
          <Link
            className="quality-back-button"
            to="/"
            aria-label="Quay về trang menu"
          >
            ← Quay về
          </Link>
          <p>THỐNG KÊ CHẤT LƯỢNG</p>
          <h1>Dashboard NG &amp; Bỏ shot</h1>
          <div className="quality-meta">
            <span>
              Kỳ dữ liệu: {periodFrom} → {periodTo}
            </span>
            {updatedAt ? <span>Cập nhật: {updatedAt}</span> : null}
            {refreshing ? (
              <span className="quality-meta__refreshing">Đang đồng bộ…</span>
            ) : null}
          </div>
        </div>
        <DashboardFilters
          filters={filters}
          refreshing={refreshing}
          validationError={validationError}
          onChange={handleChange}
          onSubmit={handleSubmit}
        />
      </header>
      {error ? (
        <div className="quality-message quality-message--error" role="alert">
          {error}
          {!isEmpty ? " — đang hiển thị dữ liệu gần nhất." : ""}
        </div>
      ) : null}
      {!initialLoading && !error && isEmpty ? (
        <div className="quality-message">
          Không có dữ liệu trong khoảng thời gian đã chọn
        </div>
      ) : null}
      <div className="quality-grid">
        {initialLoading ? (
          <>
            <section className="quality-card">
              <h2>Top 10 tỷ lệ NG cao nhất theo từng mã SP</h2>
              <ChartSkeleton />
            </section>
            <section className="quality-card">
              <h2>Top 10 tỷ lệ bỏ-shot cao nhất theo từng mã SP</h2>
              <ChartSkeleton />
            </section>
            <section className="quality-card">
              <h2>Top 10 mã tỷ lệ NG cao nhất theo tổng SX</h2>
              <ChartSkeleton />
            </section>
            <section className="quality-card">
              <h2>Top 10 mã tỷ lệ bỏ shot cao nhất theo tổng SX</h2>
              <ChartSkeleton />
            </section>
          </>
        ) : null}
        {!initialLoading && !isEmpty ? (
          <>
            <TopProductQualityChart
              title="Top 10 tỷ lệ NG cao nhất theo từng mã SP"
              data={data.top_ng_by_product}
              quantityLabel="Số lượng NG"
              rateLabel="Tỷ lệ NG theo mã"
              barColor="rgba(14, 165, 233, 0.78)"
            />
            <TopProductQualityChart
              title="Top 10 tỷ lệ bỏ-shot cao nhất theo mã từng mã SP"
              data={data.top_bo_shot_by_product}
              quantityLabel="Số lượng sản phẩm bỏ"
              rateLabel="Tỷ lệ bỏ-shot theo mã"
              barColor="rgba(234, 88, 12, 0.78)"
            />
            <TopProductQualityChart
              title="Top 10 mã tỷ lệ NG cao nhất theo tổng SX"
              data={data.top_ng}
              total={data.totals.ng}
              quantityLabel="Số lượng NG"
              rateLabel="Tỷ lệ NG"
              barColor="rgba(14, 165, 233, 0.78)"
            />
            <TopProductQualityChart
              title="Top 10 mã tỷ lệ bỏ shot cao nhất theo tổng SX"
              data={data.top_bo_shot}
              total={data.totals.bo_shot}
              supplementalData={data.bo_shot_without_production}
              quantityLabel="Số lượng sản phẩm bỏ"
              rateLabel="Tỷ lệ sản phẩm bỏ"
              barColor="rgba(234, 88, 12, 0.78)"
            />
          </>
        ) : null}
      </div>
    </main>
  );
}
