"use client";

import { useEffect, useState } from "react";
import {
  Camera,
  CheckCircle,
  Printer,
  Trash,
  WhatsappLogo,
  X,
} from "@phosphor-icons/react";
import {
  buildWaMessage,
  formatDateTime,
  formatIDR,
  formatShortDate,
  isOverdue,
  normalizePhoneForWA,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABEL,
} from "@/lib/format";
import { compressShoePhoto } from "@/lib/image-compress";
import { Order, OrderStatus, PaymentMethod, ShopSettings } from "@/lib/types";
import { OrderStatusBadge, PaymentStatusBadge } from "./Badges";

interface OrderDetailModalProps {
  order: Order | null;
  settings: ShopSettings;
  onClose: () => void;
  onUpdate: (orderId: string, patch: Partial<Order>) => void;
  onDelete: (orderId: string) => void;
  onOpenReceipt: (order: Order) => void;
}

const STATUS_SEQUENCE: OrderStatus[] = [
  "masuk",
  "proses",
  "drying_qc",
  "siap_diambil",
  "selesai",
];

export function OrderDetailModal({
  order,
  settings,
  onClose,
  onUpdate,
  onDelete,
  onOpenReceipt,
}: OrderDetailModalProps) {
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("tunai");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!order) return;
    const remaining = Math.max(0, order.totalAmount - order.paidAmount);
    setPayAmount(remaining > 0 ? String(remaining) : "");
    setPayMethod(order.paymentMethod);
    setConfirmDelete(false);
  }, [order]);

  useEffect(() => {
    if (!order) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [order, onClose]);

  if (!order) return null;

  const remaining = Math.max(0, order.totalAmount - order.paidAmount);
  const overdue = isOverdue(order);

  const handlePhotoUpload = async (
    itemId: string,
    field: "photoBefore" | "photoAfter",
    file: File | undefined
  ) => {
    if (!file) return;
    try {
      const result = await compressShoePhoto(file, 1024, 0.72);
      const nextItems = order.items.map((item) =>
        item.id === itemId ? { ...item, [field]: result.dataUrl } : item
      );
      onUpdate(order.id, { items: nextItems });
    } catch {
      if (file.size > 1_500_000) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") return;
        const nextItems = order.items.map((item) =>
          item.id === itemId ? { ...item, [field]: reader.result as string } : item
        );
        onUpdate(order.id, { items: nextItems });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSettle = (event: React.FormEvent) => {
    event.preventDefault();
    const numeric = Math.max(0, Number(payAmount) || 0);
    if (numeric <= 0) return;
    const nextPaid = Math.min(order.totalAmount, order.paidAmount + numeric);
    const nextPaymentStatus =
      nextPaid >= order.totalAmount ? "lunas" : nextPaid > 0 ? "dp" : "belum_bayar";
    onUpdate(order.id, {
      paidAmount: nextPaid,
      paymentStatus: nextPaymentStatus,
      paymentMethod: payMethod,
    });
    setPayAmount("");
  };

  const waTemplate =
    order.status === "siap_diambil"
      ? settings.waTemplateReady
      : settings.waTemplateReceipt;
  const waUrl = `https://wa.me/${normalizePhoneForWA(
    order.customerPhone
  )}?text=${encodeURIComponent(buildWaMessage(waTemplate, order, settings.shopName))}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-detail-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-lg bg-[var(--surface)] text-[var(--text-primary)] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--line-subtle)] px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="order-detail-title"
                className="text-lg font-bold text-[var(--text-strong)]"
              >
                {order.invoiceNo}
              </h2>
              <OrderStatusBadge status={order.status} />
              <PaymentStatusBadge status={order.paymentStatus} />
              {overdue && (
                <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800 dark:bg-red-950/90 dark:text-red-300">
                  Terlambat
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {order.customerName} | {order.customerPhone || "Tanpa no. WA"} | Masuk{" "}
              {formatDateTime(order.createdAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail order"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-strong)]"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto p-5">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Progres Pengerjaan
            </p>
            <div className="flex flex-wrap gap-2">
              {STATUS_SEQUENCE.map((step) => {
                const isActive = order.status === step;
                return (
                  <button
                    key={step}
                    type="button"
                    onClick={() =>
                      onUpdate(order.id, {
                        status: step,
                        completedAt:
                          step === "selesai" ? new Date().toISOString() : order.completedAt,
                      })
                    }
                    className={`min-h-[44px] rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                      isActive
                        ? "bg-blue-600 text-white"
                        : "bg-[var(--surface-elevated)] text-[var(--text-primary)] ring-1 ring-[var(--line-subtle)] hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    {ORDER_STATUS_META[step].label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Estimasi selesai: {formatShortDate(order.dueDate)}
              {order.isExpress ? " (Prioritas Express 24 Jam)" : ""}
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Detail Sepatu ({order.items.length} pasang)
            </p>
            {order.items.map((item) => (
              <div
                key={item.id}
                className="rounded-lg bg-[var(--surface-elevated)] p-4 ring-1 ring-[var(--line-subtle)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-strong)]">
                      {item.brand} ({item.color}, UK {item.size})
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {item.material} | {item.serviceName}
                      {item.addOnNames.length > 0
                        ? ` + ${item.addOnNames.join(", ")}`
                        : ""}
                    </p>
                    {item.conditionNote && (
                      <p className="mt-1.5 text-xs text-[var(--text-primary)]">
                        Catatan kondisi: {item.conditionNote}
                      </p>
                    )}
                  </div>
                  <p className="text-sm font-bold text-[var(--text-strong)]">
                    {formatIDR(item.price)}
                  </p>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {(["photoBefore", "photoAfter"] as const).map((field) => {
                    const label = field === "photoBefore" ? "Foto Sebelum" : "Foto Sesudah";
                    const src = item[field];
                    return (
                      <div key={field} className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-[var(--text-muted)]">
                            {label}
                          </span>
                          <label className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]">
                            <Camera size={14} aria-hidden="true" />
                            <span>{src ? "Ganti" : "Upload"}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(event) =>
                                handlePhotoUpload(item.id, field, event.target.files?.[0])
                              }
                            />
                          </label>
                        </div>
                        {src ? (
                          <img
                            src={src}
                            alt={`${label} ${item.brand}`}
                            width={320}
                            height={180}
                            className="aspect-video w-full rounded-md object-cover"
                          />
                        ) : (
                          <div className="flex aspect-video items-center justify-center rounded-md border border-dashed border-[var(--line-strong)] text-xs text-[var(--text-muted)]">
                            Belum ada foto (otomatis WebP)
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg bg-[var(--surface-elevated)] p-4 ring-1 ring-[var(--line-subtle)]">
            <div className="grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs text-[var(--text-muted)]">Total Tagihan</p>
                <p className="mt-0.5 font-bold text-[var(--text-strong)]">
                  {formatIDR(order.totalAmount)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)]">
                  Sudah Dibayar ({PAYMENT_METHOD_LABEL[order.paymentMethod]})
                </p>
                <p className="mt-0.5 font-bold text-emerald-700 dark:text-emerald-400">
                  {formatIDR(order.paidAmount)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)]">Sisa Tagihan</p>
                <p className="mt-0.5 font-bold text-[var(--text-strong)]">
                  {formatIDR(remaining)}
                </p>
              </div>
            </div>

            {remaining > 0 ? (
              <form
                onSubmit={handleSettle}
                className="mt-4 flex flex-wrap items-end gap-3 border-t border-[var(--line-subtle)] pt-4"
              >
                <div className="min-w-[140px] flex-1">
                  <label
                    htmlFor="detail-pay-amount"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Nominal Pembayaran (Rp)
                  </label>
                  <input
                    id="detail-pay-amount"
                    type="number"
                    min={1}
                    max={remaining}
                    value={payAmount}
                    onChange={(event) => setPayAmount(event.target.value)}
                    className="surface-input min-h-[44px] w-full px-3 text-sm"
                  />
                </div>
                <div className="min-w-[130px]">
                  <label
                    htmlFor="detail-pay-method"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Metode
                  </label>
                  <select
                    id="detail-pay-method"
                    value={payMethod}
                    onChange={(event) => setPayMethod(event.target.value as PaymentMethod)}
                    className="surface-input min-h-[44px] w-full px-3 text-sm"
                  >
                    <option value="tunai">Tunai</option>
                    <option value="qris">QRIS</option>
                    <option value="transfer">Transfer</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle size={18} aria-hidden="true" />
                  Catat Bayar
                </button>
              </form>
            ) : (
              <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                Pembayaran sudah lunas.
              </p>
            )}
          </div>

          {order.notes && (
            <div className="text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Catatan Order
              </p>
              <p className="mt-1 text-[var(--text-primary)]">{order.notes}</p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line-subtle)] px-5 py-4">
          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-red-700 dark:text-red-400">
                Hapus order ini?
              </span>
              <button
                type="button"
                onClick={() => {
                  onDelete(order.id);
                  onClose();
                }}
                className="min-h-[44px] rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
              >
                Ya, Hapus
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[44px] rounded-lg px-3 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-red-700 hover:bg-red-100 dark:text-red-400 dark:hover:bg-red-950/60"
            >
              <Trash size={16} aria-hidden="true" />
              Hapus
            </button>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-600 px-3.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <WhatsappLogo size={18} aria-hidden="true" />
              Kirim WA
            </a>
            <button
              type="button"
              onClick={() => onOpenReceipt(order)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-3.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Printer size={18} aria-hidden="true" />
              Nota
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
