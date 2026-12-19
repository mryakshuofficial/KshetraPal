import Link from "next/link";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils/cn";

interface BrandMarkProps {
  href?: string;
  className?: string;
  showTagline?: boolean;
}

/**
 * Bilingual Hindi + English KshetraPal OS architectural wordmark.
 */
export function BrandMark({ href = "/", className, showTagline = false }: BrandMarkProps) {
  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-foreground shadow-xs transition-transform duration-200 group-hover:scale-105"
      >
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none">
          <path
            d="M16 4L5 12v14h7v-8h8v8h7V12L16 4z"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="12" r="2.2" fill="#e47d50" />
        </svg>
      </span>
      <span className="flex flex-col leading-tight">
        <span className="inline-flex items-center gap-1.5 text-base font-bold tracking-tight text-foreground">
          <span className="text-brand" lang="hi">
            क्षेत्रपाल
          </span>
          <span className="text-muted/60" aria-hidden="true">
            ·
          </span>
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
    <Link
      href={href}
      className="group inline-flex rounded-lg transition-opacity duration-150 hover:opacity-95 active:scale-[0.98]"
    >
      {content}
    </Link>
  );
}
