import type { CommunityBrandingConfig } from "@/types/tenant";

export const platformDefaultBranding: CommunityBrandingConfig = {
  communityName: "KshetraPal OS",
  logoUrl: null,
  primaryColor: "#173F35",
  secondaryColor: "#D96B3B",
  backgroundColor: "#F7F5EF",
  themePreference: "light",
  welcomeMessage: null,
  faviconUrl: null,
};

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

function safeHexColor(value: string | null | undefined, fallback: string): string {
  return value && HEX_COLOR_PATTERN.test(value) ? value : fallback;
}

/**
 * Converts validated community-specific branding into scoped CSS variables.
 * Applied only inside community portal layouts (/c/[communitySlug]); never on public pages.
 */
export function toCommunityBrandCssVariables(
  branding: CommunityBrandingConfig
): Record<string, string> {
  const primary = safeHexColor(branding.primaryColor, platformDefaultBranding.primaryColor);
  const secondary = safeHexColor(branding.secondaryColor, platformDefaultBranding.secondaryColor);
  const background = safeHexColor(
    branding.backgroundColor,
    platformDefaultBranding.backgroundColor
  );

  return {
    "--kp-brand": primary,
    "--kp-brand-hover": primary,
    "--kp-ring": primary,
    "--kp-accent": secondary,
    "--kp-accent-hover": secondary,
    "--kp-bg": background,
  };
}
