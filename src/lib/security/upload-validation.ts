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

const MAX_DOC_BYTES = 20 * 1024 * 1024;
export type AllowedDocMime = AllowedImageMime | "application/pdf";

export function detectDocumentMimeFromMagicBytes(bytes: Uint8Array): AllowedDocMime | null {
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  ) {
    return "application/pdf";
  }
  return detectImageMimeFromMagicBytes(bytes);
}

export function validateCommunityDocumentAttachment(params: {
  filename: string;
  sizeBytes: number;
  headerBytes: Uint8Array;
  communityId: string;
}): { ok: true; tenantPath: string; mime: AllowedDocMime } | { ok: false; message: string } {
  if (params.sizeBytes <= 0 || params.sizeBytes > MAX_DOC_BYTES) {
    return { ok: false, message: "Document size must be between 1 byte and 20 MB." };
  }
  const mime = detectDocumentMimeFromMagicBytes(params.headerBytes);
  if (!mime) {
    return {
      ok: false,
      message: "Unsupported file signature. Only PDF, JPEG, PNG, and WebP files are allowed.",
    };
  }
  const sanitized = params.filename
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-")
    .replace(/\.+/g, ".")
    .slice(0, 80);
  const ext =
    mime === "application/pdf"
      ? "pdf"
      : mime === "image/png"
        ? "png"
        : mime === "image/webp"
          ? "webp"
          : "jpg";
  return {
    ok: true,
    mime,
    tenantPath: `documents/${params.communityId}/${sanitized || "file"}.${ext}`,
  };
}
