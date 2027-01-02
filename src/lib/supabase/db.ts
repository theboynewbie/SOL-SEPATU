import { createSupabaseBrowserClient } from "./client";
import {
  ExpenseItem,
  Order,
  ServiceItem,
  ShoeOrderItem,
  ShopSettings,
} from "../types";

interface DbOrderItem {
  id: string;
  order_id: string;
  brand: string;
  color: string;
  size: string;
  material: ShoeOrderItem["material"];
  condition_note: string;
  service_id: string | null;
  service_name: string;
  add_on_ids: string[] | null;
  add_on_names: string[] | null;
  price: number;
  photo_before_url: string | null;
  photo_after_url: string | null;
}

interface DbOrder {
  id: string;
  invoice_no: string;
  customer_name: string;
  customer_phone: string;
  created_at: string;
  due_date: string;
  completed_at: string | null;
  status: Order["status"];
  payment_status: Order["paymentStatus"];
  payment_method: Order["paymentMethod"];
  total_amount: number;
  paid_amount: number;
  discount: number;
  is_express: boolean;
  notes: string;
  order_items?: DbOrderItem[];
}

function mapDbOrder(row: DbOrder): Order {
  return {
    id: row.id,
    invoiceNo: row.invoice_no,
    customerName: row.customer_name,
    customerPhone: row.customer_phone ?? "",
    createdAt: row.created_at,
    dueDate: row.due_date,
    completedAt: row.completed_at ?? undefined,
    status: row.status,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    totalAmount: row.total_amount,
    paidAmount: row.paid_amount,
    discount: row.discount,
    isExpress: Boolean(row.is_express),
    notes: row.notes ?? "",
    items: (row.order_items ?? []).map((item) => ({
      id: item.id,
      brand: item.brand,
      color: item.color ?? "",
      size: item.size ?? "-",
      material: item.material,
      conditionNote: item.condition_note ?? "",
      serviceId: item.service_id ?? "",
      serviceName: item.service_name,
      addOnIds: Array.isArray(item.add_on_ids) ? item.add_on_ids : [],
      addOnNames: Array.isArray(item.add_on_names) ? item.add_on_names : [],
      price: item.price,
      photoBefore: item.photo_before_url ?? undefined,
      photoAfter: item.photo_after_url ?? undefined,
    })),
  };
}

export interface CloudSnapshot {
  orders: Order[];
  services: ServiceItem[];
  expenses: ExpenseItem[];
  settings: Partial<ShopSettings> | null;
}

export async function fetchCloudSnapshot(): Promise<CloudSnapshot> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) {
    throw new Error("Konfigurasi Supabase belum tersedia.");
  }

  const [ordersRes, servicesRes, expensesRes, settingsRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, invoice_no, customer_name, customer_phone, created_at, due_date, completed_at, status, payment_status, payment_method, total_amount, paid_amount, discount, is_express, notes, order_items(id, order_id, brand, color, size, material, condition_note, service_id, service_name, add_on_ids, add_on_names, price, photo_before_url, photo_after_url)"
      )
      .order("created_at", { ascending: false })
      .limit(250),
    supabase
      .from("services")
      .select("id, name, category, price, duration_hours, description, active")
      .order("category", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("expenses")
      .select("id, date, category, description, amount")
      .order("date", { ascending: false }),
    supabase
      .from("shop_settings")
      .select(
        "shop_name, tagline, address, whatsapp, receipt_footer, wa_template_receipt, wa_template_ready, printer_width, printer_auto_cut"
      )
      .eq("id", 1)
      .maybeSingle(),
  ]);

  if (ordersRes.error) throw new Error(ordersRes.error.message);
  if (servicesRes.error) throw new Error(servicesRes.error.message);

  const orders = ((ordersRes.data ?? []) as DbOrder[]).map(mapDbOrder);
  const services: ServiceItem[] = (servicesRes.data ?? []).map((srv) => ({
    id: srv.id,
    name: srv.name,
    category: srv.category as ServiceItem["category"],
    price: srv.price,
    durationHours: srv.duration_hours,
    description: srv.description ?? "",
    active: Boolean(srv.active),
  }));

  // Expenses are owner-only under RLS; Kasir/Teknisi simply receive an empty list.
  const expenses: ExpenseItem[] = expensesRes.error
    ? []
    : (expensesRes.data ?? []).map((exp) => ({
        id: exp.id,
        date: exp.date,
        category: exp.category as ExpenseItem["category"],
        description: exp.description,
        amount: exp.amount,
      }));

  const s = settingsRes.data;
  const settings: Partial<ShopSettings> | null = s
    ? {
        shopName: s.shop_name,
        tagline: s.tagline,
        address: s.address,
        whatsapp: s.whatsapp,
        receiptFooter: s.receipt_footer,
        waTemplateReceipt: s.wa_template_receipt,
        waTemplateReady: s.wa_template_ready,
        printerWidth: s.printer_width as ShopSettings["printerWidth"],
        printerAutoCut: Boolean(s.printer_auto_cut),
      }
    : null;

  return { orders, services, expenses, settings };
}

