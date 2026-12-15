import { NextResponse } from "next/server";
import { sanitizeRedirectPath } from "@/lib/security/redirect";
import { getServerSessionSnapshot } from "@/services/tenant.service";

/**
 * Resolves the authoritative post-login route strictly on the server
 * from verified Supabase Auth + community membership records.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedNext = sanitizeRedirectPath(searchParams.get("next"), "");
  const snapshot = await getServerSessionSnapshot();

  if (!snapshot.ok) {
    return NextResponse.json(
      { ok: false, error: snapshot.error },
      { status: snapshot.error.code === "FORBIDDEN" ? 403 : 401 }
    );
  }

  let redirectTo: string = snapshot.data.destination.path;
  if (
    requestedNext &&
    requestedNext !== "/" &&
    requestedNext !== "/login" &&
    snapshot.data.destination.kind === "community" &&
    requestedNext.startsWith(`/c/${snapshot.data.destination.communitySlug}`)
  ) {
    redirectTo = requestedNext;
  }

  return NextResponse.json({
    ok: true,
    data: {
      redirectTo,
      destinationKind: snapshot.data.destination.kind,
    },
  });
}
