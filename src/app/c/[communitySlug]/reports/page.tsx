import { redirect } from "next/navigation";
import { ReportsConsole, type ReportDataset } from "@/features/community/reports/ReportsConsole";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { resolveAuthorizedCommunityPortal } from "@/services/tenant.service";

interface ReportsPageProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunityReportsPage({ params }: ReportsPageProps) {
  const { communitySlug } = await params;
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    redirect("/no-access");
  }

  const supabase = await createSupabaseServerClient();
  const communityId = portal.data.context.communityId;

  const [billsRes, complaintsRes, visitorsRes, safetyRes, propertiesRes] = await Promise.all([
    supabase
      .from("maintenance_bills")
      .select("id, bill_number, status, total_amount, paid_amount, due_date, created_at")
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("complaints")
      .select("id, complaint_number, category, priority, status, created_at")
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("visitors")
      .select("id, visitor_name, visitor_type, status, checked_in_at, created_at")
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("emergency_sos_alerts")
      .select("id, emergency_type, status, location_note, created_at")
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("properties")
      .select("id, property_number, property_type, occupancy_status, ownership_status, created_at")
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const datasets: ReportDataset[] = [
    {
      key: "finance",
      label: "Maintenance & Bills",
      description: "Billing ledger summary with billed amount, paid amount, due date, and status.",
      columns: [
        { key: "ref", header: "Bill No." },
        { key: "total", header: "Total" },
        { key: "paid", header: "Paid" },
        { key: "date", header: "Due Date" },
        { key: "status", header: "Status" },
      ],
      rows: (billsRes.data ?? []).map((b) => ({
        id: String(b.id),
        ref: String(b.bill_number ?? b.id),
        total: String(b.total_amount ?? "0"),
        paid: String(b.paid_amount ?? "0"),
        date: String(b.due_date ?? b.created_at ?? "").slice(0, 10),
        status: String(b.status ?? "unpaid"),
      })),
    },
    {
      key: "complaints",
      label: "Complaints & Services",
      description:
        "Resident complaints by category, priority, creation date, and resolution state.",
      columns: [
        { key: "ref", header: "Ticket No." },
        { key: "category", header: "Category" },
        { key: "priority", header: "Priority" },
        { key: "date", header: "Created" },
        { key: "status", header: "Status" },
      ],
      rows: (complaintsRes.data ?? []).map((c) => ({
        id: String(c.id),
        ref: String(c.complaint_number ?? c.id),
        category: String(c.category ?? "general"),
        priority: String(c.priority ?? "medium"),
        date: String(c.created_at ?? "").slice(0, 10),
        status: String(c.status ?? "submitted"),
      })),
    },
    {
      key: "visitors",
      label: "Visitors & Gate Log",
      description: "Visitor check-in entries logged by security and resident approvals.",
      columns: [
        { key: "name", header: "Visitor" },
        { key: "type", header: "Type" },
        { key: "date", header: "Date" },
        { key: "status", header: "Status" },
      ],
      rows: (visitorsRes.data ?? []).map((v) => ({
        id: String(v.id),
        name: String(v.visitor_name ?? "Visitor"),
        type: String(v.visitor_type ?? "guest"),
        date: String(v.checked_in_at ?? v.created_at ?? "").slice(0, 10),
        status: String(v.status ?? "expected"),
      })),
    },
    {
      key: "safety",
      label: "Emergency & SOS Log",
      description: "Emergency alerts raised inside the community with response status.",
      columns: [
        { key: "type", header: "Alert Type" },
        { key: "location", header: "Location" },
        { key: "date", header: "Date" },
        { key: "status", header: "Status" },
      ],
      rows: (safetyRes.data ?? []).map((s) => ({
        id: String(s.id),
        type: String(s.emergency_type ?? "emergency").replace(/_/g, " "),
        location: String(s.location_note ?? "—"),
        date: String(s.created_at ?? "").slice(0, 10),
        status: String(s.status ?? "triggered"),
      })),
    },
    {
      key: "properties",
      label: "Buildings & Flats Registry",
      description:
        "Registered property units, type classification, occupancy, and ownership status.",
      columns: [
        { key: "unit", header: "Unit No." },
        { key: "type", header: "Type" },
        { key: "occupancy", header: "Occupancy" },
        { key: "date", header: "Added" },
        { key: "status", header: "Ownership" },
      ],
      rows: (propertiesRes.data ?? []).map((p) => ({
        id: String(p.id),
        unit: String(p.property_number ?? "Unit"),
        type: String(p.property_type ?? "flat"),
        occupancy: String(p.occupancy_status ?? "vacant"),
        date: String(p.created_at ?? "").slice(0, 10),
        status: String(p.ownership_status ?? "owner"),
      })),
    },
  ];

  return <ReportsConsole communityName={portal.data.communityName} datasets={datasets} />;
}
