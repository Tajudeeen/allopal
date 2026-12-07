import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const count = await prisma.systemHealth.count();
    return NextResponse.json({
      status: "HEALTHY",
      database: "CONNECTED",
      healthRecords: count,
      timestamp: new Date().toISOString(),
    });
  } catch (error: unknown) {
    console.error("Health check error:", error);
    return NextResponse.json(
      {
        status: "UNHEALTHY",
        database: "DISCONNECTED",
      },
      { status: 503 },
    );
  }
}
