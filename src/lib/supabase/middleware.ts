import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/config/env";
import { extractTenantSlugFromHost } from "@/lib/security/phase08-10-guards";

const PROTECTED_PREFIXES = [
  "/super-admin",
  "/c/",
  "/select-community",
  "/pending-access",
  "/no-access",
  "/account",
  "/create-community",
  "/reset-password",
] as const;

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
}

/**
 * Refreshes the Supabase auth session on incoming requests when Supabase is configured,
 * and redirects unauthenticated access on protected routes to /login.
 */
export async function updateSupabaseSession(request: NextRequest): Promise<NextResponse> {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } = getPublicEnv();
  const protectedRoute = isProtectedPath(request.nextUrl.pathname);

  if (!NEXT_PUBLIC_SUPABASE_URL || !NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    if (protectedRoute) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", request.nextUrl.pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next({ request });
  }

  // Fast path: if no Supabase auth cookie exists, avoid blocking public routes or RSC prefetches
  // with an unnecessary Auth network roundtrip, and fail-closed immediately on protected routes.
  const hasSupabaseAuthCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));

  if (!hasSupabaseAuthCookie) {
    if (protectedRoute) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", request.nextUrl.pathname);
      return NextResponse.redirect(loginUrl);
    }
    // Still allow subdomain rewrite below when hostSlug matches
    const hostSlugNoCookie = extractTenantSlugFromHost(request.headers.get("host"));
    if (
      hostSlugNoCookie &&
      !request.nextUrl.pathname.startsWith("/c/") &&
      !request.nextUrl.pathname.startsWith("/api/") &&
      !request.nextUrl.pathname.startsWith("/_next/") &&
      !request.nextUrl.pathname.startsWith("/login") &&
      !request.nextUrl.pathname.startsWith("/register") &&
      !request.nextUrl.pathname.startsWith("/auth/")
    ) {
      const rewriteUrl = request.nextUrl.clone();
      rewriteUrl.pathname =
        request.nextUrl.pathname === "/"
          ? `/c/${hostSlugNoCookie}/dashboard`
          : `/c/${hostSlugNoCookie}${request.nextUrl.pathname}`;
      return NextResponse.rewrite(rewriteUrl);
    }
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        supabaseResponse = NextResponse.next({ request });

        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  // Always verify user JWT with Supabase Auth rather than trusting unverified session cookies.
  // Bounded by a short timeout so unreachable/stopped local Supabase cannot hang public navigation.
  let user: { email?: string; email_confirmed_at?: string; confirmed_at?: string } | null = null;
  try {
    const authResult = await Promise.race([
      supabase.auth.getUser(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
    ]);
    user = authResult?.data?.user ?? null;
  } catch {
    user = null;
  }

  if (protectedRoute && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  const emailVerified = Boolean(user?.email_confirmed_at || user?.confirmed_at);
  if (protectedRoute && user && !emailVerified && request.nextUrl.pathname !== "/reset-password") {
    const verifyUrl = new URL("/verify-email", request.url);
    if (user.email) {
      verifyUrl.searchParams.set("email", user.email);
    }
    return NextResponse.redirect(verifyUrl);
  }

  // Subdomain tenant-aware routing preparation (e.g. oakridge.kshetrapal.example -> /c/oakridge/...)
  const hostSlug = extractTenantSlugFromHost(request.headers.get("host"));
  if (
    hostSlug &&
    !request.nextUrl.pathname.startsWith("/c/") &&
    !request.nextUrl.pathname.startsWith("/api/") &&
    !request.nextUrl.pathname.startsWith("/_next/") &&
    !request.nextUrl.pathname.startsWith("/login") &&
    !request.nextUrl.pathname.startsWith("/register") &&
    !request.nextUrl.pathname.startsWith("/auth/")
  ) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname =
      request.nextUrl.pathname === "/"
        ? `/c/${hostSlug}/dashboard`
        : `/c/${hostSlug}${request.nextUrl.pathname}`;
    return NextResponse.rewrite(rewriteUrl);
  }

  return supabaseResponse;
}
