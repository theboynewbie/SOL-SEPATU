import { INITIAL_ORDERS, INITIAL_SERVICES } from "./seed";
import { Order, ServiceItem } from "./types";

// In-memory store for API route preview. Replace with Neon/Supabase Postgres on Vercel.
const globalStore = globalThis as unknown as {
  __shoePosOrders?: Order[];
  __shoePosServices?: ServiceItem[];
};

export function getServerOrders(): Order[] {
  if (!globalStore.__shoePosOrders) {
    globalStore.__shoePosOrders = structuredClone(INITIAL_ORDERS);
  }
  return globalStore.__shoePosOrders;
}

export function setServerOrders(orders: Order[]): void {
  globalStore.__shoePosOrders = orders;
}

export function getServerServices(): ServiceItem[] {
  if (!globalStore.__shoePosServices) {
    globalStore.__shoePosServices = structuredClone(INITIAL_SERVICES);
  }
  return globalStore.__shoePosServices;
}
