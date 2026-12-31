"use client";

import { useMemo, useState } from "react";
import {
  Camera,
  CheckCircle,
  Plus,
  Trash,
} from "@phosphor-icons/react";
import { formatIDR, generateInvoiceNo } from "@/lib/format";
import { compressShoePhoto, formatBytes } from "@/lib/image-compress";
import {
  Order,
  PaymentMethod,
  PaymentStatus,
  ServiceItem,
  ShoeMaterial,
  ShoeOrderItem,
} from "@/lib/types";

interface PosViewProps {
  existingOrders: Order[];
  services: ServiceItem[];
  onCreateOrder: (order: Order) => void;
}

interface DraftShoe {
  id: string;
  brand: string;
  color: string;
  size: string;
  material: ShoeMaterial;
  conditionNote: string;
  serviceId: string;
  addOnIds: string[];
  photoBefore?: string;
}

const MATERIALS: ShoeMaterial[] = [
  "Canvas",
  "Suede",
  "Leather",
  "Nubuck",
  "Mesh / Knit",
  "Synthetic",
];

function createEmptyShoe(defaultServiceId: string): DraftShoe {
  return {
    id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    brand: "",
    color: "",
    size: "42",
    material: "Canvas",
    conditionNote: "",
    serviceId: defaultServiceId,
    addOnIds: [],
  };
}

