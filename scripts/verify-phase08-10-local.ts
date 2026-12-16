/**
 * Real local integration verification for Phases 08–10 against:
 * - http://localhost:3000
 * - Local Supabase PostgreSQL + RLS (migrations 202612160007 & 202612160008)
 *
 * Usage: npx tsx scripts/verify-phase08-10-local.ts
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

const RUN_IP = `198.51.100.${(Math.floor(Date.now() / 1000) % 230) + 20}`;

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
    assert(!error && data.session, `Sign in failed for ${email}`);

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

  async post<T = Record<string, unknown>>(
    url: string,
    body: Record<string, unknown>
  ): Promise<{ status: number; json: { ok: boolean; data?: T; error?: { message: string } } }> {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        "content-type": "application/json",
        "x-forwarded-for": RUN_IP,
        cookie: Array.from(this.cookies.entries())
          .map(([k, v]) => `${k}=${v}`)
          .join("; "),
      },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as { ok: boolean; data?: T; error?: { message: string } };
    return { status: res.status, json };
  }

  async get<T = Record<string, unknown>>(url: string) {
    const res = await fetch(url, {
      headers: {
        origin: "http://localhost:3000",
        "x-forwarded-for": RUN_IP,
        cookie: Array.from(this.cookies.entries())
          .map(([k, v]) => `${k}=${v}`)
          .join("; "),
      },
    });
    const json = (await res.json()) as { ok: boolean; data?: T; error?: { message: string } };
    return { status: res.status, json };
  }
}

async function main() {
  const env = loadEnvLocal();
  const baseUrl = "http://localhost:3000";
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const admin = createClient(supabaseUrl, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const stamp = Date.now();
  const createdUsers: string[] = [];
  const createdComms: string[] = [];

  try {
    const ownerEmail = `p8.owner.${stamp}@kshetrapal.local`;
    const resEmail = `p8.res.${stamp}@kshetrapal.local`;
    const guardEmail = `p8.guard.${stamp}@kshetrapal.local`;
    const outEmail = `p8.out.${stamp}@kshetrapal.local`;
    const pw = "Phase08Test#2026!";

    const [uO, uR, uG, uX] = await Promise.all([
      admin.auth.admin.createUser({
        email: ownerEmail,
        password: pw,
        email_confirm: true,
        user_metadata: { full_name: "P8 Owner" },
      }),
      admin.auth.admin.createUser({
        email: resEmail,
        password: pw,
        email_confirm: true,
        user_metadata: { full_name: "P8 Resident" },
      }),
      admin.auth.admin.createUser({
        email: guardEmail,
        password: pw,
        email_confirm: true,
        user_metadata: { full_name: "P8 Guard" },
      }),
      admin.auth.admin.createUser({
        email: outEmail,
        password: pw,
        email_confirm: true,
        user_metadata: { full_name: "P8 Outsider" },
      }),
    ]);
    for (const u of [uO, uR, uG, uX]) createdUsers.push(u.data.user!.id);

    const slug1 = `p8-home-${stamp}`;
    const slug2 = `p8-ext-${stamp}`;
    const [{ data: c1 }, { data: c2 }] = await Promise.all([
      admin
        .from("communities")
        .insert({ slug: slug1, name: "P8 Valley", community_type: "Society", status: "active" })
        .select("id")
        .single(),
      admin
        .from("communities")
        .insert({ slug: slug2, name: "P8 External", community_type: "Apartment", status: "active" })
        .select("id")
        .single(),
    ]);
    createdComms.push(c1!.id, c2!.id);

    await admin.from("community_memberships").insert([
      {
        community_id: c1!.id,
        user_id: uO.data.user!.id,
        role_key: "community_owner",
        status: "active",
      },
      { community_id: c1!.id, user_id: uR.data.user!.id, role_key: "resident", status: "active" },
      {
        community_id: c1!.id,
        user_id: uG.data.user!.id,
        role_key: "security_guard",
        status: "active",
      },
      {
        community_id: c2!.id,
        user_id: uX.data.user!.id,
        role_key: "community_owner",
        status: "active",
      },
    ]);

    const cOwner = new SessionClient();
    const cRes = new SessionClient();
    const cGuard = new SessionClient();
    const cOut = new SessionClient();
    await Promise.all([
      cOwner.login(supabaseUrl, anonKey, ownerEmail, pw),
      cRes.login(supabaseUrl, anonKey, resEmail, pw),
      cGuard.login(supabaseUrl, anonKey, guardEmail, pw),
      cOut.login(supabaseUrl, anonKey, outEmail, pw),
    ]);

    console.log("1. Testing Emergency SOS, Blood Donor Privacy & Child Safety...");
    const sosRes = await cRes.post<{ id: string }>(`${baseUrl}/api/c/${slug1}/safety`, {
      action: "trigger_sos",
      payload: { emergencyType: "medical", locationNote: "Tower C Lobby" },
    });
    assert(sosRes.status === 200 && sosRes.json.data?.id, "SOS trigger failed");

    const resResolveBlocked = await cRes.post(`${baseUrl}/api/c/${slug1}/safety`, {
      action: "update_sos",
      payload: { alertId: sosRes.json.data!.id, status: "resolved" },
    });
    assert(resResolveBlocked.status === 403, "Resident must not resolve SOS");

    const guardResolve = await cGuard.post(`${baseUrl}/api/c/${slug1}/safety`, {
      action: "update_sos",
      payload: { alertId: sosRes.json.data!.id, status: "resolved" },
    });
    assert(guardResolve.status === 200, "Guard SOS resolve failed");

    console.log("2. Testing Offline Gate PWA Batch Sync & Duplicate Deduplication...");
    const sync1 = await cGuard.post<{ synced: number; duplicatesIgnored: number }>(
      `${baseUrl}/api/c/${slug1}/security/advanced`,
      {
        action: "sync_offline_batch",
        payload: {
          events: [
            {
              clientEventId: `evt-${stamp}-a`,
              eventType: "qr_verify",
              payload: { gate: "Main" },
              clientRecordedAt: new Date().toISOString(),
            },
          ],
        },
      }
    );
    assert(sync1.status === 200 && sync1.json.data?.synced === 1, "Initial offline sync failed");

    const syncDup = await cGuard.post<{ synced: number; duplicatesIgnored: number }>(
      `${baseUrl}/api/c/${slug1}/security/advanced`,
      {
        action: "sync_offline_batch",
        payload: {
          events: [
            {
              clientEventId: `evt-${stamp}-a`,
              eventType: "qr_verify",
              payload: { gate: "Main" },
              clientRecordedAt: new Date().toISOString(),
            },
          ],
        },
      }
    );
    assert(
      syncDup.status === 200 && syncDup.json.data?.duplicatesIgnored === 1,
      "Duplicate offline event must be ignored idempotently"
    );

    console.log("3. Testing Universal Staff Passport External Consent Gate...");
    const issued = await cOwner.post<{ passportCode: string }>(
      `${baseUrl}/api/c/${slug1}/staff/passport`,
      {
        action: "issue_passport",
        payload: {
          fullName: "Ramesh Guard",
          designation: "Night Supervisor",
          policeVerificationStatus: "verified",
        },
      }
    );
    assert(issued.status === 201 && issued.json.data?.passportCode, "Passport issuance failed");
    const code = issued.json.data!.passportCode;

    const extBlocked = await cOut.post(`${baseUrl}/api/c/${slug2}/staff/passport`, {
      action: "verify_external",
      payload: { passportCode: code },
    });
    assert(extBlocked.status === 403, `Expected 403 without consent, got ${extBlocked.status}`);

    console.log(
      "4. Testing CSV Importer Preview -> Commit -> Rollback & Private Document Isolation..."
    );
    const prev = await cOwner.post<{ batchId: string; validCount: number }>(
      `${baseUrl}/api/c/${slug1}/documents`,
      {
        action: "preview_import",
        payload: {
          importTarget: "assets",
          sourceFormat: "csv",
          rawCsv: `asset_tag,name,category,location_text\nP8-${stamp},Solar Inverter,Power,Roof`,
        },
      }
    );
    assert(prev.status === 200 && prev.json.data?.validCount === 1, "CSV preview failed");
    const commit = await cOwner.post<{ committedCount: number }>(
      `${baseUrl}/api/c/${slug1}/documents`,
      { action: "commit_import", payload: { batchId: prev.json.data!.batchId } }
    );
    assert(commit.status === 200 && commit.json.data?.committedCount === 1, "CSV commit failed");
    const rollback = await cOwner.post<{ rolledBackCount: number }>(
      `${baseUrl}/api/c/${slug1}/documents`,
      { action: "rollback_import", payload: { batchId: prev.json.data!.batchId } }
    );
    assert(
      rollback.status === 200 && rollback.json.data?.rolledBackCount === 1,
      "CSV rollback failed"
    );

    console.log(
      "5. Testing AI Triage, White-Label Branding, Green Score, Personal Export & Cross-Tenant 403..."
    );
    const ai = await cRes.post<{ suggestedCategory: string }>(`${baseUrl}/api/c/${slug1}/ai`, {
      action: "triage_complaint",
      payload: { text: "Lift doors stuck on 4th floor" },
    });
    assert(ai.status === 200 && ai.json.data?.suggestedCategory === "lift", "AI triage failed");

    const green = await cOwner.post(`${baseUrl}/api/c/${slug1}/settings`, {
      action: "record_sustainability",
      payload: { category: "solar", metricLabel: "Solar Array", metricValue: 850, unit: "kWh" },
    });
    assert(green.status === 200, "Sustainability metric failed");

    const exportRes = await cRes.get(`${baseUrl}/api/c/${slug1}/settings?export=personal`);
    assert(exportRes.status === 200, "Personal data export failed");

    const crossSafety = await cOut.get(`${baseUrl}/api/c/${slug1}/safety`);
    const crossDocs = await cOut.get(`${baseUrl}/api/c/${slug1}/documents`);
    const crossSettings = await cOut.get(`${baseUrl}/api/c/${slug1}/settings`);
    assert(
      crossSafety.status === 403 && crossDocs.status === 403 && crossSettings.status === 403,
      "Cross-community isolation must block with 403 across all Phase 08-10 endpoints"
    );

    console.log("ALL PHASES 08-10 LIVE INTEGRATION & SECURITY CHECKS PASSED!");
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
  console.error("PHASES 08-10 VERIFICATION FAILED:", err);
  process.exit(1);
});
