import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "kasir-cuci-sepatu-api",
    mode: "preview-in-memory",
    timestamp: new Date().toISOString(),
  });
}
