"use client";

import { useMemo } from "react";
import { CheckCircle, Printer, WhatsappLogo } from "@phosphor-icons/react";
import {
  buildWaMessage,
  formatIDR,
  formatShortDate,
  normalizePhoneForWA,
} from "@/lib/format";
import { Order, ShopSettings } from "@/lib/types";
import { PaymentStatusBadge } from "../ui/Badges";

interface PickupViewProps {
  orders: Order[];
  settings: ShopSettings;
  searchQuery: string;
  onOpenOrder: (order: Order) => void;
  onSettleAndComplete: (order: Order) => void;
  onOpenReceipt: (order: Order) => void;
}

export function PickupView({
  orders,
  settings,
  searchQuery,
  onOpenOrder,
  onSettleAndComplete,
  onOpenReceipt,
}: PickupViewProps) {
  const readyOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (order.status !== "siap_diambil") return false;
      if (!q) return true;
      return (
        order.invoiceNo.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerPhone.toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery]);

  const unpaidInProgress = useMemo(() => {
    return orders.filter(
      (order) =>
        order.status !== "siap_diambil" &&
        order.status !== "selesai" &&
        order.paidAmount < order.totalAmount
    );
  }, [orders]);

  return (
    <div className="space-y-4 lg:space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[var(--text-strong)] sm:text-2xl">
          Pengambilan & Pelunasan
        </h1>
        <p className="mt-0.5 text-sm text-[var(--text-muted)]">
          Kirim notifikasi WA, lunasi sisa tagihan DP, dan selesaikan serah terima sepatu.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-[var(--text-strong)]">
          Siap Diambil ({readyOrders.length})
        </h2>

        {readyOrders.length === 0 ? (
          <div className="surface-card p-8 text-center">
            <p className="text-sm font-semibold text-[var(--text-strong)]">
              Belum ada sepatu yang menunggu diambil
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Order yang statusnya diubah menjadi Siap Diambil akan otomatis muncul di sini.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {readyOrders.map((order) => {
              const remaining = Math.max(0, order.totalAmount - order.paidAmount);
              const waUrl = `https://wa.me/${normalizePhoneForWA(
                order.customerPhone
              )}?text=${encodeURIComponent(
                buildWaMessage(settings.waTemplateReady, order, settings.shopName)
              )}`;
              return (
                <article key={order.id} className="surface-card flex flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenOrder(order)}
                      className="text-left"
                    >
                      <p className="text-base font-bold text-[var(--text-strong)] hover:text-blue-600 dark:hover:text-blue-400">
                        {order.customerName}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {order.invoiceNo} | {order.customerPhone || "Tanpa no. WA"}
                      </p>
                    </button>
                    <PaymentStatusBadge status={order.paymentStatus} />
                  </div>

                  <div className="mt-3 space-y-1 text-sm text-[var(--text-primary)]">
                    {order.items.map((item) => (
                      <p key={item.id}>
                        {item.brand} ({item.color}) : {item.serviceName}
                      </p>
                    ))}
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-[var(--surface-elevated)] p-3 text-xs ring-1 ring-[var(--line-subtle)]">
                    <div>
                      <p className="text-[var(--text-muted)]">Total</p>
                      <p className="mt-0.5 text-sm font-bold text-[var(--text-strong)]">
                        {formatIDR(order.totalAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--text-muted)]">Sisa Bayar</p>
                      <p
                        className={`mt-0.5 text-sm font-bold ${
                          remaining > 0
                            ? "text-amber-700 dark:text-amber-400"
                            : "text-emerald-700 dark:text-emerald-400"
                        }`}
                      >
                        {remaining > 0 ? formatIDR(remaining) : "Lunas"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onSettleAndComplete(order)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      <CheckCircle size={16} aria-hidden="true" />
                      {remaining > 0 ? "Lunasi & Serahkan" : "Serah Terima"}
                    </button>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <WhatsappLogo size={16} aria-hidden="true" />
                      Info WA
                    </a>
                    <button
                      type="button"
                      onClick={() => onOpenReceipt(order)}
                      aria-label={`Nota ${order.invoiceNo}`}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--line-subtle)] text-[var(--text-muted)] hover:text-[var(--text-strong)]"
                    >
                      <Printer size={18} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="surface-card overflow-hidden">
        <div className="p-5">
          <h2 className="text-base font-bold text-[var(--text-strong)]">
            Masih Dikerjakan dengan Sisa Tagihan ({unpaidInProgress.length})
          </h2>
        </div>
        {unpaidInProgress.length === 0 ? (
          <div className="border-t border-[var(--line-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
            Semua order yang masih berjalan sudah lunas.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-y border-[var(--line-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                  <th className="px-5 py-3">Pelanggan</th>
                  <th className="px-4 py-3">Deadline</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Sisa</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-subtle)]">
                {unpaidInProgress.map((order) => (
                  <tr key={order.id} className="hover:bg-[var(--surface-hover)]">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[var(--text-strong)]">
                        {order.customerName}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {order.invoiceNo}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {formatShortDate(order.dueDate)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {formatIDR(order.totalAmount)}
                    </td>
                    <td className="px-4 py-3.5 font-semibold whitespace-nowrap text-amber-700 dark:text-amber-400">
                      {formatIDR(order.totalAmount - order.paidAmount)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenOrder(order)}
                        className="min-h-[40px] rounded-lg bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent-soft-text)]"
                      >
                        Buka Detail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
