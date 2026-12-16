"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, MessageSquare, Search, Wrench } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { SlideOverDrawer } from "@/features/shared/components/SlideOverDrawer";
import { StatCard } from "@/features/shared/components/StatCard";
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES } from "@/schemas/operations";
import type { ComplaintItem, ComplaintUpdateItem } from "@/types/operations";

interface ComplaintsConsoleProps {
  communitySlug: string;
  canManage: boolean;
  isStaff: boolean;
  complaints: ComplaintItem[];
  updates: ComplaintUpdateItem[];
  staffOptions: Array<{ id: string; fullName: string; department: string }>;
  propertyOptions: Array<{ id: string; label: string }>;
}

const STATUS_TONE: Record<string, "neutral" | "brand" | "accent" | "success"> = {
  submitted: "neutral",
  under_review: "brand",
  assigned: "brand",
  in_progress: "accent",
  resolved: "success",
  closed: "success",
};

export function ComplaintsConsole({
  communitySlug,
  canManage,
  isStaff,
  complaints,
  updates,
  staffOptions,
  propertyOptions,
}: ComplaintsConsoleProps) {
  const router = useRouter();
  const endpoint = `/api/c/${communitySlug}/complaints`;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [selectedComplaint, setSelectedComplaint] = useState<ComplaintItem | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );
  const [busy, setBusy] = useState(false);

  // Create complaint state
  const [propertyId, setPropertyId] = useState("");
  const [category, setCategory] = useState<string>(COMPLAINT_CATEGORIES[0]);
  const [priority, setPriority] = useState<"low" | "medium" | "high" | "urgent">("medium");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  // Workflow update state
  const [toStatus, setToStatus] = useState<string>("under_review");
  const [assignedToStaffId, setAssignedToStaffId] = useState<string>("");
  const [comment, setComment] = useState("");
  const [visibility, setVisibility] = useState<"resident_visible" | "internal_only">(
    "resident_visible"
  );
  const [resolutionDetails, setResolutionDetails] = useState("");

  // Resident rating state
  const [rating, setRating] = useState("5");
  const [residentFeedbackText, setResidentFeedbackText] = useState("");

  const filteredComplaints = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      const okStatus = statusFilter === "all" || c.status === statusFilter;
      const okCategory = categoryFilter === "all" || c.category === categoryFilter;
      const okQuery =
        !q ||
        c.complaintNumber.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q);
      return okStatus && okCategory && okQuery;
    });
  }, [complaints, search, statusFilter, categoryFilter]);

  const timeline = useMemo(
    () => (selectedComplaint ? updates.filter((u) => u.complaintId === selectedComplaint.id) : []),
    [selectedComplaint, updates]
  );

  const openCount = complaints.filter((c) => !["resolved", "closed"].includes(c.status)).length;
  const resolvedCount = complaints.filter(
    (c) => c.status === "resolved" || c.status === "closed"
  ).length;

  async function submitAction(
    action: string,
    payload: Record<string, unknown>,
    successMsg: string,
    onDone?: () => void
  ) {
    setBusy(true);
    setFeedback(null);
    const res = await postCommunityAction(endpoint, action, payload);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ tone: "error", message: res.message });
      return;
    }
    setFeedback({ tone: "success", message: successMsg });
    onDone?.();
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Visible Tickets" value={complaints.length} icon={MessageSquare} />
        <StatCard label="Open / Active" value={openCount} icon={Clock} tone="accent" />
        <StatCard
          label="Resolved / Closed"
          value={resolvedCount}
          icon={CheckCircle2}
          tone="neutral"
        />
      </div>

      {feedback ? (
        <Alert tone={feedback.tone} title={feedback.tone === "success" ? "Saved" : "Error"}>
          {feedback.message}
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-3 p-5">
          <h3 className="text-sm font-semibold text-foreground">
            Submit Complaint / Service Ticket
          </h3>
          <Select
            label="Property / Unit (Optional)"
            value={propertyId}
            onChange={(e) => setPropertyId(e.target.value)}
            placeholder="Common Area / General"
            options={propertyOptions.map((p) => ({ label: p.label, value: p.id }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={COMPLAINT_CATEGORIES.map((c) => ({ label: c, value: c }))}
            />
            <Select
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as typeof priority)}
              options={[
                { label: "Low", value: "low" },
                { label: "Medium", value: "medium" },
                { label: "High", value: "high" },
                { label: "Urgent", value: "urgent" },
              ]}
            />
          </div>
          <Input
            label="Issue Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Water pressure low on 4th floor"
          />
          <Textarea
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the issue, exact location, and best timing to inspect..."
          />
          <Button
            className="w-full"
            loading={busy}
            onClick={() =>
              submitAction(
                "create",
                {
                  propertyId: propertyId || null,
                  category,
                  priority,
                  title,
                  description,
                },
                "Complaint registered and queued for review.",
                () => {
                  setTitle("");
                  setDescription("");
                }
              )
            }
          >
            Submit Ticket
          </Button>
        </Card>

        <Card className="space-y-4 p-5 lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative">
              <Input
                placeholder="Search ticket # or title..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Search
                className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-muted"
                aria-hidden="true"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { label: "All Statuses", value: "all" },
                ...COMPLAINT_STATUSES.map((s) => ({ label: s.replaceAll("_", " "), value: s })),
              ]}
            />
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              options={[
                { label: "All Categories", value: "all" },
                ...COMPLAINT_CATEGORIES.map((c) => ({ label: c, value: c })),
              ]}
            />
          </div>

          {filteredComplaints.length === 0 ? (
            <EmptyState
              icon={Wrench}
              title="No matching complaints"
              description={
                isStaff
                  ? "Assigned maintenance and service tickets will appear here."
                  : "Submitted community service tickets and repair logs appear here."
              }
            />
          ) : (
            <div className="divide-y divide-border">
              {filteredComplaints.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-3 text-xs"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">{c.complaintNumber}</span>
                      <Badge tone={STATUS_TONE[c.status] ?? "neutral"}>
                        {c.status.replaceAll("_", " ")}
                      </Badge>
                      <Badge tone="neutral">{c.category}</Badge>
                      <Badge
                        tone={
                          c.priority === "urgent" || c.priority === "high" ? "accent" : "neutral"
                        }
                      >
                        {c.priority}
                      </Badge>
                    </div>
                    <p className="text-sm font-medium text-foreground">{c.title}</p>
                    <p className="line-clamp-2 text-muted">{c.description}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setSelectedComplaint(c);
                      setToStatus(c.status);
                      setAssignedToStaffId(c.assignedToStaffId ?? "");
                    }}
                  >
                    Inspect
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <SlideOverDrawer
        open={Boolean(selectedComplaint)}
        title={
          selectedComplaint
            ? `${selectedComplaint.complaintNumber} • ${selectedComplaint.title}`
            : ""
        }
        subtitle={
          selectedComplaint
            ? `${selectedComplaint.category} • Priority: ${selectedComplaint.priority} • Status: ${selectedComplaint.status.replaceAll("_", " ")}`
            : undefined
        }
        onClose={() => setSelectedComplaint(null)}
      >
        {selectedComplaint ? (
          <div className="space-y-6 text-xs">
            <div className="rounded-lg border border-border bg-surface-subtle p-4">
              <p className="font-medium text-foreground">Description</p>
              <p className="mt-1 leading-5 text-muted">{selectedComplaint.description}</p>
              {selectedComplaint.resolutionDetails ? (
                <div className="mt-3 border-t border-border pt-2.5">
                  <p className="font-medium text-foreground">Resolution Details</p>
                  <p className="mt-1 text-muted">{selectedComplaint.resolutionDetails}</p>
                </div>
              ) : null}
            </div>

            {canManage || isStaff ? (
              <div className="space-y-3 border-b border-border pb-5">
                <h4 className="font-semibold uppercase tracking-wide text-muted">
                  Update Status &amp; Assignment
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="Next Status"
                    value={toStatus}
                    onChange={(e) => setToStatus(e.target.value)}
                    options={COMPLAINT_STATUSES.map((s) => ({
                      label: s.replaceAll("_", " "),
                      value: s,
                    }))}
                  />
                  {canManage ? (
                    <Select
                      label="Assign Staff"
                      value={assignedToStaffId}
                      onChange={(e) => setAssignedToStaffId(e.target.value)}
                      placeholder="Unassigned"
                      options={staffOptions.map((s) => ({
                        label: `${s.fullName} (${s.department})`,
                        value: s.id,
                      }))}
                    />
                  ) : null}
                </div>
                <Select
                  label="Note Visibility"
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as typeof visibility)}
                  options={[
                    { label: "Resident Visible Update", value: "resident_visible" },
                    { label: "Internal Staff/Committee Note", value: "internal_only" },
                  ]}
                />
                <Textarea
                  label="Update Comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Inspection finding or work log..."
                />
                <Textarea
                  label="Resolution Summary (Optional)"
                  value={resolutionDetails}
                  onChange={(e) => setResolutionDetails(e.target.value)}
                />
                <Button
                  className="w-full"
                  loading={busy}
                  onClick={() =>
                    submitAction(
                      "workflow",
                      {
                        complaintId: selectedComplaint.id,
                        toStatus,
                        assignedToStaffId: canManage ? assignedToStaffId || null : undefined,
                        comment,
                        visibility,
                        resolutionDetails,
                      },
                      "Ticket workflow updated.",
                      () => {
                        setComment("");
                        setResolutionDetails("");
                        setSelectedComplaint(null);
                      }
                    )
                  }
                >
                  Save Workflow Update
                </Button>
              </div>
            ) : null}

            {["resolved", "closed"].includes(selectedComplaint.status) &&
            !selectedComplaint.residentRating ? (
              <div className="space-y-3 border-b border-border pb-5">
                <h4 className="font-semibold uppercase tracking-wide text-muted">
                  Resolution Feedback
                </h4>
                <Select
                  label="Rating (1 - 5)"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  options={[
                    { label: "5 - Excellent", value: "5" },
                    { label: "4 - Good", value: "4" },
                    { label: "3 - Satisfactory", value: "3" },
                    { label: "2 - Needs improvement", value: "2" },
                    { label: "1 - Poor", value: "1" },
                  ]}
                />
                <Textarea
                  label="Feedback (Optional)"
                  value={residentFeedbackText}
                  onChange={(e) => setResidentFeedbackText(e.target.value)}
                />
                <Button
                  variant="outline"
                  className="w-full"
                  loading={busy}
                  onClick={() =>
                    submitAction(
                      "feedback",
                      {
                        complaintId: selectedComplaint.id,
                        rating: Number(rating),
                        feedback: residentFeedbackText,
                      },
                      "Thank you for submitting resolution feedback.",
                      () => setSelectedComplaint(null)
                    )
                  }
                >
                  Submit Feedback
                </Button>
              </div>
            ) : null}

            <div className="space-y-2.5">
              <h4 className="font-semibold uppercase tracking-wide text-muted">
                Activity Timeline ({timeline.length})
              </h4>
              {timeline.length === 0 ? (
                <p className="text-muted">No status notes recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {timeline.map((u) => (
                    <div key={u.id} className="rounded-md border border-border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone={u.visibility === "internal_only" ? "accent" : "brand"}>
                          {u.visibility === "internal_only" ? "Internal Note" : "Public Update"}
                        </Badge>
                        <span className="text-[11px] text-muted">
                          {new Date(u.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1.5 text-foreground">{u.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </SlideOverDrawer>
    </div>
  );
}
