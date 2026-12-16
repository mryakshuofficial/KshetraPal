const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export type AllowedImageMime = "image/jpeg" | "image/png" | "image/webp";

export function detectImageMimeFromMagicBytes(bytes: Uint8Array): AllowedImageMime | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export function validateMarketplaceImageAttachment(params: {
  filename: string;
  sizeBytes: number;
  headerBytes: Uint8Array;
  communityId: string;
}): { ok: true; tenantPath: string; mime: AllowedImageMime } | { ok: false; message: string } {
  if (params.sizeBytes <= 0 || params.sizeBytes > MAX_IMAGE_BYTES) {
    return { ok: false, message: "Image size must be between 1 byte and 5 MB." };
  }

  const mime = detectImageMimeFromMagicBytes(params.headerBytes);
  if (!mime) {
    return {
      ok: false,
      message: "Unsupported image file signature. Only JPEG, PNG, and WebP images are permitted.",
    };
  }

  const sanitizedBase = params.filename
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-")
    .replace(/\.+/g, ".")
    .slice(0, 64);

  const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  return {
    ok: true,
    mime,
    tenantPath: `marketplace/${params.communityId}/${sanitizedBase || "photo"}.${ext}`,
  };
}
