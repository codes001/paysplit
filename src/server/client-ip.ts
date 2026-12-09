import { isIP } from "node:net";

/**
 * The end user's IP, as seen by the platform in front of us. On Vercel the edge
 * sets `x-real-ip` and overwrites `x-forwarded-for`, so a client can't spoof them.
 * Anything that isn't a well-formed IP is ignored.
 */
export function clientIp(headers: Headers): string | null {
  const candidates = [headers.get("x-real-ip"), headers.get("x-forwarded-for")?.split(",")[0]];
  for (const raw of candidates) {
    const ip = raw?.trim();
    if (ip && isIP(ip)) return ip;
  }
  return null;
}
