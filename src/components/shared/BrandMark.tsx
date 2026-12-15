import Link from "next/link";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils/cn";

interface BrandMarkProps {
  href?: string;
  className?: string;
  showTagline?: boolean;
}

/**
 * Temporary text-based wordmark for KshetraPal OS until final brand graphics are produced.
 */
export function BrandMark({ href = "/", className, showTagline = false }: BrandMarkProps) {
  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-xs font-semibold tracking-tight text-brand-foreground shadow-xs">
        KP
      </span>
      <span className="flex flex-col">
        <span className="inline-flex items-center gap-1.5 text-base font-semibold tracking-tight text-foreground">
          <span>{siteConfig.shortName}</span>
          <span className="rounded-md border border-border bg-brand-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-brand uppercase">
            {siteConfig.badge}
          </span>
        </span>
        {showTagline ? <span className="text-xs text-muted">{siteConfig.tagline}</span> : null}
      </span>
    </span>
  );

  if (!href) {
    return content;
  }

  return (
    <Link href={href} className="inline-flex rounded-lg transition-opacity hover:opacity-90">
      {content}
    </Link>
  );
}
