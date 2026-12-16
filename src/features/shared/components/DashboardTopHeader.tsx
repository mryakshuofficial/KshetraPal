"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
  UserCircle2,
} from "lucide-react";
import type { BreadcrumbItem } from "@/config/navigation";

export interface HeaderQuickAction {
  label: string;
  href: string;
}

export interface HeaderNotificationItem {
  id: string;
  title: string;
  detail: string;
  href: string;
}

interface DashboardTopHeaderProps {
  title: string;
  breadcrumbs: ReadonlyArray<BreadcrumbItem>;
  userEmail: string;
  userRoleLabel: string;
  searchPlaceholder?: string;
  searchActionHref?: string;
  quickActions?: ReadonlyArray<HeaderQuickAction>;
  notifications?: ReadonlyArray<HeaderNotificationItem>;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
}

export function DashboardTopHeader({
  title,
  breadcrumbs,
  userEmail,
  userRoleLabel,
  searchPlaceholder = "Search...",
  searchActionHref = "/super-admin/communities",
  quickActions = [],
  notifications = [],
  theme,
  onToggleTheme,
  onOpenMobileMenu,
}: DashboardTopHeaderProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setNotifOpen(false);
        setQuickOpen(false);
        setProfileOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    const url = trimmed ? `${searchActionHref}?q=${encodeURIComponent(trimmed)}` : searchActionHref;
    router.push(url);
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-xs">
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-foreground lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-muted">
              {breadcrumbs.map((crumb, index) => (
                <span key={crumb.label} className="inline-flex items-center gap-1">
                  {index > 0 ? <ChevronRight className="h-3 w-3" aria-hidden="true" /> : null}
                  {crumb.href ? (
                    <Link href={crumb.href} className="hover:text-foreground">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="text-foreground/80">{crumb.label}</span>
                  )}
                </span>
              ))}
            </nav>
            <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
              {title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-11 w-56 rounded-md border border-border bg-background pr-3 pl-8 text-xs text-foreground placeholder:text-muted focus:w-64"
            />
          </form>

          {quickActions.length > 0 ? (
            <div className="relative">
              <button
                type="button"
                aria-label="Quick Actions"
                aria-expanded={quickOpen}
                onClick={() => {
                  setQuickOpen((prev) => !prev);
                  setNotifOpen(false);
                  setProfileOpen(false);
                }}
                className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-md bg-brand px-3.5 text-xs font-medium text-brand-foreground hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Quick Actions</span>
              </button>
              {quickOpen ? (
                <div className="absolute right-0 mt-2 w-52 rounded-md border border-border bg-surface p-1.5 shadow-lg">
                  {quickActions.map((action) => (
                    <Link
                      key={action.href}
                      href={action.href}
                      onClick={() => setQuickOpen(false)}
                      className="block rounded px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-subtle"
                    >
                      {action.label}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setQuickOpen(false);
                setProfileOpen(false);
              }}
              aria-label="Notifications"
              className="relative inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-foreground hover:bg-surface-subtle"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {notifications.length > 0 ? (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-accent" />
              ) : null}
            </button>
            {notifOpen ? (
              <div className="absolute right-0 mt-2 w-72 rounded-md border border-border bg-surface p-3 shadow-lg">
                <p className="text-xs font-semibold text-foreground">Notifications</p>
                {notifications.length === 0 ? (
                  <p className="mt-2 text-xs text-muted">No pending platform notifications.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {notifications.map((note) => (
                      <li key={note.id}>
                        <Link
                          href={note.href}
                          onClick={() => setNotifOpen(false)}
                          className="block rounded-md border border-border bg-background p-2.5 hover:border-brand/40"
                        >
                          <p className="text-xs font-semibold text-foreground">{note.title}</p>
                          <p className="mt-0.5 text-[11px] text-muted">{note.detail}</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-foreground hover:bg-surface-subtle"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
                setQuickOpen(false);
              }}
              aria-label="Account profile menu"
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-subtle"
            >
              <UserCircle2 className="h-4 w-4 text-brand" aria-hidden="true" />
              <span className="hidden max-w-28 truncate sm:inline">{userEmail}</span>
            </button>
            {profileOpen ? (
              <div className="absolute right-0 mt-2 w-60 rounded-md border border-border bg-surface p-3 shadow-lg">
                <p className="truncate text-xs font-semibold text-foreground">{userEmail}</p>
                <p className="text-[11px] text-muted">{userRoleLabel}</p>
                <div className="mt-2.5 space-y-1 border-t border-border pt-2">
                  <Link
                    href="/account"
                    onClick={() => setProfileOpen(false)}
                    className="block rounded px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-subtle"
                  >
                    Personal Account &amp; Applications
                  </Link>
                  <Link
                    href="/select-community"
                    onClick={() => setProfileOpen(false)}
                    className="block rounded px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-subtle"
                  >
                    Switch Community
                  </Link>
                </div>
                <div className="mt-2 border-t border-border pt-2">
                  <form action="/api/auth/logout" method="POST">
                    <button
                      type="submit"
                      className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-xs font-medium text-danger hover:bg-surface-subtle"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </form>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
