import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadLocalEnvFile() {
  const candidates = [".env.local", ".env"];
  for (const file of candidates) {
    const fullPath = resolve(process.cwd(), file);
    if (!existsSync(fullPath)) {
      continue;
    }

    for (const line of readFileSync(fullPath, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) {
        continue;
      }
      const eq = trimmed.indexOf("=");
      if (eq <= 0) {
        continue;
      }
      const key = trimmed.slice(0, eq).trim();
      const value = trimmed
        .slice(eq + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
  }
}

function assertStrictlyLocalSupabaseUrl(rawUrl: string | undefined): string {
  if (!rawUrl) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is required.");
  }

  const parsed = new URL(rawUrl);
  const host = parsed.hostname.toLowerCase();
  const isLocalHost = host === "127.0.0.1" || host === "localhost" || host === "::1";

  if (!isLocalHost) {
    throw new Error(
      `Refusing to run Super Admin bootstrap against non-local host "${parsed.hostname}". Only localhost / 127.0.0.1 is permitted.`
    );
  }

  return rawUrl;
}

async function main() {
  loadLocalEnvFile();

  const supabaseUrl = assertStrictlyLocalSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const adminEmail = process.env.LOCAL_SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.LOCAL_SUPER_ADMIN_PASSWORD;

  if (!serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required in .env.local.");
  }
  if (!adminEmail || !adminEmail.includes("@")) {
    throw new Error("LOCAL_SUPER_ADMIN_EMAIL must be a valid email in .env.local.");
  }
  if (!adminPassword || adminPassword.length < 10) {
    throw new Error(
      "LOCAL_SUPER_ADMIN_PASSWORD must be provided (minimum 10 characters) in .env.local."
    );
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Verify the super_admin role exists in the schema before touching users.
  const { data: superAdminRole, error: roleError } = await admin
    .from("roles")
    .select("key, scope")
    .eq("key", "super_admin")
    .maybeSingle();

  if (roleError || !superAdminRole) {
    throw new Error(
      "Database schema is not ready (public.roles missing super_admin). Run migrations first."
    );
  }

  const { data: listData, error: listError } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });

  if (listError) {
    throw new Error(`Unable to query local Supabase Auth users: ${listError.message}`);
  }

  const existingAuthUser = listData.users.find((user) => user.email?.toLowerCase() === adminEmail);

  if (existingAuthUser) {
    const { data: existingProfile, error: profileReadError } = await admin
      .from("profiles")
      .select("id, email, is_super_admin, status")
      .eq("id", existingAuthUser.id)
      .maybeSingle();

    if (profileReadError) {
      throw new Error(`Unable to inspect existing profile: ${profileReadError.message}`);
    }

    if (!existingProfile) {
      throw new Error(
        `Auth user for ${adminEmail} already exists without a profile row. Refusing to silently elevate or overwrite an existing account.`
      );
    }

    console.log(
      `Existing account verified: ${existingProfile.email} (id=${existingProfile.id}, is_super_admin=${existingProfile.is_super_admin}, status=${existingProfile.status}).`
    );
    if (!existingProfile.is_super_admin) {
      console.log(
        "Refusing to silently elevate an existing non-super-admin account or overwrite its password."
      );
      process.exitCode = 1;
      return;
    }

    console.log("Local Super Admin bootstrap state already valid. Password left unchanged.");
    return;
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: adminEmail,
    password: adminPassword,
    email_confirm: true,
    user_metadata: {
      full_name: "KshetraPal Local Super Admin",
    },
  });

  if (createError || !created.user) {
    throw new Error(`Failed to create local Super Admin auth user: ${createError?.message}`);
  }

  const userId = created.user.id;

  const { error: upsertProfileError } = await admin.from("profiles").upsert(
    {
      id: userId,
      email: adminEmail,
      full_name: "KshetraPal Local Super Admin",
      is_super_admin: true,
      status: "active",
    },
    { onConflict: "id" }
  );

  if (upsertProfileError) {
    throw new Error(`Failed to assign Super Admin profile role: ${upsertProfileError.message}`);
  }

  await admin.from("audit_logs").insert({
    actor_id: userId,
    action: "platform.super_admin.local_bootstrapped",
    target_type: "profile",
    target_id: userId,
    metadata: {
      roleKey: superAdminRole.key,
      scope: superAdminRole.scope,
      localOnly: true,
    },
  });

  console.log(`Local Super Admin bootstrapped successfully for ${adminEmail} (id=${userId}).`);
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : "Unknown bootstrap error";
  console.error(`Bootstrap failed: ${message}`);
  process.exit(1);
});
