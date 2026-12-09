/**
 * Client-side checks for identity uploads (API limit: PNG/JPG, ≤ 2 MB).
 * The file's magic bytes are checked too, so a renamed .exe or PDF is rejected
 * before it's sent — the API still validates on its side.
 */

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

type Kind = "png" | "jpeg";

function sniff(bytes: Uint8Array): Kind | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  return null;
}

export async function validateImageUpload(file: File): Promise<string | null> {
  if (file.size === 0) return "That file is empty.";
  if (file.size > MAX_UPLOAD_BYTES) return `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 2 MB.`;
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (!sniff(head)) return "Upload a PNG or JPG image.";
  return null;
}

export { sniff as sniffImageType };
