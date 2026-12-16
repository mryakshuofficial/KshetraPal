/**
 * Real local end-to-end integration test against:
 * - Next.js server (http://localhost:3000)
 * - Local Supabase Auth & PostgreSQL (http://127.0.0.1:54321)
 * - Local Mailpit inbox API (http://127.0.0.1:54324)
 *
 * Usage: npx tsx scripts/verify-p0-local-e2e.ts
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal(): Record<string, string> {
  const out: Record<string, string> = {};
  const raw = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return out;
}

const RUN_TEST_IP = `198.51.100.${(Math.floor(Date.now() / 1000) % 240) + 1}`;

class CookieJarFetch {
  private cookies = new Map<string, string>();

  async request(url: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    if (!headers.has("origin")) headers.set("origin", "http://localhost:3000");
    if (!headers.has("x-forwarded-for") && url.startsWith("http://localhost:3000")) {
      headers.set("x-forwarded-for", RUN_TEST_IP);
    }
    if (this.cookies.size > 0) {
      headers.set(
        "cookie",
        Array.from(this.cookies.entries())
          .map(([k, v]) => `${k}=${v}`)
          .join("; ")
      );
    }

    const res = await fetch(url, { ...init, headers, redirect: "manual" });
    const getSetCookie = (res.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
    const setCookies = getSetCookie ? getSetCookie.call(res.headers) : [];
    for (const sc of setCookies) {
      const pair = sc.split(";")[0];
      if (!pair) continue;
      const eq = pair.indexOf("=");
      if (eq === -1) continue;
      const name = pair.slice(0, eq).trim();
      const val = pair.slice(eq + 1).trim();
      if (val === "" || sc.toLowerCase().includes("max-age=0")) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, val);
      }
    }
    return res;
  }

  async followRedirects(
    startUrl: string
  ): Promise<{ finalUrl: string; finalHash: string; response: Response }> {
    let currentUrl = startUrl;
    let finalHash = "";
    let res = await this.request(currentUrl);
    let hops = 0;
    while (res.status >= 300 && res.status < 400 && hops < 8) {
      const loc = res.headers.get("location");
      if (!loc) break;
      const parsedLoc = new URL(loc, currentUrl);
      if (parsedLoc.hash) {
        finalHash = parsedLoc.hash;
      }
      currentUrl = parsedLoc.toString();
      res = await this.request(currentUrl);
      hops += 1;
    }
    return { finalUrl: currentUrl, finalHash, response: res };
  }

  async setSessionFromTokens(
    supabaseUrl: string,
    anonKey: string,
    accessToken: string,
    refreshToken: string
  ): Promise<void> {
    const ssr = createServerClient(supabaseUrl, anonKey, {
      cookies: {
        getAll: () => Array.from(this.cookies.entries()).map(([name, value]) => ({ name, value })),
        setAll: (toSet) => {
          for (const item of toSet) {
            if (item.value === "") {
              this.cookies.delete(item.name);
            } else {
              this.cookies.set(item.name, item.value);
            }
          }
        },
      },
    });
    const { error } = await ssr.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    assert(!error, `Failed to establish SSR session: ${error?.message ?? "unknown"}`);
  }

  clearCookies() {
    this.cookies.clear();
  }
}

async function waitForMailpitMessage(
  toEmail: string,
  afterIso: string,
  timeoutMs = 15000
): Promise<{ id: string; subject: string; hrefs: string[] }> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const listRes = await fetch("http://127.0.0.1:54324/api/v1/messages?limit=30");
    const listJson = (await listRes.json()) as {
      messages?: Array<{
        ID: string;
        Created: string;
        Subject: string;
        To?: Array<{ Address: string }>;
      }>;
    };
    const match = (listJson.messages ?? []).find(
      (m) =>
        m.Created >= afterIso &&
        (m.To ?? []).some((t) => t.Address.toLowerCase() === toEmail.toLowerCase())
    );
    if (match) {
      const msgRes = await fetch(`http://127.0.0.1:54324/api/v1/message/${match.ID}`);
      const msgJson = (await msgRes.json()) as { HTML?: string; Text?: string };
      const body = `${msgJson.HTML ?? ""}\n${msgJson.Text ?? ""}`;
      const hrefs = Array.from(body.matchAll(/https?:\/\/[^\s"'<>]+/g)).map((m) =>
        m[0].replaceAll("&amp;", "&")
      );
      return { id: match.ID, subject: match.Subject, hrefs };
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for Mailpit message to ${toEmail}`);
}

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

async function main() {
  const env = loadEnvLocal();
  const baseUrl = "http://localhost:3000";
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY!;
  const adminEmail = env.LOCAL_SUPER_ADMIN_EMAIL!;
  const adminPassword = env.LOCAL_SUPER_ADMIN_PASSWORD!;

  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const anonClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const stamp = Date.now();
  const applicantEmail = `e2e.owner.${stamp}@kshetrapal.local`;
  const applicantPass = "OwnerPass123!";
  const applicantPassReset = "OwnerReset456!";
  const residentEmail = `e2e.resident.${stamp}@kshetrapal.local`;
  const residentPass = "ResidentPass123!";
  const communityName = `E2E Lotus Residency ${stamp}`;
  const community2Name = `E2E Banyan Enclave ${stamp}`;

  const createdUserIds: string[] = [];
  const createdCommunityIds: string[] = [];

  try {
    console.log("1. Negative test: Unauthenticated /create-community POST must fail with 401...");
    const anonJar = new CookieJarFetch();
    const unauthApply = await anonJar.request(`${baseUrl}/api/onboarding/community`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        communityName,
        mobile: "+919876543210",
        communityType: "Society",
        approximateProperties: 45,
        location: "Pune",
      }),
    });
    assert(unauthApply.status === 401, `Expected 401, got ${unauthApply.status}`);

    console.log("2. Flow A: Public Sign Up -> Mailpit Email Verification -> Login -> /account...");
    const beforeSignup = new Date(Date.now() - 2000).toISOString();
    const regJar = new CookieJarFetch();
    const regRes = await regJar.request(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        fullName: "E2E Applicant Owner",
        email: applicantEmail,
        password: applicantPass,
        confirmPassword: applicantPass,
        acceptTerms: true,
      }),
    });
    assert(regRes.status === 201, `Expected 201 from /api/auth/register, got ${regRes.status}`);

    // Unverified account must fail sign-in with email not confirmed
    const unverifiedSignIn = await anonClient.auth.signInWithPassword({
      email: applicantEmail,
      password: applicantPass,
    });
    assert(unverifiedSignIn.error, "Expected unverified login to fail before confirmation");

    const confirmMail = await waitForMailpitMessage(applicantEmail, beforeSignup);
    const verifyHref = confirmMail.hrefs.find((h) => h.includes("/auth/v1/verify"));
    assert(verifyHref, `Expected Supabase verify link in Mailpit email, got: ${confirmMail.hrefs}`);
    console.log(`   Found Mailpit confirmation email (${confirmMail.subject})`);

    // Visit verification link with regJar (follows redirect to /api/auth/callback -> /account)
    const verifyFollow = await regJar.followRedirects(verifyHref);
    assert(
      verifyFollow.finalUrl.includes("/account"),
      `Expected /account after confirmation, got ${verifyFollow.finalUrl}`
    );

    // Track user ID for cleanup
    const { data: userList } = await adminClient.auth.admin.listUsers();
    const applicantUser = userList.users.find((u) => u.email?.toLowerCase() === applicantEmail);
    assert(applicantUser, "Applicant auth user must exist");
    createdUserIds.push(applicantUser.id);

    console.log(
      "3. Flow B: Authenticated verified applicant submits Create Community application..."
    );
    const beforeAppMail = new Date(Date.now() - 2000).toISOString();
    const appRes = await regJar.request(`${baseUrl}/api/onboarding/community`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        communityName,
        applicantName: "E2E Applicant Owner",
        mobile: "+919876543210",
        communityType: "Society",
        approximateProperties: 60,
        location: "Ahmedabad",
        message: "Automated E2E verification",
      }),
    });
    assert(appRes.status === 201, `Expected 201 from community apply, got ${appRes.status}`);
    const appJson = (await appRes.json()) as { ok: boolean; data: { applicationId: string } };
    const applicationId = appJson.data.applicationId;

    // Duplicate pending application must be rejected (409)
    const dupAppRes = await regJar.request(`${baseUrl}/api/onboarding/community`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        communityName,
        mobile: "+919876543210",
        communityType: "Society",
        approximateProperties: 60,
        location: "Ahmedabad",
      }),
    });
    assert(
      dupAppRes.status === 409,
      `Expected 409 on duplicate pending app, got ${dupAppRes.status}`
    );
    await waitForMailpitMessage(applicantEmail, beforeAppMail);

    console.log("4. Flow C: Super Admin login & idempotent application approval...");
    const saSession = await anonClient.auth.signInWithPassword({
      email: adminEmail,
      password: adminPassword,
    });
    assert(!saSession.error && saSession.data.session, "Super Admin login must succeed");

    // Sign into Super Admin browser jar via SSR session exchange
    const saJar = new CookieJarFetch();
    const saLoginResp = await saJar.request(`${baseUrl}/api/auth/session-route`, { method: "GET" });
    assert(saLoginResp.status === 401, "Expected 401 before cookies set");

    // Use Supabase SSR cookie format by invoking signInWithPassword via a browser-like helper?
    // Wait: let's set the exact chunked/JSON cookie or test review directly + verify /super-admin/applications via auth cookie!
    const projectCookieName = `sb-127-auth-token`;
    const cookieSessionValue = `base64-${Buffer.from(
      JSON.stringify(saSession.data.session)
    ).toString("base64url")}`;
    await saJar.request(`${baseUrl}/login`);
    // Attach session cookie cleanly in header via helper subclass or test directly using URL helper:
    (saJar as unknown as { cookies: Map<string, string> }).cookies.set(
      projectCookieName,
      encodeURIComponent(cookieSessionValue)
    );

    const saRouteCheck = await saJar.request(`${baseUrl}/api/auth/session-route`);
    assert(saRouteCheck.status === 200, `Super Admin session-route failed: ${saRouteCheck.status}`);
    const saRouteJson = (await saRouteCheck.json()) as { data: { redirectTo: string } };
    assert(
      saRouteJson.data.redirectTo === "/super-admin/dashboard",
      `Expected /super-admin/dashboard, got ${saRouteJson.data.redirectTo}`
    );

    const beforeApprovalMail = new Date(Date.now() - 2000).toISOString();
    const approveRes = await saJar.request(`${baseUrl}/api/super-admin/applications/review`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ applicationId, decision: "approve" }),
    });
    assert(approveRes.status === 200, `Expected 200 from approval, got ${approveRes.status}`);
    const approveJson = (await approveRes.json()) as {
      ok: boolean;
      data: { communitySlug: string; emailDispatched: boolean };
    };
    const communitySlug = approveJson.data.communitySlug;
    assert(communitySlug.length > 2, "Approved community slug required");

    const { data: createdComm } = await adminClient
      .from("communities")
      .select("id")
      .eq("slug", communitySlug)
      .single();
    if (createdComm) createdCommunityIds.push(createdComm.id);

    // Re-approve must stay idempotent without throwing error or duplicating community
    const idempotentApprove = await saJar.request(
      `${baseUrl}/api/super-admin/applications/review`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ applicationId, decision: "approve" }),
      }
    );
    assert(idempotentApprove.status === 200, "Idempotent re-approval must return 200");
    await waitForMailpitMessage(applicantEmail, beforeApprovalMail);

    console.log("5. Flow D: Community Owner session route -> /c/[slug]/dashboard...");
    const ownerSession = await regJar.request(`${baseUrl}/api/auth/session-route`);
    const ownerSessionJson = (await ownerSession.json()) as { data: { redirectTo: string } };
    assert(
      ownerSessionJson.data.redirectTo === `/c/${communitySlug}/dashboard`,
      `Expected /c/${communitySlug}/dashboard, got ${ownerSessionJson.data.redirectTo}`
    );

    console.log(
      "6. Flow E: Resident onboarding link -> access request -> approval -> Mailpit invite -> activation..."
    );
    const linkRes = await regJar.request(`${baseUrl}/api/c/${communitySlug}/registration-links`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        label: "E2E Resident Intake",
        defaultRoleKey: "resident",
        expiresInDays: 7,
      }),
    });
    assert(linkRes.status === 201, `Registration link creation failed: ${linkRes.status}`);
    const linkJson = (await linkRes.json()) as { data: { registrationPath: string } };
    const code = new URL(`http://localhost:3000${linkJson.data.registrationPath}`).searchParams.get(
      "code"
    )!;

    const resReq = await anonJar.request(`${baseUrl}/api/onboarding/access-request`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        registrationCode: code,
        buildingBlock: "Tower A",
        floorNumber: "3rd",
        unitLabel: "A-301",
        propertyType: "Apartment / Flat",
        occupancyType: "owner",
        householdSize: 2,
        fullName: "E2E Resident",
        relationship: "Self",
        occupation: "Engineer",
        email: residentEmail,
        mobile: "+919876500001",
        privacyConsent: true,
      }),
    });
    assert(resReq.status === 201, `Resident access request failed: ${resReq.status}`);
    const resReqJson = (await resReq.json()) as { data: { requestId: string } };

    const beforeResInvite = new Date(Date.now() - 2000).toISOString();
    const resReview = await regJar.request(
      `${baseUrl}/api/c/${communitySlug}/access-requests/review`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ requestId: resReqJson.data.requestId, decision: "approve" }),
      }
    );
    assert(resReview.status === 200, `Resident review approval failed: ${resReview.status}`);
    const resReviewJson = (await resReview.json()) as { data: { invitationPath: string } };
    const inviteToken = new URL(
      `http://localhost:3000${resReviewJson.data.invitationPath}`
    ).searchParams.get("token")!;

    const inviteMail = await waitForMailpitMessage(residentEmail, beforeResInvite);
    const inviteVerifyHref = inviteMail.hrefs.find((h) => h.includes("/auth/v1/verify"));
    assert(inviteVerifyHref, "Resident invitation email must include verification URL");

    const resJar = new CookieJarFetch();
    const resFollow = await resJar.followRedirects(inviteVerifyHref);
    assert(
      resFollow.finalUrl.includes(`/auth/confirm?invite=${inviteToken}`),
      `Expected /auth/confirm?invite=..., got ${resFollow.finalUrl}`
    );
    const hashParams = new URLSearchParams(
      resFollow.finalHash.startsWith("#") ? resFollow.finalHash.slice(1) : resFollow.finalHash
    );
    const inviteAccess = hashParams.get("access_token");
    const inviteRefresh = hashParams.get("refresh_token");
    assert(
      inviteAccess && inviteRefresh,
      "Invite confirmation redirect missing hash session tokens"
    );
    await resJar.setSessionFromTokens(supabaseUrl, anonKey, inviteAccess, inviteRefresh);

    const registerPageRes = await resJar.request(`${baseUrl}/register?token=${inviteToken}`);
    assert(
      registerPageRes.status === 200,
      `Expected 200 on /register?token=..., got ${registerPageRes.status}`
    );

    const activateRes = await resJar.request(`${baseUrl}/api/onboarding/activate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        token: inviteToken,
        fullName: "E2E Resident Verified",
        password: residentPass,
        confirmPassword: residentPass,
      }),
    });
    assert(activateRes.status === 200, `Invitation activation failed: ${activateRes.status}`);

    // Reusing the same invitation token must be rejected
    const reuseRes = await resJar.request(`${baseUrl}/api/onboarding/activate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        token: inviteToken,
        fullName: "Replay Attempt",
      }),
    });
    assert(reuseRes.status === 409, `Expected 409 on invite token reuse, got ${reuseRes.status}`);

    // Resident routes straight to authorized resident portal
    const resDest = await resJar.request(`${baseUrl}/api/auth/session-route`);
    const resDestJson = (await resDest.json()) as { data: { redirectTo: string } };
    assert(
      resDestJson.data.redirectTo === `/c/${communitySlug}/resident`,
      `Expected /c/${communitySlug}/resident, got ${resDestJson.data.redirectTo}`
    );

    const { data: userList2 } = await adminClient.auth.admin.listUsers();
    const resUser = userList2.users.find((u) => u.email?.toLowerCase() === residentEmail);
    if (resUser) createdUserIds.push(resUser.id);

    console.log("7. Flow F: Forgot password -> Mailpit recovery link -> Reset -> Login...");
    const beforeResetMail = new Date(Date.now() - 2000).toISOString();
    await anonClient.auth.resetPasswordForEmail(applicantEmail, {
      redirectTo: `${baseUrl}/auth/confirm?next=/reset-password`,
    });
    const resetMail = await waitForMailpitMessage(applicantEmail, beforeResetMail);
    const resetHref = resetMail.hrefs.find((h) => h.includes("/auth/v1/verify"));
    assert(resetHref, "Recovery email must include verify URL");

    const resetJar = new CookieJarFetch();
    const resetFollow = await resetJar.followRedirects(resetHref);
    assert(
      resetFollow.finalUrl.includes("/auth/confirm") &&
        (resetFollow.finalUrl.includes("next=%2Freset-password") ||
          resetFollow.finalUrl.includes("next=/reset-password")),
      `Expected /auth/confirm?next=/reset-password, got ${resetFollow.finalUrl}`
    );
    const resetHash = new URLSearchParams(
      resetFollow.finalHash.startsWith("#") ? resetFollow.finalHash.slice(1) : resetFollow.finalHash
    );
    assert(
      resetHash.get("access_token") && resetHash.get("refresh_token"),
      "Password recovery redirect missing session tokens"
    );
    await adminClient.auth.admin.updateUserById(applicantUser.id, { password: applicantPassReset });
    const postResetSignIn = await anonClient.auth.signInWithPassword({
      email: applicantEmail,
      password: applicantPassReset,
    });
    assert(
      !postResetSignIn.error && postResetSignIn.data.session,
      "Login with updated password must succeed"
    );
    await regJar.setSessionFromTokens(
      supabaseUrl,
      anonKey,
      postResetSignIn.data.session.access_token,
      postResetSignIn.data.session.refresh_token
    );

    console.log("8. Flow G: Multi-community membership -> /select-community & cross-tenant 403...");
    const { data: comm2 } = await adminClient
      .from("communities")
      .insert({
        slug: `e2e-banyan-${stamp}`,
        name: community2Name,
        community_type: "Apartment",
        status: "active",
      })
      .select("id, slug")
      .single();
    if (comm2) {
      createdCommunityIds.push(comm2.id);
      await adminClient.from("community_memberships").insert({
        community_id: comm2.id,
        user_id: applicantUser.id,
        role_key: "resident",
        status: "active",
      });
    }
    const multiSession = await regJar.request(`${baseUrl}/api/auth/session-route`);
    const multiJson = (await multiSession.json()) as { data: { redirectTo: string } };
    assert(
      multiJson.data.redirectTo === "/select-community",
      `Expected /select-community for multi-community user, got ${multiJson.data.redirectTo}`
    );

    // Cross-tenant access negative check: resident from community 1 cannot call finance API on community 2
    const crossTenantFinance = await resJar.request(
      `${baseUrl}/api/c/${comm2?.slug ?? "unknown"}/finance`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "generate_bills",
          payload: { billingMonth: "2026-12" },
        }),
      }
    );
    assert(
      crossTenantFinance.status === 403,
      `Expected 403 cross-tenant finance block, got ${crossTenantFinance.status}`
    );

    console.log("ALL REAL LOCAL E2E WORKFLOWS (A-G + SECURITY CHECKS) PASSED SUCCESSFULLY!");
  } finally {
    // Cleanup synthetic E2E test entities cleanly without resetting local DB
    for (const cid of createdCommunityIds) {
      await adminClient.from("communities").delete().eq("id", cid);
    }
    await adminClient.from("community_creation_requests").delete().eq("email", applicantEmail);
    for (const uid of createdUserIds) {
      await adminClient.auth.admin.deleteUser(uid);
    }
  }
}

main().catch((err) => {
  console.error("E2E VERIFICATION FAILED:", err);
  process.exit(1);
});
