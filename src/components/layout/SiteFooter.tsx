import { siteConfig } from "@/config/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="font-medium text-foreground">{siteConfig.name}</p>
        <p>{siteConfig.tagline}</p>
      </div>
    </footer>
  );
}
