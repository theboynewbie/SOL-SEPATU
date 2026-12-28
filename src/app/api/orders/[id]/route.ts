import { NextResponse } from "next/server";
import { getServerOrders, setServerOrders } from "@/lib/server-store";
import { Order } from "@/lib/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const order = getServerOrders().find((item) => item.id === id);
  if (!order) {
    return NextResponse.json({ error: "Order tidak ditemukan." }, { status: 404 });
  }
  return NextResponse.json({ data: order });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const orders = getServerOrders();
  const index = orders.findIndex((item) => item.id === id);
  if (index === -1) {
    return NextResponse.json({ error: "Order tidak ditemukan." }, { status: 404 });
  }

  try {
    const patch = (await request.json()) as Partial<Order>;
    const updated: Order = { ...orders[index], ...patch, id };
    const next = [...orders];
    next[index] = updated;
    setServerOrders(next);
    return NextResponse.json({ data: updated });
  } catch {
    return NextResponse.json(
      { error: "Format update tidak valid." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const orders = getServerOrders();
  const filtered = orders.filter((item) => item.id !== id);
  if (filtered.length === orders.length) {
    return NextResponse.json({ error: "Order tidak ditemukan." }, { status: 404 });
  }
  setServerOrders(filtered);
  return NextResponse.json({ deleted: true, id });
}
