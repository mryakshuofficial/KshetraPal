import { BrandMark } from "@/components/shared/BrandMark";
import { Badge } from "@/components/ui/Badge";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <BrandMark />
        <Badge tone="brand">Foundation Stage</Badge>
      </div>
    </header>
  );
}
