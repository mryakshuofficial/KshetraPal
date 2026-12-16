import type { Metadata } from "next";
import { Alert } from "@/components/ui/Alert";
import { CommunityDirectoryTable } from "@/features/super-admin/communities/CommunityDirectoryTable";
import { SuperAdminShell } from "@/features/super-admin/SuperAdminShell";
import { listCommunitiesDirectory } from "@/services/super-admin-directory.service";

export const metadata: Metadata = {
  title: "Community Management",
};

interface CommunitiesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function SuperAdminCommunitiesPage({ searchParams }: CommunitiesPageProps) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  const type = typeof params.type === "string" ? params.type : "";
  const status = typeof params.status === "string" ? params.status : "";
  const from = typeof params.from === "string" ? params.from : "";
  const to = typeof params.to === "string" ? params.to : "";
  const page = typeof params.page === "string" ? Math.max(1, Number(params.page) || 1) : 1;

  const result = await listCommunitiesDirectory({
    query: q,
    communityType: type,
    status,
    createdFrom: from,
    createdTo: to,
    page,
    pageSize: 12,
  });

  return (
    <SuperAdminShell
      title="Community Management"
      breadcrumbs={[
        { label: "Super Admin", href: "/super-admin/dashboard" },
        { label: "Communities" },
      ]}
    >
      {!result.ok ? (
        <Alert tone="error" title="Directory Error">
          {result.error.message}
        </Alert>
      ) : (
        <CommunityDirectoryTable
          items={result.data.items}
          total={result.data.total}
          page={result.data.page}
          pageSize={result.data.pageSize}
          initialFilters={{ q, type, status, from, to }}
        />
      )}
    </SuperAdminShell>
  );
}
