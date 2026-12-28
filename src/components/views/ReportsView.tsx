"use client";

import { useMemo } from "react";
import { DownloadSimple } from "@phosphor-icons/react";
import { formatIDR, PAYMENT_METHOD_LABEL } from "@/lib/format";
import { ExpenseItem, Order, PaymentMethod } from "@/lib/types";

interface ReportsViewProps {
  orders: Order[];
  expenses: ExpenseItem[];
}

export function ReportsView({ orders, expenses }: ReportsViewProps) {
  const summary = useMemo(() => {
    const grossOrders = orders.reduce((sum, order) => sum + order.totalAmount, 0);
    const cashReceived = orders.reduce((sum, order) => sum + order.paidAmount, 0);
    const receivable = Math.max(0, grossOrders - cashReceived);
    const totalExpenses = expenses.reduce((sum, item) => sum + item.amount, 0);
    const netCash = cashReceived - totalExpenses;

    const byMethod: Record<PaymentMethod, number> = {
      tunai: 0,
      qris: 0,
      transfer: 0,
    };
    orders.forEach((order) => {
      byMethod[order.paymentMethod] += order.paidAmount;
    });

    return { grossOrders, cashReceived, receivable, totalExpenses, netCash, byMethod };
  }, [orders, expenses]);

  const handleExportCsv = () => {
    const header = [
      "Nota",
      "Tanggal",
      "Pelanggan",
      "No WA",
      "Status",
      "Pembayaran",
      "Metode",
      "Total",
      "Dibayar",
    ];
    const rows = orders.map((order) => [
      order.invoiceNo,
      order.createdAt.slice(0, 10),
      `"${order.customerName.replaceAll('"', '""')}"`,
      order.customerPhone,
      order.status,
      order.paymentStatus,
      order.paymentMethod,
      order.totalAmount,
      order.paidAmount,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-kasir-sepatu-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 lg:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-strong)] sm:text-2xl">
            Laporan & Laba Rugi
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Ringkasan arus kas masuk dari order dikurangi pengeluaran operasional.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <DownloadSimple size={18} aria-hidden="true" />
          Export CSV
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Total Nilai Order</p>
          <p className="mt-2 text-2xl font-bold text-[var(--text-strong)]">
            {formatIDR(summary.grossOrders)}
          </p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Kas Masuk (Terbayar)</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {formatIDR(summary.cashReceived)}
          </p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Pengeluaran</p>
          <p className="mt-2 text-2xl font-bold text-red-700 dark:text-red-400">
            {formatIDR(summary.totalExpenses)}
          </p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Kas Bersih</p>
          <p className="mt-2 text-2xl font-bold text-blue-600 dark:text-blue-400">
            {formatIDR(summary.netCash)}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface-card p-5">
          <h2 className="mb-4 text-base font-bold text-[var(--text-strong)]">
            Penerimaan per Metode Pembayaran
          </h2>
          <div className="space-y-3">
            {(["qris", "tunai", "transfer"] as const).map((method) => {
              const amount = summary.byMethod[method];
              const pct =
                summary.cashReceived > 0
                  ? Math.round((amount / summary.cashReceived) * 100)
                  : 0;
              return (
                <div key={method}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium text-[var(--text-primary)]">
                      {PAYMENT_METHOD_LABEL[method]}
                    </span>
                    <span className="font-semibold text-[var(--text-strong)]">
                      {formatIDR(amount)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--line-subtle)]">
                    <div
                      className="h-full rounded-full bg-blue-500 dark:bg-blue-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="surface-card p-5">
          <h2 className="mb-4 text-base font-bold text-[var(--text-strong)]">
            Piutang / Sisa Belum Lunas
          </h2>
          <p className="text-3xl font-bold text-amber-700 dark:text-amber-400">
            {formatIDR(summary.receivable)}
          </p>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Berasal dari{" "}
            {orders.filter((order) => order.paidAmount < order.totalAmount).length}{" "}
            order yang masih berstatus DP atau belum bayar.
          </p>
        </section>
      </div>
    </div>
  );
}
