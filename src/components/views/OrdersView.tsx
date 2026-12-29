"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle,
  Columns,
  ListBullets,
  Printer,
  Trash,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import {
  formatIDR,
  formatShortDate,
  isOverdue,
  ORDER_STATUS_META,
} from "@/lib/format";
import { Order, OrderStatus } from "@/lib/types";
import { OrderStatusBadge, PaymentStatusBadge } from "../ui/Badges";

interface OrdersViewProps {
  orders: Order[];
  searchQuery: string;
  onOpenOrder: (order: Order) => void;
  onAdvanceStatus: (order: Order) => void;
  onOpenReceipt: (order: Order) => void;
  onDeleteOrder: (orderId: string) => void;
  onNewOrder: () => void;
}

const FILTER_TABS: { id: OrderStatus | "semua" | "terlambat"; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "masuk", label: "Masuk" },
  { id: "proses", label: "Proses Cuci" },
  { id: "drying_qc", label: "Drying / QC" },
  { id: "siap_diambil", label: "Siap Diambil" },
  { id: "selesai", label: "Selesai" },
  { id: "terlambat", label: "Terlambat" },
];

const KANBAN_COLUMNS: OrderStatus[] = [
  "masuk",
  "proses",
  "drying_qc",
  "siap_diambil",
];

