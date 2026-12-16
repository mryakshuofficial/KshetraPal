"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bell,
  Building2,
  CalendarDays,
  Car,
  HeartHandshake,
  IndianRupee,
  Megaphone,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { StatCard } from "@/features/shared/components/StatCard";
import { formatMoney } from "@/lib/utils/money";
import type { ResidentHubData } from "@/types/resident-experience";

interface ResidentHubConsoleProps {
  communitySlug: string;
  data: ResidentHubData;
}

export function ResidentHubConsole({ communitySlug, data }: ResidentHubConsoleProps) {
  const [simpleMode, setSimpleMode] = useState(data.preferredSimpleMode);
  const base = `/c/${communitySlug}`;

  const quickActions = [
    {
      href: `${base}/finance`,
      label: "My Bills",
      detail: data.openBillsCount > 0 ? `${data.openBillsCount} open` : "No dues",
      icon: IndianRupee,
    },
    {
      href: `${base}/complaints`,
      label: "My Complaints",
      detail: `${data.openComplaintsCount} active`,
      icon: MessageSquare,
    },
    {
      href: `${base}/security`,
      label: "My Visitors & QR",
      detail: `${data.activeVisitorsCount} expected/inside`,
      icon: ShieldCheck,
    },
    {
      href: `${base}/amenities`,
      label: "Book Amenity / Events",
      detail: `${data.upcomingBookingsCount} bookings`,
      icon: CalendarDays,
    },
    {
      href: `${base}/vehicles`,
      label: "Vehicles & Parking",
      detail: `${data.vehicleCount} registered`,
      icon: Car,
    },
    {
      href: `${base}/family`,
      label: "Family & Privacy",
      detail: `${data.familyCount} family members`,
      icon: HeartHandshake,
    },
    {
      href: `${base}/directory`,
      label: "Neighbor Network",
      detail: "Skills & professions",
      icon: Users,
    },
    {
      href: `${base}/communication`,
      label: "Notices & Polls",
      detail: `${data.recentNotices.length} notices`,
      icon: Megaphone,
    },
  ];

  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="space-y-0.5">
          <p className="text-sm font-semibold text-foreground">
            {simpleMode ? "Simplified Senior & Family Interface Active" : "Standard Resident View"}
          </p>
          <p className="text-xs text-muted">
            Switch anytime between large high-contrast action tiles and the full community feed.
          </p>
        </div>
        <Button
          size="sm"
          variant={simpleMode ? "primary" : "secondary"}
          onClick={() => setSimpleMode((v) => !v)}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          {simpleMode ? "Switch to Full View" : "Enable Simple Mode"}
        </Button>
      </Card>

      {simpleMode ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quickActions.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className="block">
                <Card className="flex h-full items-center gap-4 p-6 hover:border-brand/50">
                  <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-base font-bold text-foreground">{item.label}</p>
                    <p className="mt-0.5 text-sm text-muted">{item.detail}</p>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Open Maintenance Dues"
              value={formatMoney(data.openBillsBalance)}
              helper={`${data.openBillsCount} open bill(s)`}
              icon={IndianRupee}
              tone={data.openBillsBalance > 0 ? "accent" : "brand"}
            />
            <StatCard
              label="My Family & Vehicles"
              value={`${data.familyCount} / ${data.vehicleCount}`}
              helper="Family members / vehicles"
              icon={Users}
            />
            <StatCard
              label="Active Visitors & Complaints"
              value={`${data.activeVisitorsCount} / ${data.openComplaintsCount}`}
              helper="Visitors / open tickets"
              icon={ShieldCheck}
              tone="neutral"
            />
            <StatCard
              label="My Bookings & Events"
              value={`${data.upcomingBookingsCount} / ${data.upcomingEvents.length}`}
              helper="Amenity slots / events"
              icon={CalendarDays}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {quickActions.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href} className="block">
                  <Card className="h-full space-y-1.5 p-4 hover:border-brand/40">
                    <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Icon className="h-4 w-4 text-brand" aria-hidden="true" />
                      <span>{item.label}</span>
                    </div>
                    <p className="text-xs text-muted">{item.detail}</p>
                  </Card>
                </Link>
              );
            })}
          </div>
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">My Properties</h3>
            <Link
              href={`${base}/properties`}
              className="text-xs font-medium text-brand hover:underline"
            >
              View All
            </Link>
          </div>
          {data.myProperties.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No unit linked yet"
              description="Ask your community administrator to link your unit ownership or tenancy."
            />
          ) : (
            <div className="space-y-2 text-xs">
              {data.myProperties.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-md border border-border p-3"
                >
                  <div>
                    <p className="font-semibold text-foreground">{p.propertyNumber}</p>
                    <p className="text-muted">{p.propertyType.replaceAll("_", " ")}</p>
                  </div>
                  <Badge tone="brand">{p.ownershipStatus.replaceAll("_", " ")}</Badge>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-border pt-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Bell className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Notifications</span>
            </div>
            {data.notifications.length === 0 ? (
              <p className="text-xs text-muted">No new notifications.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {data.notifications.map((n) => (
                  <div key={n.id} className="rounded-md bg-surface-subtle p-2 text-foreground">
                    {n.label}
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card className="space-y-3 p-5 lg:col-span-2">
          <h3 className="text-sm font-semibold text-foreground">
            Community Activity Feed, Notices &amp; Events
          </h3>
          {data.activityFeed.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title="Quiet community feed"
              description="Published notices, community events, active polls, and your upcoming bookings will show here."
            />
          ) : (
            <div className="divide-y divide-border text-xs">
              {data.activityFeed.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 py-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone={item.kind === "event" ? "accent" : "brand"}>{item.kind}</Badge>
                      <span className="font-semibold text-foreground">{item.title}</span>
                    </div>
                    <p className="mt-1 text-muted">{item.subtitle}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted">
                    {new Date(item.timestamp).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
          <Alert tone="info" title="Community Discovery & Privacy">
            Everything displayed here is scoped strictly to your active community membership and
            privacy preferences. Manage profile consent in{" "}
            <Link href={`${base}/family`} className="font-medium underline">
              Family &amp; Privacy
            </Link>
            .
          </Alert>
        </Card>
      </div>
    </div>
  );
}
