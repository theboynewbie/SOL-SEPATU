import { NextResponse } from "next/server";
import { getServerServices } from "@/lib/server-store";

export async function GET() {
  return NextResponse.json({ data: getServerServices() });
}