export async function dbCreateOrder(
  order: Order,
  userId?: string
): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase belum siap.");

  const { error: orderErr } = await supabase.from("orders").insert({
    id: order.id,
    invoice_no: order.invoiceNo,
    customer_name: order.customerName,
    customer_phone: order.customerPhone,
    created_at: order.createdAt,
    due_date: order.dueDate,
    completed_at: order.completedAt ?? null,
    status: order.status,
    payment_status: order.paymentStatus,
    payment_method: order.paymentMethod,
    total_amount: order.totalAmount,
    paid_amount: order.paidAmount,
    discount: order.discount,
    is_express: order.isExpress,
    notes: order.notes,
    created_by: userId ?? null,
  });

  if (orderErr) throw new Error(orderErr.message);

  if (order.items.length > 0) {
    const { error: itemsErr } = await supabase.from("order_items").insert(
      order.items.map((item) => ({
        id: item.id,
        order_id: order.id,
        brand: item.brand,
        color: item.color,
        size: item.size,
        material: item.material,
        condition_note: item.conditionNote,
        service_id: item.serviceId || null,
        service_name: item.serviceName,
        add_on_ids: item.addOnIds,
        add_on_names: item.addOnNames,
        price: item.price,
        photo_before_url: item.photoBefore ?? null,
        photo_after_url: item.photoAfter ?? null,
      }))
    );
    if (itemsErr) throw new Error(itemsErr.message);
  }
}

export async function dbUpdateOrder(
  orderId: string,
  patch: Partial<Order>
): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase belum siap.");

  const orderPatch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.customerName !== undefined) orderPatch.customer_name = patch.customerName;
  if (patch.customerPhone !== undefined) orderPatch.customer_phone = patch.customerPhone;
  if (patch.status !== undefined) orderPatch.status = patch.status;
  if (patch.paymentStatus !== undefined) orderPatch.payment_status = patch.paymentStatus;
  if (patch.paymentMethod !== undefined) orderPatch.payment_method = patch.paymentMethod;
  if (patch.totalAmount !== undefined) orderPatch.total_amount = patch.totalAmount;
  if (patch.paidAmount !== undefined) orderPatch.paid_amount = patch.paidAmount;
  if (patch.discount !== undefined) orderPatch.discount = patch.discount;
  if (patch.completedAt !== undefined) orderPatch.completed_at = patch.completedAt;
  if (patch.notes !== undefined) orderPatch.notes = patch.notes;
  if (patch.isExpress !== undefined) orderPatch.is_express = patch.isExpress;

  const { error } = await supabase
    .from("orders")
    .update(orderPatch)
    .eq("id", orderId);
  if (error) throw new Error(error.message);

  if (patch.items && patch.items.length > 0) {
    await Promise.all(
      patch.items.map((item) =>
        supabase
          .from("order_items")
          .update({
            photo_before_url: item.photoBefore ?? null,
            photo_after_url: item.photoAfter ?? null,
          })
          .eq("id", item.id)
      )
    );
  }
}

export async function dbDeleteOrder(orderId: string): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase belum siap.");

  const { error } = await supabase.from("orders").delete().eq("id", orderId);
  if (error) throw new Error(error.message);
}

export async function dbUpdateCustomerOrders(
  orderIds: string[],
  next: { name: string; phone: string }
): Promise<void> {
  if (orderIds.length === 0) return;
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase belum siap.");

  const { error } = await supabase
    .from("orders")
    .update({
      customer_name: next.name,
      customer_phone: next.phone,
      updated_at: new Date().toISOString(),
    })
    .in("id", orderIds);
  if (error) throw new Error(error.message);
}

export async function dbDeleteCustomerOrders(orderIds: string[]): Promise<void> {
  if (orderIds.length === 0) return;
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase belum siap.");

  const { error } = await supabase.from("orders").delete().in("id", orderIds);
  if (error) throw new Error(error.message);
}

export async function dbUpsertService(service: ServiceItem): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase belum siap.");

  const { error } = await supabase.from("services").upsert({
    id: service.id,
    name: service.name,
    category: service.category,
    price: service.price,
    duration_hours: service.durationHours,
    description: service.description,
    active: service.active,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}

export async function dbDeleteService(serviceId: string): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase belum siap.");

  const { error } = await supabase.from("services").delete().eq("id", serviceId);
  if (error) throw new Error(error.message);
}

export async function dbAddExpense(
  item: ExpenseItem,
  userId?: string
): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase belum siap.");

  const { error } = await supabase.from("expenses").insert({
    id: item.id,
    date: item.date,
    category: item.category,
    description: item.description,
    amount: item.amount,
    created_by: userId ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function dbDeleteExpense(expenseId: string): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase belum siap.");

  const { error } = await supabase.from("expenses").delete().eq("id", expenseId);
  if (error) throw new Error(error.message);
}

export async function dbSaveSettings(settings: ShopSettings): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase belum siap.");

  const { error } = await supabase.from("shop_settings").upsert({
    id: 1,
    shop_name: settings.shopName,
    tagline: settings.tagline,
    address: settings.address,
    whatsapp: settings.whatsapp,
    receipt_footer: settings.receiptFooter,
    wa_template_receipt: settings.waTemplateReceipt,
    wa_template_ready: settings.waTemplateReady,
    printer_width: settings.printerWidth ?? "58mm",
    printer_auto_cut: settings.printerAutoCut ?? true,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}

export async function dbClearOrdersAndExpenses(): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase belum siap.");

  const { error: oErr } = await supabase.from("orders").delete().neq("id", "");
  if (oErr) throw new Error(oErr.message);

  const { error: eErr } = await supabase.from("expenses").delete().neq("id", "");
  if (eErr) throw new Error(eErr.message);
}
