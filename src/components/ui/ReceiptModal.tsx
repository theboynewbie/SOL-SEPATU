"use client";

import { useEffect, useState } from "react";
import {
  Bluetooth,
  Printer,
  Tag,
  Usb,
  WhatsappLogo,
  X,
} from "@phosphor-icons/react";
import {
  buildLabelEscPos,
  buildReceiptEscPos,
  getConnectedBluetoothName,
  isWebBluetoothSupported,
  isWebSerialSupported,
  loadLogoRasterEscPos,
  printViaWebBluetooth,
  printViaWebSerial,
} from "@/lib/escpos";
import {
  buildWaMessage,
  formatDateTime,
  formatIDR,
  formatShortDate,
  normalizePhoneForWA,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_META,
} from "@/lib/format";
import { Order, PrinterPaperWidth, ShopSettings } from "@/lib/types";

interface ReceiptModalProps {
  order: Order | null;
  settings: ShopSettings;
  onClose: () => void;
}

export function ReceiptModal({ order, settings, onClose }: ReceiptModalProps) {
  const [docMode, setDocMode] = useState<"receipt" | "label">("receipt");
  const [paperWidth, setPaperWidth] = useState<PrinterPaperWidth>(
    settings.printerWidth ?? "58mm"
  );
  const [printing, setPrinting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const [bleSupported, setBleSupported] = useState(false);
  const [serialSupported, setSerialSupported] = useState(false);
  const [connectedPrinter, setConnectedPrinter] = useState<string | null>(null);

  useEffect(() => {
    setBleSupported(isWebBluetoothSupported());
    setSerialSupported(isWebSerialSupported());
    setConnectedPrinter(getConnectedBluetoothName());
  }, [order]);

  useEffect(() => {
    if (!order) return;
    setPaperWidth(settings.printerWidth ?? "58mm");
    setDocMode("receipt");
    setStatusMsg(null);
  }, [order, settings.printerWidth]);

  useEffect(() => {
    if (!order) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [order, onClose]);

  if (!order) return null;

  const autoCut = settings.printerAutoCut ?? true;
  const remaining = Math.max(0, order.totalAmount - order.paidAmount);
  const waTemplate =
    order.status === "siap_diambil"
      ? settings.waTemplateReady
      : settings.waTemplateReceipt;
  const waText = buildWaMessage(waTemplate, order, settings.shopName);
  const waUrl = `https://wa.me/${normalizePhoneForWA(
    order.customerPhone
  )}?text=${encodeURIComponent(waText)}`;

  const buildPayload = async () => {
    const logoRaster = await loadLogoRasterEscPos("/sosa-logo.png", paperWidth);
    return docMode === "receipt"
      ? buildReceiptEscPos(order, settings, paperWidth, autoCut, logoRaster)
      : buildLabelEscPos(order, settings, paperWidth, autoCut, logoRaster);
  };

  const handleBluetoothPrint = async () => {
    setPrinting(true);
    setStatusMsg(null);
    try {
      const payload = await buildPayload();
      const deviceName = await printViaWebBluetooth(payload);
      setConnectedPrinter(deviceName);
      setStatusMsg({
        tone: "ok",
        text: `${docMode === "receipt" ? "Nota" : "Label sepatu"} terkirim ke ${deviceName}.`,
      });
    } catch (error) {
      setStatusMsg({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal mencetak via Bluetooth.",
      });
    } finally {
      setPrinting(false);
    }
  };

  const handleSerialPrint = async () => {
    setPrinting(true);
    setStatusMsg(null);
    try {
      const payload = await buildPayload();
      await printViaWebSerial(payload);
      setStatusMsg({
        tone: "ok",
        text: `${docMode === "receipt" ? "Nota" : "Label sepatu"} terkirim ke printer USB.`,
      });
    } catch (error) {
      setStatusMsg({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal mencetak via USB Serial.",
      });
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg bg-[var(--surface)] text-[var(--text-primary)] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--line-subtle)] px-5 py-4">
          <div>
            <h2
              id="receipt-modal-title"
              className="text-base font-bold text-[var(--text-strong)]"
            >
              Cetak Nota Thermal & Kirim WA
            </h2>
            {connectedPrinter && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                Terhubung: {connectedPrinter}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal nota"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-strong)]"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line-subtle)] px-5 py-3">
          <div className="inline-flex rounded-lg bg-[var(--surface-elevated)] p-1 ring-1 ring-[var(--line-subtle)]">
            <button
              type="button"
              onClick={() => setDocMode("receipt")}
              aria-pressed={docMode === "receipt"}
              className={`min-h-[36px] rounded-md px-3 text-xs font-semibold ${
                docMode === "receipt"
                  ? "bg-blue-600 text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text-strong)]"
              }`}
            >
              Nota
            </button>
            <button
              type="button"
              onClick={() => setDocMode("label")}
              aria-pressed={docMode === "label"}
              className={`inline-flex min-h-[36px] items-center gap-1 rounded-md px-3 text-xs font-semibold ${
                docMode === "label"
                  ? "bg-blue-600 text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text-strong)]"
              }`}
            >
              <Tag size={14} aria-hidden="true" />
              Label Sepatu ({order.items.length})
            </button>
          </div>

          <div className="inline-flex rounded-lg bg-[var(--surface-elevated)] p-1 ring-1 ring-[var(--line-subtle)]">
            {(["58mm", "80mm"] as const).map((width) => (
              <button
                key={width}
                type="button"
                onClick={() => setPaperWidth(width)}
                aria-pressed={paperWidth === width}
                className={`min-h-[36px] rounded-md px-3 text-xs font-semibold ${
                  paperWidth === width
                    ? "bg-blue-600 text-white"
                    : "text-[var(--text-muted)] hover:text-[var(--text-strong)]"
                }`}
              >
                {width}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[56vh] overflow-y-auto p-5">
          {statusMsg && (
            <p
              role={statusMsg.tone === "error" ? "alert" : "status"}
              className={`mb-4 rounded-lg border px-3 py-2 text-xs font-medium ${
                statusMsg.tone === "ok"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
                  : "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
              }`}
            >
              {statusMsg.text}
            </p>
          )}

          <div
            id="thermal-receipt-print"
            data-paper-width={paperWidth}
            className={`mx-auto rounded-md border border-dashed border-[var(--line-strong)] bg-white p-4 font-mono text-gray-900 ${
              paperWidth === "58mm" ? "max-w-[240px] text-[11px]" : "max-w-[320px] text-xs"
            }`}
          >
            {docMode === "receipt" ? (
              <>
                <div className="text-center">
                  <img
                    src="/sosa-logo.png"
                    alt={`Logo ${settings.shopName}`}
                    width={64}
                    height={68}
                    className={`mx-auto mb-1.5 w-auto object-contain brightness-0 ${
                      paperWidth === "58mm" ? "h-12" : "h-14"
                    }`}
                  />
                  <p className="text-[11px] text-gray-700">{settings.tagline}</p>
                  <p className="text-[11px] text-gray-700">{settings.address}</p>
                  <p className="text-[11px] text-gray-700">
                    WA: {settings.whatsapp}
                  </p>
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
                    <span className="text-right font-semibold">
                      {order.customerName}
                    </span>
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
                        <span className="whitespace-nowrap">
                          {formatIDR(item.price)}
                        </span>
                      </div>
                      <p className="text-gray-700">
                        {item.serviceName}, {item.material}, {item.color}
                      </p>
                      {item.addOnNames.length > 0 && (
                        <p className="text-gray-700">
                          Add-on: {item.addOnNames.join(", ")}
                        </p>
                      )}
                      {item.conditionNote && (
                        <p className="text-gray-600">
                          Kondisi: {item.conditionNote}
                        </p>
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
                    <span>
                      Dibayar ({PAYMENT_METHOD_LABEL[order.paymentMethod]})
                    </span>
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
              </>
            ) : (
              <div className="space-y-4">
                {order.items.map((item, idx) => (
                  <div
                    key={item.id}
                    className={
                      idx > 0 ? "border-t border-dashed border-gray-400 pt-4" : ""
                    }
                  >
                    <div className="text-center">
                      <img
                        src="/sosa-logo.png"
                        alt={`Logo ${settings.shopName}`}
                        width={40}
                        height={43}
                        className="mx-auto mb-1 h-9 w-auto object-contain brightness-0"
                      />
                      <p className="text-sm font-bold">{order.invoiceNo}</p>
                      <p className="text-[10px] text-gray-700">
                        {settings.shopName} | {idx + 1}/{order.items.length}
                        {order.isExpress ? " [EXPRESS]" : ""}
                      </p>
                    </div>
                    <div className="my-2 border-t border-dashed border-gray-400" />
                    <p className="font-bold">{order.customerName}</p>
                    <p>
                      {item.brand} ({item.size})
                    </p>
                    <p className="text-gray-700">
                      {item.color} | {item.material}
                    </p>
                    <p className="text-gray-700">{item.serviceName}</p>
                    {item.addOnNames.length > 0 && (
                      <p className="text-gray-700">
                        + {item.addOnNames.join(", ")}
                      </p>
                    )}
                    <div className="mt-2 flex justify-between border-t border-dashed border-gray-400 pt-1.5 text-[10px] font-semibold">
                      <span>Deadline</span>
                      <span>{formatShortDate(order.dueDate)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {!bleSupported && (
            <p className="mt-3 text-center text-[11px] text-[var(--text-muted)]">
              Browser ini tidak mendukung cetak Bluetooth langsung. Gunakan Chrome/Edge
              untuk Bluetooth/USB, atau klik <strong>Print Browser</strong>.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--line-subtle)] px-5 py-4">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <WhatsappLogo size={17} aria-hidden="true" />
            Kirim WA
          </a>
          <button
            type="button"
            disabled={printing}
            onClick={handleBluetoothPrint}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Bluetooth size={17} aria-hidden="true" />
            {printing ? "Mencetak..." : "Cetak Bluetooth"}
          </button>
          {serialSupported && (
            <button
              type="button"
              disabled={printing}
              onClick={handleSerialPrint}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--surface-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] ring-1 ring-[var(--line-subtle)] hover:bg-[var(--surface-hover)] disabled:opacity-60"
            >
              <Usb size={17} aria-hidden="true" />
              USB
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--surface-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] ring-1 ring-[var(--line-subtle)] hover:bg-[var(--surface-hover)]"
          >
            <Printer size={17} aria-hidden="true" />
            Print Browser
          </button>
        </div>
      </div>
    </div>
  );
}
