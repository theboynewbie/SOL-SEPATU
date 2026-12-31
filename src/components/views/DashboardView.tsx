"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  CaretLeft,
  CaretRight,
  CheckCircle,
  ClockCountdown,
  CurrencyCircleDollar,
  Drop,
  Plus,
  ShoppingBag,
  Sneaker,
  Users,
  WarningCircle,
} from "@phosphor-icons/react";
import {
  formatCompactIDR,
  formatIDR,
  formatShortDate,
  isOverdue,
  ORDER_STATUS_META,
} from "@/lib/format";
import { ExpenseItem, Order, ServiceItem } from "@/lib/types";
import { OrderStatusBadge, PaymentStatusBadge } from "../ui/Badges";
import { KpiSparkline } from "../ui/KpiSparkline";

interface DashboardViewProps {
  orders: Order[];
  services: ServiceItem[];
  expenses: ExpenseItem[];
  searchQuery: string;
  isDark: boolean;
  onNewOrder: () => void;
  onOpenOrder: (order: Order) => void;
  onAdvanceStatus: (order: Order) => void;
  onNavigate: (target: "orders" | "pickup" | "services" | "reports") => void;
}

const CHART_PALETTE = ["#3b82f6", "#10b981", "#f59e0b", "#a855f7"];

export function DashboardView({
  orders,
  services,
  expenses,
  searchQuery,
  isDark,
  onNewOrder,
  onOpenOrder,
  onAdvanceStatus,
  onNavigate,
}: DashboardViewProps) {
  const [trendRange, setTrendRange] = useState<"1" | "7" | "30">("7");
  const [barWeek, setBarWeek] = useState<"this" | "prev">("this");
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const gridColor = isDark ? "#1f242f" : "#e2e8f0";
  const tickColor = isDark ? "#9ca3af" : "#4b5563";
  const tooltipStyle = {
    backgroundColor: isDark ? "#0f1218" : "#111827",
    border: isDark ? "1px solid #2b3242" : "1px solid #374151",
    borderRadius: "8px",
    color: "#f9fafb",
    fontSize: "12px",
  };

  const metrics = useMemo(() => {
    const totalRevenue = orders.reduce((sum, order) => sum + order.paidAmount, 0);
    const totalTagihan = orders.reduce((sum, order) => sum + order.totalAmount, 0);
    const totalPairs = orders.reduce((sum, order) => sum + order.items.length, 0);
    const activeOrders = orders.filter((order) => order.status !== "selesai").length;
    const readyOrders = orders.filter(
      (order) => order.status === "siap_diambil"
    ).length;
    const overdueOrders = orders.filter(isOverdue).length;
    const uniqueCustomers = new Set(
      orders.map((order) => `${order.customerName}|${order.customerPhone}`)
    ).size;
    const totalExpenses = expenses.reduce((sum, item) => sum + item.amount, 0);
    const paidRatio =
      totalTagihan > 0 ? Math.round((totalRevenue / totalTagihan) * 100) : 0;

    return {
      totalRevenue,
      totalPairs,
      activeOrders,
      readyOrders,
      overdueOrders,
      uniqueCustomers,
      totalExpenses,
      paidRatio,
    };
  }, [orders, expenses]);

  const dailySeries = useMemo(() => {
    if (trendRange === "1") {
      const now = new Date();
      const todayKey = now.toISOString().slice(0, 10);
      const buckets: { label: string; omzet: number; pasang: number; order: number }[] = [];
      for (let h = 0; h < 24; h += 1) {
        const hourOrders = orders.filter((order) => {
          const dt = new Date(order.createdAt);
          return dt.toISOString().slice(0, 10) === todayKey && dt.getHours() === h;
        });
        buckets.push({
          label: `${String(h).padStart(2, "0")}:00`,
          omzet: hourOrders.reduce((sum, order) => sum + order.totalAmount, 0),
          pasang: hourOrders.reduce((sum, order) => sum + order.items.length, 0),
          order: hourOrders.length,
        });
      }
      return buckets;
    }

    const days = Number(trendRange);
    const result: { label: string; omzet: number; pasang: number; order: number }[] = [];
    for (let i = days - 1; i >= 0; i -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const key = date.toISOString().slice(0, 10);
      const dayOrders = orders.filter((order) => order.createdAt.slice(0, 10) === key);
      const omzet = dayOrders.reduce((sum, order) => sum + order.totalAmount, 0);
      const pasang = dayOrders.reduce((sum, order) => sum + order.items.length, 0);
      result.push({
        label: new Intl.DateTimeFormat("id-ID", {
          day: "numeric",
          month: "short",
        }).format(date),
        omzet,
        pasang,
        order: dayOrders.length,
      });
    }
    return result;
  }, [orders, trendRange]);

  const sparklineValues = useMemo(() => {
    const buckets: { rev: number; pairs: number; cust: number; done: number }[] = [];
    for (let i = 7; i >= 0; i -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const key = date.toISOString().slice(0, 10);
      const dayOrders = orders.filter((order) => order.createdAt.slice(0, 10) === key);
      buckets.push({
        rev: dayOrders.reduce((sum, order) => sum + order.totalAmount, 0),
        pairs: dayOrders.reduce((sum, order) => sum + order.items.length, 0),
        cust: new Set(dayOrders.map((order) => order.customerName)).size,
        done: dayOrders.filter(
          (order) => order.status === "siap_diambil" || order.status === "selesai"
        ).length,
      });
    }
    return buckets;
  }, [orders]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    const serviceCat = new Map<string, string>();
    services.forEach((srv) => serviceCat.set(srv.id, srv.category));

    orders.forEach((order) => {
      order.items.forEach((item) => {
        const category = serviceCat.get(item.serviceId) ?? "Cleaning";
        map.set(category, (map.get(category) ?? 0) + item.price);
      });
    });

    const total = Array.from(map.values()).reduce((sum, val) => sum + val, 0);
    return Array.from(map.entries())
      .map(([name, value], index) => ({
        name,
        value,
        pct: total > 0 ? Math.round((value / total) * 100) : 0,
        color: CHART_PALETTE[index % CHART_PALETTE.length],
      }))
      .sort((a, b) => b.value - a.value);
  }, [orders, services]);

  const weeklyBarSeries = useMemo(() => {
    const offset = barWeek === "this" ? 0 : 7;
    const rows: { day: string; nilai: number; terbayar: number }[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - i - offset);
      const key = date.toISOString().slice(0, 10);
      const dayOrders = orders.filter((order) => order.createdAt.slice(0, 10) === key);
      rows.push({
        day: new Intl.DateTimeFormat("id-ID", { weekday: "short" }).format(date),
        nilai: dayOrders.reduce((sum, order) => sum + order.totalAmount, 0),
        terbayar: dayOrders.reduce((sum, order) => sum + order.paidAmount, 0),
      });
    }
    return rows;
  }, [orders, barWeek]);

  const topServices = useMemo(() => {
    const counts = new Map<
      string,
      { name: string; category: string; sold: number; revenue: number }
    >();
    const srvMap = new Map(services.map((srv) => [srv.id, srv]));

    orders.forEach((order) => {
      order.items.forEach((item) => {
        const srv = srvMap.get(item.serviceId);
        const current = counts.get(item.serviceId) ?? {
          name: item.serviceName,
          category: srv?.category ?? "Cleaning",
          sold: 0,
          revenue: 0,
        };
        current.sold += 1;
        current.revenue += item.price;
        counts.set(item.serviceId, current);
      });
    });

    const sorted = Array.from(counts.values()).sort((a, b) => b.revenue - a.revenue);
    const maxRevenue = Math.max(...sorted.map((item) => item.revenue), 1);
    return sorted.slice(0, 5).map((item, idx) => ({
      ...item,
      pct: Math.round((item.revenue / maxRevenue) * 100),
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
    }));
  }, [orders, services]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? orders.filter(
          (order) =>
            order.invoiceNo.toLowerCase().includes(q) ||
            order.customerName.toLowerCase().includes(q) ||
            order.items.some((item) => item.brand.toLowerCase().includes(q))
        )
      : orders;
    return [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [orders, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageOrders = filteredOrders.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const totalCategoryRevenue = categoryBreakdown.reduce(
    (sum, item) => sum + item.value,
    0
  );

  return (
    <div className="space-y-4 lg:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-strong)] sm:text-2xl">
            SOSA Spatoo Clean
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Pantau kas masuk, jumlah sepatu aktif, dan deadline pengerjaan.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewOrder}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus size={18} weight="bold" aria-hidden="true" />
          Transaksi Baru
        </button>
      </div>

      {/* 4 KPI cards matching HumDash layout with 12-bar/8-bar vertical sparklines */}
      <div className="grid gap-4 sm:grid-cols-2 lg:gap-6 2xl:grid-cols-4">
        <section className="surface-card flex items-end justify-between gap-3 p-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
              <CurrencyCircleDollar size={18} aria-hidden="true" />
              <span>Kas Terkumpul</span>
            </div>
            <p className="mt-3 text-2xl font-bold text-[var(--text-strong)] sm:text-3xl">
              {formatCompactIDR(metrics.totalRevenue)}
            </p>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              <span className="font-semibold text-blue-600 dark:text-blue-400">
                {metrics.paidRatio}%
              </span>{" "}
              dari total tagihan
            </p>
          </div>
          <KpiSparkline
            values={sparklineValues.map((b) => b.rev)}
            color="blue"
            label="Grafik batang mini pendapatan 8 hari terakhir"
          />
        </section>

        <section className="surface-card flex items-end justify-between gap-3 p-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
              <Sneaker size={18} aria-hidden="true" />
              <span>Sepatu Aktif</span>
            </div>
            <p className="mt-3 text-2xl font-bold text-[var(--text-strong)] sm:text-3xl">
              {metrics.activeOrders}
            </p>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                {metrics.totalPairs} pasang
              </span>{" "}
              total tercatat
            </p>
          </div>
          <KpiSparkline
            values={sparklineValues.map((b) => b.pairs)}
            color="emerald"
            label="Grafik batang mini jumlah sepatu 8 hari terakhir"
          />
        </section>

        <section className="surface-card flex items-end justify-between gap-3 p-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
              <Users size={18} aria-hidden="true" />
              <span>Pelanggan</span>
            </div>
            <p className="mt-3 text-2xl font-bold text-[var(--text-strong)] sm:text-3xl">
              {metrics.uniqueCustomers}
            </p>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              <span className="font-semibold text-amber-700 dark:text-amber-400">
                {orders.length} order
              </span>{" "}
              dalam daftar
            </p>
          </div>
          <KpiSparkline
            values={sparklineValues.map((b) => b.cust)}
            color="amber"
            label="Grafik batang mini pelanggan 8 hari terakhir"
          />
        </section>

        <section className="surface-card flex items-end justify-between gap-3 p-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
              <ClockCountdown size={18} aria-hidden="true" />
              <span>Siap Diambil</span>
            </div>
            <p className="mt-3 text-2xl font-bold text-[var(--text-strong)] sm:text-3xl">
              {metrics.readyOrders}
            </p>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              {metrics.overdueOrders > 0 ? (
                <span className="inline-flex items-center gap-1 font-semibold text-red-700 dark:text-red-400">
                  <WarningCircle size={13} aria-hidden="true" />
                  {metrics.overdueOrders} terlambat
                </span>
              ) : (
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Semua sesuai jadwal
                </span>
              )}
            </p>
          </div>
          <KpiSparkline
            values={sparklineValues.map((b) => b.done)}
            color="sky"
            label="Grafik batang mini order selesai 8 hari terakhir"
          />
        </section>
      </div>

      {/* Row 2: 2:1 Area Chart + Donut Category Chart */}
      <div className="grid gap-4 lg:gap-6 xl:grid-cols-3">
        <section className="surface-card flex flex-col p-5 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--text-strong)] sm:text-lg">
                Tren Omzet Order Masuk
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {trendRange === "1"
                  ? "Total nilai order per jam untuk hari ini"
                  : "Total nilai order per tanggal berdasarkan transaksi tercatat"}
              </p>
            </div>
            <label className="sr-only" htmlFor="trend-range-select">
              Pilih rentang hari
            </label>
            <select
              id="trend-range-select"
              value={trendRange}
              onChange={(event) =>
                setTrendRange(event.target.value as "1" | "7" | "30")
              }
              className="surface-input min-h-[44px] w-auto shrink-0 whitespace-nowrap px-3.5 pr-8 text-sm"
            >
              <option value="1">1 hari (hari ini)</option>
              <option value="7">7 hari terakhir</option>
              <option value="30">30 hari terakhir</option>
            </select>
          </div>

          <div className="h-[300px] w-full min-w-0 sm:h-[340px]">
            {orders.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center rounded-lg border border-dashed border-[var(--line-strong)] p-6 text-center">
                <p className="text-sm font-semibold text-[var(--text-strong)]">
                  Belum ada order masuk
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Tambahkan transaksi baru untuk melihat grafik omzet harian.
                </p>
                <button
                  type="button"
                  onClick={onNewOrder}
                  className="mt-4 min-h-[44px] rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Buat Transaksi Pertama
                </button>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailySeries} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="omzetFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: tickColor, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    tick={{ fill: tickColor, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val: number) =>
                      val === 0 ? "0" : `${Math.round(val / 1000)}rb`
                    }
                    width={46}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value) => [formatIDR(Number(value ?? 0)), "Omzet"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="omzet"
                    stroke={isDark ? "#60a5fa" : "#2563eb"}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#omzetFill)"
                    isAnimationActive={false}
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="surface-card flex flex-col p-5">
          <div className="mb-3">
            <h2 className="text-base font-bold text-[var(--text-strong)] sm:text-lg">
              Omzet per Kategori
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Distribusi nilai layanan sepatu
            </p>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-[var(--line-strong)] p-6 text-center">
              <p className="text-sm font-semibold text-[var(--text-strong)]">
                Kategori belum terisi
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Catat order untuk melihat komposisi layanan.
              </p>
            </div>
          ) : (
            <>
              <div className="relative mx-auto h-[210px] w-full max-w-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={64}
                      outerRadius={88}
                      paddingAngle={2}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {categoryBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value) => formatIDR(Number(value ?? 0))}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <p className="text-lg font-bold text-[var(--text-strong)]">
                    {formatCompactIDR(totalCategoryRevenue)}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">Total layanan</p>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {categoryBreakdown.map((cat) => (
                  <div key={cat.name}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: cat.color }}
                          aria-hidden="true"
                        />
                        {cat.name}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        {formatCompactIDR(cat.value)}{" "}
                        <strong className="ml-1 text-[var(--text-strong)]">
                          {cat.pct}%
                        </strong>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--line-subtle)]">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${cat.pct}%`, backgroundColor: cat.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Row 3: 1:1 Weekly Grouped Bar + Top Services */}
      <div className="grid gap-4 lg:gap-6 xl:grid-cols-2">
        <section className="surface-card flex flex-col p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--text-strong)] sm:text-lg">
                Tagihan vs Terbayar Mingguan
              </h2>
              <div className="mt-2 flex items-center gap-4 text-xs text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full bg-blue-500 dark:bg-blue-400"
                    aria-hidden="true"
                  />
                  Total Tagihan
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full bg-blue-800 dark:bg-blue-600"
                    aria-hidden="true"
                  />
                  Sudah Dibayar
                </span>
              </div>
            </div>
            <label className="sr-only" htmlFor="weekly-range-select">
              Pilih minggu
            </label>
            <select
              id="weekly-range-select"
              value={barWeek}
              onChange={(event) => setBarWeek(event.target.value as "this" | "prev")}
              className="surface-input min-h-[44px] w-auto shrink-0 whitespace-nowrap px-3.5 pr-8 text-sm"
            >
              <option value="this">7 hari terakhir</option>
              <option value="prev">7 hari sebelumnya</option>
            </select>
          </div>

          <div className="h-[290px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyBarSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="day"
                  tick={{ fill: tickColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: tickColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val: number) =>
                    val === 0 ? "0" : `${Math.round(val / 1000)}rb`
                  }
                  width={46}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={{ fill: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)" }}
                  formatter={(value, name) => [
                    formatIDR(Number(value ?? 0)),
                    name === "nilai" ? "Tagihan" : "Terbayar",
                  ]}
                />
                <Bar
                  dataKey="nilai"
                  fill={isDark ? "#60a5fa" : "#3b82f6"}
                  radius={[5, 5, 0, 0]}
                  maxBarSize={22}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="terbayar"
                  fill={isDark ? "#2563eb" : "#1e40af"}
                  radius={[5, 5, 0, 0]}
                  maxBarSize={22}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="surface-card flex flex-col p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--text-strong)] sm:text-lg">
                Layanan Paling Laku
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Diurutkan berdasarkan nilai pendapatan per layanan
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("services")}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 text-sm font-semibold text-blue-600 hover:bg-[var(--accent-soft)] dark:text-blue-400"
            >
              Kelola
              <ArrowUpRight size={15} aria-hidden="true" />
            </button>
          </div>

          {topServices.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-[var(--line-strong)] p-6 text-center">
              <p className="text-sm font-semibold text-[var(--text-strong)]">
                Belum ada riwayat layanan
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Data layanan terpopuler muncul setelah order pertama masuk.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {topServices.map((item) => (
                <div key={item.name} className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                        style={{
                          backgroundColor: `${item.color}22`,
                          color: item.color,
                        }}
                        aria-hidden="true"
                      >
                        <Drop size={18} weight="duotone" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--text-strong)]">
                          {item.name}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {item.category} | {item.sold} pasang
                        </p>
                      </div>
                    </div>
                    <p className="shrink-0 text-sm font-bold text-[var(--text-strong)]">
                      {formatIDR(item.revenue)}
                    </p>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--line-subtle)]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Row 4: Full-width Order Table matching HumDash Products Table */}
      <section className="surface-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="text-base font-bold text-[var(--text-strong)] sm:text-lg">
              Antrean Order Terbaru
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Klik baris atau tombol aksi untuk memperbarui status pengerjaan dan pelunasan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("orders")}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 text-sm font-semibold text-blue-600 hover:bg-[var(--accent-soft)] dark:text-blue-400"
          >
            Lihat semua
            <ArrowUpRight size={15} aria-hidden="true" />
          </button>
        </div>

        {pageOrders.length === 0 ? (
          <div className="border-t border-[var(--line-subtle)] p-10 text-center">
            <ShoppingBag
              size={32}
              className="mx-auto text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-semibold text-[var(--text-strong)]">
              {searchQuery
                ? `Tidak ada order yang cocok dengan "${searchQuery}"`
                : "Belum ada order tersimpan"}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {searchQuery
                ? "Coba kata kunci nota, nama pelanggan, atau merek sepatu lain."
                : "Klik tombol Transaksi Baru untuk mencatat order pertama."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-y border-[var(--line-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                  <th className="px-5 py-3">Order & Pelanggan</th>
                  <th className="px-4 py-3">Sepatu & Layanan</th>
                  <th className="px-4 py-3">Deadline</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Pembayaran</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-subtle)]">
                {pageOrders.map((order) => {
                  const meta = ORDER_STATUS_META[order.status];
                  const late = isOverdue(order);
                  const firstItem = order.items[0];
                  return (
                    <tr
                      key={order.id}
                      className="transition-colors hover:bg-[var(--surface-hover)]"
                    >
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => onOpenOrder(order)}
                          className="text-left"
                        >
                          <p className="font-semibold text-[var(--text-strong)] hover:text-blue-600 dark:hover:text-blue-400">
                            {order.customerName}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {order.invoiceNo}
                          </p>
                        </button>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[var(--text-primary)]">
                          {firstItem ? firstItem.brand : "-"}
                          {order.items.length > 1
                            ? ` +${order.items.length - 1} lainnya`
                            : ""}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {firstItem ? firstItem.serviceName : "-"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p
                          className={`text-sm ${
                            late
                              ? "font-semibold text-red-700 dark:text-red-400"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {formatShortDate(order.dueDate)}
                        </p>
                        {late && (
                          <p className="text-xs text-red-700 dark:text-red-400">
                            Terlambat
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-semibold whitespace-nowrap text-[var(--text-strong)]">
                        {formatIDR(order.totalAmount)}
                      </td>
                      <td className="px-4 py-3.5">
                        <PaymentStatusBadge status={order.paymentStatus} />
                      </td>
                      <td className="px-4 py-3.5">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {meta.next ? (
                            <button
                              type="button"
                              onClick={() => onAdvanceStatus(order)}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent-soft-text)] hover:opacity-90"
                            >
                              <CheckCircle size={14} aria-hidden="true" />
                              {meta.nextLabel}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onOpenOrder(order)}
                              className="min-h-[38px] rounded-lg px-3 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-strong)]"
                            >
                              Detail
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line-subtle)] px-5 py-3.5 text-xs text-[var(--text-muted)]">
          <span>
            Menampilkan {pageOrders.length} dari {filteredOrders.length} order
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Halaman sebelumnya"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--line-subtle)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-40"
            >
              <CaretLeft size={16} aria-hidden="true" />
            </button>
            <span className="px-3 font-semibold text-[var(--text-strong)]">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Halaman berikutnya"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--line-subtle)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-40"
            >
              <CaretRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
