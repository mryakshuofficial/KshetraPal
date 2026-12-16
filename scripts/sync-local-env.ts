import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Populates .env.local from `npx supabase status -o env` for local development only.
 * Never commits secrets and never invents fake credentials.
 */
function main() {
  let rawStatus = "";
  try {
    rawStatus = execSync("npx supabase status -o env", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(
      "Failed to read local Supabase status. Is Docker running and `npm run supabase:start` active?"
    );
    console.error(message);
    process.exit(1);
  }

  const parsed = new Map<string, string>();
  for (const line of rawStatus.split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(?:"([^"]*)"|(.*))$/);
    if (match && match[1]) {
      parsed.set(match[1], (match[2] ?? match[3] ?? "").trim());
    }
  }

  const apiUrl = parsed.get("API_URL");
  const anonKey = parsed.get("ANON_KEY");
  const serviceKey = parsed.get("SERVICE_ROLE_KEY");

  if (!apiUrl || !anonKey || !serviceKey) {
    console.error("Local Supabase status did not return API_URL, ANON_KEY, and SERVICE_ROLE_KEY.");
    process.exit(1);
  }

  const envLocalPath = resolve(process.cwd(), ".env.local");
  const existingMap = new Map<string, string>();

  if (existsSync(envLocalPath)) {
    for (const line of readFileSync(envLocalPath, "utf8").split(/\r?\n/)) {
      const idx = line.indexOf("=");
      if (idx > 0 && !line.trim().startsWith("#")) {
        existingMap.set(line.slice(0, idx).trim(), line.slice(idx + 1).trim());
      }
    }
  }

  existingMap.set(
    "NEXT_PUBLIC_APP_URL",
    existingMap.get("NEXT_PUBLIC_APP_URL") || "http://localhost:3000"
  );
  existingMap.set("NEXT_PUBLIC_SUPABASE_URL", apiUrl);
  existingMap.set("NEXT_PUBLIC_SUPABASE_ANON_KEY", anonKey);
  existingMap.set("SUPABASE_SERVICE_ROLE_KEY", serviceKey);

  if (!existingMap.has("LOCAL_SUPER_ADMIN_EMAIL")) {
    existingMap.set("LOCAL_SUPER_ADMIN_EMAIL", "admin@kshetrapal.local");
  }
  if (!existingMap.has("LOCAL_SUPER_ADMIN_PASSWORD")) {
    existingMap.set("LOCAL_SUPER_ADMIN_PASSWORD", "");
  }

  const output = [
    "# Auto-synced local development environment (ignored by Git)",
    ...Array.from(existingMap.entries()).map(([k, v]) => `${k}=${v}`),
    "",
  ].join("\n");

  writeFileSync(envLocalPath, output, "utf8");
  console.log("Updated .env.local with local Supabase URL and keys.");
  if (!existingMap.get("LOCAL_SUPER_ADMIN_PASSWORD")) {
    console.log(
      "Set LOCAL_SUPER_ADMIN_PASSWORD in .env.local before running `npm run seed:local-admin`."
    );
  }
}

main();
