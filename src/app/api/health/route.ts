import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/health: confirms the app is running and can reach the database.
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", database: "connected" });
  } catch {
    return NextResponse.json({ status: "error", database: "unreachable" }, { status: 503 });
  }
}
