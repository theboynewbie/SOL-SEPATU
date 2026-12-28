import { NextResponse } from "next/server";
import { getServerOrders, setServerOrders } from "@/lib/server-store";
import { Order } from "@/lib/types";

export async function GET() {
  return NextResponse.json({ data: getServerOrders() });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<Order>;
    if (!body.customerName || !body.items || body.items.length === 0) {
      return NextResponse.json(
        { error: "customerName dan minimal 1 item sepatu wajib diisi." },
        { status: 400 }
      );
    }

    const orders = getServerOrders();
    const newOrder: Order = {
      id: body.id ?? `ord-${Date.now()}`,
      invoiceNo: body.invoiceNo ?? `CS-${Date.now()}`,
      customerName: body.customerName,
      customerPhone: body.customerPhone ?? "",
      createdAt: body.createdAt ?? new Date().toISOString(),
      dueDate: body.dueDate ?? new Date().toISOString(),
      status: body.status ?? "masuk",
      paymentStatus: body.paymentStatus ?? "belum_bayar",
      paymentMethod: body.paymentMethod ?? "tunai",
      totalAmount: body.totalAmount ?? 0,
      paidAmount: body.paidAmount ?? 0,
      discount: body.discount ?? 0,
      isExpress: Boolean(body.isExpress),
      notes: body.notes ?? "",
      items: body.items,
    };

    setServerOrders([newOrder, ...orders]);
    return NextResponse.json({ data: newOrder }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Format payload tidak valid." },
      { status: 400 }
    );
  }
}
