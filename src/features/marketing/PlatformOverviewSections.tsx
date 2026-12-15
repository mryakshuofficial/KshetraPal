import {
  BellRing,
  Building,
  Building2,
  ClipboardCheck,
  Home,
  Landmark,
  Layers,
  MapPin,
  Shield,
  Sparkles,
  Trees,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/Card";

const PLATFORM_FEATURES = [
  {
    title: "Committee & Role Governance",
    description:
      "Structured permissions across Owner, Secretary, Chairman, Treasurer, Committee Member, Staff, Guard, and Residents.",
    icon: Shield,
  },
  {
    title: "Controlled Member Onboarding",
    description:
      "Replace open signups with admin-issued registration links, household review queues, and expiring invitation tokens.",
    icon: ClipboardCheck,
  },
  {
    title: "White-Label Community Portals",
    description:
      "Each community receives isolated branding, welcome messaging, and path or subdomain routing under one platform.",
    icon: Layers,
  },
  {
    title: "Multi-Community Identity",
    description:
      "Owners, committee members, or families managing multiple units switch portals cleanly using one verified account.",
    icon: Users,
  },
  {
    title: "Operational Notices & Workflows",
    description:
      "Built for structured resident communication, maintenance coordination, and traceable administrative approvals.",
    icon: BellRing,
  },
  {
    title: "Modular Community Expansion",
    description:
      "Designed to progressively enable Property Rentals, Lost & Found, and Borrow From Neighbor modules per community.",
    icon: Sparkles,
  },
] as const;

const COMMUNITY_TYPES = [
  {
    name: "Society",
    summary: "Cooperative housing societies and managing committees.",
    icon: Building2,
  },
  { name: "Apartment", summary: "Single or multi-tower apartment associations.", icon: Building },
  {
    name: "Township",
    summary: "Large integrated residential & mixed-use townships.",
    icon: MapPin,
  },
  {
    name: "Colony",
    summary: "Gated residential colonies and neighborhood welfare boards.",
    icon: Home,
  },
  { name: "Village", summary: "Rural civic bodies and gram-level community hubs.", icon: Trees },
  {
    name: "Residential Building",
    summary: "Boutique residential blocks and shared building management.",
    icon: Landmark,
  },
  {
    name: "Commercial Community",
    summary: "Business parks, retail complexes, and shared offices.",
    icon: Layers,
  },
] as const;

export function PlatformOverviewSections() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold tracking-wider text-accent uppercase">
            Platform Features
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Infrastructure built for daily community operations
          </h2>
          <p className="text-sm leading-6 text-muted sm:text-base">
            Every workflow separates platform administration, community committee governance, and
            resident experience without leaking data across tenants.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PLATFORM_FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card key={feature.title} className="space-y-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-brand-soft text-brand">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold text-foreground">{feature.title}</h3>
                <p className="text-sm leading-6 text-muted">{feature.description}</p>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="border-y border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold tracking-wider text-brand uppercase">
              Community Types
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Tailored for every residential and commercial collective
            </h2>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {COMMUNITY_TYPES.map((type) => {
              const Icon = type.icon;
              return (
                <div
                  key={type.name}
                  className="rounded-lg border border-border bg-background p-5 transition-colors hover:border-brand/40"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-foreground">{type.name}</h3>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-muted">{type.summary}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
