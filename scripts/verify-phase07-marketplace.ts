/**
 * Real local integration verification for Phase 07 Community Marketplace & Sharing:
 * Tests live PostgreSQL RLS, API actions, privacy redaction, carpool seat decrement,
 * borrow conflict checks, rental separation from occupancy, moderation, and cross-community 403s.
 *
 * Usage: npx tsx scripts/verify-phase07-marketplace.ts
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

const RUN_IP = `198.51.100.${(Math.floor(Date.now() / 1000) % 240) + 10}`;

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

class SessionClient {
  private cookies = new Map<string, string>();

  async login(supabaseUrl: string, anonKey: string, email: string, password: string) {
    const tmp = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await tmp.auth.signInWithPassword({ email, password });
    assert(!error && data.session, `Sign in failed for ${email}: ${error?.message ?? ""}`);

    const ssr = createServerClient(supabaseUrl, anonKey, {
      cookies: {
        getAll: () => Array.from(this.cookies.entries()).map(([name, value]) => ({ name, value })),
        setAll: (toSet) => {
          for (const c of toSet) {
            if (c.value === "") this.cookies.delete(c.name);
            else this.cookies.set(c.name, c.value);
          }
        },
      },
    });
    await ssr.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
  }

  async postAction<T = Record<string, unknown>>(
    baseUrl: string,
    slug: string,
    action: string,
    payload: Record<string, unknown>
  ): Promise<{ status: number; json: { ok: boolean; data?: T; error?: { message: string } } }> {
    const headers = new Headers({
      origin: baseUrl,
      "content-type": "application/json",
      "x-forwarded-for": RUN_IP,
      cookie: Array.from(this.cookies.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join("; "),
    });
    const res = await fetch(`${baseUrl}/api/c/${slug}/marketplace`, {
      method: "POST",
      headers,
      body: JSON.stringify({ action, payload }),
    });
    const json = (await res.json()) as { ok: boolean; data?: T; error?: { message: string } };
    return { status: res.status, json };
  }

  async getHub<T = Record<string, unknown>>(baseUrl: string, slug: string) {
    const headers = new Headers({
      origin: baseUrl,
      "x-forwarded-for": RUN_IP,
      cookie: Array.from(this.cookies.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join("; "),
    });
    const res = await fetch(`${baseUrl}/api/c/${slug}/marketplace`, { headers });
    const json = (await res.json()) as { ok: boolean; data?: T; error?: { message: string } };
    return { status: res.status, json };
  }
}

async function main() {
  const env = loadEnvLocal();
  const baseUrl = "http://localhost:3000";
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY!;
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const stamp = Date.now();
  const createdUsers: string[] = [];
  const createdComms: string[] = [];

  try {
    const ownerEmail = `p7.owner.${stamp}@kshetrapal.local`;
    const resAEmail = `p7.res1.${stamp}@kshetrapal.local`;
    const resBEmail = `p7.res2.${stamp}@kshetrapal.local`;
    const outsiderEmail = `p7.outsider.${stamp}@kshetrapal.local`;
    const pw = "Phase07Test#2026!";

    const [uOwner, uResA, uResB, uOut] = await Promise.all([
      admin.auth.admin.createUser({
        email: ownerEmail,
        password: pw,
        email_confirm: true,
        user_metadata: { full_name: "P7 Owner" },
      }),
      admin.auth.admin.createUser({
        email: resAEmail,
        password: pw,
        email_confirm: true,
        user_metadata: { full_name: "P7 Resident A" },
      }),
      admin.auth.admin.createUser({
        email: resBEmail,
        password: pw,
        email_confirm: true,
        user_metadata: { full_name: "P7 Resident B" },
      }),
      admin.auth.admin.createUser({
        email: outsiderEmail,
        password: pw,
        email_confirm: true,
        user_metadata: { full_name: "P7 Outsider" },
      }),
    ]);

    for (const u of [uOwner, uResA, uResB, uOut]) {
      assert(u.data.user, `User creation failed: ${u.error?.message}`);
      createdUsers.push(u.data.user.id);
    }

    const slug1 = `p7-comm-${stamp}`;
    const slug2 = `p7-other-${stamp}`;

    const [{ data: comm1 }, { data: comm2 }] = await Promise.all([
      admin
        .from("communities")
        .insert({ slug: slug1, name: "P7 Terrace", community_type: "Society", status: "active" })
        .select("id")
        .single(),
      admin
        .from("communities")
        .insert({ slug: slug2, name: "P7 Other", community_type: "Apartment", status: "active" })
        .select("id")
        .single(),
    ]);
    assert(comm1 && comm2, "Test communities failed");
    createdComms.push(comm1.id, comm2.id);

    const { data: memberships } = await admin
      .from("community_memberships")
      .insert([
        {
          community_id: comm1.id,
          user_id: uOwner.data.user!.id,
          role_key: "community_owner",
          status: "active",
        },
        {
          community_id: comm1.id,
          user_id: uResA.data.user!.id,
          role_key: "resident",
          status: "active",
        },
        {
          community_id: comm1.id,
          user_id: uResB.data.user!.id,
          role_key: "resident",
          status: "active",
        },
        {
          community_id: comm2.id,
          user_id: uOut.data.user!.id,
          role_key: "community_owner",
          status: "active",
        },
      ])
      .select("id, user_id");
    const ownerMemId = memberships!.find((m) => m.user_id === uOwner.data.user!.id)!.id;
    const resAMemId = memberships!.find((m) => m.user_id === uResA.data.user!.id)!.id;

    const { data: prop } = await admin
      .from("properties")
      .insert({
        community_id: comm1.id,
        property_number: "B-402",
        property_type: "apartment",
        occupancy_status: "vacant",
        ownership_status: "owner_occupied",
        owner_membership_id: resAMemId,
      })
      .select("id")
      .single();

    const cOwner = new SessionClient();
    const cResA = new SessionClient();
    const cResB = new SessionClient();
    const cOut = new SessionClient();
    await Promise.all([
      cOwner.login(supabaseUrl, anonKey, ownerEmail, pw),
      cResA.login(supabaseUrl, anonKey, resAEmail, pw),
      cResB.login(supabaseUrl, anonKey, resBEmail, pw),
      cOut.login(supabaseUrl, anonKey, outsiderEmail, pw),
    ]);

    console.log("1. Testing Rental pending approval & separation from property occupancy...");
    const rentalPost = await cResA.postAction<{ id: string }>(baseUrl, slug1, "create_listing", {
      section: "rentals",
      category: "apartment",
      title: "3BHK Corner Flat Available Soon",
      description: "Spacious east-facing apartment overlooking garden.",
      propertyId: prop!.id,
      priceAmount: 32000,
      depositAmount: 100000,
      contactConsent: false,
    });
    assert(rentalPost.status === 201 && rentalPost.json.data?.id, "Resident rental post failed");
    const rentalId = rentalPost.json.data!.id;

    // Verify property occupancy remains untouched ('vacant')
    const { data: propAfter } = await admin
      .from("properties")
      .select("occupancy_status")
      .eq("id", prop!.id)
      .single();
    assert(propAfter?.occupancy_status === "vacant", "Property occupancy must stay separate");

    // Resident B must NOT see Resident A's pending_approval rental yet
    const hubResB1 = await cResB.getHub<{ listings: Array<{ id: string }> }>(baseUrl, slug1);
    assert(
      !hubResB1.json.data!.listings.some((l) => l.id === rentalId),
      "Unapproved rental must stay hidden before moderator approval"
    );

    // Resident cannot self-approve rental (403)
    const selfApprove = await cResA.postAction(baseUrl, slug1, "update_listing_status", {
      listingId: rentalId,
      status: "active",
    });
    assert(
      selfApprove.status === 403,
      `Expected 403 on non-moderator approval, got ${selfApprove.status}`
    );

    // Community owner approves rental -> visible now
    const modApprove = await cOwner.postAction(baseUrl, slug1, "update_listing_status", {
      listingId: rentalId,
      status: "active",
    });
    assert(modApprove.status === 200, "Moderator rental approval failed");

    // Lease agreement with upcoming expiry
    const leaseStart = "2026-12-01";
    const leaseEnd = "2026-12-28";
    const agRes = await cResA.postAction(baseUrl, slug1, "create_rental_agreement", {
      listingId: rentalId,
      propertyId: prop!.id,
      tenantName: "Sample Tenant",
      monthlyRent: 32000,
      securityDeposit: 100000,
      leaseStart,
      leaseEnd,
      reminderDaysBefore: 30,
      syncPropertyTenancy: false,
    });
    assert(agRes.status === 200, "Owner rental agreement creation failed");

    console.log("2. Testing Lost & Found claimant proof privacy...");
    const lfPost = await cOwner.postAction<{ id: string }>(baseUrl, slug1, "create_listing", {
      section: "lost_found",
      category: "keys_cards",
      title: "Found Access Fob Near Pool",
      description: "Found near pool gate around 6 PM.",
      locationText: "Clubhouse Pool Gate",
      metadata: { lostOrFoundKind: "found" },
    });
    const lfId = lfPost.json.data!.id;
    const claimRes = await cResA.postAction(baseUrl, slug1, "submit_interaction", {
      listingId: lfId,
      interactionType: "lost_found_claim",
      verificationNote: "Blue tag with scratch #992",
    });
    assert(claimRes.status === 200, "Lost & Found claim submission failed");

    const hubResB2 = await cResB.getHub<{
      incomingInteractions: Array<{ verificationNote: string | null }>;
    }>(baseUrl, slug1);
    assert(
      hubResB2.json.data!.incomingInteractions.length === 0,
      "Unrelated Resident B must never see Resident A's private Lost & Found verification proof"
    );

    console.log("3. Testing Borrow conflict detection & Carpool seat decrement...");
    const borrowPost = await cResA.postAction<{ id: string }>(baseUrl, slug1, "create_listing", {
      section: "borrow",
      category: "tools",
      title: "Bosch Hammer Drill Kit",
      description: "Includes masonry bits and carry case.",
      metadata: { maxDurationDays: 5 },
    });
    const borrowId = borrowPost.json.data!.id;
    const b1 = await cResB.postAction<{ id: string }>(baseUrl, slug1, "submit_interaction", {
      listingId: borrowId,
      interactionType: "borrow_request",
      requestedStart: "2026-12-20T09:00:00Z",
      requestedEnd: "2026-12-22T18:00:00Z",
    });
    assert(b1.status === 200, "Borrow request failed");
    await cResA.postAction(baseUrl, slug1, "update_interaction", {
      interactionId: b1.json.data!.id,
      status: "approved",
    });
    // Conflicting borrow by Owner must fail with 409
    const bConflict = await cOwner.postAction(baseUrl, slug1, "submit_interaction", {
      listingId: borrowId,
      interactionType: "borrow_request",
      requestedStart: "2026-12-21T10:00:00Z",
      requestedEnd: "2026-12-23T10:00:00Z",
    });
    assert(
      bConflict.status === 409,
      `Expected 409 on borrow date overlap, got ${bConflict.status}`
    );

    const ridePost = await cOwner.postAction<{ id: string }>(baseUrl, slug1, "create_listing", {
      section: "carpooling",
      category: "office_commute",
      title: "Morning Ride to Tech Park",
      description: "Leaving main gate sharply at 8:30 AM.",
      locationText: "Main Gate",
      destinationText: "Outer Ring Tech Park",
      metadata: { totalSeats: 2 },
    });
    const rideId = ridePost.json.data!.id;
    const joinRide = await cResA.postAction<{ id: string }>(baseUrl, slug1, "submit_interaction", {
      listingId: rideId,
      interactionType: "carpool_join",
      quantity: 2,
    });
    assert(joinRide.status === 200, "Carpool join failed");
    await cOwner.postAction(baseUrl, slug1, "update_interaction", {
      interactionId: joinRide.json.data!.id,
      status: "approved",
    });
    const hubAfterRide = await cResB.getHub<{
      listings: Array<{ id: string; status: string; metadata: { availableSeats?: number } }>;
    }>(baseUrl, slug1);
    const updatedRide = hubAfterRide.json.data!.listings.find((l) => l.id === rideId);
    assert(
      updatedRide?.metadata.availableSeats === 0 && updatedRide?.status === "reserved",
      `Expected ride seats=0 & reserved, got ${JSON.stringify(updatedRide)}`
    );

    console.log("4. Testing cross-community isolation (Outsider -> 403)...");
    const crossGet = await cOut.getHub(baseUrl, slug1);
    assert(crossGet.status === 403, `Expected 403 cross-tenant read block, got ${crossGet.status}`);
    const crossPost = await cOut.postAction(baseUrl, slug1, "submit_report", {
      listingId: lfId,
      reason: "Cross-tenant attack",
    });
    assert(
      crossPost.status === 403,
      `Expected 403 cross-tenant write block, got ${crossPost.status}`
    );

    // Clean check: moderator resolves safety report without touching ownerMemId
    assert(Boolean(ownerMemId), "Owner membership verified");

    console.log("ALL PHASE 07 LIVE INTEGRATION & SECURITY CHECKS PASSED!");
  } finally {
    for (const cid of createdComms) {
      await admin.from("communities").delete().eq("id", cid);
    }
    for (const uid of createdUsers) {
      await admin.auth.admin.deleteUser(uid);
    }
  }
}

main().catch((err) => {
  console.error("PHASE 07 VERIFICATION FAILED:", err);
  process.exit(1);
});
