import { Building2, CheckCircle2, Home, ShieldCheck, Wallet } from "lucide-react";
import { BrandMark } from "@/components/shared/BrandMark";

/**
 * Architectural split-screen visual showcase inspired by the Salesai layout composition,
 * tailored originally to KshetraPal OS community operations.
 */
export function LoginShowcasePanel() {
  return (
    <aside
      aria-label="KshetraPal Community Operations Preview"
      className="relative hidden overflow-hidden bg-brand p-10 text-brand-foreground lg:flex lg:flex-col lg:justify-between"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-accent/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-white/10 blur-3xl"
      />

      <div className="relative z-10 flex items-center justify-between">
        <div className="rounded-lg bg-surface/95 px-3 py-1.5 shadow-xs">
          <BrandMark href="/" />
        </div>
        <span className="rounded-md border border-white/20 bg-white/10 px-2.5 py-1 font-mono text-[11px] tracking-wide uppercase">
          Preview Workspace
        </span>
      </div>

      <div className="relative z-10 my-8 grid grid-cols-2 gap-4">
        <div className="rounded-lg border border-white/15 bg-surface p-5 text-foreground shadow-sm">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
              <Building2 className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Property Ledger
            </span>
            <span className="rounded bg-brand-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand">
              UNIT INDEX
            </span>
          </div>
          <p className="mt-3 text-lg font-bold tracking-tight">Blocks A–D</p>
          <div className="mt-4 flex items-end gap-2">
            <div className="h-10 w-5 rounded-t bg-brand" />
            <div className="h-14 w-5 rounded-t bg-brand/80" />
            <div className="h-12 w-5 rounded-t bg-accent" />
            <div className="h-16 w-5 rounded-t bg-brand" />
            <div className="h-9 w-5 rounded-t bg-surface-subtle" />
          </div>
          <p className="mt-3 text-[11px] text-muted">Owner, tenant &amp; committee unit registry</p>
        </div>

        <div className="translate-y-4 rounded-lg border border-white/15 bg-surface p-5 text-foreground shadow-sm">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
              <Wallet className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Community Dues
            </span>
            <span className="rounded bg-accent-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent">
              TREASURY
            </span>
          </div>
          <p className="mt-3 text-lg font-bold tracking-tight">Monthly Cycle</p>
          <div className="mt-3 space-y-2 text-xs">
            <div className="flex items-center justify-between rounded bg-background px-2.5 py-1.5">
              <span className="text-muted">Maintenance Ledger</span>
              <span className="font-semibold text-brand">Active</span>
            </div>
            <div className="flex items-center justify-between rounded bg-background px-2.5 py-1.5">
              <span className="text-muted">Audit Visibility</span>
              <span className="font-semibold text-foreground">Committee</span>
            </div>
          </div>
        </div>

        <div className="-translate-y-2 rounded-lg border border-white/15 bg-surface p-5 text-foreground shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <Home className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            <span>Community Activity</span>
          </div>
          <ul className="mt-3 space-y-2.5 text-xs">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
              <span>Resident invitation verified</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span>Committee notice published</span>
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
              <span>Tenant RLS boundary enforced</span>
            </li>
          </ul>
        </div>

        <div className="translate-y-2 rounded-lg border border-white/15 bg-white/10 p-5 text-brand-foreground backdrop-blur-xs">
          <p className="font-mono text-[11px] tracking-wider text-accent-soft uppercase">
            Multi-Tenant Core
          </p>
          <p className="mt-2 text-sm font-semibold">
            One identity across every community you belong to.
          </p>
          <p className="mt-2 text-xs leading-5 text-brand-foreground/80">
            Access is always verified server-side against active community memberships and assigned
            roles.
          </p>
        </div>
      </div>

      <div className="relative z-10 border-t border-white/15 pt-5">
        <p className="text-base font-semibold tracking-tight">
          The Operating System for Modern Communities
        </p>
        <p className="mt-1 text-xs text-brand-foreground/80">
          Built for societies, apartments, townships, colonies, villages, and commercial properties.
        </p>
      </div>
    </aside>
  );
}
