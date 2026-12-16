"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Flag, ShieldCheck, Star } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import {
  formatReadableLabel,
  getSectionConfig,
  getStatusBadgeTone,
} from "@/features/community/marketplace/marketplaceConfig";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import { SlideOverDrawer } from "@/features/shared/components/SlideOverDrawer";
import { formatMoney } from "@/lib/utils/money";
import type { InteractionType, MarketplaceListingItem } from "@/types/marketplace";

interface ListingDetailDrawerProps {
  listing: MarketplaceListingItem | null;
  endpoint: string;
  canModerate: boolean;
  onClose: () => void;
  onUpdated: (message: string) => void;
}

function defaultInteractionType(listing: MarketplaceListingItem): InteractionType {
  switch (listing.section) {
    case "rentals":
      return "rental_enquiry";
    case "buy_sell":
      return "buy_enquiry";
    case "services":
      return "service_booking";
    case "lost_found":
      return "lost_found_claim";
    case "borrow":
      return "borrow_request";
    case "group_buying":
      return "group_buy_join";
    case "carpooling":
      return "carpool_join";
  }
}

export function ListingDetailDrawer({
  listing,
  endpoint,
  canModerate,
  onClose,
  onUpdated,
}: ListingDetailDrawerProps) {
  const [interactionType, setInteractionType] = useState<string>("default");
  const [quantity, setQuantity] = useState("1");
  const [requestedStart, setRequestedStart] = useState("");
  const [requestedEnd, setRequestedEnd] = useState("");
  const [message, setMessage] = useState("");
  const [verificationNote, setVerificationNote] = useState("");

  const [rating, setRating] = useState("5");
  const [reviewComment, setReviewComment] = useState("");

  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!listing) {
    return null;
  }

  const sectionCfg = getSectionConfig(listing.section);
  const resolvedType =
    listing.section === "rentals" && interactionType !== "default"
      ? (interactionType as InteractionType)
      : defaultInteractionType(listing);

  const meta = listing.metadata ?? {};
  const verifiedProvider = Boolean(meta.verifiedProvider);

  async function handleSubmitAction(event: React.FormEvent) {
    event.preventDefault();
    if (!listing) return;
    setError(null);
    setBusy(true);

    const res = await postCommunityAction(endpoint, "submit_interaction", {
      listingId: listing.id,
      interactionType: resolvedType,
      quantity: Number(quantity) || 1,
      requestedStart: requestedStart || undefined,
      requestedEnd: requestedEnd || undefined,
      message: message.trim() || undefined,
      verificationNote: verificationNote.trim() || undefined,
    });

    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }

    setMessage("");
    setVerificationNote("");
    onUpdated("Your request was sent privately to the listing owner.");
  }

  async function handleStatusChange(
    status: string,
    extra: { verifyProvider?: boolean; organizerOrderStatus?: string } = {}
  ) {
    if (!listing) return;
    setError(null);
    setBusy(true);
    const res = await postCommunityAction(endpoint, "update_listing_status", {
      listingId: listing.id,
      status,
      ...extra,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onUpdated(`Listing updated (${formatReadableLabel(status)}).`);
  }

  async function handleReviewSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!listing) return;
    setError(null);
    setBusy(true);
    const res = await postCommunityAction(endpoint, "submit_review", {
      listingId: listing.id,
      rating: Number(rating),
      comment: reviewComment.trim() || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setReviewComment("");
    onUpdated("Service rating saved.");
  }

  async function handleReportSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!listing) return;
    setError(null);
    setBusy(true);
    const res = await postCommunityAction(endpoint, "submit_report", {
      listingId: listing.id,
      reason: reportReason,
      details: reportDetails.trim() || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setShowReport(false);
    setReportReason("");
    setReportDetails("");
    onUpdated("Report submitted for community moderator review.");
  }

  return (
    <SlideOverDrawer
      open={Boolean(listing)}
      title={listing.title}
      subtitle={`${sectionCfg.label} · ${formatReadableLabel(listing.category)}`}
      onClose={onClose}
    >
      <div className="space-y-5">
        {error ? (
          <Alert tone="error" title="Action failed">
            {error}
          </Alert>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={getStatusBadgeTone(listing.status)}>
            {formatReadableLabel(listing.status)}
          </Badge>
          {verifiedProvider ? (
            <Badge tone="success">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Verified Provider
            </Badge>
          ) : null}
          {listing.contactConsent && listing.ownerUnitLabel ? (
            <Badge tone="brand">Unit {listing.ownerUnitLabel}</Badge>
          ) : (
            <Badge tone="neutral">Private Contact Protection</Badge>
          )}
        </div>

        <p className="text-sm leading-6 text-foreground">{listing.description}</p>

        <div className="space-y-2 rounded-lg border border-border bg-background/60 p-4 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-muted">Posted by</span>
            <span className="font-medium text-foreground">{listing.ownerDisplayName}</span>
          </div>
          {listing.priceAmount !== null ? (
            <div className="flex justify-between gap-2">
              <span className="text-muted">
                {listing.section === "rentals" ? "Monthly Rent" : "Amount"}
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {formatMoney(listing.priceAmount, listing.currency)}
              </span>
            </div>
          ) : null}
          {listing.depositAmount !== null ? (
            <div className="flex justify-between gap-2">
              <span className="text-muted">Deposit</span>
              <span className="font-medium tabular-nums text-foreground">
                {formatMoney(listing.depositAmount, listing.currency)}
              </span>
            </div>
          ) : null}
          {listing.propertyNumber ? (
            <div className="flex justify-between gap-2">
              <span className="text-muted">Property Occupancy (Separate)</span>
              <span className="font-mono text-foreground">
                {listing.propertyNumber} ({listing.propertyOccupancyStatus ?? "n/a"})
              </span>
            </div>
          ) : null}
          {listing.locationText ? (
            <div className="flex justify-between gap-2">
              <span className="text-muted">
                {listing.section === "carpooling" ? "Route" : "Location"}
              </span>
              <span className="text-foreground">
                {listing.destinationText
                  ? `${listing.locationText} -> ${listing.destinationText}`
                  : listing.locationText}
              </span>
            </div>
          ) : null}
          {listing.photoPaths.length > 0 ? (
            <div className="pt-1">
              <span className="text-muted">Attachments: </span>
              <span className="font-mono text-foreground">{listing.photoPaths.join(", ")}</span>
            </div>
          ) : null}
        </div>

        {listing.isOwnListing || canModerate ? (
          <div className="space-y-3 rounded-lg border border-border p-4">
            <p className="text-xs font-semibold text-foreground">Owner &amp; Moderation Controls</p>
            <div className="flex flex-wrap gap-2">
              {canModerate && listing.status === "pending_approval" ? (
                <Button size="sm" loading={busy} onClick={() => handleStatusChange("active")}>
                  Approve &amp; Publish
                </Button>
              ) : null}
              {canModerate && listing.section === "services" && !verifiedProvider ? (
                <Button
                  size="sm"
                  variant="outline"
                  loading={busy}
                  onClick={() => handleStatusChange(listing.status, { verifyProvider: true })}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Verify Provider
                </Button>
              ) : null}
              {listing.status === "active" ? (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={busy}
                    onClick={() => handleStatusChange("paused")}
                  >
                    Pause
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={busy}
                    onClick={() => handleStatusChange("completed")}
                  >
                    Mark Completed
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={busy}
                    onClick={() => handleStatusChange("cancelled")}
                  >
                    Cancel Listing
                  </Button>
                </>
              ) : null}
              {listing.status === "paused" ? (
                <Button size="sm" loading={busy} onClick={() => handleStatusChange("active")}>
                  Resume Active
                </Button>
              ) : null}
              {listing.section === "group_buying" && listing.isOwnListing ? (
                <Button
                  size="sm"
                  variant="outline"
                  loading={busy}
                  onClick={() =>
                    handleStatusChange("in_progress", { organizerOrderStatus: "order_placed" })
                  }
                >
                  Mark Group Order Placed (Unpaid Coordination)
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {!listing.isOwnListing && listing.status === "active" ? (
          <form
            onSubmit={handleSubmitAction}
            className="space-y-3 rounded-lg border border-border p-4"
          >
            <h3 className="text-sm font-semibold text-foreground">Respond to Listing</h3>

            {listing.section === "rentals" ? (
              <Select
                label="Request Type"
                name="interactionType"
                value={interactionType}
                onChange={(e) => setInteractionType(e.target.value)}
                options={[
                  { label: "Rental Enquiry", value: "rental_enquiry" },
                  { label: "Schedule Viewing Appointment", value: "rental_viewing" },
                  { label: "Submit Rental Application", value: "rental_application" },
                ]}
              />
            ) : null}

            {listing.section === "borrow" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Pickup Date & Time"
                  type="datetime-local"
                  required
                  value={requestedStart}
                  onChange={(e) => setRequestedStart(e.target.value)}
                />
                <Input
                  label="Return Deadline"
                  type="datetime-local"
                  required
                  value={requestedEnd}
                  onChange={(e) => setRequestedEnd(e.target.value)}
                />
              </div>
            ) : null}

            {listing.section === "rentals" && resolvedType === "rental_viewing" ? (
              <Input
                label="Preferred Viewing Slot"
                type="datetime-local"
                value={requestedStart}
                onChange={(e) => setRequestedStart(e.target.value)}
              />
            ) : null}

            {listing.section === "group_buying" || listing.section === "carpooling" ? (
              <Input
                label={listing.section === "carpooling" ? "Seats Needed" : "Quantity"}
                type="number"
                min={1}
                max={10}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            ) : null}

            {listing.section === "lost_found" ? (
              <Textarea
                label="Private Ownership Verification Details"
                required
                placeholder="Describe unique serial number, contents, key fob sticker, etc. Only shared with finder & moderators."
                value={verificationNote}
                onChange={(e) => setVerificationNote(e.target.value)}
              />
            ) : null}

            <Textarea
              label="Message (Optional)"
              placeholder="Share timing, questions, or pickup notes..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />

            {listing.section === "group_buying" ? (
              <p className="text-[11px] text-muted">
                Note: Joining records your commitment quantity. Organizer confirms supplier delivery
                outside the app—no fake online payment is processed.
              </p>
            ) : null}

            <Button type="submit" className="w-full" loading={busy}>
              {listing.section === "lost_found"
                ? "Submit Private Claim"
                : listing.section === "borrow"
                  ? "Request Borrow"
                  : listing.section === "group_buying"
                    ? "Join Group Buy"
                    : listing.section === "carpooling"
                      ? "Request Ride Seat"
                      : listing.section === "services"
                        ? "Request Service Booking"
                        : "Send Request"}
            </Button>
          </form>
        ) : null}

        {!listing.isOwnListing && listing.section === "services" ? (
          <form
            onSubmit={handleReviewSubmit}
            className="space-y-3 rounded-lg border border-border p-4"
          >
            <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Star className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>Rate Service Provider</span>
            </div>
            <Select
              label="Rating"
              value={rating}
              onChange={(e) => setRating(e.target.value)}
              options={[
                { label: "5 - Excellent", value: "5" },
                { label: "4 - Good", value: "4" },
                { label: "3 - Satisfactory", value: "3" },
                { label: "2 - Needs Improvement", value: "2" },
                { label: "1 - Poor", value: "1" },
              ]}
            />
            <Input
              label="Short Review (Optional)"
              placeholder="Punctuality, pricing clarity, quality..."
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
            />
            <Button type="submit" variant="secondary" size="sm" loading={busy}>
              Save Rating
            </Button>
          </form>
        ) : null}

        {!listing.isOwnListing ? (
          <div className="border-t border-border pt-3">
            {!showReport ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowReport(true)}
                className="text-danger"
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Report Listing or Safety Issue</span>
              </Button>
            ) : (
              <form
                onSubmit={handleReportSubmit}
                className="space-y-3 rounded-lg border border-danger/30 bg-accent-soft/40 p-3.5"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-danger">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  <span>Report to Community Moderators</span>
                </div>
                <Input
                  label="Reason"
                  required
                  placeholder="Spam, safety concern, misleading price..."
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                />
                <Textarea
                  label="Additional Details"
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowReport(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="accent" size="sm" loading={busy}>
                    Submit Report
                  </Button>
                </div>
              </form>
            )}
          </div>
        ) : null}
      </div>
    </SlideOverDrawer>
  );
}
