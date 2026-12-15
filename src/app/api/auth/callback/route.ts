import { NextResponse } from "next/server";
import { completeAuthCallback } from "@/services/auth-server.service";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = searchParams.get("next");
  const inviteToken = searchParams.get("invite");

  const result = await completeAuthCallback({
    code,
    nextPath,
    inviteToken,
  });

  if (!result.ok) {
    const loginUrl = new URL("/login", origin);
    loginUrl.searchParams.set("error", result.error.code.toLowerCase());
    loginUrl.searchParams.set("message", result.error.message);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.redirect(new URL(result.data.redirectTo, origin));
}
