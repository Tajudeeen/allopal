import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  newSession,
  requireWorkspace,
  SESSION_COOKIE,
  AccessError,
  accessResponse,
} from "@/lib/security/access";
import { seed } from "@/prisma/seed";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    await requireWorkspace(req);
    return NextResponse.json({ authenticated: true }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    // A missing/expired cookie is the expected first step before public
    // demo-session creation. Return 401 without logging it as a server error.
    if (error instanceof AccessError && error.status === 401) {
      return NextResponse.json(
        { error: error.message },
        {
          status: 401,
          headers: { "Cache-Control": "private, no-store" },
        },
      );
    }
    return accessResponse(error);
  }
}
export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const session = await newSession();
    await seed(session.workspaceId);
    const response = NextResponse.json({ authenticated: true });
    response.cookies.set(SESSION_COOKIE, session.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: session.expiresAt,
    });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    return accessResponse(error);
  }
}
