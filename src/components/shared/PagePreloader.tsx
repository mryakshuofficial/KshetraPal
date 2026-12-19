"use client";

import { useEffect, useState } from "react";
import { BrandMark } from "@/components/shared/BrandMark";

const PRELOAD_SESSION_KEY = "kp-preloaded";

export function PagePreloader() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(PRELOAD_SESSION_KEY) === "1") {
        return;
      }
      window.sessionStorage.setItem(PRELOAD_SESSION_KEY, "1");
    } catch {
      return;
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;

    const showFrame = window.requestAnimationFrame(() => setVisible(true));
    const fadeTimer = window.setTimeout(() => setFading(true), 360);
    const hideTimer = window.setTimeout(() => setVisible(false), 620);

    return () => {
      window.cancelAnimationFrame(showFrame);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-background transition-opacity duration-250 ${
        fading ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="kp-fade-up flex flex-col items-center gap-4">
        <BrandMark href="" showTagline />
        <div className="h-1 w-40 overflow-hidden rounded-full bg-surface-subtle">
          <div className="kp-preloader-bar h-full rounded-full bg-brand" />
        </div>
      </div>
    </div>
  );
}
