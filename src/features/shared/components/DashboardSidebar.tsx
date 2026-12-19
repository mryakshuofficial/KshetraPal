"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Briefcase,
  Building2,
  CalendarDays,
  Car,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FolderLock,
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
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  UserCheck,
  UserCircle2,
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
  marketplace: Store,
  safety: ShieldAlert,
  documents: FolderLock,
  reports: BarChart3,
  account: UserCircle2,
};

interface DashboardSidebarProps {
  items: ReadonlyArray<DashboardNavItem>;
  collapsed: boolean;
  mobileOpen: boolean;
  portalLabel: string;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}

function isNavItemActive(pathname: string, item: DashboardNavItem): boolean {
  const hrefPath = item.href.split("#")[0] ?? item.href;
  return (
    pathname === hrefPath ||
    (hrefPath !== "/super-admin/dashboard" &&
      hrefPath !== "/account" &&
      !hrefPath.endsWith("/dashboard") &&
      !hrefPath.endsWith("/resident") &&
      pathname.startsWith(hrefPath))
  );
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

  const groupedSections = useMemo(() => {
    const groups: Array<{ name: string; items: DashboardNavItem[] }> = [];
    for (const item of items) {
      const groupName = item.group ?? "WORKSPACE";
      const existing = groups.find((g) => g.name === groupName);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.push({ name: groupName, items: [item] });
      }
    }
    return groups;
  }, [items]);

  const activeGroupName = useMemo(() => {
    const activeItem = items.find((item) => isNavItemActive(pathname, item));
    return activeItem?.group ?? groupedSections[0]?.name ?? "HOME";
  }, [items, pathname, groupedSections]);

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onCloseMobile();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  function toggleGroup(name: string) {
    setExpandedGroups((prev) => {
      const current =
        prev[name] ?? (name === "HOME" || name === "OVERVIEW" || name === activeGroupName);
      return { ...prev, [name]: !current };
    });
  }

  const renderLinks = (isCollapsed: boolean) => (
    <nav aria-label="Workspace Navigation" className="flex-1 space-y-3 overflow-y-auto px-3 py-4">
      {groupedSections.map((group) => {
        const isGroupExpanded =
          isCollapsed ||
          (expandedGroups[group.name] ??
            (group.name === "HOME" || group.name === "OVERVIEW" || group.name === activeGroupName));

        return (
          <div key={group.name} className="space-y-1">
            {!isCollapsed ? (
              <button
                type="button"
                onClick={() => toggleGroup(group.name)}
                aria-expanded={isGroupExpanded}
                className="flex min-h-9 w-full cursor-pointer items-center justify-between rounded px-2 py-1 text-[11px] font-semibold tracking-wider text-muted uppercase hover:bg-surface-subtle hover:text-foreground"
              >
                <span>{group.name}</span>
                {isGroupExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            ) : null}

            {isGroupExpanded ? (
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = ICON_MAP[item.iconName];
                  const active = isNavItemActive(pathname, item);

                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={onCloseMobile}
                      title={isCollapsed ? item.label : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150",
                        active
                          ? "bg-brand text-brand-foreground"
                          : "text-muted hover:bg-surface-subtle hover:text-foreground",
                        isCollapsed ? "justify-center px-2" : ""
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {!isCollapsed ? <span className="truncate">{item.label}</span> : null}
                      {!isCollapsed &&
                      typeof item.badgeCount === "number" &&
                      item.badgeCount > 0 ? (
                        <span
                          className={cn(
                            "ml-auto rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold",
                            active
                              ? "bg-white/20 text-brand-foreground"
                              : "bg-accent-soft text-accent"
                          )}
                        >
                          {item.badgeCount}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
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
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-surface-subtle hover:text-foreground"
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
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          <div className="fixed inset-0 bg-black/35" onClick={onCloseMobile} />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-border bg-surface">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <BrandMark href="/" />
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation drawer"
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-surface-subtle hover:text-foreground"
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
