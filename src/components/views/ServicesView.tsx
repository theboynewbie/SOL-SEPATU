"use client";

import { useEffect, useState } from "react";
import { CheckCircle, PencilSimple, Plus, Trash, X } from "@phosphor-icons/react";
import { formatIDR } from "@/lib/format";
import { ServiceItem } from "@/lib/types";

interface ServicesViewProps {
  services: ServiceItem[];
  onAddService: (service: ServiceItem) => void;
  onUpdateService: (service: ServiceItem) => void;
  onToggleService: (id: string) => void;
  onDeleteService: (id: string) => void;
}

export function ServicesView({
  services,
  onAddService,
  onUpdateService,
  onToggleService,
  onDeleteService,
}: ServicesViewProps) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<ServiceItem["category"]>("Cleaning");
  const [price, setPrice] = useState("");
  const [durationHours, setDurationHours] = useState("48");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");

  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] =
    useState<ServiceItem["category"]>("Cleaning");
  const [editPrice, setEditPrice] = useState("");
  const [editDuration, setEditDuration] = useState("0");
  const [editDescription, setEditDescription] = useState("");
  const [editActive, setEditActive] = useState(true);
  const [editError, setEditError] = useState("");

  useEffect(() => {
    if (!editing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEditing(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editing]);

  const openEdit = (srv: ServiceItem) => {
    setEditing(srv);
    setEditName(srv.name);
    setEditCategory(srv.category);
    setEditPrice(String(srv.price));
    setEditDuration(String(srv.durationHours));
    setEditDescription(srv.description);
    setEditActive(srv.active);
    setEditError("");
  };

  const handleEditSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    if (!editName.trim() || editPrice === "" || Number(editPrice) < 0) {
      setEditError("Nama layanan dan harga valid wajib diisi.");
      return;
    }
    setEditError("");
    onUpdateService({
      ...editing,
      name: editName.trim(),
      category: editCategory,
      price: Number(editPrice),
      durationHours: Math.max(0, Number(editDuration) || 0),
      description: editDescription.trim(),
      active: editActive,
    });
    setEditing(null);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !price || Number(price) < 0) {
      setError("Nama layanan dan harga wajib diisi.");
      return;
    }
    setError("");
    onAddService({
      id: `srv-${Date.now()}`,
      name: name.trim(),
      category,
      price: Number(price),
      durationHours: Math.max(0, Number(durationHours) || 0),
      description: description.trim(),
      active: true,
    });
    setName("");
    setPrice("");
    setDescription("");
  };

  return (
    <div className="space-y-4 lg:space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[var(--text-strong)] sm:text-2xl">
          Katalog Layanan & Harga
        </h1>
        <p className="mt-0.5 text-sm text-[var(--text-muted)]">
          Atur paket cuci, treatment khusus, restorasi, dan layanan add-on untuk kasir.
        </p>
      </div>

      <section className="surface-card p-5">
        <h2 className="mb-4 text-base font-bold text-[var(--text-strong)]">
          Tambah Layanan Baru
        </h2>
        {error && (
          <p role="alert" className="mb-3 text-xs font-semibold text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label
              htmlFor="srv-name"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Nama Layanan *
            </label>
            <input
              id="srv-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Contoh: Whitening Midsole"
              className="surface-input min-h-[44px] w-full px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="srv-cat"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Kategori
            </label>
            <select
              id="srv-cat"
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as ServiceItem["category"])
              }
              className="surface-input min-h-[44px] w-full px-3 text-sm"
            >
              <option value="Cleaning">Cleaning</option>
              <option value="Treatment">Treatment</option>
              <option value="Restorasi">Restorasi</option>
              <option value="Add-on">Add-on</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="srv-price"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Harga (Rp) *
            </label>
            <input
              id="srv-price"
              type="number"
              min={0}
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              placeholder="35000"
              className="surface-input min-h-[44px] w-full px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="srv-dur"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Estimasi (Jam)
            </label>
            <input
              id="srv-dur"
              type="number"
              min={0}
              value={durationHours}
              onChange={(event) => setDurationHours(event.target.value)}
              className="surface-input min-h-[44px] w-full px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label
              htmlFor="srv-desc"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Deskripsi Singkat
            </label>
            <input
              id="srv-desc"
              type="text"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Rincian pengerjaan layanan"
              className="surface-input min-h-[44px] w-full px-3 text-sm"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus size={16} aria-hidden="true" />
              Tambah
            </button>
          </div>
        </form>
      </section>

      <section className="surface-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--line-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                <th className="px-5 py-3">Layanan</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Harga</th>
                <th className="px-4 py-3">Durasi</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line-subtle)]">
              {services.map((srv) => (
                <tr key={srv.id} className="hover:bg-[var(--surface-hover)]">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-[var(--text-strong)]">{srv.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {srv.description || "Tanpa deskripsi"}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">{srv.category}</td>
                  <td className="px-4 py-3.5 font-semibold whitespace-nowrap">
                    {formatIDR(srv.price)}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    {srv.durationHours > 0 ? `${srv.durationHours} jam` : "Add-on"}
                  </td>
                  <td className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => onToggleService(srv.id)}
                      className={`min-h-[36px] rounded-full px-3 text-xs font-semibold ${
                        srv.active
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-300"
                          : "bg-gray-200 text-gray-800 dark:bg-gray-800 dark:text-gray-300"
                      }`}
                    >
                      {srv.active ? "Aktif" : "Nonaktif"}
                    </button>
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(srv)}
                        aria-label={`Edit layanan ${srv.name}`}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/60"
                      >
                        <PencilSimple size={18} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteService(srv.id)}
                        aria-label={`Hapus layanan ${srv.name}`}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-red-700 hover:bg-red-100 dark:text-red-400 dark:hover:bg-red-950/60"
                      >
                        <Trash size={18} aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-service-title"
          onClick={() => setEditing(null)}
        >
          <div
            className="w-full max-w-lg rounded-lg bg-[var(--surface)] text-[var(--text-primary)] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--line-subtle)] px-5 py-4">
              <h2
                id="edit-service-title"
                className="text-base font-bold text-[var(--text-strong)]"
              >
                Edit Layanan
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Tutup modal edit layanan"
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
                  htmlFor="edit-srv-name"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                >
                  Nama Layanan *
                </label>
                <input
                  id="edit-srv-name"
                  type="text"
                  value={editName}
                  onChange={(event) => setEditName(event.target.value)}
                  className="surface-input min-h-[44px] w-full px-3 text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="edit-srv-cat"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                  >
                    Kategori
                  </label>
                  <select
                    id="edit-srv-cat"
                    value={editCategory}
                    onChange={(event) =>
                      setEditCategory(event.target.value as ServiceItem["category"])
                    }
                    className="surface-input min-h-[44px] w-full px-3 text-sm"
                  >
                    <option value="Cleaning">Cleaning</option>
                    <option value="Treatment">Treatment</option>
                    <option value="Restorasi">Restorasi</option>
                    <option value="Add-on">Add-on</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="edit-srv-price"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                  >
                    Harga (Rp) *
                  </label>
                  <input
                    id="edit-srv-price"
                    type="number"
                    min={0}
                    value={editPrice}
                    onChange={(event) => setEditPrice(event.target.value)}
                    className="surface-input min-h-[44px] w-full px-3 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-srv-dur"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                  >
                    Estimasi (Jam)
                  </label>
                  <input
                    id="edit-srv-dur"
                    type="number"
                    min={0}
                    value={editDuration}
                    onChange={(event) => setEditDuration(event.target.value)}
                    className="surface-input min-h-[44px] w-full px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-srv-desc"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                >
                  Deskripsi Singkat
                </label>
                <textarea
                  id="edit-srv-desc"
                  rows={2}
                  value={editDescription}
                  onChange={(event) => setEditDescription(event.target.value)}
                  className="surface-input w-full px-3 py-2 text-sm"
                />
              </div>

              <label className="inline-flex min-h-[44px] items-center gap-2.5 text-sm font-medium text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={editActive}
                  onChange={(event) => setEditActive(event.target.checked)}
                  className="h-4 w-4 rounded border-[var(--line-strong)] accent-blue-600"
                />
                Tampilkan layanan ini di halaman kasir (Aktif)
              </label>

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
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
