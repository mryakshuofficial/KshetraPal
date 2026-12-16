import type { Metadata } from "next";
import { Activity, Database, KeyRound, ShieldCheck } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/features/shared/components/StatCard";
import { SuperAdminShell } from "@/features/super-admin/SuperAdminShell";
import { checkPlatformSystemHealth } from "@/services/super-admin-directory.service";

export const metadata: Metadata = {
  title: "System Health",
};

export default async function SuperAdminHealthPage() {
  const result = await checkPlatformSystemHealth();

  return (
    <SuperAdminShell
      title="System Health"
      breadcrumbs={[
        { label: "Super Admin", href: "/super-admin/dashboard" },
        { label: "System Health" },
      ]}
    >
      {!result.ok ? (
        <Alert tone="error" title="Health Check Failed">
          {result.error.message}
        </Alert>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Database Reachable"
              value={result.data.databaseReachable ? "Connected" : "Unreachable"}
              icon={Database}
            />
            <StatCard
              label="Supabase Public Env"
              value={result.data.supabaseConfigured ? "Configured" : "Missing"}
              icon={ShieldCheck}
            />
            <StatCard
              label="Service Role Key"
              value={result.data.serviceRoleConfigured ? "Present (Server)" : "Missing"}
              icon={KeyRound}
            />
            <StatCard label="Seeded System Roles" value={result.data.rolesCount} icon={Activity} />
          </div>

          <Card className="space-y-2 text-xs text-muted">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">Live Check Timestamp</span>
              <Badge tone={result.data.databaseReachable ? "success" : "accent"}>
                {result.data.databaseReachable ? "Operational" : "Degraded"}
              </Badge>
            </div>
            <p className="font-mono">{new Date(result.data.checkedAt).toISOString()}</p>
            <p>
              Local development email inbox (Mailpit / Inbucket) is available at{" "}
              <span className="font-mono">http://127.0.0.1:54324</span> when the local Supabase
              stack is running.
            </p>
          </Card>
        </div>
      )}
    </SuperAdminShell>
  );
}
