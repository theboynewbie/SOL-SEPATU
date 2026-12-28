"use client";

import { useEffect } from "react";
import { Printer, WhatsappLogo, X } from "@phosphor-icons/react";
import {
  buildWaMessage,
  formatDateTime,
  formatIDR,
  formatShortDate,
  normalizePhoneForWA,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_META,
} from "@/lib/format";
import { Order, ShopSettings } from "@/lib/types";

interface ReceiptModalProps {
  order: Order | null;
  settings: ShopSettings;
  onClose: () => void;
}

export function ReceiptModal({ order, settings, onClose }: ReceiptModalProps) {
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
  const waTemplate =
    order.status === "siap_diambil"
      ? settings.waTemplateReady
      : settings.waTemplateReceipt;
  const waText = buildWaMessage(waTemplate, order, settings.shopName);
  const waUrl = `https://wa.me/${normalizePhoneForWA(order.customerPhone)}?text=${encodeURIComponent(
    waText
  )}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg bg-[var(--surface)] text-[var(--text-primary)] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--line-subtle)] px-5 py-4">
          <h2 id="receipt-modal-title" className="text-base font-bold text-[var(--text-strong)]">
            Nota Thermal & Kirim WA
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal nota"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-strong)]"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-5">
          <div
            id="thermal-receipt-print"
            className="mx-auto max-w-[300px] rounded-md border border-dashed border-[var(--line-strong)] bg-white p-4 font-mono text-xs text-gray-900"
          >
            <div className="text-center">
              <p className="text-sm font-bold tracking-tight">{settings.shopName}</p>
              <p className="text-[11px] text-gray-700">{settings.tagline}</p>
              <p className="text-[11px] text-gray-700">{settings.address}</p>
              <p className="text-[11px] text-gray-700">WA: {settings.whatsapp}</p>
            </div>

            <div className="my-3 border-t border-dashed border-gray-400" />

            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between gap-2">
                <span>Nota</span>
                <span className="font-bold">{order.invoiceNo}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Masuk</span>
                <span>{formatDateTime(order.createdAt)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Estimasi</span>
                <span>{formatShortDate(order.dueDate)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Pelanggan</span>
                <span className="text-right font-semibold">{order.customerName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>No. WA</span>
                <span>{order.customerPhone || "-"}</span>
              </div>
            </div>

            <div className="my-3 border-t border-dashed border-gray-400" />

            <div className="space-y-2.5 text-[11px]">
              {order.items.map((item) => (
                <div key={item.id}>
                  <div className="flex justify-between gap-2 font-semibold">
                    <span>
                      {item.brand} ({item.size})
                    </span>
                    <span className="whitespace-nowrap">{formatIDR(item.price)}</span>
                  </div>
                  <p className="text-gray-700">
                    {item.serviceName}, {item.material}, {item.color}
                  </p>
                  {item.addOnNames.length > 0 && (
                    <p className="text-gray-700">Add-on: {item.addOnNames.join(", ")}</p>
                  )}
                  {item.conditionNote && (
                    <p className="text-gray-600">Kondisi: {item.conditionNote}</p>
                  )}
                </div>
              ))}
            </div>

            <div className="my-3 border-t border-dashed border-gray-400" />

            <div className="space-y-1 text-[11px]">
              {order.discount > 0 && (
                <div className="flex justify-between">
                  <span>Diskon</span>
                  <span>-{formatIDR(order.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs font-bold">
                <span>Total</span>
                <span>{formatIDR(order.totalAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span>Dibayar ({PAYMENT_METHOD_LABEL[order.paymentMethod]})</span>
                <span>{formatIDR(order.paidAmount)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Sisa Bayar</span>
                <span>{formatIDR(remaining)}</span>
              </div>
              <div className="flex justify-between">
                <span>Status</span>
                <span className="font-bold">
                  {PAYMENT_STATUS_META[order.paymentStatus].label}
                </span>
              </div>
            </div>

            <div className="my-3 border-t border-dashed border-gray-400" />
            <p className="text-center text-[10px] leading-relaxed text-gray-700">
              {settings.receiptFooter}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--line-subtle)] px-5 py-4">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <WhatsappLogo size={18} aria-hidden="true" />
            Kirim ke WA
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Printer size={18} aria-hidden="true" />
            Cetak Struk
          </button>
        </div>
      </div>
    </div>
  );
}
