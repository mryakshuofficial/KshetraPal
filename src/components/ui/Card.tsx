import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className }: CardProps) {
  return (
    <div
      className={cn(
        "kp-hover-lift rounded-xl border border-border bg-surface p-5 sm:p-6",
        className
      )}
    >
      {children}
    </div>
  );
}
