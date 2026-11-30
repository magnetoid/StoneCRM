// The picture rule for the Janus chat, shared by the page and the server route.

export const PICTURE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const MAX_PICTURE_BYTES = 10 * 1024 * 1024;

/** Why a picture can't be sent, or null when it can. */
export function checkPicture(p: { type: string; size: number }): string | null {
  if (!(PICTURE_TYPES as readonly string[]).includes(p.type)) return "Pictures must be png, jpg or webp.";
  if (p.size > MAX_PICTURE_BYTES) return "Pictures must be 10 MB or smaller.";
  return null;
}