export function PosView({ existingOrders, services, onCreateOrder }: PosViewProps) {
  const mainServices = useMemo(
    () => services.filter((srv) => srv.active && srv.category !== "Add-on"),
    [services]
  );
  const addOnServices = useMemo(
    () => services.filter((srv) => srv.active && srv.category === "Add-on"),
    [services]
  );

  const defaultServiceId = mainServices[0]?.id ?? "";

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [discount, setDiscount] = useState("0");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("dp");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("qris");
  const [dpAmount, setDpAmount] = useState("");
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  });
  const [shoes, setShoes] = useState<DraftShoe[]>([
    createEmptyShoe(defaultServiceId),
  ]);
  const [error, setError] = useState("");

  const calcItemPrice = (shoe: DraftShoe): number => {
    const main = services.find((srv) => srv.id === shoe.serviceId)?.price ?? 0;
    const addOns = shoe.addOnIds.reduce(
      (sum, id) => sum + (services.find((srv) => srv.id === id)?.price ?? 0),
      0
    );
    return main + addOns;
  };

  const subtotal = shoes.reduce((sum, shoe) => sum + calcItemPrice(shoe), 0);
  const discountNum = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const totalAmount = Math.max(0, subtotal - discountNum);
  const effectivePaid =
    paymentStatus === "lunas"
      ? totalAmount
      : paymentStatus === "belum_bayar"
      ? 0
      : Math.min(totalAmount, Math.max(0, Number(dpAmount) || Math.round(totalAmount / 2)));

  const hasExpress = shoes.some((shoe) =>
    shoe.addOnIds.some((id) =>
      services.find((srv) => srv.id === id)?.name.toLowerCase().includes("express")
    )
  );

  const updateShoe = (id: string, patch: Partial<DraftShoe>) => {
    setShoes((prev) =>
      prev.map((shoe) => (shoe.id === id ? { ...shoe, ...patch } : shoe))
    );
  };

  const toggleAddOn = (shoeId: string, addOnId: string) => {
    setShoes((prev) =>
      prev.map((shoe) => {
        if (shoe.id !== shoeId) return shoe;
        const exists = shoe.addOnIds.includes(addOnId);
        return {
          ...shoe,
          addOnIds: exists
            ? shoe.addOnIds.filter((id) => id !== addOnId)
            : [...shoe.addOnIds, addOnId],
        };
      })
    );
  };

  const [photoHints, setPhotoHints] = useState<Record<string, string>>({});

  const handlePhoto = async (shoeId: string, file: File | undefined) => {
    if (!file) return;
    try {
      const result = await compressShoePhoto(file, 1024, 0.72);
      updateShoe(shoeId, { photoBefore: result.dataUrl });
      setPhotoHints((prev) => ({
        ...prev,
        [shoeId]: `Terkompres WebP (${formatBytes(result.originalBytes)} -> ${formatBytes(
          result.compressedBytes
        )})`,
      }));
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          updateShoe(shoeId, { photoBefore: reader.result });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!customerName.trim()) {
      setError("Nama pelanggan wajib diisi.");
      return;
    }
    const invalidShoe = shoes.find((shoe) => !shoe.brand.trim() || !shoe.serviceId);
    if (invalidShoe) {
      setError("Setiap pasang sepatu wajib memiliki merek dan layanan.");
      return;
    }

    setError("");
    const items: ShoeOrderItem[] = shoes.map((shoe) => {
      const mainSrv = services.find((srv) => srv.id === shoe.serviceId);
      const addOnNames = shoe.addOnIds
        .map((id) => services.find((srv) => srv.id === id)?.name)
        .filter((name): name is string => Boolean(name));

      return {
        id: `itm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        brand: shoe.brand.trim(),
        color: shoe.color.trim() || "Tidak dicatat",
        size: shoe.size.trim() || "-",
        material: shoe.material,
        conditionNote: shoe.conditionNote.trim(),
        serviceId: shoe.serviceId,
        serviceName: mainSrv?.name ?? "Layanan",
        addOnIds: shoe.addOnIds,
        addOnNames,
        price: calcItemPrice(shoe),
        photoBefore: shoe.photoBefore,
      };
    });

    const resolvedDue = new Date(`${dueDate}T17:00:00`);
    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      invoiceNo: generateInvoiceNo(existingOrders),
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      createdAt: new Date().toISOString(),
      dueDate: Number.isNaN(resolvedDue.getTime())
        ? new Date(Date.now() + 3 * 86_400_000).toISOString()
        : resolvedDue.toISOString(),
      status: "masuk",
      paymentStatus:
        effectivePaid >= totalAmount && totalAmount > 0
          ? "lunas"
          : effectivePaid > 0
          ? "dp"
          : "belum_bayar",
      paymentMethod,
      totalAmount,
      paidAmount: effectivePaid,
      discount: discountNum,
      isExpress: hasExpress,
      notes: notes.trim(),
      items,
    };

    onCreateOrder(newOrder);
    setCustomerName("");
    setCustomerPhone("");
    setNotes("");
    setDiscount("0");
    setDpAmount("");
    setShoes([createEmptyShoe(defaultServiceId)]);
  };

  return (
    <div className="space-y-4 lg:space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[var(--text-strong)] sm:text-2xl">
          Transaksi Baru (Kasir)
        </h1>
        <p className="mt-0.5 text-sm text-[var(--text-muted)]">
          Catat data pelanggan, kondisi sepatu awal, pilihan layanan, dan cetak nota.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-4 lg:gap-6 xl:grid-cols-3">
        <div className="space-y-4 lg:space-y-6 xl:col-span-2">
          <section className="surface-card p-5">
            <h2 className="mb-4 text-base font-bold text-[var(--text-strong)]">
              Data Pelanggan & Estimasi
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="pos-customer-name"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                >
                  Nama Pelanggan *
                </label>
                <input
                  id="pos-customer-name"
                  type="text"
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  placeholder="Nama lengkap"
                  className="surface-input min-h-[44px] w-full px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="pos-customer-phone"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                >
                  Nomor WhatsApp
                </label>
                <input
                  id="pos-customer-phone"
                  type="tel"
                  value={customerPhone}
                  onChange={(event) => setCustomerPhone(event.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="surface-input min-h-[44px] w-full px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="pos-due-date"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                >
                  Estimasi Selesai
                </label>
                <input
                  id="pos-due-date"
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  className="surface-input min-h-[44px] w-full px-3 text-sm"
                />
              </div>
            </div>
          </section>

          <div className="space-y-4">
            {shoes.map((shoe, idx) => (
              <section key={shoe.id} className="surface-card p-5">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[var(--text-strong)]">
                    Sepatu #{idx + 1}
                  </h2>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                      {formatIDR(calcItemPrice(shoe))}
                    </span>
                    {shoes.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setShoes((prev) => prev.filter((item) => item.id !== shoe.id))
                        }
                        aria-label={`Hapus sepatu ${idx + 1}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-red-700 hover:bg-red-100 dark:text-red-400 dark:hover:bg-red-950/60"
                      >
                        <Trash size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`brand-${shoe.id}`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                    >
                      Merek & Model Sepatu *
                    </label>
                    <input
                      id={`brand-${shoe.id}`}
                      type="text"
                      value={shoe.brand}
                      onChange={(event) =>
                        updateShoe(shoe.id, { brand: event.target.value })
                      }
                      placeholder="Contoh: Nike Air Force 1"
                      className="surface-input min-h-[44px] w-full px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`color-${shoe.id}`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                    >
                      Warna
                    </label>
                    <input
                      id={`color-${shoe.id}`}
                      type="text"
                      value={shoe.color}
                      onChange={(event) =>
                        updateShoe(shoe.id, { color: event.target.value })
                      }
                      placeholder="Putih / Hitam"
                      className="surface-input min-h-[44px] w-full px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`size-${shoe.id}`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                    >
                      Ukuran (EU)
                    </label>
                    <input
                      id={`size-${shoe.id}`}
                      type="text"
                      value={shoe.size}
                      onChange={(event) =>
                        updateShoe(shoe.id, { size: event.target.value })
                      }
                      placeholder="42"
                      className="surface-input min-h-[44px] w-full px-3 text-sm"
                    />
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`material-${shoe.id}`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                    >
                      Bahan Utama
                    </label>
                    <select
                      id={`material-${shoe.id}`}
                      value={shoe.material}
                      onChange={(event) =>
                        updateShoe(shoe.id, {
                          material: event.target.value as ShoeMaterial,
                        })
                      }
                      className="surface-input min-h-[44px] w-full px-3 text-sm"
                    >
                      {MATERIALS.map((mat) => (
                        <option key={mat} value={mat}>
                          {mat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor={`service-${shoe.id}`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                    >
                      Paket Layanan *
                    </label>
                    <select
                      id={`service-${shoe.id}`}
                      value={shoe.serviceId}
                      onChange={(event) =>
                        updateShoe(shoe.id, { serviceId: event.target.value })
                      }
                      className="surface-input min-h-[44px] w-full px-3 text-sm"
                    >
                      {mainServices.map((srv) => (
                        <option key={srv.id} value={srv.id}>
                          {srv.name} ({formatIDR(srv.price)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold text-[var(--text-muted)]">
                    Layanan Tambahan (Add-on)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {addOnServices.map((addon) => {
                      const active = shoe.addOnIds.includes(addon.id);
                      return (
                        <button
                          key={addon.id}
                          type="button"
                          onClick={() => toggleAddOn(shoe.id, addon.id)}
                          aria-pressed={active}
                          className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                            active
                              ? "bg-blue-600 text-white"
                              : "bg-[var(--surface-elevated)] text-[var(--text-primary)] ring-1 ring-[var(--line-subtle)] hover:bg-[var(--surface-hover)]"
                          }`}
                        >
                          {addon.name} (+{formatIDR(addon.price)})
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`cond-${shoe.id}`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                    >
                      Catatan Kondisi Awal
                    </label>
                    <textarea
                      id={`cond-${shoe.id}`}
                      rows={2}
                      value={shoe.conditionNote}
                      onChange={(event) =>
                        updateShoe(shoe.id, { conditionNote: event.target.value })
                      }
                      placeholder="Contoh: sol mulai kuning, lem depan kanan terbuka sedikit, tali kotor"
                      className="surface-input w-full px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
                      Foto Sebelum
                    </span>
                    <label className="flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[var(--line-strong)] px-3 py-2 text-center text-xs text-[var(--text-muted)] hover:bg-[var(--surface-hover)]">
                      {shoe.photoBefore ? (
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {photoHints[shoe.id] ?? "Foto terpasang (klik untuk ganti)"}
                        </span>
                      ) : (
                        <>
                          <Camera size={18} aria-hidden="true" />
                          <span>Upload foto (otomatis kompres WebP)</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(event) =>
                          handlePhoto(shoe.id, event.target.files?.[0])
                        }
                      />
                    </label>
                  </div>
                </div>
              </section>
            ))}

            <button
              type="button"
              onClick={() =>
                setShoes((prev) => [...prev, createEmptyShoe(defaultServiceId)])
              }
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--line-strong)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
            >
              <Plus size={18} aria-hidden="true" />
              Tambah Pasang Sepatu Lain
            </button>
          </div>
        </div>

        <aside className="xl:sticky xl:top-[96px] xl:self-start">
          <section className="surface-card space-y-5 p-5">
            <h2 className="text-base font-bold text-[var(--text-strong)]">
              Ringkasan & Pembayaran
            </h2>

            <div className="space-y-2 border-b border-[var(--line-subtle)] pb-4 text-sm">
              <div className="flex justify-between text-[var(--text-muted)]">
                <span>Subtotal ({shoes.length} pasang)</span>
                <span>{formatIDR(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="pos-discount"
                  className="text-[var(--text-muted)]"
                >
                  Diskon (Rp)
                </label>
                <input
                  id="pos-discount"
                  type="number"
                  min={0}
                  max={subtotal}
                  value={discount}
                  onChange={(event) => setDiscount(event.target.value)}
                  className="surface-input min-h-[40px] w-32 px-2.5 text-right text-sm"
                />
              </div>
              <div className="flex justify-between pt-2 text-base font-bold text-[var(--text-strong)]">
                <span>Total Bayar</span>
                <span>{formatIDR(totalAmount)}</span>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <p className="mb-2 text-xs font-semibold text-[var(--text-muted)]">
                  Status Pembayaran
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "lunas", label: "Lunas" },
                      { id: "dp", label: "DP" },
                      { id: "belum_bayar", label: "Nanti" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentStatus(opt.id)}
                      aria-pressed={paymentStatus === opt.id}
                      className={`min-h-[44px] rounded-lg px-2 text-xs font-semibold ${
                        paymentStatus === opt.id
                          ? "bg-blue-600 text-white"
                          : "bg-[var(--surface-elevated)] text-[var(--text-primary)] ring-1 ring-[var(--line-subtle)] hover:bg-[var(--surface-hover)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {paymentStatus === "dp" && (
                <div>
                  <label
                    htmlFor="pos-dp"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                  >
                    Nominal DP (kosongkan untuk 50%)
                  </label>
                  <input
                    id="pos-dp"
                    type="number"
                    min={0}
                    max={totalAmount}
                    value={dpAmount}
                    onChange={(event) => setDpAmount(event.target.value)}
                    placeholder={String(Math.round(totalAmount / 2))}
                    className="surface-input min-h-[44px] w-full px-3 text-sm"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="pos-pay-method"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                >
                  Metode Pembayaran
                </label>
                <select
                  id="pos-pay-method"
                  value={paymentMethod}
                  onChange={(event) =>
                    setPaymentMethod(event.target.value as PaymentMethod)
                  }
                  className="surface-input min-h-[44px] w-full px-3 text-sm"
                >
                  <option value="qris">QRIS</option>
                  <option value="tunai">Tunai</option>
                  <option value="transfer">Transfer Bank</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="pos-notes"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                >
                  Catatan Tambahan Order
                </label>
                <textarea
                  id="pos-notes"
                  rows={2}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Permintaan khusus pelanggan"
                  className="surface-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="rounded-lg bg-[var(--surface-elevated)] p-3 text-xs ring-1 ring-[var(--line-subtle)]">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Dibayar sekarang</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  {formatIDR(effectivePaid)}
                </span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-[var(--text-muted)]">Sisa saat ambil</span>
                <span className="font-bold text-[var(--text-strong)]">
                  {formatIDR(Math.max(0, totalAmount - effectivePaid))}
                </span>
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <CheckCircle size={18} aria-hidden="true" />
              Simpan Order & Lihat Nota
            </button>
          </section>
        </aside>
      </form>
    </div>
  );
}
