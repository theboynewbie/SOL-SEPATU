"use client";

import { useEffect, useState } from "react";
import {
  ArrowCounterClockwise,
  Bluetooth,
  CheckCircle,
  Printer,
  Trash,
} from "@phosphor-icons/react";
import {
  buildTestPrintEscPos,
  connectBluetoothPrinter,
  disconnectBluetooth,
  getConnectedBluetoothName,
  isWebBluetoothSupported,
  isWebSerialSupported,
  loadLogoRasterEscPos,
  printViaWebBluetooth,
} from "@/lib/escpos";
import { PrinterPaperWidth, ShopSettings } from "@/lib/types";

interface SettingsViewProps {
  settings: ShopSettings;
  onSave: (next: ShopSettings) => void;
  onResetDemo: () => void;
  onClearAll: () => void;
}

export function SettingsView({
  settings,
  onSave,
  onResetDemo,
  onClearAll,
}: SettingsViewProps) {
  const [form, setForm] = useState<ShopSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);
  const [bleSupported, setBleSupported] = useState(false);
  const [serialSupported, setSerialSupported] = useState(false);
  const [connectedPrinter, setConnectedPrinter] = useState<string | null>(null);
  const [printerBusy, setPrinterBusy] = useState(false);
  const [printerStatus, setPrinterStatus] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    setBleSupported(isWebBluetoothSupported());
    setSerialSupported(isWebSerialSupported());
    setConnectedPrinter(getConnectedBluetoothName());
  }, []);

  const handleConnectBle = async () => {
    setPrinterBusy(true);
    setPrinterStatus(null);
    try {
      const name = await connectBluetoothPrinter();
      setConnectedPrinter(name);
      setPrinterStatus({ tone: "ok", text: `Terhubung ke ${name}.` });
    } catch (error) {
      setPrinterStatus({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal menghubungkan printer Bluetooth.",
      });
    } finally {
      setPrinterBusy(false);
    }
  };

  const handleTestPrint = async () => {
    setPrinterBusy(true);
    setPrinterStatus(null);
    try {
      const width = form.printerWidth ?? "58mm";
      const logoRaster = await loadLogoRasterEscPos("/sosa-logo.png", width);
      const payload = buildTestPrintEscPos(
        form,
        width,
        form.printerAutoCut ?? true,
        logoRaster
      );
      const name = await printViaWebBluetooth(payload);
      setConnectedPrinter(name);
      setPrinterStatus({
        tone: "ok",
        text: `Tes cetak berhasil dikirim ke ${name}.`,
      });
    } catch (error) {
      setPrinterStatus({
        tone: "error",
        text:
          error instanceof Error ? error.message : "Gagal melakukan tes cetak.",
      });
    } finally {
      setPrinterBusy(false);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onSave(form);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-4 lg:space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[var(--text-strong)] sm:text-2xl">
          Pengaturan Toko & Nota
        </h1>
        <p className="mt-0.5 text-sm text-[var(--text-muted)]">
          Sesuaikan identitas toko, catatan kaki struk thermal, dan format pesan WhatsApp.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 lg:space-y-6">
        <section className="surface-card space-y-4 p-5">
          <h2 className="text-base font-bold text-[var(--text-strong)]">
            Identitas Usaha
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="set-name"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Nama Toko
              </label>
              <input
                id="set-name"
                type="text"
                value={form.shopName}
                onChange={(event) =>
                  setForm({ ...form, shopName: event.target.value })
                }
                className="surface-input min-h-[44px] w-full px-3 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="set-tagline"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Subjudul Nota
              </label>
              <input
                id="set-tagline"
                type="text"
                value={form.tagline}
                onChange={(event) =>
                  setForm({ ...form, tagline: event.target.value })
                }
                className="surface-input min-h-[44px] w-full px-3 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="set-wa"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Nomor WhatsApp Toko
              </label>
              <input
                id="set-wa"
                type="tel"
                value={form.whatsapp}
                onChange={(event) =>
                  setForm({ ...form, whatsapp: event.target.value })
                }
                className="surface-input min-h-[44px] w-full px-3 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="set-cashier"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Nama Pengguna / Kasir
              </label>
              <input
                id="set-cashier"
                type="text"
                value={form.cashierName}
                onChange={(event) =>
                  setForm({ ...form, cashierName: event.target.value })
                }
                className="surface-input min-h-[44px] w-full px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="set-addr"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Alamat Workshop
              </label>
              <input
                id="set-addr"
                type="text"
                value={form.address}
                onChange={(event) =>
                  setForm({ ...form, address: event.target.value })
                }
                className="surface-input min-h-[44px] w-full px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="set-footer"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Catatan Kaki Struk Thermal
              </label>
              <textarea
                id="set-footer"
                rows={2}
                value={form.receiptFooter}
                onChange={(event) =>
                  setForm({ ...form, receiptFooter: event.target.value })
                }
                className="surface-input w-full px-3 py-2 text-sm"
              />
            </div>
          </div>
        </section>

        <section className="surface-card space-y-4 p-5">
          <div>
            <h2 className="text-base font-bold text-[var(--text-strong)]">
              Template Pesan WhatsApp
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Variabel tersedia: {"{nama}"}, {"{nota}"}, {"{toko}"}, {"{sepatu}"},{" "}
              {"{total}"}, {"{sisa}"}, {"{estimasi}"}.
            </p>
          </div>
          <div>
            <label
              htmlFor="set-wa-receipt"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Pesan Nota Order Masuk
            </label>
            <textarea
              id="set-wa-receipt"
              rows={3}
              value={form.waTemplateReceipt}
              onChange={(event) =>
                setForm({ ...form, waTemplateReceipt: event.target.value })
              }
              className="surface-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="set-wa-ready"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Pesan Sepatu Siap Diambil
            </label>
            <textarea
              id="set-wa-ready"
              rows={3}
              value={form.waTemplateReady}
              onChange={(event) =>
                setForm({ ...form, waTemplateReady: event.target.value })
              }
              className="surface-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <CheckCircle size={18} aria-hidden="true" />
              Simpan Pengaturan
            </button>
            {savedNotice && (
              <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                Pengaturan tersimpan.
              </span>
            )}
          </div>
        </section>
      </form>

      <section className="surface-card space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--text-strong)]">
              Printer Thermal & Mini
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Mendukung printer thermal Bluetooth (58mm/80mm ESC/POS), USB Serial,
              serta Print Browser universal.
            </p>
          </div>
          {connectedPrinter && (
            <span className="inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-300">
              Terhubung: {connectedPrinter}
            </span>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="set-paper-width"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Ukuran Kertas Default
            </label>
            <select
              id="set-paper-width"
              value={form.printerWidth ?? "58mm"}
              onChange={(event) =>
                setForm({
                  ...form,
                  printerWidth: event.target.value as PrinterPaperWidth,
                })
              }
              className="surface-input min-h-[44px] w-full px-3 text-sm"
            >
              <option value="58mm">58mm (Printer Mini / 32 kolom)</option>
              <option value="80mm">80mm (Printer Kasir / 48 kolom)</option>
            </select>
          </div>
          <div className="flex items-end">
            <label className="inline-flex min-h-[44px] items-center gap-2.5 text-sm font-medium text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={form.printerAutoCut ?? true}
                onChange={(event) =>
                  setForm({ ...form, printerAutoCut: event.target.checked })
                }
                className="h-4 w-4 rounded border-[var(--line-strong)] accent-blue-600"
              />
              Potong kertas otomatis (auto-cut)
            </label>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs text-[var(--text-muted)]">
          <span className="rounded-md bg-[var(--surface-elevated)] px-2.5 py-1 ring-1 ring-[var(--line-subtle)]">
            Web Bluetooth: {bleSupported ? "Didukung" : "Tidak didukung browser ini"}
          </span>
          <span className="rounded-md bg-[var(--surface-elevated)] px-2.5 py-1 ring-1 ring-[var(--line-subtle)]">
            USB Serial: {serialSupported ? "Didukung" : "Tidak didukung browser ini"}
          </span>
        </div>

        {printerStatus && (
          <p
            role={printerStatus.tone === "error" ? "alert" : "status"}
            className={`rounded-lg border px-3 py-2 text-xs font-medium ${
              printerStatus.tone === "ok"
                ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
                : "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
            }`}
          >
            {printerStatus.text}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={printerBusy}
            onClick={handleConnectBle}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Bluetooth size={18} aria-hidden="true" />
            Hubungkan Bluetooth
          </button>
          <button
            type="button"
            disabled={printerBusy}
            onClick={handleTestPrint}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--surface-elevated)] px-4 text-sm font-semibold text-[var(--text-primary)] ring-1 ring-[var(--line-subtle)] hover:bg-[var(--surface-hover)] disabled:opacity-60"
          >
            <Printer size={18} aria-hidden="true" />
            Tes Cetak
          </button>
          {connectedPrinter && (
            <button
              type="button"
              onClick={() => {
                disconnectBluetooth();
                setConnectedPrinter(null);
                setPrinterStatus({
                  tone: "ok",
                  text: "Koneksi printer Bluetooth diputus.",
                });
              }}
              className="min-h-[44px] rounded-lg px-4 text-sm font-semibold text-red-700 hover:bg-red-100 dark:text-red-400 dark:hover:bg-red-950/60"
            >
              Putuskan
            </button>
          )}
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          Catatan: Klik <strong>Simpan Pengaturan</strong> di atas jika kamu mengubah
          ukuran kertas default atau opsi auto-cut. Cetak Bluetooth & USB langsung
          bekerja optimal di Chrome / Edge (HTTPS atau localhost).
        </p>
      </section>

      <section className="surface-card space-y-3 p-5">
        <h2 className="text-base font-bold text-[var(--text-strong)]">
          Data Simulasi Preview
        </h2>
        <p className="text-sm text-[var(--text-muted)]">
          Gunakan tombol di bawah untuk mengembalikan data contoh atau mengosongkan semua order agar kamu bisa mencoba tampilan kosong.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--surface-elevated)] px-4 text-sm font-semibold text-[var(--text-primary)] ring-1 ring-[var(--line-subtle)] hover:bg-[var(--surface-hover)]"
          >
            <ArrowCounterClockwise size={18} aria-hidden="true" />
            Muat Ulang Data Contoh
          </button>
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
          >
            <Trash size={18} aria-hidden="true" />
            Kosongkan Order & Pengeluaran
          </button>
        </div>
      </section>
    </div>
  );
}
