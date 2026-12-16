"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import {
  getSectionConfig,
  MARKETPLACE_SECTION_CONFIGS,
} from "@/features/community/marketplace/marketplaceConfig";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import { SlideOverDrawer } from "@/features/shared/components/SlideOverDrawer";
import type { MarketplaceSection } from "@/types/marketplace";

interface CreateListingDrawerProps {
  open: boolean;
  initialSection: MarketplaceSection;
  endpoint: string;
  propertyOptions: Array<{
    id: string;
    label: string;
    occupancyStatus: string;
    ownershipStatus: string;
  }>;
  onClose: () => void;
  onCreated: (message: string) => void;
}

export function CreateListingDrawer({
  open,
  initialSection,
  endpoint,
  propertyOptions,
  onClose,
  onCreated,
}: CreateListingDrawerProps) {
  const [section, setSection] = useState<MarketplaceSection>(initialSection);
  const config = getSectionConfig(section);

  const [category, setCategory] = useState(config.categories[0]?.value ?? "general");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [priceAmount, setPriceAmount] = useState("");
  const [depositAmount, setDepositAmount] = useState("");
  const [locationText, setLocationText] = useState("");
  const [destinationText, setDestinationText] = useState("");
  const [contactConsent, setContactConsent] = useState(false);
  const [contactPreference, setContactPreference] = useState<
    "in_app_request" | "directory_profile" | "unit_intercom"
  >("in_app_request");

  // Section-specific contextual fields (disclosed progressively)
  const [furnishing, setFurnishing] = useState("semi_furnished");
  const [availableFrom, setAvailableFrom] = useState("");
  const [itemCondition, setItemCondition] = useState("good");
  const [lostOrFoundKind, setLostOrFoundKind] = useState("lost");
  const [maxDurationDays, setMaxDurationDays] = useState("7");
  const [minQuantity, setMinQuantity] = useState("10");
  const [maxParticipants, setMaxParticipants] = useState("25");
  const [deadlineAt, setDeadlineAt] = useState("");
  const [departureAt, setDepartureAt] = useState("");
  const [totalSeats, setTotalSeats] = useState("3");
  const [photoPath, setPhotoPath] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSectionChange(next: MarketplaceSection) {
    setSection(next);
    const nextCfg = getSectionConfig(next);
    setCategory(nextCfg.categories[0]?.value ?? "general");
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    const metadata: Record<string, unknown> = {};
    if (section === "rentals") {
      metadata.furnishing = furnishing;
      if (availableFrom) metadata.availableFrom = availableFrom;
    } else if (section === "buy_sell") {
      metadata.condition = itemCondition;
    } else if (section === "lost_found") {
      metadata.lostOrFoundKind = lostOrFoundKind;
    } else if (section === "borrow") {
      metadata.maxDurationDays = Number(maxDurationDays) || 7;
    } else if (section === "group_buying") {
      metadata.minQuantity = Number(minQuantity) || 10;
      metadata.maxParticipants = Number(maxParticipants) || 25;
      if (deadlineAt) metadata.deadlineAt = deadlineAt;
    } else if (section === "carpooling") {
      metadata.totalSeats = Number(totalSeats) || 3;
      if (departureAt) metadata.departureAt = departureAt;
    }

    const res = await postCommunityAction<{ id: string }>(endpoint, "create_listing", {
      section,
      category,
      title,
      description,
      propertyId: section === "rentals" ? propertyId : "",
      priceAmount: priceAmount.trim() ? Number(priceAmount) : undefined,
      depositAmount:
        section === "rentals" && depositAmount.trim() ? Number(depositAmount) : undefined,
      locationText: locationText.trim() || undefined,
      destinationText: section === "carpooling" ? destinationText.trim() || undefined : undefined,
      contactConsent,
      contactPreference,
      photoPaths: photoPath.trim() ? [photoPath.trim()] : [],
      metadata,
    });

    setBusy(false);

    if (!res.ok) {
      setError(res.message);
      return;
    }

    setTitle("");
    setDescription("");
    setPriceAmount("");
    setDepositAmount("");
    setPhotoPath("");
    onCreated(
      section === "rentals"
        ? "Rental listing submitted cleanly. Property occupancy status stays independent until you link a lease."
        : "Listing published to the community marketplace."
    );
  }

  return (
    <SlideOverDrawer
      open={open}
      title="Post in Marketplace"
      subtitle="Share an item, rental unit, service, lost report, group buy, or ride."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <Alert tone="error" title="Could not save listing">
            {error}
          </Alert>
        ) : null}

        <Select
          label="Marketplace Section"
          name="section"
          value={section}
          onChange={(e) => handleSectionChange(e.target.value as MarketplaceSection)}
          options={MARKETPLACE_SECTION_CONFIGS.map((s) => ({ label: s.label, value: s.key }))}
        />

        <Select
          label="Category"
          name="category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          options={config.categories}
        />

        <Input
          label="Title"
          name="title"
          required
          placeholder={`Short headline for ${config.shortLabel}`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        <Textarea
          label="Details"
          name="description"
          required
          placeholder="Condition, timings, expectations, or verification notes..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        {section === "rentals" ? (
          <div className="space-y-3 rounded-lg border border-border bg-background/60 p-3.5">
            <p className="text-xs font-semibold text-foreground">Rental Property Terms</p>
            {propertyOptions.length > 0 ? (
              <Select
                label="Linked Property Unit"
                name="propertyId"
                value={propertyId}
                placeholder="Select your property (optional)"
                onChange={(e) => setPropertyId(e.target.value)}
                options={propertyOptions.map((p) => ({ label: p.label, value: p.id }))}
              />
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Monthly Rent (INR)"
                name="priceAmount"
                type="number"
                min={0}
                value={priceAmount}
                onChange={(e) => setPriceAmount(e.target.value)}
              />
              <Input
                label="Security Deposit (INR)"
                name="depositAmount"
                type="number"
                min={0}
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Furnishing"
                name="furnishing"
                value={furnishing}
                onChange={(e) => setFurnishing(e.target.value)}
                options={[
                  { label: "Unfurnished", value: "unfurnished" },
                  { label: "Semi-Furnished", value: "semi_furnished" },
                  { label: "Fully Furnished", value: "fully_furnished" },
                ]}
              />
              <Input
                label="Available From"
                name="availableFrom"
                type="date"
                value={availableFrom}
                onChange={(e) => setAvailableFrom(e.target.value)}
              />
            </div>
          </div>
        ) : null}

        {section === "buy_sell" || section === "services" || section === "group_buying" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label={section === "services" ? "Starting Rate (INR)" : "Price (INR)"}
              name="priceAmount"
              type="number"
              min={0}
              value={priceAmount}
              onChange={(e) => setPriceAmount(e.target.value)}
            />
            {section === "buy_sell" ? (
              <Select
                label="Item Condition"
                name="itemCondition"
                value={itemCondition}
                onChange={(e) => setItemCondition(e.target.value)}
                options={[
                  { label: "Like New", value: "like_new" },
                  { label: "Good", value: "good" },
                  { label: "Fair / Used", value: "fair" },
                ]}
              />
            ) : null}
          </div>
        ) : null}

        {section === "lost_found" ? (
          <Select
            label="Report Type"
            name="lostOrFoundKind"
            value={lostOrFoundKind}
            onChange={(e) => setLostOrFoundKind(e.target.value)}
            options={[
              { label: "Lost Item", value: "lost" },
              { label: "Found Item", value: "found" },
            ]}
          />
        ) : null}

        {section === "borrow" ? (
          <Input
            label="Max Borrow Duration (Days)"
            name="maxDurationDays"
            type="number"
            min={1}
            max={60}
            value={maxDurationDays}
            onChange={(e) => setMaxDurationDays(e.target.value)}
          />
        ) : null}

        {section === "group_buying" ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="Min Qty"
              name="minQuantity"
              type="number"
              min={1}
              value={minQuantity}
              onChange={(e) => setMinQuantity(e.target.value)}
            />
            <Input
              label="Max Neighbors"
              name="maxParticipants"
              type="number"
              min={2}
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(e.target.value)}
            />
            <Input
              label="Join Deadline"
              name="deadlineAt"
              type="date"
              value={deadlineAt}
              onChange={(e) => setDeadlineAt(e.target.value)}
            />
          </div>
        ) : null}

        {section === "carpooling" ? (
          <div className="space-y-3 rounded-lg border border-border bg-background/60 p-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Destination"
                name="destinationText"
                required
                placeholder="e.g. Tech Park / Airport T1"
                value={destinationText}
                onChange={(e) => setDestinationText(e.target.value)}
              />
              <Input
                label="Available Seats"
                name="totalSeats"
                type="number"
                min={1}
                max={8}
                value={totalSeats}
                onChange={(e) => setTotalSeats(e.target.value)}
              />
            </div>
            <Input
              label="Departure Time"
              name="departureAt"
              type="datetime-local"
              value={departureAt}
              onChange={(e) => setDepartureAt(e.target.value)}
            />
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label={section === "carpooling" ? "Pickup Point" : "Location / Block"}
            name="locationText"
            placeholder="e.g. Main Gate / Tower B Lobby"
            value={locationText}
            onChange={(e) => setLocationText(e.target.value)}
          />
          <Input
            label="Photo Reference Path (Optional)"
            name="photoPath"
            placeholder="marketplace/photo.jpg"
            value={photoPath}
            onChange={(e) => setPhotoPath(e.target.value)}
          />
        </div>

        <div className="space-y-2 rounded-lg border border-border p-3.5 text-xs">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={contactConsent}
              onChange={(e) => setContactConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-brand"
            />
            <span className="text-foreground">
              Allow community members to view my unit label &amp; preferred contact route on this
              listing. Personal phone numbers and emails remain hidden.
            </span>
          </label>
          <Select
            label="Contact Route"
            name="contactPreference"
            value={contactPreference}
            onChange={(e) =>
              setContactPreference(
                e.target.value as "in_app_request" | "directory_profile" | "unit_intercom"
              )
            }
            options={[
              { label: "In-App Request Only (Private)", value: "in_app_request" },
              { label: "Community Directory Profile", value: "directory_profile" },
              { label: "Unit Intercom Number", value: "unit_intercom" },
            ]}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            Publish Listing
          </Button>
        </div>
      </form>
    </SlideOverDrawer>
  );
}
