"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import type { BreadcrumbItem, DashboardNavItem } from "@/config/navigation";
import { DashboardSidebar } from "@/features/shared/components/DashboardSidebar";
import {
  DashboardTopHeader,
  type HeaderNotificationItem,
  type HeaderQuickAction,
} from "@/features/shared/components/DashboardTopHeader";

interface DashboardShellProps {
  title: string;
  breadcrumbs: ReadonlyArray<BreadcrumbItem>;
  navItems: ReadonlyArray<DashboardNavItem>;
  portalLabel: string;
  userEmail: string;
  userRoleLabel: string;
  searchPlaceholder?: string;
  searchActionHref?: string;
  quickActions?: ReadonlyArray<HeaderQuickAction>;
  notifications?: ReadonlyArray<HeaderNotificationItem>;
  children: ReactNode;
}

const THEME_STORAGE_KEY = "kp-dashboard-theme";
const THEME_EVENT = "kp-dashboard-theme-change";

function subscribeToTheme(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

function getClientThemeSnapshot(): "light" | "dark" {
  return window.localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
}

function getServerThemeSnapshot(): "light" | "dark" {
  return "light";
}

export function DashboardShell({
  title,
  breadcrumbs,
  navItems,
  portalLabel,
  userEmail,
  userRoleLabel,
  searchPlaceholder,
  searchActionHref,
  quickActions,
  notifications,
  children,
}: DashboardShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const theme = useSyncExternalStore(
    subscribeToTheme,
    getClientThemeSnapshot,
    getServerThemeSnapshot
  );

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, [theme]);

  function handleToggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <DashboardSidebar
        items={navItems}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        portalLabel={portalLabel}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardTopHeader
          title={title}
          breadcrumbs={breadcrumbs}
          userEmail={userEmail}
          userRoleLabel={userRoleLabel}
          searchPlaceholder={searchPlaceholder}
          searchActionHref={searchActionHref}
          quickActions={quickActions}
          notifications={notifications}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
