"use client";

import { useEffect, useState } from "react";
import { ArrowCounterClockwise, CheckCircle, Trash } from "@phosphor-icons/react";
import { ShopSettings } from "@/lib/types";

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

  useEffect(() => {
    setForm(settings);
  }, [settings]);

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
