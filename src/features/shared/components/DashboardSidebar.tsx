"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Briefcase,
  Building2,
  CalendarDays,
  Car,
  ClipboardList,
  Grid2x2,
  HeartHandshake,
  Home,
  LayoutDashboard,
  Megaphone,
  MessageSquareWarning,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Settings2,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/shared/BrandMark";
import type { DashboardNavItem, NavIconRegistry } from "@/config/navigation";
import { cn } from "@/lib/utils/cn";

const ICON_MAP: NavIconRegistry = {
  overview: LayoutDashboard,
  communities: Building2,
  applications: ClipboardList,
  users: Users,
  modules: Grid2x2,
  settings: Settings2,
  audit: ScrollText,
  health: Activity,
  properties: Home,
  finance: Wallet,
  complaints: MessageSquareWarning,
  security: ShieldCheck,
  staff: UserCheck,
  communication: Megaphone,
  resident: Sparkles,
  family: HeartHandshake,
  directory: Briefcase,
  vehicles: Car,
  amenities: CalendarDays,
};

interface DashboardSidebarProps {
  items: ReadonlyArray<DashboardNavItem>;
  collapsed: boolean;
  mobileOpen: boolean;
  portalLabel: string;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}

export function DashboardSidebar({
  items,
  collapsed,
  mobileOpen,
  portalLabel,
  onToggleCollapse,
  onCloseMobile,
}: DashboardSidebarProps) {
  const pathname = usePathname();

  const renderLinks = (isCollapsed: boolean) => (
    <nav aria-label="Workspace Navigation" className="flex-1 space-y-1 px-3 py-4">
      {items.map((item) => {
        const Icon = ICON_MAP[item.iconName];
        const active =
          pathname === item.href ||
          (item.href !== "/super-admin/dashboard" &&
            !item.href.endsWith("/dashboard") &&
            pathname.startsWith(item.href));

        return (
          <Link
            key={item.key}
            href={item.href}
            onClick={onCloseMobile}
            title={isCollapsed ? item.label : undefined}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150",
              active
                ? "bg-brand text-brand-foreground"
                : "text-muted hover:bg-surface-subtle hover:text-foreground",
              isCollapsed ? "justify-center px-2" : ""
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!isCollapsed ? <span className="truncate">{item.label}</span> : null}
            {!isCollapsed && typeof item.badgeCount === "number" && item.badgeCount > 0 ? (
              <span
                className={cn(
                  "ml-auto rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold",
                  active ? "bg-white/20 text-brand-foreground" : "bg-accent-soft text-accent"
                )}
              >
                {item.badgeCount}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      <aside
        className={cn(
          "hidden shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-150 lg:flex",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          {!collapsed ? (
            <BrandMark href="/" />
          ) : (
            <span className="mx-auto font-mono text-xs font-bold text-brand">KP</span>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded-md p-1.5 text-muted hover:bg-surface-subtle hover:text-foreground"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {!collapsed ? (
          <div className="border-b border-border px-4 py-2.5">
            <p className="font-mono text-[11px] font-semibold tracking-wider text-muted uppercase">
              {portalLabel}
            </p>
          </div>
        ) : null}

        {renderLinks(collapsed)}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-black/35" onClick={onCloseMobile} />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-border bg-surface">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <BrandMark href="/" />
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation drawer"
                className="rounded-md p-1.5 text-muted hover:bg-surface-subtle hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="border-b border-border px-4 py-2.5">
              <p className="font-mono text-[11px] font-semibold tracking-wider text-muted uppercase">
                {portalLabel}
              </p>
            </div>
            {renderLinks(false)}
          </aside>
        </div>
      ) : null}
    </>
  );
}
