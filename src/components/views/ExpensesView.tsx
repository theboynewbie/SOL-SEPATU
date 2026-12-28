"use client";

import { useState } from "react";
import { Plus, Trash } from "@phosphor-icons/react";
import { formatIDR, formatShortDate } from "@/lib/format";
import { ExpenseItem } from "@/lib/types";

interface ExpensesViewProps {
  expenses: ExpenseItem[];
  onAddExpense: (item: ExpenseItem) => void;
  onDeleteExpense: (id: string) => void;
}

export function ExpensesView({
  expenses,
  onAddExpense,
  onDeleteExpense,
}: ExpensesViewProps) {
  const [category, setCategory] =
    useState<ExpenseItem["category"]>("Chemical & Sabun");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  const totalExpense = expenses.reduce((sum, item) => sum + item.amount, 0);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!description.trim() || !amount || Number(amount) <= 0) {
      setError("Keterangan dan nominal pengeluaran wajib diisi.");
      return;
    }
    setError("");
    onAddExpense({
      id: `exp-${Date.now()}`,
      date: new Date().toISOString(),
      category,
      description: description.trim(),
      amount: Number(amount),
    });
    setDescription("");
    setAmount("");
  };

  return (
    <div className="space-y-4 lg:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-strong)] sm:text-2xl">
            Pengeluaran (Kas Kecil)
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Catat pembelian sabun, sikat, kertas struk, plastik kemasan, dan listrik.
          </p>
        </div>
        <div className="surface-card px-4 py-2.5">
          <p className="text-xs text-[var(--text-muted)]">Total Pengeluaran</p>
          <p className="text-lg font-bold text-red-700 dark:text-red-400">
            {formatIDR(totalExpense)}
          </p>
        </div>
      </div>

      <section className="surface-card p-5">
        <h2 className="mb-4 text-base font-bold text-[var(--text-strong)]">
          Catat Pengeluaran Baru
        </h2>
        {error && (
          <p role="alert" className="mb-3 text-xs font-semibold text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="exp-cat"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Kategori
            </label>
            <select
              id="exp-cat"
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as ExpenseItem["category"])
              }
              className="surface-input min-h-[44px] w-full px-3 text-sm"
            >
              <option value="Chemical & Sabun">Chemical & Sabun</option>
              <option value="Perlengkapan">Perlengkapan</option>
              <option value="Operasional">Operasional</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>
          <div className="lg:col-span-2">
            <label
              htmlFor="exp-desc"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Keterangan *
            </label>
            <input
              id="exp-desc"
              type="text"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Contoh: Beli sikat suede dan microfiber"
              className="surface-input min-h-[44px] w-full px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="exp-amount"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Nominal (Rp) *
            </label>
            <input
              id="exp-amount"
              type="number"
              min={1}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="50000"
              className="surface-input min-h-[44px] w-full px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus size={16} aria-hidden="true" />
              Simpan Pengeluaran
            </button>
          </div>
        </form>
      </section>

      <section className="surface-card overflow-hidden">
        {expenses.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">
            Belum ada catatan pengeluaran.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--line-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3">Nominal</th>
                  <th className="px-5 py-3 text-right">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-subtle)]">
                {expenses.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--surface-hover)]">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {formatShortDate(item.date)}
                    </td>
                    <td className="px-4 py-3.5">{item.category}</td>
                    <td className="px-4 py-3.5 font-medium text-[var(--text-strong)]">
                      {item.description}
                    </td>
                    <td className="px-4 py-3.5 font-semibold whitespace-nowrap text-red-700 dark:text-red-400">
                      {formatIDR(item.amount)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(item.id)}
                        aria-label={`Hapus pengeluaran ${item.description}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-red-700 hover:bg-red-100 dark:text-red-400 dark:hover:bg-red-950/60"
                      >
                        <Trash size={16} aria-hidden="true" />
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
