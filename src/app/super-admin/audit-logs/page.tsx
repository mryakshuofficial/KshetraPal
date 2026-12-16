import type { Metadata } from "next";
import Link from "next/link";
import { ScrollText } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { SuperAdminShell } from "@/features/super-admin/SuperAdminShell";
import { listPlatformAuditLogs } from "@/services/super-admin-directory.service";

export const metadata: Metadata = {
  title: "Audit Logs",
};

interface AuditLogsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function SuperAdminAuditLogsPage({ searchParams }: AuditLogsPageProps) {
  const params = await searchParams;
  const actionFilter = typeof params.action === "string" ? params.action : "";
  const result = await listPlatformAuditLogs(actionFilter);

  return (
    <SuperAdminShell
      title="Security Audit Logs"
      breadcrumbs={[
        { label: "Super Admin", href: "/super-admin/dashboard" },
        { label: "Audit Logs" },
      ]}
    >
      <Card className="p-4">
        <form method="GET" className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <Input
              name="action"
              label="Filter by Action"
              defaultValue={actionFilter}
              placeholder="e.g. platform.community or auth.session"
            />
          </div>
          <Button type="submit" variant="primary" size="md">
            Filter
          </Button>
          <Link
            href="/super-admin/audit-logs"
            className={buttonClasses({ variant: "secondary", size: "md" })}
          >
            Reset
          </Link>
        </form>
      </Card>

      {!result.ok ? (
        <Alert tone="error" title="Audit Query Error">
          {result.error.message}
        </Alert>
      ) : result.data.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No Audit Events Match"
          description="Platform and community security events are recorded here automatically."
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-subtle/60 text-xs font-semibold text-muted uppercase">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {result.data.map((row) => (
                  <tr key={row.id} className="hover:bg-background/70">
                    <td className="px-4 py-3 whitespace-nowrap text-muted">
                      {new Date(row.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-foreground">
                      {row.action}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {row.targetType}
                      {row.targetId ? ` (${row.targetId.slice(0, 8)}...)` : ""}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-muted">
                      {JSON.stringify(row.metadata)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </SuperAdminShell>
  );
}
