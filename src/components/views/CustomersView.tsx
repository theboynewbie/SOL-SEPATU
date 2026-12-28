"use client";

import { useMemo } from "react";
import { WhatsappLogo } from "@phosphor-icons/react";
import { formatIDR, formatShortDate, normalizePhoneForWA } from "@/lib/format";
import { CustomerRecord, Order } from "@/lib/types";

interface CustomersViewProps {
  orders: Order[];
  searchQuery: string;
}

export function CustomersView({ orders, searchQuery }: CustomersViewProps) {
  const customers = useMemo<CustomerRecord[]>(() => {
    const map = new Map<string, CustomerRecord>();
    orders.forEach((order) => {
      const key = `${order.customerName.trim().toLowerCase()}|${order.customerPhone.trim()}`;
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

  return (
    <div className="space-y-4 lg:space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[var(--text-strong)] sm:text-2xl">
          Data Pelanggan
        </h1>
        <p className="mt-0.5 text-sm text-[var(--text-muted)]">
          Dirangkum otomatis dari riwayat order yang tercatat di sistem.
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
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--line-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                  <th className="px-5 py-3">Nama Pelanggan</th>
                  <th className="px-4 py-3">WhatsApp</th>
                  <th className="px-4 py-3">Jumlah Order</th>
                  <th className="px-4 py-3">Total Belanja</th>
                  <th className="px-4 py-3">Order Terakhir</th>
                  <th className="px-5 py-3 text-right">Kontak</th>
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
                    <td className="px-5 py-3.5 text-right">
                      {cust.phone ? (
                        <a
                          href={`https://wa.me/${normalizePhoneForWA(cust.phone)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <WhatsappLogo size={15} aria-hidden="true" />
                          Chat WA
                        </a>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">-</span>
                      )}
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
