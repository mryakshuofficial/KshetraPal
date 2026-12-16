import type { Metadata } from "next";
import { Users } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { SuperAdminShell } from "@/features/super-admin/SuperAdminShell";
import { listPlatformUsersDirectory } from "@/services/super-admin-directory.service";

export const metadata: Metadata = {
  title: "Users & Memberships",
};

export default async function SuperAdminUsersPage() {
  const result = await listPlatformUsersDirectory();

  return (
    <SuperAdminShell
      title="Users & Memberships"
      breadcrumbs={[
        { label: "Super Admin", href: "/super-admin/dashboard" },
        { label: "Users & Memberships" },
      ]}
    >
      {!result.ok ? (
        <Alert tone="error" title="Directory Error">
          {result.error.message}
        </Alert>
      ) : result.data.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Users Registered"
          description="Verified user profiles and community memberships will appear here."
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-subtle/60 text-xs font-semibold text-muted uppercase">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Platform Scope</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Community Memberships</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {result.data.map((user) => (
                  <tr key={user.id} className="hover:bg-background/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">
                        {user.fullName ?? "Unnamed User"}
                      </p>
                      <p className="font-mono text-xs text-muted">{user.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      {user.isSuperAdmin ? (
                        <Badge tone="accent">Super Admin</Badge>
                      ) : (
                        <Badge tone="neutral">Standard</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize text-muted">{user.status}</td>
                    <td className="px-4 py-3">
                      {user.memberships.length === 0 ? (
                        <span className="text-xs text-muted">None</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {user.memberships.map((m) => (
                            <Badge key={`${user.id}-${m.communitySlug}`} tone="brand">
                              {m.communityName} ({m.roleKey})
                            </Badge>
                          ))}
                        </div>
                      )}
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
