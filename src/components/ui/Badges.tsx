"use client";

import { ORDER_STATUS_META, PAYMENT_STATUS_META } from "@/lib/format";
import { OrderStatus, PaymentStatus } from "@/lib/types";

const ORDER_TONE_CLASS: Record<
  "neutral" | "info" | "warning" | "success" | "done",
  string
> = {
  neutral:
    "bg-gray-200/80 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
  info: "bg-blue-100 text-blue-800 dark:bg-blue-950/90 dark:text-blue-300",
  warning:
    "bg-amber-100 text-amber-800 dark:bg-amber-950/90 dark:text-amber-300",
  success:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-300",
  done: "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
};

const PAYMENT_TONE_CLASS: Record<"danger" | "warning" | "success", string> = {
  danger: "bg-red-100 text-red-800 dark:bg-red-950/90 dark:text-red-300",
  warning:
    "bg-amber-100 text-amber-800 dark:bg-amber-950/90 dark:text-amber-300",
  success:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-300",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const meta = ORDER_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${ORDER_TONE_CLASS[meta.tone]}`}
    >
      {meta.label}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const meta = PAYMENT_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${PAYMENT_TONE_CLASS[meta.tone]}`}
    >
      {meta.label}
    </span>
  );
}
