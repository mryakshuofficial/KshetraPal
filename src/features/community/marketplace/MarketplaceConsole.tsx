"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, Store } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { CreateListingDrawer } from "@/features/community/marketplace/CreateListingDrawer";
import { ListingDetailDrawer } from "@/features/community/marketplace/ListingDetailDrawer";
import {
  MarketplaceReportsPanel,
  MarketplaceRequestsPanel,
  RentalAgreementsPanel,
} from "@/features/community/marketplace/MarketplaceActivityPanels";
import {
  getSectionConfig,
  MARKETPLACE_SECTION_CONFIGS,
} from "@/features/community/marketplace/marketplaceConfig";
import { MarketplaceListingCard } from "@/features/community/marketplace/MarketplaceListingCard";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { cn } from "@/lib/utils/cn";
import type {
  MarketplaceHubData,
  MarketplaceListingItem,
  MarketplaceSection,
} from "@/types/marketplace";

interface MarketplaceConsoleProps {
  communitySlug: string;
  initialSection?: string;
  initialQuery?: string;
  data: MarketplaceHubData;
}

type HubTab = "browse" | "requests" | "agreements" | "reports";

export function MarketplaceConsole({
  communitySlug,
  initialSection = "all",
  initialQuery = "",
  data,
}: MarketplaceConsoleProps) {
  const router = useRouter();
  const endpoint = `/api/c/${communitySlug}/marketplace`;

  const validInitialSection = MARKETPLACE_SECTION_CONFIGS.some((s) => s.key === initialSection)
    ? initialSection
    : "all";

  const [activeTab, setActiveTab] = useState<HubTab>("browse");
  const [sectionFilter, setSectionFilter] = useState<string>(validInitialSection);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [sortBy, setSortBy] = useState<"newest" | "price_asc" | "price_desc">("newest");

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedListing, setSelectedListing] = useState<MarketplaceListingItem | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const availableCategories = useMemo(() => {
    if (sectionFilter === "all") return [];
    return getSectionConfig(sectionFilter as MarketplaceSection).categories;
  }, [sectionFilter]);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const items = data.listings.filter((item) => {
      if (sectionFilter !== "all" && item.section !== sectionFilter) return false;
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.locationText ?? "").toLowerCase().includes(q) ||
        (item.destinationText ?? "").toLowerCase().includes(q)
      );
    });

    if (sortBy === "price_asc") {
      return [...items].sort((a, b) => (a.priceAmount ?? 9e9) - (b.priceAmount ?? 9e9));
    }
    if (sortBy === "price_desc") {
      return [...items].sort((a, b) => (b.priceAmount ?? -1) - (a.priceAmount ?? -1));
    }
    return items;
  }, [data.listings, sectionFilter, categoryFilter, searchQuery, sortBy]);

  function handleSuccess(message: string) {
    setCreateOpen(false);
    setSelectedListing(null);
    setFeedback(message);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Community Marketplace &amp; Sharing
          </h1>
          <p className="text-sm text-muted">
            Rentals, neighborhood buy &amp; sell, local services, lost &amp; found, borrowing, group
            buying, and carpooling in one place.
          </p>
        </div>

        {data.canCreate ? (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Post Listing</span>
          </Button>
        ) : null}
      </div>

      {feedback ? (
        <Alert tone="success" title="Marketplace Updated">
          {feedback}
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(
          [
            { key: "browse", label: `Browse (${data.listings.length})` },
            {
              key: "requests",
              label: `Requests (${data.incomingInteractions.length + data.myInteractions.length})`,
            },
            { key: "agreements", label: `Rental Agreements (${data.rentalAgreements.length})` },
            { key: "reports", label: `Moderation (${data.reports.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              "min-h-11 cursor-pointer rounded-md px-3.5 py-2 text-xs font-semibold transition-colors",
              activeTab === tab.key
                ? "bg-brand text-brand-foreground"
                : "border border-border bg-surface text-muted hover:bg-surface-subtle hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "browse" ? (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setSectionFilter("all");
                setCategoryFilter("all");
              }}
              className={cn(
                "min-h-11 cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium",
                sectionFilter === "all"
                  ? "border-brand bg-brand-soft text-brand"
                  : "border-border bg-surface text-muted hover:text-foreground"
              )}
            >
              All Sections
            </button>
            {MARKETPLACE_SECTION_CONFIGS.map((sec) => (
              <button
                key={sec.key}
                type="button"
                onClick={() => {
                  setSectionFilter(sec.key);
                  setCategoryFilter("all");
                }}
                className={cn(
                  "min-h-11 cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium",
                  sectionFilter === sec.key
                    ? "border-brand bg-brand-soft text-brand"
                    : "border-border bg-surface text-muted hover:text-foreground"
                )}
              >
                {sec.shortLabel}
              </button>
            ))}
          </div>

          <Card className="grid gap-3 p-4 md:grid-cols-12">
            <div className="relative md:col-span-6">
              <Search
                className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-muted"
                aria-hidden="true"
              />
              <Input
                aria-label="Search marketplace listings"
                placeholder="Search rentals, items, skills, pickup points, destinations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="md:col-span-3">
              <Select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                options={[{ label: "All Categories", value: "all" }, ...availableCategories]}
              />
            </div>

            <div className="md:col-span-3">
              <Select
                aria-label="Sort listings"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "newest" | "price_asc" | "price_desc")}
                options={[
                  { label: "Newest First", value: "newest" },
                  { label: "Price: Low to High", value: "price_asc" },
                  { label: "Price: High to Low", value: "price_desc" },
                ]}
              />
            </div>
          </Card>

          {filteredListings.length === 0 ? (
            <EmptyState
              icon={Store}
              title="No listings match your filter"
              description="Post the first rental, item, local service, lost report, group buy, or carpool ride."
              action={
                data.canCreate ? (
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    Post First Listing
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredListings.map((listing) => (
                <MarketplaceListingCard
                  key={listing.id}
                  listing={listing}
                  onSelect={(item) => setSelectedListing(item)}
                />
              ))}
            </div>
          )}
        </div>
      ) : null}

      {activeTab === "requests" ? (
        <MarketplaceRequestsPanel
          endpoint={endpoint}
          myInteractions={data.myInteractions}
          incomingInteractions={data.incomingInteractions}
          onRefresh={handleSuccess}
        />
      ) : null}

      {activeTab === "agreements" ? (
        <RentalAgreementsPanel
          endpoint={endpoint}
          agreements={data.rentalAgreements}
          propertyOptions={data.propertyOptions}
          memberOptions={data.memberOptions}
          onRefresh={handleSuccess}
        />
      ) : null}

      {activeTab === "reports" ? (
        <MarketplaceReportsPanel
          endpoint={endpoint}
          canModerate={data.canModerate}
          reports={data.reports}
          onRefresh={handleSuccess}
        />
      ) : null}

      <CreateListingDrawer
        open={createOpen}
        initialSection={
          validInitialSection === "all" ? "rentals" : (validInitialSection as MarketplaceSection)
        }
        endpoint={endpoint}
        propertyOptions={data.propertyOptions}
        onClose={() => setCreateOpen(false)}
        onCreated={handleSuccess}
      />

      <ListingDetailDrawer
        key={selectedListing?.id ?? "closed"}
        listing={selectedListing}
        endpoint={endpoint}
        canModerate={data.canModerate}
        onClose={() => setSelectedListing(null)}
        onUpdated={handleSuccess}
      />
    </div>
  );
}
