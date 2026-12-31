"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle,
  PencilSimple,
  Trash,
  WhatsappLogo,
  X,
} from "@phosphor-icons/react";
import { formatIDR, formatShortDate, normalizePhoneForWA } from "@/lib/format";
import { CustomerRecord, Order } from "@/lib/types";

interface CustomersViewProps {
  orders: Order[];
  searchQuery: string;
  canDelete?: boolean;
  onUpdateCustomer: (
    oldKey: string,
    next: { name: string; phone: string }
  ) => void;
  onDeleteCustomer: (customerKey: string) => void;
}

function getCustomerKey(name: string, phone: string): string {
  return `${name.trim().toLowerCase()}|${phone.trim()}`;
}

export function CustomersView({
  orders,
  searchQuery,
  canDelete = true,
  onUpdateCustomer,
  onDeleteCustomer,
}: CustomersViewProps) {
  const [editing, setEditing] = useState<CustomerRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editError, setEditError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<CustomerRecord | null>(null);

  useEffect(() => {
    if (!editing && !deleteTarget) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setEditing(null);
        setDeleteTarget(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editing, deleteTarget]);

  const customers = useMemo<CustomerRecord[]>(() => {
    const map = new Map<string, CustomerRecord>();
    orders.forEach((order) => {
      const key = getCustomerKey(order.customerName, order.customerPhone);
      const existing = map.get(key);
      if (existing) {
        existing.totalOrders += 1;
        existing.totalSpent += order.totalAmount;
        if (new Date(order.createdAt) > new Date(existing.lastOrderAt)) {
          existing.lastOrderAt = order.createdAt;
        }
      } else {
        map.set(key, {
          id: key,
          name: order.customerName,
          phone: order.customerPhone,
          totalOrders: 1,
          totalSpent: order.totalAmount,
          lastOrderAt: order.createdAt,
        });
      }
    });
    const q = searchQuery.trim().toLowerCase();
    return Array.from(map.values())
      .filter(
        (cust) =>
          !q ||
          cust.name.toLowerCase().includes(q) ||
          cust.phone.toLowerCase().includes(q)
      )
      .sort((a, b) => b.totalSpent - a.totalSpent);
  }, [orders, searchQuery]);

  const openEdit = (cust: CustomerRecord) => {
    setEditing(cust);
    setEditName(cust.name);
    setEditPhone(cust.phone);
    setEditError("");
  };

  const handleEditSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    if (!editName.trim()) {
      setEditError("Nama pelanggan wajib diisi.");
      return;
    }
    setEditError("");
    onUpdateCustomer(editing.id, {
      name: editName.trim(),
      phone: editPhone.trim(),
    });
    setEditing(null);
  };

  return (
    <div className="space-y-4 lg:space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[var(--text-strong)] sm:text-2xl">
          Data Pelanggan
        </h1>
        <p className="mt-0.5 text-sm text-[var(--text-muted)]">
          Dirangkum otomatis dari riwayat order yang tercatat di sistem. Perubahan
          nama atau nomor WA akan memperbarui semua order pelanggan tersebut.
        </p>
      </div>

      <section className="surface-card overflow-hidden">
        {customers.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-[var(--text-strong)]">
              Belum ada data pelanggan
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Pelanggan otomatis muncul setelah kamu membuat order pertama.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--line-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                  <th className="px-5 py-3">Nama Pelanggan</th>
                  <th className="px-4 py-3">WhatsApp</th>
                  <th className="px-4 py-3">Jumlah Order</th>
                  <th className="px-4 py-3">Total Belanja</th>
                  <th className="px-4 py-3">Order Terakhir</th>
                  <th className="px-5 py-3 text-right">Kontak & Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-subtle)]">
                {customers.map((cust) => (
                  <tr key={cust.id} className="hover:bg-[var(--surface-hover)]">
                    <td className="px-5 py-3.5 font-semibold text-[var(--text-strong)]">
                      {cust.name}
                    </td>
                    <td className="px-4 py-3.5 text-[var(--text-muted)]">
                      {cust.phone || "-"}
                    </td>
                    <td className="px-4 py-3.5">{cust.totalOrders}x</td>
                    <td className="px-4 py-3.5 font-semibold whitespace-nowrap">
                      {formatIDR(cust.totalSpent)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {formatShortDate(cust.lastOrderAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {cust.phone && (
                          <a
                            href={`https://wa.me/${normalizePhoneForWA(cust.phone)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <WhatsappLogo size={15} aria-hidden="true" />
                            Chat WA
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(cust)}
                          aria-label={`Edit pelanggan ${cust.name}`}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--line-subtle)] text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/60"
                        >
                          <PencilSimple size={17} aria-hidden="true" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(cust)}
                            aria-label={`Hapus pelanggan ${cust.name}`}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--line-subtle)] text-red-700 hover:bg-red-100 dark:text-red-400 dark:hover:bg-red-950/60"
                          >
                            <Trash size={17} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-customer-title"
          onClick={() => setEditing(null)}
        >
          <div
            className="w-full max-w-md rounded-lg bg-[var(--surface)] text-[var(--text-primary)] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--line-subtle)] px-5 py-4">
              <h2
                id="edit-customer-title"
                className="text-base font-bold text-[var(--text-strong)]"
              >
                Edit Pelanggan
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Tutup modal edit pelanggan"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-strong)]"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 p-5">
              {editError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
                >
                  {editError}
                </p>
              )}

              <div>
                <label
                  htmlFor="edit-cust-name"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                >
                  Nama Pelanggan *
                </label>
                <input
                  id="edit-cust-name"
                  type="text"
                  value={editName}
                  onChange={(event) => setEditName(event.target.value)}
                  className="surface-input min-h-[44px] w-full px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-cust-phone"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                >
                  Nomor WhatsApp
                </label>
                <input
                  id="edit-cust-phone"
                  type="tel"
                  value={editPhone}
                  onChange={(event) => setEditPhone(event.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="surface-input min-h-[44px] w-full px-3 text-sm"
                />
              </div>

              <p className="text-xs text-[var(--text-muted)]">
                Perubahan ini akan diterapkan pada{" "}
                <strong>{editing.totalOrders}</strong> riwayat order milik{" "}
                <strong>{editing.name}</strong>.
              </p>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--line-subtle)] pt-4">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="min-h-[44px] rounded-lg px-4 text-sm font-semibold text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-strong)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <CheckCircle size={18} aria-hidden="true" />
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-customer-title"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-lg bg-[var(--surface)] text-[var(--text-primary)] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--line-subtle)] px-5 py-4">
              <h2
                id="delete-customer-title"
                className="text-base font-bold text-[var(--text-strong)]"
              >
                Hapus Pelanggan?
              </h2>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                aria-label="Tutup konfirmasi hapus pelanggan"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-strong)]"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-2 p-5 text-sm">
              <p>
                Hapus data{" "}
                <strong className="text-[var(--text-strong)]">
                  {deleteTarget.name}
                </strong>
                ?
              </p>
              <p className="text-xs text-red-700 dark:text-red-400">
                Karena data pelanggan dirangkum dari order,{" "}
                <strong>{deleteTarget.totalOrders} riwayat order</strong> milik
                pelanggan ini juga akan dihapus permanen.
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
                  onDeleteCustomer(deleteTarget.id);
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
