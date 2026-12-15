import { Layers, Lock, Palette, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { siteConfig } from "@/config/site";

const FOUNDATION_PILLARS = [
  {
    title: "Multi-Tenant Isolation",
    description:
      "Server-verified tenant context paired with PostgreSQL Row Level Security for strict data boundaries.",
    icon: ShieldCheck,
  },
  {
    title: "Modular Architecture",
    description:
      "Cleanly separated routes, features, services, Zod schemas, and reusable UI primitives.",
    icon: Layers,
  },
  {
    title: "Zero-Trust Auth & SSR",
    description:
      "Cookie-based Supabase Auth via @supabase/ssr with strict server-side authorization guards.",
    icon: Lock,
  },
  {
    title: "White-Label Tokens",
    description:
      "Semantic CSS design tokens ready for per-community theming and accessible high-contrast UI.",
    icon: Palette,
  },
] as const;

export default function HomePage() {
  return (
    <AppShell>
      <section className="space-y-6">
        <Badge tone="brand">Phase 0 · Engineering Foundation</Badge>
        <div className="max-w-3xl space-y-4">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
            {siteConfig.name}
          </h1>
          <p className="text-lg text-muted sm:text-xl">{siteConfig.tagline}</p>
          <p className="text-sm leading-6 text-muted sm:text-base">{siteConfig.description}</p>
        </div>
      </section>

      <section aria-label="Architecture Pillars" className="mt-12 grid gap-4 sm:grid-cols-2">
        {FOUNDATION_PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <Card key={pillar.title} className="space-y-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-brand-soft text-brand">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                {pillar.title}
              </h2>
              <p className="text-sm leading-6 text-muted">{pillar.description}</p>
            </Card>
          );
        })}
      </section>
    </AppShell>
  );
}
