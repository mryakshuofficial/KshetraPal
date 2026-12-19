"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { BrandMark } from "@/components/shared/BrandMark";
import { buttonClasses } from "@/components/ui/Button";
import { PUBLIC_NAV_LINKS } from "@/config/site";
import { cn } from "@/lib/utils/cn";

export function SiteHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <BrandMark />

        <nav aria-label="Primary Navigation" className="hidden items-center gap-1 lg:flex">
          {PUBLIC_NAV_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150",
                  active
                    ? "bg-brand-soft text-brand"
                    : "text-muted hover:bg-surface-subtle hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Link href="/login" className={buttonClasses({ variant: "ghost", size: "sm" })}>
            Sign In
          </Link>
          <Link href="/register" className={buttonClasses({ variant: "secondary", size: "sm" })}>
            Create Account
          </Link>
          <Link
            href="/create-community"
            className={buttonClasses({ variant: "primary", size: "sm" })}
          >
            Create Community
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-border bg-surface text-foreground lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen ? (
        <div className="border-t border-border bg-surface px-4 py-4 lg:hidden">
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
            {PUBLIC_NAV_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "rounded-md px-3 py-2.5 text-sm font-medium",
                    active ? "bg-brand-soft text-brand" : "text-foreground hover:bg-surface-subtle"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className={buttonClasses({ variant: "secondary", size: "md", className: "w-full" })}
            >
              Sign In
            </Link>
            <Link
              href="/register"
              onClick={() => setMobileOpen(false)}
              className={buttonClasses({ variant: "outline", size: "md", className: "w-full" })}
            >
              Create Account
            </Link>
            <Link
              href="/create-community"
              onClick={() => setMobileOpen(false)}
              className={buttonClasses({ variant: "primary", size: "md", className: "w-full" })}
            >
              Create Community
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