export function OrdersView({
  orders,
  searchQuery,
  onOpenOrder,
  onAdvanceStatus,
  onOpenReceipt,
  onDeleteOrder,
  onNewOrder,
}: OrdersViewProps) {
  const [filter, setFilter] = useState<OrderStatus | "semua" | "terlambat">("semua");
  const [mode, setMode] = useState<"kanban" | "list">("kanban");
  const [deleteTarget, setDeleteTarget] = useState<Order | null>(null);

  useEffect(() => {
    if (!deleteTarget) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDeleteTarget(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteTarget]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders
      .filter((order) => {
        if (filter === "terlambat" && !isOverdue(order)) return false;
        if (filter !== "semua" && filter !== "terlambat" && order.status !== filter) {
          return false;
        }
        if (!q) return true;
        return (
          order.invoiceNo.toLowerCase().includes(q) ||
          order.customerName.toLowerCase().includes(q) ||
          order.items.some((item) => item.brand.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.isExpress !== b.isExpress) return a.isExpress ? -1 : 1;
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      });
  }, [orders, filter, searchQuery]);

  const activeMode = filter === "selesai" || filter === "terlambat" ? "list" : mode;

  return (
    <div className="space-y-4 lg:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-strong)] sm:text-2xl">
            Antrean Order
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Order Express dan mendekati deadline ditampilkan lebih atas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg bg-[var(--surface)] p-1 ring-1 ring-[var(--line-subtle)]">
            <button
              type="button"
              onClick={() => setMode("kanban")}
              aria-pressed={mode === "kanban"}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
                mode === "kanban"
                  ? "bg-blue-600 text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text-strong)]"
              }`}
            >
              <Columns size={16} aria-hidden="true" />
              Papan
            </button>
            <button
              type="button"
              onClick={() => setMode("list")}
              aria-pressed={mode === "list"}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
                mode === "list"
                  ? "bg-blue-600 text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text-strong)]"
              }`}
            >
              <ListBullets size={16} aria-hidden="true" />
              Daftar
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => {
          const count =
            tab.id === "semua"
              ? orders.length
              : tab.id === "terlambat"
              ? orders.filter(isOverdue).length
              : orders.filter((order) => order.status === tab.id).length;
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              aria-pressed={active}
              className={`min-h-[44px] rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                active
                  ? "bg-blue-600 text-white"
                  : "bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="surface-card p-10 text-center">
          <p className="text-sm font-semibold text-[var(--text-strong)]">
            Tidak ada order pada filter ini
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Ubah filter status atau buat transaksi baru.
          </p>
          <button
            type="button"
            onClick={onNewOrder}
            className="mt-4 min-h-[44px] rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Transaksi Baru
          </button>
        </div>
      ) : activeMode === "kanban" ? (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
          {KANBAN_COLUMNS.filter((col) => filter === "semua" || filter === col).map(
            (status) => {
              const colOrders = filtered.filter((order) => order.status === status);
              const meta = ORDER_STATUS_META[status];
              return (
                <section
                  key={status}
                  className="flex flex-col rounded-lg bg-[var(--surface)] p-4"
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-[var(--text-strong)]">
                      {meta.label}
                    </h2>
                    <span className="rounded-full bg-[var(--surface-elevated)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-muted)]">
                      {colOrders.length}
                    </span>
                  </div>

                  {colOrders.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[var(--line-strong)] p-5 text-center text-xs text-[var(--text-muted)]">
                      Antrean kosong
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {colOrders.map((order) => {
                        const late = isOverdue(order);
                        return (
                          <article
                            key={order.id}
                            className="rounded-lg bg-[var(--surface-elevated)] p-3.5 ring-1 ring-[var(--line-subtle)]"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => onOpenOrder(order)}
                                className="text-left"
                              >
                                <p className="text-sm font-bold text-[var(--text-strong)] hover:text-blue-600 dark:hover:text-blue-400">
                                  {order.customerName}
                                </p>
                                <p className="text-xs text-[var(--text-muted)]">
                                  {order.invoiceNo}
                                </p>
                              </button>
                              <PaymentStatusBadge status={order.paymentStatus} />
                            </div>

                            <div className="mt-2.5 space-y-1 text-xs text-[var(--text-primary)]">
                              {order.items.map((item) => (
                                <p key={item.id} className="truncate">
                                  {item.brand} ({item.serviceName})
                                </p>
                              ))}
                            </div>

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span
                                className={`inline-flex items-center gap-1 ${
                                  late
                                    ? "font-semibold text-red-700 dark:text-red-400"
                                    : "text-[var(--text-muted)]"
                                }`}
                              >
                                {late && <WarningCircle size={13} aria-hidden="true" />}
                                {formatShortDate(order.dueDate)}
                              </span>
                              {order.isExpress && (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-950/90 dark:text-amber-300">
                                  Express
                                </span>
                              )}
                            </div>

                            <div className="mt-3 flex items-center gap-2 border-t border-[var(--line-subtle)] pt-3">
                              {meta.next && (
                                <button
                                  type="button"
                                  onClick={() => onAdvanceStatus(order)}
                                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent-soft)] px-2 text-xs font-semibold text-[var(--accent-soft-text)] hover:opacity-90"
                                >
                                  <CheckCircle size={14} aria-hidden="true" />
                                  {meta.nextLabel}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onOpenReceipt(order)}
                                aria-label={`Cetak nota ${order.invoiceNo}`}
                                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--line-subtle)] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-strong)]"
                              >
                                <Printer size={16} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(order)}
                                aria-label={`Hapus order ${order.invoiceNo}`}
                                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--line-subtle)] text-red-700 hover:bg-red-100 dark:text-red-400 dark:hover:bg-red-950/60"
                              >
                                <Trash size={16} aria-hidden="true" />
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            }
          )}
        </div>
      ) : (
        <section className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--line-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                  <th className="px-5 py-3">Nota & Pelanggan</th>
                  <th className="px-4 py-3">Sepatu</th>
                  <th className="px-4 py-3">Estimasi</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Pembayaran</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-subtle)]">
                {filtered.map((order) => {
                  const meta = ORDER_STATUS_META[order.status];
                  const late = isOverdue(order);
                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-[var(--surface-hover)]"
                    >
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => onOpenOrder(order)}
                          className="text-left"
                        >
                          <p className="font-semibold text-[var(--text-strong)]">
                            {order.customerName}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {order.invoiceNo}
                          </p>
                        </button>
                      </td>
                      <td className="px-4 py-3.5">
                        {order.items.length} pasang ({order.items[0]?.brand})
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={
                            late
                              ? "font-semibold text-red-700 dark:text-red-400"
                              : ""
                          }
                        >
                          {formatShortDate(order.dueDate)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-semibold whitespace-nowrap">
                        {formatIDR(order.totalAmount)}
                      </td>
                      <td className="px-4 py-3.5">
                        <PaymentStatusBadge status={order.paymentStatus} />
                      </td>
                      <td className="px-4 py-3.5">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {meta.next && (
                            <button
                              type="button"
                              onClick={() => onAdvanceStatus(order)}
                              className="min-h-[40px] rounded-lg bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent-soft-text)]"
                            >
                              {meta.nextLabel}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(order)}
                            aria-label={`Nota ${order.invoiceNo}`}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--line-subtle)] text-[var(--text-muted)] hover:text-[var(--text-strong)]"
                          >
                            <Printer size={16} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(order)}
                            aria-label={`Hapus order ${order.invoiceNo}`}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--line-subtle)] text-red-700 hover:bg-red-100 dark:text-red-400 dark:hover:bg-red-950/60"
                          >
                            <Trash size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-order-title"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-lg bg-[var(--surface)] text-[var(--text-primary)] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--line-subtle)] px-5 py-4">
              <h2
                id="delete-order-title"
                className="text-base font-bold text-[var(--text-strong)]"
              >
                Hapus Order?
              </h2>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                aria-label="Tutup konfirmasi hapus"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-strong)]"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-2 p-5 text-sm">
              <p>
                Order{" "}
                <strong className="text-[var(--text-strong)]">
                  {deleteTarget.invoiceNo}
                </strong>{" "}
                milik{" "}
                <strong className="text-[var(--text-strong)]">
                  {deleteTarget.customerName}
                </strong>{" "}
                akan dihapus permanen.
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Total: {formatIDR(deleteTarget.totalAmount)} ({deleteTarget.items.length}{" "}
                pasang sepatu).
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-[var(--line-subtle)] px-5 py-4">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] rounded-lg px-4 text-sm font-semibold text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-strong)]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteOrder(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
              >
                <Trash size={16} aria-hidden="true" />
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
