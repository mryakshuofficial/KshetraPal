import type { ReactNode } from "react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { cn } from "@/lib/utils/cn";

interface AppShellProps {
  children: ReactNode;
  fullBleed?: boolean;
}

export function AppShell({ children, fullBleed = false }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main
        className={cn(
          "flex-1",
          fullBleed ? "w-full" : "mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8"
        )}
      >
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
