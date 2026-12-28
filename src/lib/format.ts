import { Order, OrderStatus, PaymentMethod, PaymentStatus } from "./types";

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatCompactIDR(amount: number): string {
  if (amount >= 1_000_000) {
    const value = amount / 1_000_000;
    return `Rp ${value % 1 === 0 ? value.toFixed(0) : value.toFixed(1)} jt`;
  }
  if (amount >= 1_000) {
    return `Rp ${Math.round(amount / 1_000)} rb`;
  }
  return formatIDR(amount);
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDateInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function isOverdue(order: Order): boolean {
  if (order.status === "selesai" || order.status === "siap_diambil") {
    return false;
  }
  return new Date(order.dueDate).getTime() < Date.now();
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; next?: OrderStatus; nextLabel?: string; tone: "neutral" | "info" | "warning" | "success" | "done" }
> = {
  masuk: {
    label: "Masuk",
    next: "proses",
    nextLabel: "Mulai Cuci",
    tone: "neutral",
  },
  proses: {
    label: "Proses Cuci",
    next: "drying_qc",
    nextLabel: "Kirim QC",
    tone: "info",
  },
  drying_qc: {
    label: "Drying / QC",
    next: "siap_diambil",
    nextLabel: "Siap Diambil",
    tone: "warning",
  },
  siap_diambil: {
    label: "Siap Diambil",
    next: "selesai",
    nextLabel: "Serah Terima",
    tone: "success",
  },
  selesai: {
    label: "Selesai",
    tone: "done",
  },
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; tone: "danger" | "warning" | "success" }
> = {
  belum_bayar: { label: "Belum Bayar", tone: "danger" },
  dp: { label: "DP", tone: "warning" },
  lunas: { label: "Lunas", tone: "success" },
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  tunai: "Tunai",
  qris: "QRIS",
  transfer: "Transfer",
};

export function normalizePhoneForWA(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("62")) {
    return digits;
  }
  return `62${digits}`;
}

export function buildWaMessage(
  template: string,
  order: Order,
  shopName: string
): string {
  const remaining = Math.max(0, order.totalAmount - order.paidAmount);
  const shoesList = order.items
    .map((item) => `${item.brand} ${item.color} (${item.serviceName})`)
    .join(", ");

  return template
    .replaceAll("{nama}", order.customerName)
    .replaceAll("{nota}", order.invoiceNo)
    .replaceAll("{toko}", shopName)
    .replaceAll("{sepatu}", shoesList)
    .replaceAll("{total}", formatIDR(order.totalAmount))
    .replaceAll("{sisa}", formatIDR(remaining))
    .replaceAll("{estimasi}", formatShortDate(order.dueDate));
}

export function getInitials(name: string): string {
  const parts = name
    .replace(/\(.*?\)/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "OP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function generateInvoiceNo(existing: Order[]): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const prefix = `CS-${y}${m}${d}`;
  const seq =
    existing.filter((order) => order.invoiceNo.startsWith(prefix)).length + 1;
  return `${prefix}-${String(seq).padStart(3, "0")}`;
}
