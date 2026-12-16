"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckCircle2, PartyPopper, Users } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { StatCard } from "@/features/shared/components/StatCard";
import { formatMoney } from "@/lib/utils/money";
import type {
  AmenityBookingItem,
  AmenityItem,
  CommunityEventItem,
} from "@/types/resident-experience";

interface AmenitiesEventsConsoleProps {
  communitySlug: string;
  canManage: boolean;
  amenities: AmenityItem[];
  bookings: AmenityBookingItem[];
  events: CommunityEventItem[];
  propertyOptions: Array<{ id: string; label: string }>;
}

export function AmenitiesEventsConsole({
  communitySlug,
  canManage,
  amenities,
  bookings,
  events,
  propertyOptions,
}: AmenitiesEventsConsoleProps) {
  const router = useRouter();
  const endpoint = `/api/c/${communitySlug}/amenities`;

  const [tab, setTab] = useState<"bookings" | "events">("bookings");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );

  // Create amenity
  const [amName, setAmName] = useState("");
  const [amType, setAmType] = useState("clubhouse");
  const [amLocation, setAmLocation] = useState("");
  const [amCapacity, setAmCapacity] = useState("40");
  const [amNoticeHours, setAmNoticeHours] = useState("24");
  const [amRequiresApproval, setAmRequiresApproval] = useState(true);
  const [amRules, setAmRules] = useState("");

  // Book amenity
  const [bookAmenityId, setBookAmenityId] = useState(amenities[0]?.id ?? "");
  const [bookPropId, setBookPropId] = useState(propertyOptions[0]?.id ?? "");
  const [bookStartsAt, setBookStartsAt] = useState("");
  const [bookEndsAt, setBookEndsAt] = useState("");
  const [bookPurpose, setBookPurpose] = useState("");
  const [bookGuests, setBookGuests] = useState("10");

  // Create event
  const [evTitle, setEvTitle] = useState("");
  const [evCategory, setEvCategory] = useState("cultural");
  const [evVenue, setEvVenue] = useState("Community Clubhouse");
  const [evScope, setEvScope] = useState("");
  const [evStart, setEvStart] = useState("");
  const [evEnd, setEvEnd] = useState("");
  const [evCapacity, setEvCapacity] = useState("100");
  const [evBudget, setEvBudget] = useState("0");
  const [evDesc, setEvDesc] = useState("");

  // RSVP volunteer role
  const [rsvpVolunteerRole, setRsvpVolunteerRole] = useState("");

  const amenityMap = new Map(amenities.map((a) => [a.id, a]));

  async function runAction(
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
        <StatCard label="Shared Amenities" value={amenities.length} icon={CalendarDays} />
        <StatCard label="Calendar Bookings" value={bookings.length} icon={CheckCircle2} />
        <StatCard label="Community Events" value={events.length} icon={PartyPopper} tone="accent" />
      </div>

      {feedback ? (
        <Alert
          tone={feedback.tone}
          title={feedback.tone === "success" ? "Updated" : "Action Rejected"}
        >
          {feedback.message}
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        <Button
          size="sm"
          variant={tab === "bookings" ? "primary" : "secondary"}
          onClick={() => setTab("bookings")}
        >
          Amenities &amp; Booking Calendar
        </Button>
        <Button
          size="sm"
          variant={tab === "events" ? "primary" : "secondary"}
          onClick={() => setTab("events")}
        >
          Events, Volunteering &amp; Budgets
        </Button>
      </div>

      {tab === "bookings" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4">
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">Reserve Amenity Time Slot</h3>
              <Select
                label="Amenity"
                value={bookAmenityId}
                onChange={(e) => setBookAmenityId(e.target.value)}
                placeholder={amenities.length === 0 ? "No amenities configured" : "Choose amenity"}
                options={amenities.map((a) => ({
                  label: `${a.name} (Cap: ${a.capacity})`,
                  value: a.id,
                }))}
              />
              <Select
                label="Property Unit (Optional)"
                value={bookPropId}
                onChange={(e) => setBookPropId(e.target.value)}
                placeholder="Resident Membership"
                options={propertyOptions.map((p) => ({ label: p.label, value: p.id }))}
              />
              <Input
                label="Starts At"
                type="datetime-local"
                value={bookStartsAt}
                onChange={(e) => setBookStartsAt(e.target.value)}
              />
              <Input
                label="Ends At"
                type="datetime-local"
                value={bookEndsAt}
                onChange={(e) => setBookEndsAt(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Guests"
                  type="number"
                  value={bookGuests}
                  onChange={(e) => setBookGuests(e.target.value)}
                />
                <Input
                  label="Purpose"
                  value={bookPurpose}
                  onChange={(e) => setBookPurpose(e.target.value)}
                  placeholder="Family gathering"
                />
              </div>
              <Button
                className="w-full"
                loading={busy}
                onClick={() => {
                  const s = bookStartsAt ? new Date(bookStartsAt) : null;
                  const e = bookEndsAt ? new Date(bookEndsAt) : null;
                  if (!s || !e || Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) {
                    setFeedback({
                      tone: "error",
                      message: "Select valid start and end timestamps.",
                    });
                    return;
                  }
                  runAction(
                    "book_amenity",
                    {
                      amenityId: bookAmenityId,
                      propertyId: bookPropId || null,
                      startsAt: s.toISOString(),
                      endsAt: e.toISOString(),
                      purpose: bookPurpose,
                      guestCount: Number(bookGuests),
                    },
                    "Amenity booking submitted (double-booking check passed).",
                    () => {
                      setBookPurpose("");
                      setBookStartsAt("");
                      setBookEndsAt("");
                    }
                  );
                }}
              >
                Book Time Slot
              </Button>
            </Card>

            {canManage ? (
              <Card className="space-y-3 p-5">
                <h3 className="text-sm font-semibold text-foreground">Add Community Amenity</h3>
                <Input
                  label="Amenity Name"
                  value={amName}
                  onChange={(e) => setAmName(e.target.value)}
                  placeholder="Main Clubhouse Hall"
                />
                <Select
                  label="Type"
                  value={amType}
                  onChange={(e) => setAmType(e.target.value)}
                  options={[
                    { label: "Clubhouse", value: "clubhouse" },
                    { label: "Party Hall", value: "party_hall" },
                    { label: "Garden / Lawn", value: "garden" },
                    { label: "Gym", value: "gym" },
                    { label: "Swimming Pool", value: "swimming_pool" },
                    { label: "Sports Facility", value: "sports_facility" },
                    { label: "Custom Amenity", value: "custom" },
                  ]}
                />
                <Input
                  label="Location"
                  value={amLocation}
                  onChange={(e) => setAmLocation(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Capacity"
                    type="number"
                    value={amCapacity}
                    onChange={(e) => setAmCapacity(e.target.value)}
                  />
                  <Input
                    label="Cancel Notice (hrs)"
                    type="number"
                    value={amNoticeHours}
                    onChange={(e) => setAmNoticeHours(e.target.value)}
                  />
                </div>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={amRequiresApproval}
                    onChange={(e) => setAmRequiresApproval(e.target.checked)}
                  />
                  <span>Require admin approval before confirmation</span>
                </label>
                <Textarea
                  label="Booking Rules (Optional)"
                  value={amRules}
                  onChange={(e) => setAmRules(e.target.value)}
                />
                <Button
                  variant="outline"
                  className="w-full"
                  loading={busy}
                  onClick={() =>
                    runAction(
                      "create_amenity",
                      {
                        name: amName,
                        amenityType: amType,
                        location: amLocation,
                        capacity: Number(amCapacity),
                        slotDurationMinutes: 60,
                        requiresApproval: amRequiresApproval,
                        cancellationNoticeHours: Number(amNoticeHours),
                        bookingRules: amRules,
                      },
                      "Amenity added to community catalog.",
                      () => {
                        setAmName("");
                        setAmLocation("");
                        setAmRules("");
                      }
                    )
                  }
                >
                  Save Amenity
                </Button>
              </Card>
            ) : null}
          </div>

          <div className="space-y-5 lg:col-span-2">
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">Available Amenities</h3>
              {amenities.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title="No amenities configured"
                  description="Administrators can configure Clubhouse, Party Hall, Garden, Gym, Pool, and Sports spaces."
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {amenities.map((a) => (
                    <div key={a.id} className="rounded-md border border-border p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-foreground">{a.name}</span>
                        <Badge tone="brand">{a.amenityType.replaceAll("_", " ")}</Badge>
                      </div>
                      <p className="mt-1 text-muted">
                        Capacity: {a.capacity} • Notice: {a.cancellationNoticeHours}h{" "}
                        {a.requiresApproval ? "• Approval required" : "• Instant"}
                      </p>
                      {a.bookingRules ? <p className="mt-1 text-muted">{a.bookingRules}</p> : null}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">
                Booking Calendar &amp; Approvals
              </h3>
              {bookings.length === 0 ? (
                <p className="text-xs text-muted">No amenity bookings reserved yet.</p>
              ) : (
                <div className="divide-y divide-border text-xs">
                  {bookings.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">
                            {amenityMap.get(b.amenityId)?.name ?? "Amenity"} — {b.purpose}
                          </span>
                          <Badge tone={b.status === "approved" ? "success" : "neutral"}>
                            {b.status}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-muted">
                          {new Date(b.startsAt).toLocaleString()} →{" "}
                          {new Date(b.endsAt).toLocaleString()} ({b.guestCount} guest(s))
                        </p>
                      </div>
                      <div className="flex gap-1.5">
                        {canManage && b.status === "pending" ? (
                          <>
                            <Button
                              size="sm"
                              loading={busy}
                              onClick={() =>
                                runAction(
                                  "decide_booking",
                                  { bookingId: b.id, decision: "approved" },
                                  "Booking approved."
                                )
                              }
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={busy}
                              onClick={() =>
                                runAction(
                                  "decide_booking",
                                  { bookingId: b.id, decision: "rejected" },
                                  "Booking rejected."
                                )
                              }
                            >
                              Reject
                            </Button>
                          </>
                        ) : null}
                        {(b.isOwn || canManage) && ["pending", "approved"].includes(b.status) ? (
                          <Button
                            size="sm"
                            variant="outline"
                            loading={busy}
                            onClick={() =>
                              runAction(
                                "decide_booking",
                                {
                                  bookingId: b.id,
                                  decision: "cancelled",
                                  reason: "User cancelled",
                                },
                                "Booking cancelled."
                              )
                            }
                          >
                            Cancel
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      ) : null}

      {tab === "events" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {canManage ? (
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">Publish Community Event</h3>
              <Input
                label="Event Title"
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
              />
              <Select
                label="Category"
                value={evCategory}
                onChange={(e) => setEvCategory(e.target.value)}
                options={[
                  { label: "Cultural / Gathering", value: "cultural" },
                  { label: "Festival Celebration", value: "festive" },
                  { label: "Sports & Fitness", value: "sports" },
                  { label: "Community Volunteering", value: "volunteering" },
                  { label: "Skill-Sharing Workshop", value: "skill_sharing" },
                  { label: "General Announcement", value: "general" },
                ]}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input label="Venue" value={evVenue} onChange={(e) => setEvVenue(e.target.value)} />
                <Input
                  label="Building Scope (Optional)"
                  value={evScope}
                  onChange={(e) => setEvScope(e.target.value)}
                  placeholder="All / Tower A"
                />
              </div>
              <Input
                label="Starts At"
                type="datetime-local"
                value={evStart}
                onChange={(e) => setEvStart(e.target.value)}
              />
              <Input
                label="Ends At"
                type="datetime-local"
                value={evEnd}
                onChange={(e) => setEvEnd(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Max Capacity"
                  type="number"
                  value={evCapacity}
                  onChange={(e) => setEvCapacity(e.target.value)}
                />
                <Input
                  label="Estimated Budget"
                  type="number"
                  value={evBudget}
                  onChange={(e) => setEvBudget(e.target.value)}
                />
              </div>
              <Textarea
                label="Description"
                value={evDesc}
                onChange={(e) => setEvDesc(e.target.value)}
              />
              <Button
                className="w-full"
                loading={busy}
                onClick={() => {
                  const s = evStart ? new Date(evStart) : null;
                  const e = evEnd ? new Date(evEnd) : null;
                  if (!s || !e || Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) {
                    setFeedback({
                      tone: "error",
                      message: "Choose valid event start and end times.",
                    });
                    return;
                  }
                  runAction(
                    "create_event",
                    {
                      title: evTitle,
                      category: evCategory,
                      venue: evVenue,
                      buildingScope: evScope,
                      startsAt: s.toISOString(),
                      endsAt: e.toISOString(),
                      maxCapacity: Number(evCapacity),
                      estimatedBudget: Number(evBudget),
                      description: evDesc,
                    },
                    "Community event published.",
                    () => {
                      setEvTitle("");
                      setEvDesc("");
                      setEvStart("");
                      setEvEnd("");
                    }
                  );
                }}
              >
                Create Event
              </Button>
            </Card>
          ) : null}

          <Card
            className={canManage ? "space-y-4 p-5 lg:col-span-2" : "space-y-4 p-5 lg:col-span-3"}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-foreground">
                Events Calendar, RSVPs &amp; Volunteering
              </h3>
              <Input
                placeholder="Optional volunteer role on RSVP (e.g. Logistics)"
                value={rsvpVolunteerRole}
                onChange={(e) => setRsvpVolunteerRole(e.target.value)}
                className="h-9 max-w-xs text-xs"
              />
            </div>

            {events.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No upcoming community events"
                description="Cultural gatherings, skill-sharing workshops, and volunteering drives appear here."
              />
            ) : (
              <div className="space-y-3">
                {events.map((ev) => (
                  <div key={ev.id} className="rounded-lg border border-border p-4 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">{ev.title}</span>
                          <Badge tone="accent">{ev.category.replaceAll("_", " ")}</Badge>
                          {ev.buildingScope ? (
                            <Badge tone="neutral">{ev.buildingScope}</Badge>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-muted">
                          {new Date(ev.startsAt).toLocaleString()} • {ev.venue} •{" "}
                          {ev.registeredCount}/{ev.maxCapacity} attendees
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant={ev.userRegistered ? "secondary" : "primary"}
                        loading={busy}
                        onClick={() =>
                          runAction(
                            "register_event",
                            {
                              eventId: ev.id,
                              attendeeCount: 1,
                              volunteerRole: rsvpVolunteerRole,
                            },
                            "Event RSVP updated."
                          )
                        }
                      >
                        {ev.userRegistered ? "Update RSVP" : "Register / RSVP"}
                      </Button>
                    </div>
                    <p className="mt-2 text-muted">{ev.description}</p>
                    <p className="mt-2 text-[11px] text-muted">
                      Budget: {formatMoney(ev.estimatedBudget)} • Recorded Expense:{" "}
                      {formatMoney(ev.actualExpense)}
                      {ev.userVolunteerRole
                        ? ` • Your Volunteer Role: ${ev.userVolunteerRole}`
                        : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}
    </div>
  );
}
