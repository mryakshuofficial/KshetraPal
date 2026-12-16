"use client";

import { Calendar, CheckCircle2, MapPin, ShieldCheck, Star, Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  formatReadableLabel,
  getSectionConfig,
  getStatusBadgeTone,
} from "@/features/community/marketplace/marketplaceConfig";
import { formatMoney } from "@/lib/utils/money";
import type { MarketplaceListingItem } from "@/types/marketplace";

interface MarketplaceListingCardProps {
  listing: MarketplaceListingItem;
  onSelect: (listing: MarketplaceListingItem) => void;
}

export function MarketplaceListingCard({ listing, onSelect }: MarketplaceListingCardProps) {
  const sectionConfig = getSectionConfig(listing.section);
  const meta = listing.metadata ?? {};
  const verifiedProvider = Boolean(meta.verifiedProvider);
  const availableSeats = typeof meta.availableSeats === "number" ? meta.availableSeats : undefined;
  const minQty = typeof meta.minQuantity === "number" ? meta.minQuantity : undefined;
  const maxPart = typeof meta.maxParticipants === "number" ? meta.maxParticipants : undefined;
  const lostOrFound = typeof meta.lostOrFoundKind === "string" ? meta.lostOrFoundKind : null;

  return (
    <Card className="flex h-full flex-col justify-between gap-4 p-5 hover:border-brand/45">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="brand">{sectionConfig.shortLabel}</Badge>
            <Badge tone="neutral">{formatReadableLabel(listing.category)}</Badge>
            {lostOrFound ? (
              <Badge tone={lostOrFound === "lost" ? "accent" : "brand"}>
                {formatReadableLabel(lostOrFound)}
              </Badge>
            ) : null}
          </div>
          <Badge tone={getStatusBadgeTone(listing.status)}>
            {formatReadableLabel(listing.status)}
          </Badge>
        </div>

        <div className="space-y-1">
          <h3 className="text-base font-semibold text-foreground">{listing.title}</h3>
          <p className="line-clamp-2 text-xs leading-5 text-muted">{listing.description}</p>
        </div>

        <div className="space-y-1.5 rounded-md border border-border bg-background/60 p-3 text-xs">
          {listing.priceAmount !== null ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted">
                {listing.section === "rentals" ? "Monthly Rent" : "Price / Fee"}
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {formatMoney(listing.priceAmount, listing.currency)}
              </span>
            </div>
          ) : null}

          {listing.section === "rentals" && listing.depositAmount !== null ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted">Security Deposit</span>
              <span className="font-medium tabular-nums text-foreground">
                {formatMoney(listing.depositAmount, listing.currency)}
              </span>
            </div>
          ) : null}

          {listing.section === "rentals" && listing.propertyNumber ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted">Property Unit</span>
              <span className="font-mono text-foreground">{listing.propertyNumber}</span>
            </div>
          ) : null}

          {listing.locationText ? (
            <div className="flex items-center gap-1.5 text-muted">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {listing.destinationText
                  ? `${listing.locationText} -> ${listing.destinationText}`
                  : listing.locationText}
              </span>
            </div>
          ) : null}

          {listing.section === "carpooling" && typeof availableSeats === "number" ? (
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-muted">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Seats Available
              </span>
              <span className="font-semibold tabular-nums text-foreground">{availableSeats}</span>
            </div>
          ) : null}

          {listing.section === "group_buying" && minQty ? (
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-muted">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Progress
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {listing.activeParticipantsCount} / {minQty} min
                {maxPart ? ` (${maxPart} max)` : ""}
              </span>
            </div>
          ) : null}

          {listing.section === "services" ? (
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-muted">
                {verifiedProvider ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                    <span className="font-medium text-success">Verified Provider</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                    <span>Community Listed</span>
                  </>
                )}
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                <Star className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                {listing.averageRating !== null
                  ? `${listing.averageRating} (${listing.reviewCount})`
                  : "No ratings"}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
        <div className="min-w-0 text-xs">
          <p className="truncate font-medium text-foreground">{listing.ownerDisplayName}</p>
          <p className="truncate text-muted">
            {listing.ownerUnitLabel ? `Unit ${listing.ownerUnitLabel}` : "In-app request privacy"}
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => onSelect(listing)}>
          View &amp; Act
        </Button>
      </div>
    </Card>
  );
}
