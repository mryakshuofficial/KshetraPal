import type { BrandThemeTokens } from "@/types/tenant";

export const defaultBrandTokens: BrandThemeTokens = {
  brandColor: "#3730a3",
  brandHoverColor: "#312e81",
  brandForegroundColor: "#ffffff",
  brandSoftColor: "#eef2ff",
};

/**
 * Converts brand theme tokens into CSS custom properties for white-label tenant overrides.
 */
export function toBrandCssVariables(tokens: BrandThemeTokens): Record<string, string> {
  return {
    "--kp-brand": tokens.brandColor,
    "--kp-brand-hover": tokens.brandHoverColor,
    "--kp-brand-fg": tokens.brandForegroundColor,
    "--kp-brand-soft": tokens.brandSoftColor,
  };
}
